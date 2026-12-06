import { describe, expect, it } from 'vitest'
import { demoRecipe } from './fixtures'
import { canMoveStage, forgottenInto } from './stages'
import type { Recipe } from './types'

const [sponge, dough] = demoRecipe.stages
const withoutRef: Recipe = {
  ...demoRecipe,
  stages: [sponge, { ...dough, items: dough.items.filter((i) => i.kind !== 'stage') }],
}

describe('этап, который забыли добавить дальше', () => {
  it('опара в тесте — всё в порядке', () => {
    expect(forgottenInto(demoRecipe, 0)).toBeUndefined()
  })

  it('опара никуда не входит — предлагаем добавить в следующий этап', () => {
    expect(forgottenInto(withoutRef, 0)?.id).toBe('s-dough')
  })

  it('последний этап и отдельная часть — не ошибка', () => {
    expect(forgottenInto(withoutRef, 1)).toBeUndefined()
    const standalone = { ...withoutRef, stages: [{ ...sponge, standalone: true }, withoutRef.stages[1]] }
    expect(forgottenInto(standalone, 0)).toBeUndefined()
  })
})

describe('порядок этапов', () => {
  it('тесто нельзя поставить выше опары, на которой оно замешано', () => {
    expect(canMoveStage(demoRecipe, 1, -1).ok).toBe(false)
    expect(canMoveStage(withoutRef, 1, -1).ok).toBe(true)
  })
})
