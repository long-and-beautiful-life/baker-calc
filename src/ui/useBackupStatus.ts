import { useSyncExternalStore } from 'react'
import { BACKUP_SAVED_EVENT, BACKUP_STALE_DAYS, getLastBackupDate } from '../db/backup'

export interface BackupStatus {
  lastBackup: Date | null
  /** Копии нет или она старше BACKUP_STALE_DAYS — пора напомнить */
  stale: boolean
}

let cached: { key: string; value: BackupStatus } | undefined

function read(): BackupStatus {
  const lastBackup = getLastBackupDate()
  const key = lastBackup?.toISOString() ?? ''
  if (cached?.key === key) return cached.value
  const days = lastBackup ? (Date.now() - lastBackup.getTime()) / 86_400_000 : Infinity
  cached = { key, value: { lastBackup, stale: days > BACKUP_STALE_DAYS } }
  return cached.value
}

/** Дата последней копии; обновляется сразу после сохранения (и в других вкладках). */
export function useBackupStatus(): BackupStatus {
  return useSyncExternalStore((onChange) => {
    window.addEventListener(BACKUP_SAVED_EVENT, onChange)
    window.addEventListener('storage', onChange)
    return () => {
      window.removeEventListener(BACKUP_SAVED_EVENT, onChange)
      window.removeEventListener('storage', onChange)
    }
  }, read)
}
