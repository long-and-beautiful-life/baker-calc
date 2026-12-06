import { afterEach, describe, expect, it, vi } from 'vitest'
import { dismissUndo, runUndo, showUndo, useUndo } from './undo'

// useUndo — обёртка над useSyncExternalStore; без React просто читаем текущее состояние
let last: ReturnType<typeof useUndo> = null
vi.mock('react', () => ({
  useSyncExternalStore: (_sub: unknown, get: () => unknown) => get(),
}))
const readUndo = useUndo
const read = () => (last = readUndo())

afterEach(() => {
  dismissUndo()
  vi.useRealTimers()
})

describe('undo — стопка удалений', () => {
  it('две удалённые подряд строки можно вернуть обе, последнюю — первой', async () => {
    const restored: string[] = []
    showUndo('А убрано', () => restored.push('А'))
    showUndo('Б убрано', () => restored.push('Б'))
    expect(read()).toMatchObject({ top: { message: 'Б убрано' }, more: 1 })

    await runUndo()
    expect(read()).toMatchObject({ top: { message: 'А убрано' }, more: 0 })
    await runUndo()
    expect(read()).toBeNull()
    expect(restored).toEqual(['Б', 'А'])
  })

  it('исчезает через 10 секунд после последнего действия', () => {
    vi.useFakeTimers()
    showUndo('А убрано', () => {})
    vi.advanceTimersByTime(9_000)
    showUndo('Б убрано', () => {})
    vi.advanceTimersByTime(9_000)
    expect(read()?.more).toBe(1)
    vi.advanceTimersByTime(1_000)
    expect(read()).toBeNull()
    expect(last).toBeNull()
  })
})
