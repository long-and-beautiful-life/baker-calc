import type { Recipe, Stage } from './types'

/**
 * Правила связей между этапами.
 *
 * Результат этапа идёт дальше только целиком и только в один этап: иначе одна
 * опара попала бы в два теста и вес замеса посчитался бы дважды. Ссылаться можно
 * только на этап выше — расчёт идёт сверху вниз.
 */

/** Этап `stage` берёт в себя результат этапа `otherId` */
export const usesStage = (stage: Stage, otherId: string) =>
  stage.items.some((i) => i.kind === 'stage' && i.stageId === otherId)

/** Этап, который забирает результат `stageId`, — или undefined, если результат никуда не идёт */
export const consumerOf = (recipe: Recipe, stageId: string): Stage | undefined =>
  recipe.stages.find((s) => usesStage(s, stageId))

/** Есть ли в этапе этот продукт (одинаковых строк в этапе не бывает — граммы складываются в одну) */
export const hasProduct = (stage: Stage, productId: string) =>
  stage.items.some((i) => i.kind === 'product' && i.productId === productId)

/**
 * Этап, чей результат, похоже, забыли добавить дальше: он не последний, не пустой,
 * никуда не входит и не отмечен как отдельная часть. Возвращает этап, куда его
 * естественно добавить (следующий), — или undefined, если всё в порядке.
 */
export function forgottenInto(recipe: Recipe, index: number): Stage | undefined {
  const stage = recipe.stages[index]
  const next = recipe.stages[index + 1]
  if (!stage || !next || stage.standalone || stage.items.length === 0) return undefined
  if (consumerOf(recipe, stage.id)) return undefined
  return next
}

export type MoveCheck = { ok: true } | { ok: false; reason: string }

/**
 * Можно ли поменять этап местами с соседом (dir: -1 — выше, 1 — ниже).
 * Нельзя, только когда нижний из двух берёт результат верхнего:
 * ссылки на этапы ещё выше от перестановки соседей не ломаются.
 */
export function canMoveStage(recipe: Recipe, index: number, dir: -1 | 1): MoveCheck {
  const upper = recipe.stages[dir === -1 ? index - 1 : index]
  const lower = recipe.stages[dir === -1 ? index : index + 1]
  if (!upper || !lower) return { ok: false, reason: '' }
  if (usesStage(lower, upper.id)) {
    return { ok: false, reason: `В «${name(lower)}» входит «${name(upper)}», поэтому «${name(upper)}» идёт раньше` }
  }
  return { ok: true }
}

const name = (s: Stage) => s.name.trim() || 'Без названия'
