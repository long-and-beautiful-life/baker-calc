const rub = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const rubWhole = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const int = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const kg = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 })
const NBSP = ' '

/** Округление до копеек без артефактов двоичной арифметики (155.9575 → 155.96). */
export function roundMoney(n: number): number {
  return Math.round(Number((n * 100).toPrecision(12))) / 100
}

/** 155,96 ₽; целые суммы — без «,00»: 250 ₽, 0 ₽ */
export function formatRub(n: number): string {
  const v = roundMoney(n)
  const sign = v < 0 ? '−' : ''
  const abs = Math.abs(v)
  const digits = Number.isInteger(abs) ? rubWhole.format(abs) : rub.format(abs)
  return `${sign}${digits}${NBSP}₽`
}

/** До рубля — для сводок, где копейки только шумят: 156 ₽ */
export function formatRubShort(n: number): string {
  const v = Math.round(n)
  const sign = v < 0 ? '−' : ''
  return `${sign}${rubWhole.format(Math.abs(v))}${NBSP}₽`
}

/**
 * Для экрана: от 100 ₽ — до рубля (311,92 → 312 ₽), меньше — с копейками (3,33 ₽):
 * у дорогого копейки — ложная точность, у дешёвого (печенье за 7,40) — смысл.
 */
export function formatMoney(n: number): string {
  return Math.abs(n) >= 99.995 ? formatRubShort(n) : formatRub(n)
}

export function formatGrams(g: number): string {
  return `${formatInt(g)}${NBSP}г`
}

export function formatInt(n: number): string {
  return int.format(n)
}

export function formatKg(g: number): string {
  return `${kg.format(g / 1000)}${NBSP}кг`
}

export function formatPercent(n: number): string {
  return `${kg.format(n)}${NBSP}%`
}

/** Разбор числа из поля ввода: допускает пробелы и запятую. Пусто/мусор → null (а не 0). */
export function parseNumberOrNull(s: string): number | null {
  const v = Number.parseFloat(s.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(v) && v >= 0 ? v : null
}
