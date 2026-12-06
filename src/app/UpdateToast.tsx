import { useRegisterSW } from 'virtual:pwa-register/react'

/** Показывает «Доступна новая версия» и «Готово к работе офлайн». */
export function UpdateToast() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW()

  if (needRefresh) {
    return (
      <div className="toast" role="status">
        <span className="toast__text">Доступна новая версия</span>
        <button type="button" className="btn btn-primary" onClick={() => updateServiceWorker()}>
          Обновить
        </button>
        <button type="button" className="btn" onClick={() => setNeedRefresh(false)}>
          Позже
        </button>
      </div>
    )
  }

  if (offlineReady) {
    return (
      <div className="toast" role="status">
        <span className="toast__text">Приложение работает без интернета</span>
        <button type="button" className="btn" onClick={() => setOfflineReady(false)}>
          Ок
        </button>
      </div>
    )
  }

  return null
}
