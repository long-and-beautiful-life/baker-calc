// Отрисовка этикетки на canvas по готовой раскладке (layout.ts). Только DOM, без расчётов размеров.
import logoUrl from './logo-black.svg'
import { DATE, INGREDIENTS, LABEL, LOGO, NAME, dateTop, nameTop, thresholdBW, type LabelLayout, type Measure } from './layout'

const FAMILY = '"Nunito Variable"'
const font = (weight: 500 | 800, px: number) => `${weight} ${px}px ${FAMILY}`

/** Измеритель ширины текста через canvas */
export function canvasMeasure(ctx: CanvasRenderingContext2D): Measure {
  return (text, fontPx, weight) => {
    ctx.font = font(weight, fontPx)
    return ctx.measureText(text).width
  }
}

/** Дождаться шрифтов (500 и 800) и загрузки логотипа */
export async function loadLabelAssets(): Promise<HTMLImageElement> {
  const logo = new Image()
  const loaded = new Promise<void>((resolve, reject) => {
    logo.onload = () => resolve()
    logo.onerror = () => reject(new Error('Не удалось загрузить логотип'))
  })
  logo.src = logoUrl
  // Образец текста с кириллицей: без него грузится только латинское начертание (unicode-range)
  const sample = 'Состав: Изготовлено 0123456789.:'
  await Promise.all([document.fonts.load(font(500, 38), sample), document.fonts.load(font(800, 58), sample), loaded])
  return logo
}

function drawLines(ctx: CanvasRenderingContext2D, lines: string[], x: number, top: number, px: number, lh: number) {
  lines.forEach((line, i) => ctx.fillText(line, x, top + i * px * lh))
}

/** Белый фон, чёрный логотип и текст, затем порог до чистого ч/б */
export function drawLabel(ctx: CanvasRenderingContext2D, layout: LabelLayout, logo: HTMLImageElement): void {
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, LABEL.wPx, LABEL.hPx)
  // Шапка целиком сдвигается на headerY − верхнее поле (без даты — вниз, см. layout.ts)
  const dy = layout.headerY - LABEL.marginPx
  ctx.drawImage(logo, LOGO.x, LOGO.y + dy, LOGO.w, LOGO.h)

  ctx.fillStyle = '#000'
  ctx.textBaseline = 'top'

  ctx.font = font(800, layout.name.fontPx)
  drawLines(ctx, layout.name.lines, NAME.x, nameTop(layout.name) + dy, layout.name.fontPx, NAME.lineHeight)

  if (layout.ingredients) {
    const { fontPx, lines, y } = layout.ingredients
    ctx.font = font(500, fontPx)
    drawLines(ctx, lines, INGREDIENTS.x, y, fontPx, INGREDIENTS.lineHeight)
  }

  if (layout.date) {
    ctx.font = font(500, DATE.px)
    ctx.fillText(layout.date, DATE.x, dateTop())
  }

  // Без полутонов: серые края сглаживания → чёрный или белый
  const img = ctx.getImageData(0, 0, LABEL.wPx, LABEL.hPx)
  thresholdBW(img.data)
  ctx.putImageData(img, 0, 0)
}
