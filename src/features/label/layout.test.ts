import { describe, it, expect } from 'vitest'
import { DATE, INGREDIENTS, LABEL, dateTop, ingredientsTop, layoutLabel, thresholdBW, wrap, type LabelLayout, type Measure } from './layout'

// Фейковый измеритель: каждый символ — половина кегля
const m: Measure = (t, px) => t.length * px * 0.5

describe('wrap', () => {
  it('переносит по словам', () => {
    expect(wrap('аа бб вв', 30, 10, 500, m)).toEqual(['аа бб', 'вв'])
  })
  it('слово шире строки рвётся по символам', () => {
    expect(wrap('абвгдеж', 15, 10, 500, m)).toEqual(['абв', 'где', 'ж'])
  })
  it('слово шире строки сначала рвётся после дефиса', () => {
    expect(wrap('Ржано-пшеничный хлеб', 70, 10, 500, m)).toEqual(['Ржано-', 'пшеничный хлеб'])
  })
  it('часть после дефиса шире строки — дальше по символам', () => {
    expect(wrap('аб-вгдежз', 15, 10, 500, m)).toEqual(['аб-', 'вгд', 'ежз'])
  })
  it('дефисы в начале, в конце и подряд не дают пустых кусков', () => {
    const lines = wrap('-аб--вг-', 15, 10, 500, m)
    expect(lines.join('')).toBe('-аб--вг-')
    expect(lines.every((l) => l.length > 0 && m(l, 10, 500) <= 15)).toBe(true)
  })
})

describe('layoutLabel', () => {
  it('короткий состав — крупным шрифтом, без переполнения', () => {
    const l = layoutLabel({ name: 'Ржаной', ingredients: 'мука ржаная, вода, соль', date: '07.12.2026' }, m)
    expect(l.ingredients!.fontPx).toBe(38)
    expect(l.ingredients!.lines[0].startsWith('Состав: ')).toBe(true)
    expect(l.ingredients!.lines.at(-1)!.endsWith('.')).toBe(true)
    expect(l.overflow).toBe(false)
  })
  it('длинный состав уменьшается, но не меньше 27 px; не влез — overflow', () => {
    const long = Array(80).fill('мука пшеничная').join(', ')
    const l = layoutLabel({ name: 'Хлеб', ingredients: long, date: null }, m)
    expect(l.ingredients!.fontPx).toBe(27)
    expect(l.overflow).toBe(true)
  })
  it('строка даты помещается в одну строку на 29 px', () => {
    const date = layoutLabel({ name: 'Хлеб', ingredients: 'вода', date: '07.12.2026 14:00' }, m).date!
    expect(m(date, DATE.px, 500)).toBeLessThanOrEqual(LABEL.wPx - 2 * LABEL.marginPx)
  })
  it('пустой состав — блока нет', () => {
    expect(layoutLabel({ name: 'Хлеб', ingredients: '', date: null }, m).ingredients).toBeNull()
    expect(layoutLabel({ name: 'Хлеб', ingredients: '   ', date: null }, m).ingredients).toBeNull()
  })
  it('слово длиннее строки рвётся по символам, название — не больше 2 строк', () => {
    const l = layoutLabel({ name: 'Ж'.repeat(60), ingredients: 'вода', date: null }, m)
    expect(l.name.fontPx).toBe(38)
    expect(l.name.lines).toHaveLength(2)
    expect(l.overflow).toBe(true)
  })
  it('без даты состав получает место внизу', () => {
    const text = Array(12).fill('мука ржаная').join(', ')
    const withDate = layoutLabel({ name: 'Хлеб', ingredients: text, date: '07.12.2026' }, m)
    const noDate = layoutLabel({ name: 'Хлеб', ingredients: text, date: null }, m)
    expect(noDate.ingredients!.fontPx).toBeGreaterThanOrEqual(withDate.ingredients!.fontPx)
  })
  it('точка в конце не удваивается', () => {
    const l = layoutLabel({ name: 'Хлеб', ingredients: 'вода.', date: null }, m)
    expect(l.ingredients!.lines).toEqual(['Состав: вода.'])
  })
  it('дата подписывается «Изготовлено:» (с часом — ТР ТС 022/2011)', () => {
    expect(layoutLabel({ name: 'Хлеб', ingredients: 'вода', date: '07.12.2026 14:00' }, m).date).toBe('Изготовлено: 07.12.2026 14:00')
    expect(layoutLabel({ name: 'Хлеб', ingredients: 'вода', date: null }, m).date).toBeNull()
  })
  it('не влезший состав обрезается по высоте, а не рисуется за край', () => {
    const long = Array(80).fill('мука пшеничная').join(', ')
    const l = layoutLabel({ name: 'Хлеб', ingredients: long, date: null }, m)
    expect(l.ingredients!.lines.length).toBeLessThan(wrap('Состав: ' + long + '.', 543, 27, 500, m).length)
  })
})

