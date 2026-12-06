import { useId, useState } from 'react'
import type { Product, Recipe, Stage } from '../../domain/types'
import { consumerOf, hasProduct } from '../../domain/stages'
import { addIngredient, addProduct, addStageRef } from '../../db/repo'

interface Props {
  recipe: Recipe
  stage: Stage
  stageIndex: number
  products: Product[]
  /** Строка добавлена — родитель ставит курсор в её поле количества */
  onAdded: (itemId: string | null) => void
}

/** «+ Ингредиент» → поиск: результаты предыдущих этапов, продукты, «Новый продукт „…“». */
export function IngredientPicker({ recipe, stage, stageIndex, products, onAdded }: Props) {
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <div className="stage__add">
        <button type="button" className="btn-link" onClick={() => setOpen(true)}>
          + Ингредиент
        </button>
      </div>
    )
  }

  // результат этапа идёт целиком и только в один этап — уже занятые не предлагаем
  const stages = recipe.stages
    .slice(0, stageIndex)
    .map((s, index) => ({ stage: s, index }))
    .filter((o) => !consumerOf(recipe, o.stage.id))

  return (
    <div className="stage__add">
      <ProductSearch
        products={products}
        stages={stages}
        inStage={stage}
        placeholder="Найти или добавить продукт"
        onClose={() => setOpen(false)}
        onPick={async (pick) => {
          setOpen(false)
          if (pick.kind === 'stage') {
            await addStageRef(recipe.id, stage.id, pick.stageId)
            onAdded(null)
          } else {
            onAdded(await addIngredient(recipe.id, stage.id, pick.productId))
          }
        }}
      />
    </div>
  )
}

export type Pick = { kind: 'stage'; stageId: string } | { kind: 'product'; productId: string }

type Option =
  | { kind: 'stage'; key: string; stage: Stage; index: number }
  | { kind: 'product'; key: string; product: Product }
  | { kind: 'create'; key: string; name: string }

interface SearchProps {
  products: Product[]
  /** Предыдущие этапы, которые можно добавить целиком */
  stages?: { stage: Stage; index: number }[]
  /** Этап, куда добавляем: его продукты помечены «уже есть» — выбор ведёт к их строке, а не к новой */
  inStage?: Stage
  placeholder: string
  onPick: (pick: Pick) => void | Promise<void>
  onClose: () => void
}

/**
 * Поле поиска со списком. Новый продукт создаётся без цены —
 * расчёт будет помечен неполным, пока цену не впишут.
 */
export function ProductSearch({ products, stages = [], inStage, placeholder, onPick, onClose }: SearchProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()

  const q = query.trim().toLowerCase()
  const options: Option[] = [
    ...stages
      .filter((o) => o.stage.name.toLowerCase().includes(q))
      .map((o) => ({ kind: 'stage' as const, key: `s-${o.stage.id}`, ...o })),
    ...products
      .filter((p) => p.name.toLowerCase().includes(q))
      .map((p) => ({ kind: 'product' as const, key: `p-${p.id}`, product: p })),
  ]
  if (q && !products.some((p) => p.name.trim().toLowerCase() === q)) {
    options.push({ kind: 'create', key: 'create', name: query.trim() })
  }

  const pick = async (o: Option) => {
    if (o.kind === 'stage') return onPick({ kind: 'stage', stageId: o.stage.id })
    const productId = o.kind === 'product' ? o.product.id : await addProduct(o.name)
    return onPick({ kind: 'product', productId })
  }

  return (
    <div className="picker">
      <input
        className="input picker__input"
        autoFocus
        role="combobox"
        aria-expanded
        aria-controls={listId}
        aria-activedescendant={options[active] ? `${listId}-${active}` : undefined}
        aria-label={placeholder}
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onBlur={onClose}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          else if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(a + 1, options.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter' && options[active]) {
            e.preventDefault()
            void pick(options[active])
          }
        }}
      />
      <ul className="picker__list" id={listId} role="listbox">
        {options.map((o, i) => (
          <li
            key={o.key}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            className="picker__option"
            // mousedown, а не click: иначе поле потеряет фокус и список закроется раньше
            onMouseDown={(e) => {
              e.preventDefault()
              void pick(o)
            }}
          >
            {o.kind === 'stage' && (
              <>
                {o.stage.name} <span className="chip">целиком</span>
              </>
            )}
            {o.kind === 'product' && (
              <>
                {o.product.name}
                {inStage && hasProduct(inStage, o.product.id) ? (
                  <span className="muted picker__used">уже есть — к граммам</span>
                ) : (
                  o.product.packPrice == null && <span className="chip chip--warn">нет цены</span>
                )}
              </>
            )}
            {o.kind === 'create' && <span className="picker__create">+ Новый продукт «{o.name}»</span>}
          </li>
        ))}
        {options.length === 0 && <li className="picker__empty muted">Продуктов пока нет — начните вводить название</li>}
      </ul>
    </div>
  )
}
