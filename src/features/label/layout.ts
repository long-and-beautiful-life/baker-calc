// Раскладка этикетки 50×30 мм: подбор кегля и перенос строк. Чистые функции, без DOM —
// вся геометрия здесь, отрисовка (render.ts) только рисует по готовым числам.

/** Холст этикетки: 50×30 мм при 300 dpi, поля 2 мм */
export const LABEL = { wPx: 591, hPx: 354, wMm: 50, hMm: 30, marginPx: 24 } as const

/** Ширина текста в px для заданного кегля и насыщенности */
export type Measure = (text: string, fontPx: number, weight: 500 | 800) => number

export interface LabelLayout {
  name: { fontPx: number; lines: string[] }
  /** Верх шапки (логотип + название); по умолчанию — верхнее поле, без даты шапка может сдвинуться вниз */
  headerY: number
  /** y — верх первой строки состава */
  ingredients: { fontPx: number; lines: string[]; y: number } | null
  date: string | null
  overflow: boolean
}

const M = LABEL.marginPx

/** Логотип: слева вверху, ширина 150, высота по пропорции viewBox 910×525 */
export const LOGO = { x: M, y: M, w: 150, h: Math.round((150 * 525) / 910) } as const

/** Название: справа от логотипа до правого поля, 58 → 38 px, не больше 2 строк */
export const NAME = { x: M + LOGO.w + 16, maxPx: 58, minPx: 38, step: 2, maxLines: 2, lineHeight: 1.1 } as const
const NAME_W = LABEL.wPx - M - NAME.x

/** Состав: на всю ширину между полями, 38 → 27 px шагом 1 */
export const INGREDIENTS = { x: M, gapTop: 14, maxPx: 38, minPx: 27, lineHeight: 1.15 } as const
const INGR_W = LABEL.wPx - 2 * M

/** Дата: внизу слева, 29 px; над ней отступ 10 */
export const DATE = { x: M, px: 29, gapTop: 10 } as const

/** Высота блока из n строк: межстрочный между строками, последняя — ровно кегль */
const blockH = (n: number, px: number, lh: number) => (n > 0 ? (n - 1) * px * lh + px : 0)

/** Разбивает слово шире строки на куски по символам */
function splitWord(word: string, maxW: number, fontPx: number, weight: 500 | 800, measure: Measure): string[] {
  const parts: string[] = []
  let cur = ''
  for (const ch of word) {
    if (cur && measure(cur + ch, fontPx, weight) > maxW) {
      parts.push(cur)
      cur = ch
    } else cur += ch
  }
  if (cur) parts.push(cur)
  return parts
}

/**
 * Слово шире строки: сначала после дефиса (дефис остаётся в конце строки),
 * часть, которая и так не влезает, — по символам. Куски собираются в строки без пробела.
 */
function breakWord(
  word: string,
  maxW: number,
  fontPx: number,
  weight: 500 | 800,
  measure: Measure,
): { lines: string[]; charSplit: boolean } {
  let charSplit = false
  // Без lookbehind (?<=-): на Safari до 16.4 это синтаксическая ошибка всего модуля
  const pieces = (word.match(/[^-]*-|[^-]+$/g) ?? [word]).flatMap((part) => {
    if (measure(part, fontPx, weight) <= maxW) return [part]
    charSplit = true
    return splitWord(part, maxW, fontPx, weight, measure)
  })
  const lines: string[] = []
  let cur = ''
  for (const piece of pieces) {
    if (cur && measure(cur + piece, fontPx, weight) > maxW) {
      lines.push(cur)
      cur = piece
    } else cur += piece
  }
  if (cur) lines.push(cur)
  return { lines, charSplit }
}

/** Перенос по словам; слово шире строки рвётся после дефиса, иначе по символам */
export function wrap(text: string, maxW: number, fontPx: number, weight: 500 | 800, measure: Measure): string[] {
  return wrapText(text, maxW, fontPx, weight, measure).lines
}

/** Как wrap, плюс `charSplit` — пришлось ли рвать слово посередине (по символам) */
export function wrapText(
  text: string,
  maxW: number,
  fontPx: number,
  weight: 500 | 800,
  measure: Measure,
): { lines: string[]; charSplit: boolean } {
  let charSplit = false
  const lines: string[] = []
  let cur = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = cur ? `${cur} ${word}` : word
    if (measure(candidate, fontPx, weight) <= maxW) {
      cur = candidate
      continue
    }
    if (cur) lines.push(cur)
    cur = ''
    if (measure(word, fontPx, weight) <= maxW) cur = word
    else {
      const broken = breakWord(word, maxW, fontPx, weight, measure)
      charSplit ||= broken.charSplit
      lines.push(...broken.lines.slice(0, -1))
      cur = broken.lines.at(-1) ?? ''
    }
  }
  if (cur) lines.push(cur)
  return { lines, charSplit }
}

/** Верх блока названия: по центру логотипа, но не выше верхнего поля */
export function nameTop(name: LabelLayout['name']): number {
  const h = blockH(name.lines.length, name.fontPx, NAME.lineHeight)
  return Math.max(M, LOGO.y + LOGO.h / 2 - h / 2)
}

/** Верх области состава: низ шапки (логотип или название, что ниже) + минимальный отступ */
export function ingredientsTop(name: LabelLayout['name']): number {
  const nameBottom = nameTop(name) + blockH(name.lines.length, name.fontPx, NAME.lineHeight)
  return Math.max(LOGO.y + LOGO.h, nameBottom) + INGREDIENTS.gapTop
}

