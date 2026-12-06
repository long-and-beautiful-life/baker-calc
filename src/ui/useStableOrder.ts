import { useState } from 'react'

/**
 * Держит порядок элементов неизменным, пока страница открыта:
 * первый раз — как пришло (по алфавиту), новые — в конец, удалённые — выпадают.
 * Иначе при переименовании строка уезжает из-под пальца, а новый продукт
 * появляется где-то в середине списка.
 */
export function useStableOrder<T extends { id: string }>(items: T[] | undefined): T[] | undefined {
  const [order, setOrder] = useState<string[]>([])

  if (!items) return undefined

  const byId = new Map(items.map((i) => [i.id, i]))
  const kept = order.filter((id) => byId.has(id))
  const known = new Set(kept)
  const next = [...kept, ...items.filter((i) => !known.has(i.id)).map((i) => i.id)]

  if (next.length !== order.length || next.some((id, i) => id !== order[i])) {
    // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
    setOrder(next)
  }
  return next.map((id) => byId.get(id)!)
}
