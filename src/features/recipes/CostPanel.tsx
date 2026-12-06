import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { isIncomplete, type PriceVerdict, type RecipeCalc, suggestPrice } from '../../domain/calc'
import { formatInt, formatMoney, formatPercent, formatRub, formatRubShort } from '../../domain/format'
import type { Recipe, Settings } from '../../domain/types'
import { editRecipe } from '../../db/repo'
import { IconAlert, IconPencil } from '../../ui/icons'
import { NumberInput } from '../../ui/NumberInput'
import { VERDICT_ICON } from './verdict'

interface Props {
  recipe: Recipe
  settings: Settings
  calc: RecipeCalc
  verdict: PriceVerdict
  editing: boolean
  onEdit: (on: boolean) => void
}

const PRICE_STEP = 10
const COUNT_FIELD = 'r-count'

/**
 * Идёт следом за этапами и в том же порядке, что и сама мысль:
 * «Расчёт» — из чего складывается расчётная цена, «Цена» — что вы решили и что из этого выходит.
 */
export function CostPanel({ recipe, settings, calc, verdict: v, editing, onEdit }: Props) {
  const set = (patch: Partial<Recipe>) => editRecipe(recipe.id, (r) => Object.assign(r, patch))
  const suggested = calc.isEmpty ? 0 : suggestPrice(calc.unitPrice)
  const incomplete = isIncomplete(calc)
  const noCount = !calc.isEmpty && calc.itemsPerBatch <= 0
  /** Поле, в которое встать после открытия правки (пришли по кнопке «Указать») */
  const [focusField, setFocusField] = useState<string | null>(null)

  return (
    <div className="cost">
      <CalcCard
        recipe={recipe}
        settings={settings}
        calc={calc}
        set={set}
        editing={editing}
        onEdit={onEdit}
        focusField={focusField}
        onFocused={() => setFocusField(null)}
      />

      <section className="card cost__price" aria-label="Цена продажи">
        <label htmlFor="r-price" className="cost__price-label">
          Ваша цена за 1 шт, ₽
        </label>
        <div className="stepper">
          <button
            type="button"
            aria-label={`Уменьшить цену на ${PRICE_STEP} рублей`}
            onClick={() => set({ salePrice: Math.max(0, recipe.salePrice - PRICE_STEP) })}
          >
            −
          </button>
          <NumberInput
            id="r-price"
            className="stepper__input"
            decimal
            placeholder="0"
            value={recipe.salePrice}
            onValue={(n) => set({ salePrice: n })}
            onClear={() => set({ salePrice: 0 })}
          />
          <button
            type="button"
            aria-label={`Увеличить цену на ${PRICE_STEP} рублей`}
            onClick={() => set({ salePrice: recipe.salePrice + PRICE_STEP })}
          >
            +
          </button>
        </div>

        {/* Кнопка стоит всегда: появлялась бы и исчезала — всё под ней прыгало бы при каждом шаге цены */}
        <button
          type="button"
          className="btn cost__suggest"
          disabled={suggested <= 0 || recipe.salePrice === suggested}
          onClick={() => set({ salePrice: suggested })}
        >
          {suggested > 0 ? `Поставить расчётную — ${formatRubShort(suggested)}` : 'Расчётной цены пока нет'}
        </button>

        <div className={`verdict verdict--${v.kind}`} role="status">
          <div className="verdict__title">
            <span className="verdict__icon" aria-hidden>
              {VERDICT_ICON[v.kind]}
            </span>
            {verdictTitle(v, calc, incomplete)}
          </div>
          <div className="verdict__text">{verdictText(v, recipe.salePrice, calc)}</div>
          {noCount && !editing && (
            <button
              type="button"
              className="btn-link verdict__action"
              onClick={() => {
                setFocusField(COUNT_FIELD)
                onEdit(true)
              }}
            >
              Указать, сколько штук
            </button>
          )}
        </div>

        <Profit v={v} calc={calc} />
      </section>
    </div>
  )
}

/**
 * Расчёт читается сверху вниз как цепочка: продукты + работа + расходы → замес → штука → наценка → цена.
 * «✎» превращает параметры в поля — как у этапа: сохраняется сразу, «Готово» и Escape закрывают.
 * Итог за штуку виден в обоих режимах: меняешь число — видишь, что оно даёт.
 */
