/**
 * Хранилище браузера по умолчанию «best-effort»: при нехватке места браузер
 * может его очистить, а Safari удаляет данные сайта после 7 дней без посещений.
 *
 * Что повышает надёжность:
 *  1. navigator.storage.persist() — просим «постоянное» хранилище.
 *     Chrome/Edge выдают его установленным PWA автоматически, Firefox спрашивает пользователя.
 *  2. Установка на главный экран (iOS/iPadOS): установленное PWA не попадает
 *     под 7-дневное правило Safari.
 *  3. Резервная копия в файл (backup.ts) — единственная настоящая гарантия.
 */
export interface StorageStatus {
  supported: boolean
  persisted: boolean
  usageBytes?: number
  quotaBytes?: number
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  try {
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export async function getStorageStatus(): Promise<StorageStatus> {
  if (!navigator.storage?.persisted) return { supported: false, persisted: false }
  const [persisted, est] = await Promise.all([
    navigator.storage.persisted(),
    navigator.storage.estimate?.() ?? Promise.resolve(undefined),
  ])
  return { supported: true, persisted, usageBytes: est?.usage, quotaBytes: est?.quota }
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  // iOS Safari
  (navigator as Navigator & { standalone?: boolean }).standalone === true
