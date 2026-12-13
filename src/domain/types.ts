/** В чём меряется продукт: граммы, миллилитры (≈ граммы для веса замеса) или штуки (яйца, коробки). */
export type Unit = 'g' | 'ml' | 'pcs'

/** Продукт (сырьё). Цена указывается за упаковку, чтобы её было легко переписать с чека. */
export interface Product {
  id: string
  name: string
  /** Цена упаковки, ₽. null — ещё не указана (не путать с бесплатной водой: 0) */
  packPrice: number | null
  /** Сколько в упаковке — в единицах `unit` */
  packWeight: number
  /** Нет поля — граммы (данные до версии 2) */
  unit?: Unit
  /** «Название в составе» на этикетке. Нет/пусто — берётся `name` */
  labelName?: string
  /** «Не указывать в составе» (например, вода или соль, если так принято) */
  hideInLabel?: boolean
}

/**
 * Строка этапа: либо продукт, либо целиком результат предыдущего этапа.
 * `grams` — количество в единицах продукта (г, мл или шт); имя поля осталось с версии 1.
 */
export type StageItem =
  | { id: string; kind: 'product'; productId: string; grams: number }
  | { id: string; kind: 'stage'; stageId: string }

/** Этап рецепта (опара, тесто, начинка…). */
export interface Stage {
  id: string
  name: string
  items: StageItem[]
  /** Отдельная часть изделия (начинка, посыпка): результат никуда не входит — и это не ошибка */
  standalone?: boolean
}

/** Изделие: рецепт + параметры замеса + цена продажи. */
export interface Recipe {
  id: string
  name: string
  stages: Stage[]
  /** Изделий с одного замеса, шт */
  itemsPerBatch: number
  /** Время работы на замес, мин */
  laborMinutes: number
  /** Свои расходы на замес, ₽. null/нет — берутся из настроек */
  fixedCost?: number | null
  /** Своя наценка, %. null/нет — берётся из настроек */
  markupPercent?: number | null
  /** Цена продажи за 1 изделие, ₽ */
  salePrice: number
  /** Ручные правки этикетки. Нет поля (или части) — название и состав собираются сами */
  label?: { name?: string; ingredients?: string }
  createdAt: number
  updatedAt: number
}

/** Глобальные настройки расчёта. */
export interface Settings {
  /** Стоимость часа работы, ₽ */
  laborRatePerHour: number
  /** Постоянные расходы на замес по умолчанию (электричество, упаковка…), ₽ */
  fixedCostPerBatch: number
  /** Наценка, % */
  markupPercent: number
}

export const DEFAULT_SETTINGS: Settings = {
  laborRatePerHour: 300,
  fixedCostPerBatch: 50,
  markupPercent: 20,
}

export const unitOf = (p: Pick<Product, 'unit'>): Unit => p.unit ?? 'g'

/** Короткая подпись единицы: «г», «мл», «шт» */
export const UNIT_LABEL: Record<Unit, string> = { g: 'г', ml: 'мл', pcs: 'шт' }
