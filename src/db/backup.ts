import type { Product, Recipe } from '../domain/types'
import { type BakeryDB, type SettingsRow, db as defaultDb } from './db'
import { migrateProductV1 } from './migrations'

export const BACKUP_FORMAT = 'baker-calc-backup'
/** 2 — цена продукта может быть null, единицы измерения, свои расходы изделия */
export const BACKUP_VERSION = 2

export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  products: Product[]
  recipes: Recipe[]
  settings: SettingsRow[]
}

export async function exportBackup(db: BakeryDB = defaultDb): Promise<Backup> {
  return db.transaction('r', db.products, db.recipes, db.settings, async () => ({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    products: await db.products.toArray(),
    recipes: await db.recipes.toArray(),
    settings: await db.settings.toArray(),
  }))
}

/** Полностью заменяет данные содержимым копии. */
export async function importBackup(data: unknown, db: BakeryDB = defaultDb): Promise<void> {
  const b = data as Partial<Backup>
  if (b?.format !== BACKUP_FORMAT || typeof b.version !== 'number') {
    throw new Error('Это не файл резервной копии калькулятора')
  }
  if (b.version > BACKUP_VERSION) {
    throw new Error('Копия сделана в более новой версии приложения — обновите приложение')
  }
  let products = b.products ?? []
  if (b.version < 2) products = products.map(migrateProductV1)
  await db.transaction('rw', db.products, db.recipes, db.settings, async () => {
    await Promise.all([db.products.clear(), db.recipes.clear(), db.settings.clear()])
    await db.products.bulkAdd(products)
    await db.recipes.bulkAdd(b.recipes ?? [])
    await db.settings.bulkAdd(b.settings ?? [])
  })
}

export async function downloadBackup() {
  const data = await exportBackup()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `pekarnya-${data.exportedAt.slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
  try {
    localStorage.setItem(LAST_BACKUP_KEY, data.exportedAt)
  } catch {
    // приватный режим — просто не запомним дату
  }
  window.dispatchEvent(new Event(BACKUP_SAVED_EVENT))
}

const LAST_BACKUP_KEY = 'baker-calc:last-backup'
/** Копию сохранили — меню и настройки обновляют напоминание */
export const BACKUP_SAVED_EVENT = 'baker-calc:backup-saved'
/** Через сколько дней без копии напоминать */
export const BACKUP_STALE_DAYS = 14

/** Когда последний раз сохраняли копию в файл на этом устройстве. */
export function getLastBackupDate(): Date | null {
  try {
    const v = localStorage.getItem(LAST_BACKUP_KEY)
    return v ? new Date(v) : null
  } catch {
    return null
  }
}

export async function readBackupFile(file: File) {
  await importBackup(JSON.parse(await file.text()))
}