function CalcCard({
  recipe,
  settings,
  calc,
  set,
  editing,
  onEdit,
  focusField,
  onFocused,
}: {
  recipe: Recipe
  settings: Settings
  calc: RecipeCalc
  set: (patch: Partial<Recipe>) => void
  editing: boolean
  onEdit: (on: boolean) => void
  focusField: string | null
  onFocused: () => void
}) {
  const rootRef = useRef<HTMLElement>(null)
  const missingNames = calc.unpricedProducts.map((p) => `«${p.name}»`)
  const hasUnits = calc.itemsPerBatch > 0

  useEffect(() => {
    if (!editing || !focusField) return
    const input = rootRef.current?.querySelector<HTMLInputElement>(`#${focusField}`)
    input?.focus()
    input?.select()
    onFocused()
  }, [editing, focusField, onFocused])

  return (
    <section
      ref={rootRef}
      className={editing ? 'cost__calc cost__calc--editing' : 'cost__calc'}
      aria-label="Расчёт"
      onKeyDown={(e) => editing && e.key === 'Escape' && onEdit(false)}
    >
      <div className="cost__head">
        <h2 className="cost__title">Расчёт</h2>
        {!editing && (
          <button type="button" className="icon-btn cost__edit" aria-label="Изменить параметры расчёта" onClick={() => onEdit(true)}>
            <IconPencil />
          </button>
        )}
      </div>

      {isIncomplete(calc) && (
        <div className="cost__warning" role="alert">
          <IconAlert />
          <p>
            {missingNames.length > 0 && <>Без цены: {missingNames.join(', ')}. </>}
            {calc.hasMissing && 'В рецепте есть удалённые продукты. '}
            Посчитано как 0 ₽ — себестоимость занижена.{' '}
            {missingNames.length > 0 && <Link to="/products">Указать цены</Link>}
          </p>
        </div>
      )}

      {editing ? (
        <div className="cost__fields">
          <Field id={COUNT_FIELD} label="Штук с замеса" unit="шт">
            <NumberInput
              id={COUNT_FIELD}
              className="cost__input"
              value={recipe.itemsPerBatch}
              onValue={(n) => set({ itemsPerBatch: n })}
            />
          </Field>
          <Field id="r-time" label="Работа" unit="мин">
            <NumberInput
              id="r-time"
              className="cost__input"
              value={recipe.laborMinutes}
              onValue={(n) => set({ laborMinutes: n })}
            />
          </Field>
          <Field
            id="r-fixed"
            label="Расходы на замес"
            unit="₽"
            settings={{ value: formatRub(settings.fixedCostPerBatch), own: !calc.fixedCostFromSettings }}
            onReset={() => set({ fixedCost: null })}
          >
            <NumberInput
              id="r-fixed"
              className="cost__input"
              decimal
              aria-describedby="r-fixed-hint"
              placeholder={formatInt(settings.fixedCostPerBatch)}
              value={recipe.fixedCost ?? null}
              onValue={(n) => set({ fixedCost: n })}
              onClear={() => set({ fixedCost: null })}
            />
          </Field>
          <Field
            id="r-markup"
            label="Наценка"
            unit="%"
            settings={{ value: formatPercent(settings.markupPercent), own: !calc.markupFromSettings }}
            onReset={() => set({ markupPercent: null })}
          >
            <NumberInput
              id="r-markup"
              className="cost__input"
              decimal
              aria-describedby="r-markup-hint"
              placeholder={formatInt(settings.markupPercent)}
              value={recipe.markupPercent ?? null}
              onValue={(n) => set({ markupPercent: n })}
              onClear={() => set({ markupPercent: null })}
            />
          </Field>
        </div>
      ) : (
        <div className="cost__rows">
          <Row label="Продукты" value={formatMoney(calc.productsCost)} />
          <Row
            label={
              <>
                Работа, {formatInt(recipe.laborMinutes)} мин × <Link to="/settings">{formatRubShort(settings.laborRatePerHour)}/ч</Link>
              </>
            }
            value={formatMoney(calc.laborCost)}
          />
          <Row
            label={
              <>
                Расходы на замес {!calc.fixedCostFromSettings && <span className="chip cost__own">свои</span>}
              </>
            }
            value={formatMoney(calc.fixedCost)}
          />
          <Row label="Себестоимость замеса" value={formatMoney(calc.batchCost)} strong />
        </div>
      )}

      <div className="cost__result">
        <Row
          label={
            <>
              Себестоимость 1 шт{' '}
              {!editing && hasUnits && <span className="cost__note">÷ {formatInt(calc.itemsPerBatch)} шт</span>}
            </>
          }
          value={hasUnits ? formatMoney(calc.unitCost) : '—'}
          strong
        />
        {!editing && (
          <Row
            label={
              <>
                Наценка {formatPercent(calc.markupPercent)}{' '}
                {!calc.markupFromSettings && <span className="chip cost__own">своя</span>}
              </>
            }
            value={hasUnits ? `+${formatMoney(calc.unitPrice - calc.unitCost)}` : '—'}
          />
        )}
        <div className="cost__total">
          <span>Расчётная цена 1 шт</span>
          <strong>{hasUnits ? formatMoney(calc.unitPrice) : '—'}</strong>
        </div>
      </div>

      {editing && (
        <div className="cost__toolbar">
          <button type="button" className="btn btn-primary stage__done" onClick={() => onEdit(false)}>
            Готово
          </button>
        </div>
      )}
    </section>
  )
}

