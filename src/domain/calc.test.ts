import { describe, expect, it } from 'vitest'
import { calcRecipe, isIncomplete, judgePrice, pricePerUnit, suggestPrice } from './calc'
import { demoProducts, demoRecipe, demoSettings } from './fixtures'
import * as f from './format'

// Форматтеры используют неразрывные пробелы — для читаемости тестов приводим к обычным
const plain = (s: string) => s.replace(/\s/g, ' ')
const formatRub = (n: number) => plain(f.formatRub(n))
const formatGrams = (n: number) => plain(f.formatGrams(n))
const formatRubShort = (n: number) => plain(f.formatRubShort(n))

const r = calcRecipe(demoRecipe, demoProducts, demoSettings)

describe('calcRecipe — цифры из прототипа', () => {
  it('считает этапы, включая перенос опары в тесто', () => {
    expect(r.stages.map((s) => [s.grams, formatRub(s.cost)])).toEqual([
      [665, '23,28 ₽'],
      [1574, '61,92 ₽'],
    ])
    expect(r.stages[0].items.map((i) => formatRub(i.cost))).toEqual(['3,33 ₽', '0 ₽', '19,95 ₽'])
    expect(r.stages[1].items[0]).toMatchObject({ grams: 665 })
  })

  it('считает итог замеса и цену изделия', () => {
    expect(formatGrams(r.totalGrams)).toBe('1 574 г')
    expect(formatRub(r.productsCost)).toBe('61,92 ₽')
    expect(formatRub(r.laborCost)).toBe('200 ₽')
    expect(formatRub(r.fixedCost)).toBe('50 ₽')
    expect(formatRub(r.batchCost)).toBe('311,92 ₽')
    expect(formatRub(r.markup)).toBe('62,38 ₽')
    expect(formatRub(r.unitCost)).toBe('155,96 ₽')
    expect(formatRub(r.unitPrice)).toBe('187,15 ₽')
  })

  it('не падает на удалённом продукте и ссылке на последующий этап', () => {
    const broken = {
      ...demoRecipe,
      stages: [
        { id: 'a', name: 'A', items: [{ id: 'x', kind: 'stage' as const, stageId: 'b' }] },
        { id: 'b', name: 'B', items: [{ id: 'y', kind: 'product' as const, productId: 'nope', grams: 10 }] },
      ],
    }
    const res = calcRecipe(broken, demoProducts, demoSettings)
    expect(res.stages[0].items[0]).toMatchObject({ grams: 0, cost: 0, missing: true })
    expect(res.stages[1].items[0]).toMatchObject({ grams: 10, cost: 0, missing: true })
  })

  it('замес — сумма этапов, которые никуда дальше не идут (тесто + начинка)', () => {
    const withFilling = {
      ...demoRecipe,
      stages: [
        { id: 'f', name: 'Начинка', items: [{ id: 'z', kind: 'product' as const, productId: 'p-salt', grams: 100 }] },
        ...demoRecipe.stages,
      ],
    }
    expect(calcRecipe(withFilling, demoProducts, demoSettings).totalGrams).toBe(1574 + 100)
  })

  it('при 0 изделий не делит на ноль', () => {
    const res = calcRecipe({ ...demoRecipe, itemsPerBatch: 0 }, demoProducts, demoSettings)
    expect(res.unitCost).toBe(0)
    expect(res.unitPrice).toBe(0)
  })
})

describe('judgePrice', () => {
  it('250 ₽ — хорошая цена, остаётся 188,09 ₽ с замеса (точно: 500 − 311,915)', () => {
    const v = judgePrice(250, r)
    expect(v.kind).toBe('good')
    expect(formatRub(v.diff)).toBe('62,85 ₽')
    expect(formatRub(v.batchProfit)).toBe('188,09 ₽')
  })

  it('между себестоимостью и расчётной ценой — почти', () => {
    expect(judgePrice(170, r).kind).toBe('almost')
  })

  it('ниже себестоимости — убыток', () => {
    expect(judgePrice(100, r).kind).toBe('loss')
  })
})

describe('judgePrice — цена не указана', () => {
  it('цена 0 — не «убыток», а «укажите цену»', () => {
    expect(judgePrice(0, r).kind).toBe('unset')
  })
})

describe('calcRecipe — удалённые продукты', () => {
  it('отмечает рецепт, где есть удалённый продукт', () => {
    expect(r.hasMissing).toBe(false)
    const res = calcRecipe(demoRecipe, demoProducts.filter((p) => p.id !== 'p-salt'), demoSettings)
    expect(res.hasMissing).toBe(true)
  })
})

describe('calcRecipe — продукт без цены', () => {
  const products = demoProducts.map((p) => (p.id === 'p-salt' ? { ...p, packPrice: null } : p))
  const res = calcRecipe(demoRecipe, products, demoSettings)

  it('считается как 0 ₽, но помечен и не путается с бесплатной водой', () => {
    const salt = res.stages[1].items.find((i) => i.itemId === 'i8')!
    const water = res.stages[1].items.find((i) => i.itemId === 'i5')!
    expect(salt).toMatchObject({ cost: 0, unpriced: true })
    expect(water).toMatchObject({ cost: 0, unpriced: false })
    expect(res.unpricedProducts.map((p) => p.id)).toEqual(['p-salt'])
    expect(isIncomplete(res)).toBe(true)
    expect(isIncomplete(r)).toBe(false)
  })
})

