import type { Product, Recipe, Settings } from '../domain/types'
import { DEFAULT_SETTINGS } from '../domain/types'

/**
 * Что лежит в приложении при первом запуске: мамин рецепт и цены (декабрь 2026).
 * Тестовые данные — отдельно, в domain/fixtures.ts, чтобы правки здесь не ломали тесты.
 *
 * Чего мама не указала:
 *  - вода — 0 ₽ (из-под крана, копейки);
 *  - закваска — оценка 35 ₽/кг: подкармливается ржаной мукой (70 ₽/кг) и водой пополам;
 *  - время работы, расходы на замес, наценка — по умолчанию, цена продажи не задана.
 */
export const seedProducts: Product[] = [
  { id: 'p-starter', name: 'Закваска ржаная', packPrice: 35, packWeight: 1000 },
  { id: 'p-water', name: 'Вода', packPrice: 0, packWeight: 1000 },
  { id: 'p-rye', name: 'Мука ржаная', packPrice: 70, packWeight: 1000 },
  { id: 'p-wheat', name: 'Мука пшеничная', packPrice: 140, packWeight: 2000 },
  { id: 'p-salt', name: 'Соль мелкая', packPrice: 35, packWeight: 1000 },
]

export const seedSettings: Settings = {
  ...DEFAULT_SETTINGS,
  laborRatePerHour: 375,
}

/** Ржано-пшеничный хлеб на 1,5 кг — одна буханка с замеса */
export const seedRecipe: Recipe = {
  id: 'r-rye-wheat',
  name: 'Ржано-пшеничный хлеб',
  itemsPerBatch: 1,
  laborMinutes: 40,
  salePrice: 0,
  createdAt: 0,
  updatedAt: 0,
  stages: [
    {
      id: 's-sponge',
      name: 'Опара',
      items: [
        { id: 'i1', kind: 'product', productId: 'p-starter', grams: 95 },
        { id: 'i2', kind: 'product', productId: 'p-water', grams: 285 },
        { id: 'i3', kind: 'product', productId: 'p-rye', grams: 285 },
      ],
    },
    {
      id: 's-dough',
      name: 'Тесто',
      items: [
        { id: 'i4', kind: 'stage', stageId: 's-sponge' },
        { id: 'i5', kind: 'product', productId: 'p-water', grams: 345 },
        { id: 'i6', kind: 'product', productId: 'p-wheat', grams: 270 },
        { id: 'i7', kind: 'product', productId: 'p-rye', grams: 270 },
        { id: 'i8', kind: 'product', productId: 'p-salt', grams: 24 },
      ],
    },
  ],
}
