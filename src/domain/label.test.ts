import { describe, expect, it } from 'vitest'
import { demoProducts, demoRecipe } from './fixtures'
import { autoLabel, ingredientName, labelIngredients, labelText } from './label'

describe('состав этикетки', () => {
  it('складывает продукт из разных этапов и сортирует по убыванию веса', () => {
    // вода 285+345, рожь 285+270, пшеница 270, закваска 95, соль 24
    expect(labelIngredients(demoRecipe, demoProducts)).toEqual([
      'вода', 'мука ржаная', 'мука пшеничная', 'закваска ржаная', 'соль мелкая',
    ])
  })
  it('берёт «Название в составе» как есть, без смены регистра', () => {
    const products = demoProducts.map((p) => p.id === 'p-wheat' ? { ...p, labelName: 'мука пшеничная в/с' } : p)
    expect(labelIngredients(demoRecipe, products)).toContain('мука пшеничная в/с')
  })
  it('пропускает скрытые, удалённые и нулевые продукты', () => {
    const products = demoProducts
      .filter((p) => p.id !== 'p-salt') // удалён
      .map((p) => p.id === 'p-water' ? { ...p, hideInLabel: true } : p) // скрыт
    const recipe = structuredClone(demoRecipe)
    ;(recipe.stages[0].items[0] as { grams: number }).grams = 0 // закваска 0 г
    expect(labelIngredients(recipe, products)).toEqual(['мука ржаная', 'мука пшеничная'])
  })
  it('штучные продукты — после весовых, в порядке появления', () => {
    const egg = { id: 'p-egg', name: 'Яйцо', packPrice: 100, packWeight: 10, unit: 'pcs' as const }
    const recipe = structuredClone(demoRecipe)
    recipe.stages[0].items.unshift({ id: 'e', kind: 'product', productId: 'p-egg', grams: 2 })
    expect(labelIngredients(recipe, [...demoProducts, egg]).at(-1)).toBe('яйцо')
  })
  it('пустой рецепт — пустой состав', () => {
    expect(autoLabel({ ...demoRecipe, stages: [] }, demoProducts).ingredients).toBe('')
  })
  it('ручные правки перекрывают авто и помечаются', () => {
    const t = labelText({ ...demoRecipe, label: { ingredients: 'мука, вода, соль' } }, demoProducts)
    expect(t).toEqual({ name: 'Ржано-пшеничный хлеб', ingredients: 'мука, вода, соль', edited: { name: false, ingredients: true } })
  })
  it('пустая правка (пробелы) — не правка', () => {
    const t = labelText({ ...demoRecipe, label: { name: '  ', ingredients: '' } }, demoProducts)
    expect(t.edited).toEqual({ name: false, ingredients: false })
  })
  it('имя: аббревиатура не меняется, пробелы обрезаются', () => {
    const p = { id: 'x', name: ' ГМО-соя ', packPrice: null, packWeight: 1 }
    expect(ingredientName(p)).toBe('ГМО-соя')
    expect(ingredientName({ ...p, name: ' Мука ' })).toBe('мука')
    expect(ingredientName({ ...p, labelName: '  ', name: 'Соль' })).toBe('соль')
  })
})
