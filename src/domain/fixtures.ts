import type { Product, Recipe, Settings } from './types'

/** Данные из прототипа «Ржано-пшеничный хлеб». Используются в тестах и как демо при первом запуске. */
export const demoProducts: Product[] = [
  { id: 'p-starter', name: 'Закваска ржаная', packPrice: 35, packWeight: 1000 },
  { id: 'p-water', name: 'Вода', packPrice: 0, packWeight: 1000 },
  { id: 'p-rye', name: 'Мука ржаная', packPrice: 70, packWeight: 1000 },
  { id: 'p-wheat', name: 'Мука пшеничная', packPrice: 70, packWeight: 1000 },
  { id: 'p-salt', name: 'Соль мелкая', packPrice: 35, packWeight: 1000 },
]

export const demoSettings: Settings = {
  laborRatePerHour: 300,
  fixedCostPerBatch: 50,
  markupPercent: 20,
}

export const demoRecipe: Recipe = {
  id: 'r-rye-wheat',
  name: 'Ржано-пшеничный хлеб',
  itemsPerBatch: 2,
  laborMinutes: 40,
  salePrice: 250,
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
