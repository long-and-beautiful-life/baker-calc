import type { Product, Recipe } from './types'
import { unitOf } from './types'

/** Имя продукта в составе: своё «Название в составе» как есть, иначе `name` с маленькой буквы (аббревиатуры не трогаем). */
export function ingredientName(p: Product): string {
  const own = p.labelName?.trim()
  if (own) return own
  const name = p.name.trim()
  if (name.length > 1 && name[1] !== name[1].toLowerCase()) return name
  return name.charAt(0).toLowerCase() + name.slice(1)
}

/** Названия продуктов для состава по убыванию суммарного веса; штучные — в конце, в порядке появления. */
export function labelIngredients(recipe: Recipe, products: Product[]): string[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  const totals = new Map<string, number>() // порядок вставки = порядок первого появления
  for (const stage of recipe.stages) {
    for (const item of stage.items) {
      if (item.kind !== 'product' || !(item.grams > 0)) continue
      totals.set(item.productId, (totals.get(item.productId) ?? 0) + item.grams)
    }
  }
  const weighed: { name: string; total: number }[] = []
  const counted: string[] = []
  for (const [id, total] of totals) {
    const p = byId.get(id)
    if (!p || p.hideInLabel) continue
    const name = ingredientName(p)
    if (unitOf(p) === 'pcs') counted.push(name)
    else weighed.push({ name, total })
  }
  weighed.sort((a, b) => b.total - a.total) // сортировка стабильная
  return [...weighed.map((w) => w.name), ...counted]
}

/** Название и состав, собранные автоматически (без «Состав:» и точки — их добавляет отрисовка). */
export function autoLabel(recipe: Recipe, products: Product[]): { name: string; ingredients: string } {
  return { name: recipe.name, ingredients: labelIngredients(recipe, products).join(', ') }
}

/** Авто-текст с наложенными ручными правками `recipe.label`; пустая правка — не правка. */
export function labelText(recipe: Recipe, products: Product[]) {
  const auto = autoLabel(recipe, products)
  const name = recipe.label?.name?.trim()
  const ingredients = recipe.label?.ingredients?.trim()
  return {
    name: name || auto.name,
    ingredients: ingredients || auto.ingredients,
    edited: { name: !!name, ingredients: !!ingredients },
  }
}
