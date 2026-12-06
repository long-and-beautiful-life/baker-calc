import { calcRecipe } from './calc'
import type { Product, Recipe, Settings } from './types'

/** Изделия, в рецепте которых есть продукт. Такой продукт удалять нельзя. */
export function recipesUsingProduct(recipes: Recipe[], productId: string): Recipe[] {
  return recipes.filter((r) =>
    r.stages.some((s) => s.items.some((i) => i.kind === 'product' && i.productId === productId)),
  )
}

export interface CostChange {
  recipe: Recipe
  /** Себестоимость одного изделия (или замеса, если изделий в замесе 0) — до и после */
  before: number
  after: number
  perItem: boolean
}

/**
 * Как поменялась себестоимость изделий с продуктом: `before` — продукт, каким он был,
 * `products` — текущие (с изменённым продуктом).
 */
export function costChanges(
  recipes: Recipe[],
  products: Product[],
  settings: Settings,
  before: Product,
): CostChange[] {
  const productsBefore = products.map((p) => (p.id === before.id ? before : p))
  return recipesUsingProduct(recipes, before.id).map((recipe) => {
    const was = calcRecipe(recipe, productsBefore, settings)
    const now = calcRecipe(recipe, products, settings)
    const perItem = recipe.itemsPerBatch > 0
    return {
      recipe,
      before: perItem ? was.unitCost : was.batchCost,
      after: perItem ? now.unitCost : now.batchCost,
      perItem,
    }
  })
}
