import { useSyncExternalStore } from 'react'

/**
 * Отмена удалений: «Строка удалена · Вернуть».
 * Вместо confirm() перед удалением — удаляем сразу и даём вернуть.
 *
 * Стопка, а не одна запись: удалили две строки подряд — можно вернуть обе,
 * по очереди. Тост показывает последнее удаление и сколько ещё можно вернуть.
 * Стопка живёт TIMEOUT_MS с последнего действия с ней.
 */
export interface UndoEntry {
  id: number
  message: string
  undo: () => Promise<unknown> | unknown
}

export interface UndoState {
  top: UndoEntry
  /** Сколько ещё удалений под верхним */
  more: number
}

const TIMEOUT_MS = 10_000
const MAX = 10

let stack: UndoEntry[] = []
let state: UndoState | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let seq = 0
const listeners = new Set<() => void>()

function update(next: UndoEntry[]) {
  stack = next.slice(-MAX)
  state = stack.length ? { top: stack.at(-1)!, more: stack.length - 1 } : null
  clearTimeout(timer)
  if (stack.length) timer = setTimeout(() => update([]), TIMEOUT_MS)
  for (const l of listeners) l()
}

export function showUndo(message: string, undo: UndoEntry['undo']) {
  update([...stack, { id: ++seq, message, undo }])
}

export function dismissUndo() {
  update([])
}

/** Отменяет последнее удаление; следующее остаётся в тосте. */
export async function runUndo() {
  const entry = stack.at(-1)
  update(stack.slice(0, -1))
  await entry?.undo()
}

export function useUndo(): UndoState | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}
