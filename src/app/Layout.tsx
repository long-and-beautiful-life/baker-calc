import { NavLink, Outlet, useMatch, useNavigate } from 'react-router'
import { addRecipe, useProducts, useRecipes, useSettings } from '../db/repo'
import { PricePill } from '../features/recipes/PricePill'
import { recipeStatus } from '../features/recipes/verdict'
import { IconBasket, IconBread, IconSliders } from '../ui/icons'
import { useBackupStatus } from '../ui/useBackupStatus'
import { UndoToast } from './UndoToast'
import { UpdateToast } from './UpdateToast'
import './layout.css'

/**
 * Телефон: нижняя панель вкладок, список изделий — отдельный экран (/recipes).
 * Внутри изделия панель вкладок скрыта: назад ведёт «‹ Изделия», а место внизу
 * нужно закреплённому итогу.
 * Планшет (≥700px): боковое меню — сверху изделия с ценой и вердиктом
 * (видно, что в убытке, не открывая), внизу справочники.
 */
export function Layout() {
  const recipes = useRecipes()
  const products = useProducts()
  const settings = useSettings()
  const navigate = useNavigate()
  const inRecipe = useMatch('/recipes/:id') != null
  const backup = useBackupStatus()
  const remindBackup = backup.stale && (recipes?.length ?? 0) > 0

  const onNewRecipe = async () => navigate(`/recipes/${await addRecipe()}`)

  const settingsBadge = remindBackup && (
    <span className="nav-dot" title="Давно не сохраняли резервную копию">
      <span className="sr-only">— пора сохранить резервную копию</span>
    </span>
  )

  return (
    <div className={inRecipe ? 'app app--detail' : 'app'}>
      <nav className="sidebar" aria-label="Разделы">
        <div className="sidebar__title">
          <span className="sidebar__logo">
            <IconBread />
          </span>
          Моя пекарня
        </div>

        <div className="sidebar__section">Изделия</div>
        {recipes?.map((r) => {
          const status = products && settings ? recipeStatus(r, products, settings) : null
          return (
            <NavLink key={r.id} to={`/recipes/${r.id}`} className="nav-link nav-link--recipe">
              <span className="nav-link__name">{r.name || 'Без названия'}</span>
              {status && (
                <span className="nav-link__meta">
                  <PricePill price={r.salePrice} verdict={status.verdict} compact />
                  {status.incomplete && <span className="nav-link__warn">не все цены</span>}
                </span>
              )}
            </NavLink>
          )
        })}
        <button type="button" className="btn-link sidebar__add" onClick={onNewRecipe}>
          + Новое изделие
        </button>

        <div className="sidebar__bottom">
          <NavLink to="/products" className="nav-link">
            <IconBasket />
            Продукты
          </NavLink>
          <NavLink to="/settings" className="nav-link">
            <IconSliders />
            Настройки
            {settingsBadge}
          </NavLink>
        </div>
      </nav>

      <main className="main">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Разделы">
        <NavLink to="/products" className="tabbar__item">
          <IconBasket />
          Продукты
        </NavLink>
        <NavLink to="/recipes" className="tabbar__item">
          <IconBread />
          Изделия
        </NavLink>
        <NavLink to="/settings" className="tabbar__item">
          <span className="tabbar__icon">
            <IconSliders />
            {settingsBadge}
          </span>
          Настройки
        </NavLink>
      </nav>

      <UndoToast />
      <UpdateToast />
    </div>
  )
}
