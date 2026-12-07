import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { calcRecipe, judgePrice } from '../../domain/calc'
import { formatGrams } from '../../domain/format'
import { addStage, cloneRecipe, COPY_SUFFIX, deleteRecipe, editRecipe, useProducts, useRecipe, useSettings } from '../../db/repo'
import { IconBack, IconCopy, IconLabel } from '../../ui/icons'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { CostPanel } from './CostPanel'
import { StageCard } from './StageCard'
import { SummaryBar } from './SummaryBar'
import './recipe.css'

/** Значение `editingId`, когда правят параметры расчёта (id этапов — uuid, не пересекутся) */
const EDIT_COST = 'cost'

export function RecipePage() {
  const { id } = useParams()
  const recipe = useRecipe(id)
  const products = useProducts()
  const settings = useSettings()
  const navigate = useNavigate()
  /** Только что сделанная копия: сразу даём переименовать */
  const justCloned = (useLocation().state as { cloned?: boolean } | null)?.cloned === true
  const costRef = useRef<HTMLDivElement>(null)
  const costSensorRef = useRef<HTMLDivElement>(null)
  const costVisible = useInView(costSensorRef)
  /** Правка на странице одна: id этапа или EDIT_COST. Открыли другое — это закрылось */
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (recipe === null) {
    return (
      <div className="page empty">
        <h1 className="page__title">Изделие не найдено</h1>
        <p className="muted">Возможно, его удалили.</p>
        <Link to="/recipes" className="btn">
          К списку изделий
        </Link>
      </div>
    )
  }
  // undefined — БД ещё отвечает (доли секунды), пустой экран не успевает мелькнуть
  if (!recipe || !products || !settings) return null

  const calc = calcRecipe(recipe, products, settings)
  const verdict = judgePrice(recipe.salePrice, calc)

  const onDelete = async () => {
    setConfirmDelete(false)
    await deleteRecipe(recipe.id)
    void navigate('/recipes', { replace: true })
  }

  const onClone = async () => {
    const copyId = await cloneRecipe(recipe.id)
    if (copyId) void navigate(`/recipes/${copyId}`, { state: { cloned: true } })
  }

  return (
    <div className="recipe">
      <Link to="/recipes" className="back-link">
        <IconBack /> Изделия
      </Link>

      <header className="recipe__header">
        <TitleInput
          key={recipe.id}
          selectSuffix={justCloned ? COPY_SUFFIX : undefined}
          value={recipe.name}
          onChange={(name) => editRecipe(recipe.id, (r) => void (r.name = name))}
        />
        <div className="recipe__meta muted">
          Замес {formatGrams(calc.totalGrams)} · {recipe.itemsPerBatch} шт
        </div>
        {/* на большом экране — здесь, справа от названия */}
        <RecipeActions className="recipe__actions--top" onClone={() => void onClone()} onDelete={() => setConfirmDelete(true)} />
      </header>

      <div className="recipe__grid">
        <div className="recipe__stages">
          {recipe.stages.map((stage, i) => (
            <StageCard
              key={stage.id}
              index={i}
              recipe={recipe}
              stage={stage}
              calc={calc.stages[i]}
              products={products}
              editing={stage.id === editingId}
              onEdit={(on) => setEditingId(on ? stage.id : null)}
            />
          ))}
          <button type="button" className="add-stage" onClick={async () => setEditingId(await addStage(recipe.id))}>
            + Добавить этап
          </button>
        </div>

        <div ref={costRef} id="cost">
          {/* Датчик «расчёт на экране» — без полосы, которую закрывает нижнее меню */}
          <div ref={costSensorRef} className="cost-sensor" aria-hidden />
          <CostPanel
            recipe={recipe}
            settings={settings}
            calc={calc}
            verdict={verdict}
            editing={editingId === EDIT_COST}
            onEdit={(on) => setEditingId(on ? EDIT_COST : null)}
          />
        </div>
      </div>

      {/* на телефоне и планшете — внизу, после цены */}
      <RecipeActions className="recipe__actions--bottom" prominentLabel onClone={() => void onClone()} onDelete={() => setConfirmDelete(true)} />

      <ConfirmDialog
        open={confirmDelete}
        title={`Удалить «${recipe.name || 'Без названия'}»?`}
        text="Рецепт и расчёт удалятся насовсем, вернуть их будет нельзя."
        confirmLabel="Удалить"
        onConfirm={() => void onDelete()}
        onCancel={() => setConfirmDelete(false)}
      />

      <SummaryBar
        calc={calc}
        verdict={verdict}
        price={recipe.salePrice}
        hidden={costVisible}
        onClick={() => costRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      />
    </div>
  )
}

function RecipeActions({
  className,
  prominentLabel,
  onClone,
  onDelete,
}: {
  className: string
  /** «Этикетка» — большой кнопкой на всю ширину (внизу на телефоне и планшете) */
  prominentLabel?: boolean
  onClone: () => void
  onDelete: () => void
}) {
  return (
    <div className={`recipe__actions ${className}`}>
      <Link to="label" className={prominentLabel ? 'btn btn-primary recipe__label-btn' : 'btn-link'}>
        <IconLabel /> Этикетка
      </Link>
      <button type="button" className="btn-link" onClick={onClone}>
        <IconCopy /> Сделать копию
      </button>
      <button type="button" className="btn-danger-link" onClick={onDelete}>
        Удалить изделие
      </button>
    </div>
  )
}

/**
 * Название изделия — тихое поле: выглядит как заголовок, полем становится при наведении и фокусе.
 * Переносится на несколько строк, Enter — готово.
 * `selectSuffix` — у свежей копии сразу выделить « (копия)»: начал печатать — и заменил.
 */
function TitleInput({
  value,
  onChange,
  selectSuffix,
}: {
  value: string
  onChange: (v: string) => void
  selectSuffix?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || !selectSuffix) return
    el.focus()
    const end = el.value.length
    const start = el.value.endsWith(selectSuffix) ? end - selectSuffix.length : end
    el.setSelectionRange(start, end)
    // только при открытии копии
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // высота по содержимому (field-sizing: content есть ещё не во всех браузерах)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    // при повороте телефона или смене ширины окна меняются шрифт и переносы
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  })

  return (
    <textarea
      ref={ref}
      className="recipe__name"
      aria-label="Название изделия"
      placeholder="Название изделия"
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
    />
  )
}

/** Виден ли элемент на экране хотя бы краем. */
function useInView(ref: React.RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(false)
  // threshold 0: плашка прячется с первым же показавшимся пикселем расчёта —
  // иначе она висит поверх его края и выглядит как вторая такая же карточка
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 })
    io.observe(el)
    return () => io.disconnect()
  })
  return visible
}