function Row({ label, value, strong }: { label: ReactNode; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'cost__row cost__row--strong' : 'cost__row'}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

/**
 * Строка правки: подпись слева, поле с единицей справа — как граммы в этапе.
 * У параметров с общим значением вторая строка подписи всегда одна и та же по форме:
 * «как в настройках» или «в настройках 20 % · вернуть» — без скачков вёрстки при вводе.
 */
function Field({
  id,
  label,
  unit,
  settings,
  onReset,
  children,
}: {
  id: string
  label: string
  unit: string
  /** Есть общее значение в настройках: какое и задано ли своё */
  settings?: { value: string; own: boolean }
  onReset?: () => void
  children: ReactNode
}) {
  return (
    <div className="cost__field">
      <span className="cost__field-label">
        <label htmlFor={id}>{label}</label>
        {settings && (
          <span id={`${id}-hint`} className="cost__field-hint">
            {settings.own ? (
              <>
                в настройках {settings.value} ·{' '}
                <button type="button" className="cost__field-reset" onClick={onReset}>
                  вернуть
                </button>
              </>
            ) : (
              'как в настройках'
            )}
          </span>
        )}
      </span>
      {children}
      <span className="cost__unit">{unit}</span>
    </div>
  )
}

/**
 * Прибыль — сверх оплаты работы. Чтобы это не читалось как «ещё одна прибыль»,
 * второй строкой говорим, сколько человек получает за замес всего.
 * Обе строки стоят всегда и не переносятся (без цены — прочерки): высота карточки
 * не зависит ни от цены, ни от вердикта.
 */
function Profit({ v, calc }: { v: PriceVerdict; calc: RecipeCalc }) {
  const unset = v.kind === 'unset'
  return (
    <div className="cost__profit">
      <div className="cost__profit-row cost__profit-row--main">
        <span>Прибыль с замеса</span>
        <strong>{unset ? '—' : `${v.batchProfit > 0 ? '+' : ''}${formatMoney(v.batchProfit)}`}</strong>
      </div>
      {calc.laborCost > 0 && (
        <div className="cost__profit-row">
          <span>С оплатой работы ({formatMoney(calc.laborCost)})</span>
          <strong>{unset ? '—' : formatMoney(v.batchProfit + calc.laborCost)}</strong>
        </div>
      )}
    </div>
  )
}

/** Расчёт неполный — «покрывает всё» звучало бы увереннее, чем есть на самом деле */
function verdictTitle(v: PriceVerdict, calc: RecipeCalc, incomplete: boolean) {
  switch (v.kind) {
    case 'good':
      return incomplete ? 'Цена покрывает всё, что посчитано' : 'Цена покрывает всё'
    case 'almost':
      return 'Наценка покрыта не вся'
    case 'loss':
      return 'В убыток'
    case 'unset':
      if (calc.isEmpty) return 'Добавьте ингредиенты'
      if (calc.itemsPerBatch <= 0) return 'Сколько штук с замеса?'
      return 'Цена ещё не указана'
  }
}

function verdictText(v: PriceVerdict, price: number, calc: RecipeCalc) {
  switch (v.kind) {
    case 'good':
      return v.diff > 0.005
        ? `На ${formatMoney(v.diff)} выше расчётной (+${formatPercent(v.diffPercent)})`
        : 'Ровно расчётная цена'
    case 'almost':
      return `До расчётной цены не хватает ${formatMoney(-v.diff)}`
    case 'loss':
      return `Ниже себестоимости на ${formatMoney(calc.unitCost - price)} за штуку`
    case 'unset':
      if (calc.isEmpty) return 'Цена появится, когда в рецепте будут продукты.'
      if (calc.itemsPerBatch <= 0) return 'Без этого цену за штуку не посчитать.'
      return 'Впишите свою или поставьте расчётную.'
  }
}
