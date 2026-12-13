import { useState } from 'react'
import { Link } from 'react-router'
import { pricePerUnit } from '../../domain/calc'
import { formatMoney } from '../../domain/format'
import { type Product, type Recipe, type Settings, type Unit, UNIT_LABEL, unitOf } from '../../domain/types'
import { ingredientName } from '../../domain/label'
import { costChanges } from '../../domain/usage'
import { addProduct, deleteProduct, updateProduct, useProducts, useRecipes, useSettings } from '../../db/repo'
import { IconPencil, IconSearch, IconTrash } from '../../ui/icons'
import { NumberInput } from '../../ui/NumberInput'
import { showUndo } from '../../ui/undo'
import { useStableOrder } from '../../ui/useStableOrder'
import './products.css'

/** Поиск появляется, когда список уже не охватить взглядом */
const SEARCH_FROM = 7

export function ProductsPage() {
  const all = useStableOrder(useProducts())
  const recipes = useRecipes()
  const settings = useSettings()
  const [newId, setNewId] = useState<string | null>(null)
  /** Строки — текст; полями становится одна, на которую нажали */
  const [openId, setOpenId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  /**
   * «Без цены» — снимок id на момент включения: вписали цену — строка не исчезает
   * из-под пальца посреди ввода.
   */
  const [unpricedFilter, setUnpricedFilter] = useState<Set<string> | null>(null)

  if (!all || !recipes || !settings) return null

  const unpricedCount = all.filter((p) => p.packPrice == null).length
  const q = query.trim().toLowerCase()
  const products = all.filter(
    (p) =>
      p.id === newId ||
      ((!q || p.name.toLowerCase().includes(q)) && (!unpricedFilter || unpricedFilter.has(p.id))),
  )

  const onDelete = async (p: Product) => {
    const undo = await deleteProduct(p.id)
    if (!undo) return
    setOpenId(null)
    showUndo(`«${p.name}» удалён`, undo)
  }

  const onAdd = async () => {
    setQuery('')
    setUnpricedFilter(null)
    const id = await addProduct()
    setNewId(id)
    setOpenId(id)
  }

  return (
    <div className="page">
      <h1 className="page__title">Продукты</h1>
      <p className="muted">Цена за упаковку — как в чеке. Стоимость грамма посчитается сама.</p>

      {(all.length >= SEARCH_FROM || unpricedCount > 0 || unpricedFilter) && (
        <div className="products__tools">
          {all.length >= SEARCH_FROM && (
            <label className="products__search">
              <IconSearch />
              <input
                className="input"
                type="search"
                placeholder="Найти продукт"
                aria-label="Найти продукт"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          )}
          {(unpricedCount > 0 || unpricedFilter) && (
            <button
              type="button"
              className={unpricedFilter ? 'filter-chip filter-chip--on' : 'filter-chip'}
              aria-pressed={unpricedFilter != null}
              onClick={() =>
                setUnpricedFilter(
                  unpricedFilter ? null : new Set(all.filter((p) => p.packPrice == null).map((p) => p.id)),
                )
              }
            >
              {unpricedFilter ? `Показать все` : `Без цены: ${unpricedCount}`}
            </button>
          )}
        </div>
      )}

      <section className="card products">
        <div className="products__row products__row--head muted" aria-hidden>
          <span>Название</span>
          <span>Цена упаковки</span>
          <span>В упаковке</span>
          <span>Цена за</span>
          <span />
        </div>
        {all.length === 0 && <p className="muted products__empty">Продуктов пока нет.</p>}
        {all.length > 0 && products.length === 0 && (
          <p className="muted products__empty">Ничего не нашлось.</p>
        )}
        {products.map((p) =>
          p.id === openId ? (
            <ProductEditor
              key={p.id}
              product={p}
              products={all}
              recipes={recipes}
              settings={settings}
              isNew={p.id === newId}
              onDelete={() => void onDelete(p)}
              onClose={() => setOpenId(null)}
            />
          ) : (
            <ProductLine key={p.id} product={p} onOpen={() => setOpenId(p.id)} />
          ),
        )}
        <button type="button" className="btn-link products__add" onClick={() => void onAdd()}>
          + Продукт
        </button>
      </section>
    </div>
  )
}

/** Продукт в списке — текстом: название, чек, цена за кг. Нажали — раскрылся для правки. */
function ProductLine({ product: p, onOpen }: { product: Product; onOpen: () => void }) {
  const unit = unitOf(p)
  const per = pricePerUnit(p)
  return (
    <button type="button" className="products__row products__line" onClick={onOpen}>
      <span className="products__line-name">{p.name || 'Без названия'}</span>
      <span className="products__line-pack muted">
        {p.packPrice == null ? (
          <span className="chip chip--warn">нет цены</span>
        ) : (
          <span>{formatMoney(p.packPrice)}</span>
        )}
        <span className="products__line-weight">
          {String(p.packWeight).replace('.', ',')} {UNIT_LABEL[unit]}
        </span>
      </span>
      <span className="products__line-per">
        {per ? (
          <>
            {formatMoney(per.value)}
            <span className="muted">/{per.per}</span>
          </>
        ) : (
          <span className="muted">—</span>
        )}
      </span>
      <span className="products__line-edit" aria-hidden>
        <IconPencil />
      </span>
    </button>
  )
}

function ProductEditor({
  product: p,
  products,
  recipes,
  settings,
  isNew,
  onDelete,
  onClose,
}: {
  product: Product
  products: Product[]
  recipes: Recipe[]
  settings: Settings
  isNew: boolean
  onDelete: () => void
  onClose: () => void
}) {
  const unit = unitOf(p)
  const per = pricePerUnit(p)
  const unpriced = p.packPrice == null
  // Каким продукт был при открытии — от него и считаем, как поменялась себестоимость
  const [opened] = useState(p)
  const changes = costChanges(recipes, products, settings, opened).map((c) => ({
    ...c,
    was: formatMoney(c.before),
    now: formatMoney(c.after),
  }))
  const used = changes.length > 0
  const changed = changes.some((c) => c.was !== c.now)

  const setUnit = (next: Unit) => {
    // 1000 г → 1 шт и обратно: не оставлять «1000 шт» в упаковке после смены единицы
    let packWeight = p.packWeight
    if (next === 'pcs' && unit !== 'pcs' && packWeight === 1000) packWeight = 1
    if (next !== 'pcs' && unit === 'pcs' && packWeight === 1) packWeight = 1000
    void updateProduct(p.id, { unit: next, packWeight })
  }

  return (
    <form
      className="products__row products__row--open"
      onSubmit={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <input
        className="input products__name"
        aria-label="Название"
        placeholder="Название продукта"
        autoFocus
        onFocus={(e) => isNew && e.target.select()}
        value={p.name}
        onChange={(e) => updateProduct(p.id, { name: e.target.value })}
      />
      <label className="products__price">
        <span className="products__caption">Цена упаковки</span>
        <span className="suffix-field">
          <NumberInput
            aria-label={`${p.name}: цена упаковки, ₽`}
            className={unpriced ? 'input input--warn' : 'input'}
            decimal
            placeholder="нет цены"
            value={p.packPrice}
            onValue={(n) => updateProduct(p.id, { packPrice: n })}
            onClear={() => updateProduct(p.id, { packPrice: null })}
          />
          <span>₽</span>
        </span>
      </label>
      <div className="products__weight">
        <label className="products__caption" htmlFor={`w-${p.id}`}>
          В упаковке
        </label>
        <span className="unit-field">
          <NumberInput
            id={`w-${p.id}`}
            aria-label={`${p.name}: сколько в упаковке, ${UNIT_LABEL[unit]}`}
            decimal
            value={p.packWeight}
            onValue={(n) => updateProduct(p.id, { packWeight: n })}
          />
          <select
            className="unit-field__select"
            aria-label={`${p.name}: единица`}
            value={unit}
            onChange={(e) => setUnit(e.target.value as Unit)}
          >
            <option value="g">г</option>
            <option value="ml">мл</option>
            <option value="pcs">шт</option>
          </select>
        </span>
      </div>
      <span className="products__perkg">
        {per ? (
          <span>
            {formatMoney(per.value)}
            <span className="muted">/{per.per}</span>
          </span>
        ) : (
          <span className="products__no-price">укажите цену</span>
        )}
      </span>
      <div className="products__label">
        <label className="products__label-caption" htmlFor={`ln-${p.id}`}>
          Название в составе
        </label>
        <input
          id={`ln-${p.id}`}
          className="input"
          placeholder={ingredientName({ ...p, labelName: undefined })}
          disabled={p.hideInLabel}
          value={p.labelName ?? ''}
          onChange={(e) => updateProduct(p.id, { labelName: e.target.value || undefined })}
        />
        <label className="products__label-hide">
          <input
            type="checkbox"
            checked={p.hideInLabel === true}
            onChange={(e) => updateProduct(p.id, { hideInLabel: e.target.checked || undefined })}
          />
          Не указывать в составе (скрыть упаковку, пергамент и так далее)
        </label>
      </div>
      {used && (
        <div className="products__usage" aria-live="polite">
          <p className="products__caption products__usage-title">
            {changed ? 'Себестоимость изменится' : 'Используется в изделиях'}
          </p>
          <ul>
            {changes.map((c) => (
              <li key={c.recipe.id}>
                <Link to={`/recipes/${c.recipe.id}`} className="products__usage-name">
                  {c.recipe.name || 'Без названия'}
                </Link>
                <span className="products__usage-cost">
                  {c.was === c.now ? (
                    <span className="muted">{c.now}</span>
                  ) : (
                    <>
                      <s className="muted">{c.was}</s>
                      <span aria-hidden> → </span>
                      <span className={c.after > c.before ? 'products__usage-up' : 'products__usage-down'}>
                        {c.now}
                      </span>
                    </>
                  )}
                  <span className="muted"> {c.perItem ? 'за шт' : 'за замес'}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="products__actions">
        {used ? (
          <span className="products__locked">Есть в изделиях — удалить нельзя</span>
        ) : (
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            aria-label="Удалить продукт"
            title="Удалить продукт"
            onClick={onDelete}
          >
            <IconTrash />
          </button>
        )}
        <button type="submit" className="btn btn-primary products__done">
          Готово
        </button>
      </div>
    </form>
  )
}
