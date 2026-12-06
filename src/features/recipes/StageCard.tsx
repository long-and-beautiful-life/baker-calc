import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { StageCalc } from '../../domain/calc'
import { formatGrams, formatInt, formatMoney } from '../../domain/format'
import { canMoveStage, forgottenInto } from '../../domain/stages'
import { type Product, type Recipe, type Stage, UNIT_LABEL } from '../../domain/types'
import {
  addStageRef,
  moveStage,
  NEW_STAGE_NAME,
  removeItem,
  removeStage,
  renameStage,
  replaceItemProduct,
  setItemGrams,
  setStageStandalone,
} from '../../db/repo'
import { IconAlert, IconChevronDown, IconChevronUp, IconClose, IconPencil, IconTrash } from '../../ui/icons'
import { NumberInput } from '../../ui/NumberInput'
import { showUndo } from '../../ui/undo'
import { IngredientPicker, ProductSearch } from './IngredientPicker'

interface Props {
  index: number
  recipe: Recipe
  stage: Stage
  calc: StageCalc
  products: Product[]
  editing: boolean
  onEdit: (on: boolean) => void
}

/**
 * Этап читается как текст рецепта: название, итог, строки «продукт … 285 г».
 * «✎» включает правку сразу всего этапа: название, граммы, состав, порядок, удаление.
 */