describe('calcRecipe — штуки и миллилитры', () => {
  const products = [
    ...demoProducts,
    { id: 'p-egg', name: 'Яйцо', packPrice: 120, packWeight: 10, unit: 'pcs' as const },
    { id: 'p-milk', name: 'Молоко', packPrice: 90, packWeight: 900, unit: 'ml' as const },
  ]
  const recipe = {
    ...demoRecipe,
    stages: [
      {
        id: 's',
        name: 'Тесто',
        items: [
          { id: 'a', kind: 'product' as const, productId: 'p-egg', grams: 2 },
          { id: 'b', kind: 'product' as const, productId: 'p-milk', grams: 300 },
        ],
      },
    ],
  }
  const res = calcRecipe(recipe, products, demoSettings)

  it('штуки стоят по цене за штуку и не прибавляются к весу замеса', () => {
    expect(res.stages[0].items[0]).toMatchObject({ amount: 2, unit: 'pcs', grams: 0, cost: 24 })
    expect(res.stages[0].items[1]).toMatchObject({ amount: 300, unit: 'ml', grams: 300, cost: 30 })
    expect(res.totalGrams).toBe(300)
  })
})

describe('calcRecipe — свои расходы на замес', () => {
  it('перекрывают настройки, null — берутся из настроек', () => {
    const own = calcRecipe({ ...demoRecipe, fixedCost: 120 }, demoProducts, demoSettings)
    expect(own).toMatchObject({ fixedCost: 120, fixedCostFromSettings: false })
    const zero = calcRecipe({ ...demoRecipe, fixedCost: 0 }, demoProducts, demoSettings)
    expect(zero.fixedCost).toBe(0)
    expect(r).toMatchObject({ fixedCost: 50, fixedCostFromSettings: true })
  })
})

describe('calcRecipe — своя наценка изделия', () => {
  it('перекрывает настройки, null — берётся из настроек', () => {
    const own = calcRecipe({ ...demoRecipe, markupPercent: 50 }, demoProducts, demoSettings)
    expect(own).toMatchObject({ markupPercent: 50, markupFromSettings: false })
    expect(formatRub(own.markup)).toBe('155,96 ₽')
    expect(formatRub(own.unitPrice)).toBe('233,94 ₽')
    const zero = calcRecipe({ ...demoRecipe, markupPercent: 0 }, demoProducts, demoSettings)
    expect(zero.unitPrice).toBe(zero.unitCost)
    const reset = calcRecipe({ ...demoRecipe, markupPercent: null }, demoProducts, demoSettings)
    expect(reset).toMatchObject({ markupPercent: 20, markupFromSettings: true })
    expect(r).toMatchObject({ markupPercent: 20, markupFromSettings: true })
  })
})

describe('judgePrice — нечего оценивать', () => {
  it('пустой рецепт — не «покрывает всё», даже если цена указана', () => {
    const empty = calcRecipe({ ...demoRecipe, stages: [{ id: 's', name: 'Тесто', items: [] }] }, demoProducts, demoSettings)
    expect(empty.isEmpty).toBe(true)
    expect(judgePrice(60, empty).kind).toBe('unset')
  })

  it('0 изделий с замеса (поле стёрли) — не «покрывает всё»', () => {
    const none = calcRecipe({ ...demoRecipe, itemsPerBatch: 0 }, demoProducts, demoSettings)
    expect(judgePrice(250, none).kind).toBe('unset')
  })
})

describe('pricePerUnit', () => {
  it('за кг, за л, за шт; без цены — нет', () => {
    expect(pricePerUnit({ id: 'a', name: 'a', packPrice: 70, packWeight: 500 })).toEqual({ value: 140, per: 'кг' })
    expect(pricePerUnit({ id: 'a', name: 'a', packPrice: 90, packWeight: 900, unit: 'ml' })).toEqual({ value: 100, per: 'л' })
    expect(pricePerUnit({ id: 'a', name: 'a', packPrice: 120, packWeight: 10, unit: 'pcs' })).toEqual({ value: 12, per: 'шт' })
    expect(pricePerUnit({ id: 'a', name: 'a', packPrice: null, packWeight: 10 })).toBeNull()
  })
})

describe('suggestPrice — круглая цена не ниже расчётной', () => {
  it.each([
    [187.15, 190],
    [180, 180],
    [42.3, 45],
    [0, 0],
    [1234.5, 1240],
  ])('%s → %s', (unitPrice, expected) => {
    expect(suggestPrice(unitPrice)).toBe(expected)
  })
})

describe('format', () => {
  it('целые рубли — без «,00», копейки — как есть', () => {
    expect(formatRub(250)).toBe('250 ₽')
    expect(formatRub(155.96)).toBe('155,96 ₽')
    expect(formatRub(-3.5)).toBe('−3,50 ₽')
  })

  it('экранный формат: от 100 ₽ — без копеек, меньше — с копейками', () => {
    const money = (n: number) => plain(f.formatMoney(n))
    expect(money(311.92)).toBe('312 ₽')
    expect(money(187.15)).toBe('187 ₽')
    expect(money(99.996)).toBe('100 ₽')
    expect(money(61.92)).toBe('61,92 ₽')
    expect(money(-11.91)).toBe('−11,91 ₽')
  })

  it('пустое поле — это «пусто», а не 0', () => {
    expect(f.parseNumberOrNull('')).toBeNull()
    expect(f.parseNumberOrNull('abc')).toBeNull()
    expect(f.parseNumberOrNull('0')).toBe(0)
    expect(f.parseNumberOrNull('1 234,5')).toBe(1234.5)
    expect(f.parseNumberOrNull('12,')).toBe(12)
  })

  it('короткий формат — до рубля', () => {
    expect(formatRubShort(155.96)).toBe('156 ₽')
    expect(formatRubShort(1234.4)).toBe('1 234 ₽')
  })
})
