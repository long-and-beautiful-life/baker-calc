import Dexie, { type EntityTable } from 'dexie'
import type { Product, Recipe, Settings } from '../domain/types'
import { migrateProductV1 } from './migrations'
import { seedProducts, seedRecipe, seedSettings } from './seed'

export type SettingsRow = Settings & { id: 'app' }

/**
 * Локальная БД в IndexedDB. Этапы хранятся внутри документа изделия —
 * так изделие сохраняется атомарно и легко экспортируется.
 *
 * Миграции: при изменении схемы добавляйте новый `this.version(N)` ниже,
 * старые версии не удаляйте (https://dexie.org/docs/Tutorial/Design#database-versioning).
 */
export class BakeryDB extends Dexie {
  products!: EntityTable<Product, 'id'>
  recipes!: EntityTable<Recipe, 'id'>
  settings!: EntityTable<SettingsRow, 'id'>

  constructor(name = 'baker-calc') {
    super(name)
    this.version(1).stores({
      products: 'id, name',
      recipes: 'id, name, updatedAt',
      settings: 'id',
    })

    // v2: цена продукта может быть «не указана» (null), единицы г/мл/шт, свои расходы у изделия
    this.version(2)
      .stores({})
      .upgrade((tx) =>
        tx
          .table<Product, string>('products')
          .toCollection()
          .modify((p: Product) => {
            Object.assign(p, migrateProductV1(p))
          }),
      )

    // Первый запуск: мамин рецепт и цены (seed.ts)
    this.on('populate', (tx) => {
      const now = Date.now()
      tx.table('products').bulkAdd(seedProducts)
      tx.table('recipes').add({ ...seedRecipe, createdAt: now, updatedAt: now })
      tx.table('settings').add({ id: 'app', ...seedSettings })
    })
  }
}

export const db = new BakeryDB()
