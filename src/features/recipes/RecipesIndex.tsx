import { Link, Navigate, useNavigate } from 'react-router'
import { formatRubShort } from '../../domain/format'
import { addRecipe, useProducts, useRecipes, useSettings } from '../../db/repo'
import { BP_TABLET, useMediaQuery } from '../../ui/useMediaQuery'
import { PricePill } from './PricePill'
import { recipeStatus } from './verdict'
import './recipe.css'

/**
 * /recipes
 * Телефон — список изделий (в боковом меню ему нет места).
 * Планшет — список уже в меню, сразу открываем первое изделие.
 */
export function RecipesIndex() {
  const recipes = useRecipes()
  const products = useProducts()
  const settings = useSettings()
  const isTablet = useMediaQuery(BP_TABLET)
  const navigate = useNavigate()

  if (!recipes || !products || !settings) return null
  if (isTablet && recipes.length > 0) return <Navigate to={`/recipes/${recipes[0].id}`} replace />

  const onNew = async () => navigate(`/recipes/${await addRecipe()}`)

  return (
    <div className="page">
      <h1 className="page__title">Изделия</h1>
      {recipes.length === 0 && (
        <div className="empty">
          <p className="muted">
            Изделие — это рецепт и цена. Добавьте первое, а продукты для него можно создать прямо по ходу.
          </p>
        </div>
      )}
      <ul className="recipe-list">
        {recipes.map((r) => {
          const { calc, verdict, incomplete } = recipeStatus(r, products, settings)
          return (
            <li key={r.id}>
              <Link to={`/recipes/${r.id}`} className="card recipe-list__item">
                <span className="recipe-list__name">{r.name || 'Без названия'}</span>
                <span className="recipe-list__meta">
                  <span className="muted">
                    {calc.isEmpty ? 'рецепт пустой' : `себестоимость ${formatRubShort(calc.unitCost)}`}
                    {incomplete && <span className="recipe-list__warn"> · не у всех продуктов есть цена</span>}
                  </span>
                  <PricePill price={r.salePrice} verdict={verdict} />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <button type="button" className={recipes.length ? 'add-stage' : 'btn btn-primary'} onClick={onNew}>
        + Новое изделие
      </button>
    </div>
  )
}
