import { useEffect, useRef, useState } from 'react'
import { downloadBackup, readBackupFile } from '../../db/backup'
import {
  getStorageStatus,
  isStandalone,
  requestPersistentStorage,
  type StorageStatus,
} from '../../db/persistence'
import { updateSettings, useSettings } from '../../db/repo'
import { NumberInput } from '../../ui/NumberInput'
import { useBackupStatus } from '../../ui/useBackupStatus'
import './settings.css'

const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })

type ImportState =
  | { step: 'idle' }
  | { step: 'confirm'; file: File }
  | { step: 'done'; ok: boolean; message: string }

export function SettingsPage() {
  const settings = useSettings()
  const [storage, setStorage] = useState<StorageStatus>()
  const { lastBackup, stale: backupStale } = useBackupStatus()
  const [imp, setImp] = useState<ImportState>({ step: 'idle' })
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void getStorageStatus().then(setStorage)
  }, [])

  if (!settings) return null

  const onSave = () => downloadBackup()

  const onImport = async (file: File) => {
    try {
      await readBackupFile(file)
      setImp({ step: 'done', ok: true, message: 'Данные восстановлены из файла.' })
    } catch (e) {
      setImp({ step: 'done', ok: false, message: e instanceof Error ? e.message : String(e) })
    }
  }

  return (
    <div className="page">
      <h1 className="page__title">Настройки</h1>

      <div className="settings-layout">
        <div className="settings-col">
          <h2 className="settings__h2">Расчёт</h2>
          <section className="card settings">
            <div className="field">
              <label htmlFor="s-rate">Стоимость часа вашей работы, ₽</label>
              <NumberInput
                id="s-rate"
                decimal
                value={settings.laborRatePerHour}
                onValue={(n) => updateSettings({ laborRatePerHour: n })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-fixed">Расходы на замес, ₽</label>
              <NumberInput
                id="s-fixed"
                decimal
                aria-describedby="s-fixed-hint"
                value={settings.fixedCostPerBatch}
                onValue={(n) => updateSettings({ fixedCostPerBatch: n })}
              />
              <span id="s-fixed-hint" className="field__hint">
                Электричество, газ, упаковка. В изделии можно указать свои
              </span>
            </div>
            <div className="field">
              <label htmlFor="s-markup">Наценка, %</label>
              <NumberInput
                id="s-markup"
                decimal
                aria-describedby="s-markup-hint"
                value={settings.markupPercent}
                onValue={(n) => updateSettings({ markupPercent: n })}
              />
              <span id="s-markup-hint" className="field__hint">
                Ваша прибыль сверх себестоимости
              </span>
            </div>
          </section>
        </div>

        <div className="settings-col">
          <h2 className="settings__h2">Резервная копия</h2>
          <section className="card settings settings--data">
            <p className={backupStale ? 'backup-status backup-status--stale' : 'backup-status'}>
              {lastBackup
                ? `Последняя копия — ${dateFmt.format(lastBackup)}`
                : 'Копию на этом устройстве ещё не сохраняли'}
            </p>
            <p className="muted">
              Рецепты и цены хранятся только на этом устройстве.{' '}
              {storage?.persisted
                ? 'Сохраняйте копию в файл, чтобы не потерять их при смене телефона.'
                : 'Браузер может их удалить при нехватке места — сохраняйте копию в файл или запретите удаление кнопкой ниже.'}
              {!isStandalone() && ' Установите приложение на главный экран — так данные хранятся надёжнее.'}
            </p>

            {imp.step === 'confirm' && (
              <div className="settings__confirm" role="alert">
                <p>
                  Заменить <b>все</b> текущие продукты, изделия и настройки содержимым файла «{imp.file.name}»?
                </p>
                <div className="settings__actions">
                  <button type="button" className="btn btn-danger" onClick={() => void onImport(imp.file)}>
                    Заменить
                  </button>
                  <button type="button" className="btn" onClick={() => setImp({ step: 'idle' })}>
                    Отмена
                  </button>
                </div>
              </div>
            )}
            {imp.step === 'done' && (
              <p className={imp.ok ? 'settings__result' : 'settings__result settings__result--error'} role="status">
                {imp.message}
              </p>
            )}

            <div className="settings__actions">
              <button type="button" className="btn btn-primary" onClick={() => void onSave()}>
                Сохранить копию в файл
              </button>
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                Восстановить из файла
              </button>
              {storage?.supported && !storage.persisted && (
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    await requestPersistentStorage()
                    setStorage(await getStorageStatus())
                  }}
                >
                  Запретить браузеру удалять данные
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setImp({ step: 'confirm', file })
                  e.target.value = ''
                }}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
