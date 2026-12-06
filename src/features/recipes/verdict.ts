import { calcRecipe, isIncomplete, judgePrice, type PriceVerdictKind } from '../../domain/calc'
import type { Product, Recipe, Settings } from '../../domain/types'

/** Значок дублирует цвет — вердикт читается и без различения цветов. */
export const VERDICT_ICON: Record<PriceVerdictKind, string> = {
  good: '✓',
  almost: '!',
  loss: '✕',
  unset: '?',
}

export const VERDICT_SHORT: Record<PriceVerdictKind, string> = {
  good: 'цена покрывает всё',
  almost: 'наценка не вся',
  loss: 'в убыток',
  unset: 'цена не задана',
}

/** Всё, что нужно списку изделий: расчёт, вердикт и «расчёт неполный». */
export function recipeStatus(recipe: Recipe, products: Product[], settings: Settings) {
  const calc = calcRecipe(recipe, products, settings)
  const verdict = judgePrice(recipe.salePrice, calc)
  return { calc, verdict, incomplete: isIncomplete(calc) }
}
