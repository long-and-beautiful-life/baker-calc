import { describe, expect, it } from 'vitest'
import { demoProducts, demoRecipe, demoSettings } from './fixtures'
import { costChanges, recipesUsingProduct } from './usage'

const other = { ...demoRecipe, id: 'r-other', name: 'Без соли', stages: [] }

describe('recipesUsingProduct', () => {
  it('находит изделия с продуктом', () => {
    expect(recipesUsingProduct([demoRecipe, other], 'p-salt').map((r) => r.id)).toEqual(['r-rye-wheat'])
    expect(recipesUsingProduct([demoRecipe, other], 'nope')).toEqual([])
  })
})

describe('costChanges', () => {
  const wheat = demoProducts.find((p) => p.id === 'p-wheat')!

  it('без правок себестоимость не меняется', () => {
    const [c] = costChanges([demoRecipe, other], demoProducts, demoSettings, wheat)
    expect(c.after).toBeCloseTo(c.before)
    expect(c.perItem).toBe(true)
  })

  it('дороже продукт — дороже изделие', () => {
    const products = demoProducts.map((p) => (p.id === wheat.id ? { ...p, packPrice: 140 } : p))
    const changes = costChanges([demoRecipe, other], products, demoSettings, wheat)
    expect(changes).toHaveLength(1)
    expect(changes[0].after).toBeGreaterThan(changes[0].before)
  })
})