/** Верх строки даты */
export const dateTop = (): number => LABEL.hPx - M - DATE.px

/** Низ области состава: над датой или нижнее поле */
const ingredientsBottom = (hasDate: boolean) => (hasDate ? dateTop() - DATE.gapTop : LABEL.hPx - M)

/**
 * Вертикаль шапки и состава высотой h (как flex-колонка внутри полей):
 * - с датой — space-between [шапка, состав, дата]: шапка у верхнего поля, состав посередине
 *   между шапкой и датой (зазоры равны), но не ближе минимальных отступов;
 * - без даты — space-around [шапка, состав]: свободное место F делится F/4, F/2, F/4,
 *   шапка (логотип и название вместе) сдвигается вниз на F/4; если F/2 меньше минимального
 *   отступа (14), средний зазор = 14, остаток — поровну сверху и снизу.
 */
function placeVertically(areaTop: number, areaBottom: number, h: number, hasDate: boolean): { headerY: number; y: number } {
  const headerBottom = areaTop - INGREDIENTS.gapTop
  if (hasDate) {
    const y = (headerBottom + dateTop() - h) / 2 // низ шапки + половина свободного места
    return { headerY: M, y: Math.min(Math.max(y, areaTop), areaBottom - h) }
  }
  const free = LABEL.hPx - 2 * M - (headerBottom - M) - h
  if (free < INGREDIENTS.gapTop) return { headerY: M, y: areaTop }
  // Средний зазор не меньше минимального; что осталось — поровну сверху и снизу
  const middle = Math.max(free / 2, INGREDIENTS.gapTop)
  const edge = (free - middle) / 2
  return { headerY: M + edge, y: headerBottom + edge + middle }
}

/** Сколько строк кегля px помещается в высоту h */
function linesFit(h: number, px: number, lh: number): number {
  if (h < px) return 0
  return Math.floor((h - px) / (px * lh)) + 1
}

/** «Состав: …» с точкой в конце (без удвоения) */
function ingredientsLine(text: string): string {
  const t = text.trim()
  return `Состав: ${t.endsWith('.') ? t : `${t}.`}`
}

export function layoutLabel(
  input: { name: string; ingredients: string; date: string | null },
  measure: Measure,
): LabelLayout {
  let overflow = false

  // Название: первый кегль сверху, при котором влезает в 2 строки без разрыва слова посередине.
  // Не нашлось — минимальный кегль как есть (с разрывом или обрезкой) и предупреждение
  let name: LabelLayout['name'] | null = null
  for (let px: number = NAME.maxPx; px >= NAME.minPx; px -= NAME.step) {
    const { lines, charSplit } = wrapText(input.name, NAME_W, px, 800, measure)
    if (lines.length <= NAME.maxLines && !charSplit) {
      name = { fontPx: px, lines }
      break
    }
  }
  if (!name) {
    overflow = true
    const { lines } = wrapText(input.name, NAME_W, NAME.minPx, 800, measure)
    name = { fontPx: NAME.minPx, lines: lines.slice(0, NAME.maxLines) }
  }

  // Состав: первый кегль сверху, при котором все строки помещаются в область
  // между шапкой и датой (или нижним полем) с минимальными отступами
  let ingredients: LabelLayout['ingredients'] = null
  let headerY: number = M // не влезло или состава нет — шапка у верхнего поля
  if (input.ingredients.trim()) {
    const hasDate = input.date !== null
    const text = ingredientsLine(input.ingredients)
    const areaTop = ingredientsTop(name)
    const areaBottom = ingredientsBottom(hasDate)
    for (let px: number = INGREDIENTS.maxPx; px >= INGREDIENTS.minPx; px--) {
      const { lines, charSplit } = wrapText(text, INGR_W, px, 500, measure)
      const fit = linesFit(areaBottom - areaTop, px, INGREDIENTS.lineHeight)
      // Слово, разорванное посередине, — тоже «не влезло»: пробуем кегль меньше
      if (lines.length <= fit && !charSplit) {
        const h = blockH(lines.length, px, INGREDIENTS.lineHeight)
        const v = placeVertically(areaTop, areaBottom, h, hasDate)
        headerY = Math.round(v.headerY) // целые пиксели: логотип не рисуется на дробном y
        ingredients = { fontPx: px, lines, y: Math.round(v.y) }
        break
      }
      if (px === INGREDIENTS.minPx) {
        // Не влезло и на минимуме (или слово рвётся) — рисуем сколько влезло с верха области и предупреждаем
        overflow = true
        ingredients = { fontPx: px, lines: lines.slice(0, fit), y: areaTop }
      }
    }
  }

  return { name, headerY, ingredients, date: input.date === null ? null : `Изготовлено: ${input.date}`, overflow }
}

/**
 * Пиксели RGBA → чисто чёрный/белый (яркость < 128 → #000, иначе #fff, альфа 255):
 * убирает серые края сглаживания, чтобы на термопринтере не было полутонов.
 * Прозрачность считается наложенной на белый.
 */
export function thresholdBW(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255
    const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * a + 255 * (1 - a)
    const v = lum < 128 ? 0 : 255
    data[i] = data[i + 1] = data[i + 2] = v
    data[i + 3] = 255
  }
}