describe('вертикаль: с датой — space-between, без даты — space-around', () => {
  /** Низ последней строки состава */
  const bottomOf = (i: NonNullable<LabelLayout['ingredients']>) =>
    i.y + (i.lines.length - 1) * i.fontPx * INGREDIENTS.lineHeight + i.fontPx
  /** Низ шапки (логотип или название) с учётом сдвига шапки */
  const headerBottom = (l: LabelLayout) => ingredientsTop(l.name) - INGREDIENTS.gapTop + (l.headerY - LABEL.marginPx)
  const M = LABEL.marginPx

  it('с датой — шапка у верхнего поля, равные зазоры над составом и под ним', () => {
    const l = layoutLabel({ name: 'Хлеб', ingredients: 'мука ржаная, вода, соль', date: '07.12.2026' }, m)
    const i = l.ingredients!
    expect(l.headerY).toBe(M)
    const top = i.y - headerBottom(l)
    const bottom = dateTop() - bottomOf(i)
    expect(Math.abs(top - bottom)).toBeLessThanOrEqual(1)
  })
  it('без даты — зазоры F/4, F/2, F/4', () => {
    for (const name of ['Хлеб', 'Ржаной хлебушек домашний на закваске']) {
      const l = layoutLabel({ name, ingredients: 'мука ржаная, вода, соль', date: null }, m)
      const i = l.ingredients!
      const top = l.headerY - M
      const middle = i.y - headerBottom(l)
      const bottom = LABEL.hPx - M - bottomOf(i)
      const F = top + middle + bottom
      expect(F).toBeGreaterThan(0)
      expect(Math.abs(top - F / 4)).toBeLessThanOrEqual(1)
      expect(Math.abs(middle - F / 2)).toBeLessThanOrEqual(1)
      expect(Math.abs(bottom - F / 4)).toBeLessThanOrEqual(1)
    }
  })
  it('без даты — почти полный состав: средний зазор не меньше 14, остаток поровну сверху и снизу', () => {
    // подобрано под фейковый измеритель: F ≈ 17, т. е. F/2 < 14
    const l = layoutLabel({ name: 'Хлеб', ingredients: Array(43).fill('аа').join(' '), date: null }, m)
    const i = l.ingredients!
    expect(l.overflow).toBe(false)
    const top = l.headerY - M
    const middle = i.y - headerBottom(l)
    const bottom = LABEL.hPx - M - bottomOf(i)
    const F = top + middle + bottom
    expect(F / 2).toBeLessThan(INGREDIENTS.gapTop)
    expect(Math.abs(middle - INGREDIENTS.gapTop)).toBeLessThanOrEqual(1)
    expect(Math.abs(top - (F - INGREDIENTS.gapTop) / 2)).toBeLessThanOrEqual(1)
    expect(Math.abs(bottom - (F - INGREDIENTS.gapTop) / 2)).toBeLessThanOrEqual(1)
  })
  it('название в 2 строки — состав не залезает на шапку и не уходит за дату', () => {
    for (const date of ['07.12.2026', null]) {
      const l = layoutLabel({ name: 'Ржаной хлебушек домашний на закваске', ingredients: Array(6).fill('мука ржаная').join(', '), date }, m)
      expect(l.name.lines).toHaveLength(2)
      const i = l.ingredients!
      expect(i.y).toBeGreaterThan(headerBottom(l))
      const limit = date ? dateTop() - DATE.gapTop : LABEL.hPx - M
      expect(bottomOf(i)).toBeLessThanOrEqual(limit + 1)
    }
  })
  it('не влезший состав: шапка у верхнего поля, состав с верха области', () => {
    const long = Array(80).fill('мука пшеничная').join(', ')
    for (const date of ['07.12.2026', null]) {
      const l = layoutLabel({ name: 'Хлеб', ingredients: long, date }, m)
      expect(l.headerY).toBe(M)
      expect(l.ingredients!.y).toBe(ingredientsTop(l.name))
    }
  })
})

