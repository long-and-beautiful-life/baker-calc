import { type Product, type Recipe, type Settings, type Unit, unitOf } from './types'

export interface ItemCalc {
  itemId: string
  /** Количество в единицах продукта (для этапа — его вес) */
  amount: number
  unit: Unit
  /** Вклад в вес замеса: штуки не весят, мл считаем ≈ граммами */
  grams: number
  cost: number
  /** Продукт удалён или ссылка на этап некорректна */
  missing: boolean
  /** У продукта не указана цена — посчитан как 0 ₽ */
  unpriced: boolean
}

export interface StageCalc {
  stageId: string
  grams: number
  cost: number
  items: ItemCalc[]
}

export interface RecipeCalc {
  stages: StageCalc[]
  itemsPerBatch: number
  /** Вес замеса = вес последнего этапа (предыдущие этапы входят в него целиком) */
  totalGrams: number
  productsCost: number
  laborCost: number
  fixedCost: number
  /** Расходы на замес взяты из настроек, а не заданы в изделии */
  fixedCostFromSettings: boolean
  /** Себестоимость замеса: продукты + труд + постоянные расходы */
  batchCost: number
  /** Наценка, действующая для изделия, % */
  markupPercent: number
  /** Наценка взята из настроек, а не задана в изделии */
  markupFromSettings: boolean
  markup: number
  /** Себестоимость одного изделия */
  unitCost: number
  /** Расчётная цена одного изделия (с наценкой) */
  unitPrice: number
  /** В рецепте есть удалённый продукт или битая ссылка на этап — себестоимость занижена */
  hasMissing: boolean
  /** Продукты рецепта без цены (каждый один раз) — себестоимость занижена */
  unpricedProducts: Product[]
  /** Ни одного продукта с количеством > 0 — считать нечего */
  isEmpty: boolean
}

/**
 * Считает рецепт. Все суммы — без промежуточного округления,
 * округление только при выводе (см. format.ts).
 *
 * Этап может включать результат только одного из ПРЕДЫДУЩИХ этапов.
 * Продукты, напрямую не попавшие в последний этап через цепочку, всё равно
 * учитываются в себестоимости — себестоимость = сумма по всем продуктам рецепта.
 */
export function calcRecipe(recipe: Recipe, products: Product[], settings: Settings): RecipeCalc {
  const byId = new Map(products.map((p) => [p.id, p]))
  const done = new Map<string, StageCalc>()
  const unpriced = new Map<string, Product>()
  let productsCost = 0
  let isEmpty = true

  const stages = recipe.stages.map((stage): StageCalc => {
    const items = stage.items.map((item): ItemCalc => {
      if (item.kind === 'product') {
        const p = byId.get(item.productId)
        const unit = p ? unitOf(p) : 'g'
        const priced = p != null && p.packPrice != null
        const cost = p && priced && p.packWeight > 0 ? (p.packPrice! / p.packWeight) * item.grams : 0
        if (p && !priced) unpriced.set(p.id, p)
        if (item.grams > 0) isEmpty = false
        productsCost += cost
        return {
          itemId: item.id,
          amount: item.grams,
          unit,
          grams: unit === 'pcs' ? 0 : item.grams,
          cost,
          missing: !p,
          unpriced: p != null && !priced,
        }
      }
      const prev = done.get(item.stageId)
      const grams = prev?.grams ?? 0
      return {
        itemId: item.id,
        amount: grams,
        unit: 'g',
        grams,
        cost: prev?.cost ?? 0,
        missing: !prev,
        unpriced: false,
      }
    })
    const calc: StageCalc = {
      stageId: stage.id,
      grams: sum(items.map((i) => i.grams)),
      cost: sum(items.map((i) => i.cost)),
      items,
    }
    done.set(stage.id, calc)
    return calc
  })

  const consumed = new Set(
    recipe.stages.flatMap((s) => s.items.flatMap((i) => (i.kind === 'stage' && done.has(i.stageId) ? [i.stageId] : []))),
  )

  const laborCost = (recipe.laborMinutes / 60) * settings.laborRatePerHour
  const fixedCostFromSettings = recipe.fixedCost == null
  const fixedCost = recipe.fixedCost ?? settings.fixedCostPerBatch
  const batchCost = productsCost + laborCost + fixedCost
  const markupFromSettings = recipe.markupPercent == null
  const markupPercent = recipe.markupPercent ?? settings.markupPercent
  const markup = batchCost * (markupPercent / 100)
  const n = recipe.itemsPerBatch

  return {
    stages,
    itemsPerBatch: n,
    // Замес — то, что никуда дальше не идёт: обычно последний этап, но тесто и начинка
    // могут быть независимыми — тогда это их сумма, в каком бы порядке они ни стояли
    totalGrams: sum(stages.filter((s) => !consumed.has(s.stageId)).map((s) => s.grams)),
    productsCost,
    laborCost,
    fixedCost,
    fixedCostFromSettings,
    batchCost,
    markupPercent,
    markupFromSettings,
    markup,
    unitCost: n > 0 ? batchCost / n : 0,
    unitPrice: n > 0 ? (batchCost + markup) / n : 0,
    hasMissing: stages.some((s) => s.items.some((i) => i.missing)),
    unpricedProducts: [...unpriced.values()],
    isEmpty,
  }
}

/** Расчёт неполный: часть продуктов посчитана как 0 ₽ */
export const isIncomplete = (c: RecipeCalc) => c.hasMissing || c.unpricedProducts.length > 0

/**
 * unset — оценивать нечего: цена не указана, рецепт пустой или 0 изделий с замеса.
 * Это не убыток и не «всё хорошо».
 */
export type PriceVerdictKind = 'good' | 'almost' | 'loss' | 'unset'

export interface PriceVerdict {
  kind: PriceVerdictKind
  /** Цена продажи минус расчётная цена (может быть < 0) */
  diff: number
  /** |diff| в % от расчётной цены */
  diffPercent: number
  /** Сколько остаётся с замеса сверх себестоимости */
  batchProfit: number
}

export function judgePrice(price: number, calc: RecipeCalc): PriceVerdict {
  const diff = price - calc.unitPrice
  const kind: PriceVerdictKind =
    price <= 0 || calc.isEmpty || calc.unitPrice <= 0
      ? 'unset'
      : price >= calc.unitPrice
        ? 'good'
        : price >= calc.unitCost
          ? 'almost'
          : 'loss'
  return {
    kind,
    diff,
    diffPercent: calc.unitPrice > 0 ? (Math.abs(diff) / calc.unitPrice) * 100 : 0,
    batchProfit: price * calc.itemsPerBatch - calc.batchCost,
  }
}

/**
 * Круглая цена не ниже расчётной: до 100 ₽ — шаг 5 ₽, дальше — 10 ₽.
 * 187,15 → 190; 42,30 → 45.
 */
export function suggestPrice(unitPrice: number): number {
  if (unitPrice <= 0) return 0
  const step = unitPrice < 100 ? 5 : 10
  // toPrecision убирает хвосты двоичной арифметики (180.00000001 → 180)
  return Math.ceil(Number((unitPrice / step).toPrecision(12))) * step
}

/** Цена за кг / л / шт — то, что удобно сравнивать между магазинами. */
export function pricePerUnit(p: Product): { value: number; per: string } | null {
  if (p.packPrice == null || p.packWeight <= 0) return null
  const unit = unitOf(p)
  if (unit === 'pcs') return { value: p.packPrice / p.packWeight, per: 'шт' }
  return { value: (p.packPrice / p.packWeight) * 1000, per: unit === 'ml' ? 'л' : 'кг' }
}

function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0)
}
