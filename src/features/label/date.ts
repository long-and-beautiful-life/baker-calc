// Дата изготовления для этикетки. Срок годности хлеба ≤ 72 ч → по ТР ТС 022/2011 (ст. 4.6)
// дата указывается с часом: «ДД.ММ.ГГГГ ЧЧ:ММ». Чистые функции, время — местное.

const pad = (n: number) => String(n).padStart(2, '0')

/** Сегодня в формате поля даты: ГГГГ-ММ-ДД */
export const todayIso = (now = new Date()): string =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

/** Текущий час, округлённый вниз, в формате поля времени: ЧЧ:00 */
export const hourNow = (now = new Date()): string => `${pad(now.getHours())}:00`

/**
 * Поля даты (ГГГГ-ММ-ДД) и времени (ЧЧ:ММ[:СС]) → «ДД.ММ.ГГГГ ЧЧ:ММ».
 * Пустая дата — даты нет (null); пустое время — `defaultTime`: дата без часа не допускается.
 */
export function formatManufactured(dateIso: string, timeHHMM: string, defaultTime: string): string | null {
  if (!dateIso) return null
  const [y, m, d] = dateIso.split('-')
  const time = (timeHHMM || defaultTime).slice(0, 5)
  return `${d}.${m}.${y} ${time}`
}
