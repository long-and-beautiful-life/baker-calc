import { useEffect, useRef } from 'react'

/**
 * Подтверждение необратимого действия — нативный модальный <dialog>:
 * фокус внутри, Escape и клик по фону — отмена.
 */
export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  text?: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="confirm"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      onClick={(e) => {
        // клик по затемнённому фону (сам <dialog>, а не его содержимое)
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div className="confirm__body">
        <h2 className="confirm__title">{title}</h2>
        {text && <p className="confirm__text">{text}</p>}
        <div className="confirm__actions">
          {/* autoFocus на отмене: случайный Enter ничего не удалит */}
          <button type="button" className="btn" autoFocus onClick={onCancel}>
            Отмена
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}
