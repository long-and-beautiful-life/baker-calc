import { IconClose } from '../ui/icons'
import { dismissUndo, runUndo, useUndo } from '../ui/undo'

export function UndoToast() {
  const state = useUndo()
  if (!state) return null
  const { top, more } = state

  return (
    <div className="toast toast--undo" role="status" key={top.id}>
      <span className="toast__text">
        {top.message}
        {more > 0 && <span className="toast__more">вернуть можно ещё {more}</span>}
      </span>
      <button type="button" className="toast__action" onClick={() => void runUndo()}>
        Вернуть
      </button>
      <button type="button" className="toast__close" aria-label="Скрыть" onClick={dismissUndo}>
        <IconClose />
      </button>
    </div>
  )
}