export function StageCard({ index, recipe, stage, calc, products, editing, onEdit }: Props) {
  const productName = new Map(products.map((p) => [p.id, p.name]))
  const [focusItemId, setFocusItemId] = useState<string | null>(null)
  const [replacingId, setReplacingId] = useState<string | null>(null)
  const [moveHint, setMoveHint] = useState<string | null>(null)
  const rootRef = useRef<HTMLElement>(null)

  // Курсор — в граммы добавленной строки. Строка появляется после ответа БД,
  // а если продукт уже был в этапе — это имеющаяся строка, поэтому не autoFocus.
  useEffect(() => {
    if (!focusItemId) return
    const input = rootRef.current?.querySelector<HTMLInputElement>(`[data-item="${focusItemId}"] input`)
    if (!input) return
    input.focus()
    input.select()
    setFocusItemId(null)
  }, [focusItemId, stage.items])

  const finish = () => {
    if (!stage.name.trim()) void renameStage(recipe.id, stage.id, `Этап ${index + 1}`)
    onEdit(false)
    setMoveHint(null)
  }

  const onRemoveStage = async () => {
    const undo = await removeStage(recipe.id, stage.id)
    showUndo(`Этап «${stage.name || 'Без названия'}» удалён`, undo)
  }

  const onMove = (dir: -1 | 1) => {
    const check = canMoveStage(recipe, index, dir)
    if (check.ok) {
      setMoveHint(null)
      void moveStage(recipe.id, stage.id, dir)
    } else setMoveHint(check.reason)
  }

  const canUp = index > 0
  const canDown = index < recipe.stages.length - 1
  const forgotten = forgottenInto(recipe, index)
  const stageName = stage.name.trim() || 'Без названия'

  return (
    <section
      ref={rootRef}
      className={editing ? 'card stage stage--editing' : 'card stage'}
      aria-label={stageName}
      onKeyDown={(e) => editing && e.key === 'Escape' && finish()}
    >
      <div className="stage__head">
        {editing ? (
          <input
            className="stage__name-input"
            aria-label="Название этапа"
            placeholder="Название этапа"
            autoFocus={stage.name === NEW_STAGE_NAME}
            value={stage.name}
            onChange={(e) => renameStage(recipe.id, stage.id, e.target.value)}
            onFocus={(e) => e.target.select()}
          />
        ) : (
          <>
            <h2 className="stage__title">{stageName}</h2>
            <button
              type="button"
              className="icon-btn stage__edit"
              aria-label={`Изменить этап «${stageName}»`}
              onClick={() => onEdit(true)}
            >
              <IconPencil />
            </button>
          </>
        )}
        <span className="stage__total">
          {formatGrams(calc.grams)} · {formatMoney(calc.cost)}
        </span>
      </div>

      <div className="stage__items">
        {stage.items.map((item, i) => {
          const c = calc.items[i]
          const name =
            item.kind === 'product'
              ? (productName.get(item.productId) ?? 'Продукт удалён')
              : (recipe.stages.find((s) => s.id === item.stageId)?.name ?? 'Этап удалён')
          const hasField = editing && item.kind === 'product'
          // добавили и не вписали — строка ничего не весит и легко теряется
          const zero = item.kind === 'product' && item.grams === 0
          return (
            <div key={item.id} className="stage__item" data-item={item.id}>
              <div className={zero ? 'stage__row stage__row--zero' : 'stage__row'}>
                <span className="stage__name">
                  <span className={c.missing ? 'missing' : undefined}>{name}</span>
                  {item.kind === 'stage' && !c.missing && <span className="chip">целиком</span>}
                  {c.missing && item.kind === 'product' && (
                    <button type="button" className="chip chip--btn" onClick={() => setReplacingId(item.id)}>
                      выбрать продукт
                    </button>
                  )}
                  {c.unpriced && (
                    <Link to="/products" className="chip chip--warn">
                      нет цены
                    </Link>
                  )}
                  {!c.unpriced && !c.missing && !zero && <span className="stage__cost">{formatMoney(c.cost)}</span>}
                </span>
                <span className="stage__amount">
                  {hasField ? (
                    <NumberInput
                      className="stage__grams"
                      aria-label={`${name}, ${UNIT_LABEL[c.unit]}`}
                      placeholder="0"
                      value={item.grams || null}
                      onValue={(g) => setItemGrams(recipe.id, stage.id, item.id, g)}
                      onClear={() => setItemGrams(recipe.id, stage.id, item.id, 0)}
                    />
                  ) : zero ? (
                    <span className="stage__qty stage__qty--zero">сколько?</span>
                  ) : (
                    <span className="stage__qty">{formatInt(item.kind === 'product' ? item.grams : c.grams)}</span>
                  )}
                  {!(zero && !editing) && (
                    <span className="stage__unit">{item.kind === 'product' ? UNIT_LABEL[c.unit] : 'г'}</span>
                  )}
                </span>
                {editing && (
                  <button
                    type="button"
                    className="icon-btn stage__remove"
                    aria-label={`Убрать «${name}» из этапа`}
                    onClick={async () => showUndo(`«${name}» убрано`, await removeItem(recipe.id, stage.id, item.id))}
                  >
                    <IconClose />
                  </button>
                )}
              </div>
              {replacingId === item.id && (
                <ProductSearch
                  products={products}
                  inStage={stage}
                  placeholder="Чем заменить удалённый продукт?"
                  onClose={() => setReplacingId(null)}
                  onPick={async (pick) => {
                    setReplacingId(null)
                    if (pick.kind === 'product') await replaceItemProduct(recipe.id, stage.id, item.id, pick.productId)
                  }}
                />
              )}
            </div>
          )
        })}
        {stage.items.length === 0 && !editing && <p className="muted stage__empty">Пока пусто</p>}
      </div>

      {forgotten && !editing && (
        <div className="stage__hint stage__notice" role="note">
          <IconAlert />
          <div>
            <p>«{stageName}» не входит в следующие этапы и считается отдельной частью.</p>
            <div className="stage__notice-actions">
            <button type="button" className="btn-link" onClick={() => void addStageRef(recipe.id, forgotten.id, stage.id)}>
              Добавить в «{forgotten.name.trim() || 'Без названия'}»
            </button>
            <button
              type="button"
              className="btn-link stage__notice-dismiss"
              onClick={() => void setStageStandalone(recipe.id, stage.id, true)}
            >
                Это отдельная часть
              </button>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <>
          <IngredientPicker
            recipe={recipe}
            stage={stage}
            stageIndex={index}
            products={products}
            onAdded={setFocusItemId}
          />
          {moveHint && (
            <div className="stage__hint" role="status">
              <IconAlert />
              <p>{moveHint}</p>
            </div>
          )}
          <div className="stage__toolbar">
            <span className="stage__tools">
              {(canUp || canDown) && (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Переместить этап выше"
                    title="Выше"
                    disabled={!canUp}
                    onClick={() => onMove(-1)}
                  >
                    <IconChevronUp />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Переместить этап ниже"
                    title="Ниже"
                    disabled={!canDown}
                    onClick={() => onMove(1)}
                  >
                    <IconChevronDown />
                  </button>
                  <span className="stage__tools-sep" aria-hidden />
                </>
              )}
              <button
                type="button"
                className="icon-btn icon-btn--danger"
                aria-label="Удалить этап"
                title="Удалить этап"
                onClick={() => void onRemoveStage()}
              >
                <IconTrash />
              </button>
            </span>
            <button type="button" className="btn btn-primary stage__done" onClick={finish}>
              Готово
            </button>
          </div>
        </>
      )}
    </section>
  )
}