describe('кегль без разрыва слова посередине', () => {
  // m: символ = половина кегля; строка названия 377 px, состава 543 px
  it('название: слово не влезает на 58 px — берётся меньший кегль, где оно целое', () => {
    const l = layoutLabel({ name: 'Пшеничнохлебный', ingredients: 'вода', date: null }, m)
    expect(l.name).toEqual({ fontPx: 50, lines: ['Пшеничнохлебный'] })
    expect(l.overflow).toBe(false)
  })
  it('название с дефисом: перенос после дефиса, слова целые', () => {
    const l = layoutLabel({ name: 'Ржано-пшеничный хлеб', ingredients: 'вода', date: null }, m)
    expect(l.name).toEqual({ fontPx: 52, lines: ['Ржано-', 'пшеничный хлеб'] })
    expect(l.overflow).toBe(false)
  })
  it('название: даже на 38 px нужен разрыв слова — 38 px, разрыв и предупреждение', () => {
    const l = layoutLabel({ name: 'Ж'.repeat(25), ingredients: 'вода', date: null }, m)
    expect(l.name.fontPx).toBe(38)
    expect(l.name.lines).toEqual(['Ж'.repeat(19), 'Ж'.repeat(6)])
    expect(l.overflow).toBe(true)
  })
  it('состав: слово не влезает на 38 px — меньший кегль без разрыва', () => {
    const word = 'а'.repeat(29)
    const l = layoutLabel({ name: 'Хлеб', ingredients: word, date: null }, m)
    expect(l.ingredients!.fontPx).toBe(36)
    expect(l.ingredients!.lines).toEqual(['Состав:', `${word}.`])
    expect(l.overflow).toBe(false)
  })
  it('состав: даже на 27 px нужен разрыв слова — 27 px и предупреждение', () => {
    const l = layoutLabel({ name: 'Хлеб', ingredients: 'а'.repeat(45), date: null }, m)
    expect(l.ingredients!.fontPx).toBe(27)
    expect(l.overflow).toBe(true)
  })
})

describe('thresholdBW', () => {
  it('серые пиксели становятся чисто чёрными или белыми, альфа — 255', () => {
    const d = new Uint8ClampedArray([
      0, 0, 0, 255, // чёрный
      100, 100, 100, 255, // тёмно-серый → чёрный
      200, 200, 200, 255, // светло-серый → белый
      255, 255, 255, 255, // белый
      0, 0, 0, 0, // прозрачный → белый (как на белой бумаге)
    ])
    thresholdBW(d)
    expect([...d]).toEqual([
      0, 0, 0, 255,
      0, 0, 0, 255,
      255, 255, 255, 255,
      255, 255, 255, 255,
      255, 255, 255, 255,
    ])
  })
})
