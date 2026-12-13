import { describe, expect, it } from 'vitest'
import { formatManufactured, hourNow, todayIso } from './date'

describe('дата изготовления', () => {
  it('ГГГГ-ММ-ДД и ЧЧ:ММ → «ДД.ММ.ГГГГ ЧЧ:ММ»', () => {
    expect(formatManufactured('2026-12-07', '14:00', '09:00')).toBe('07.12.2026 14:00')
    expect(formatManufactured('2026-01-02', '07:05', '09:00')).toBe('02.01.2026 07:05')
  })
  it('пустая дата — строки нет', () => {
    expect(formatManufactured('', '14:00', '09:00')).toBeNull()
  })
  it('пустое время — подставляется время по умолчанию, без времени нельзя', () => {
    expect(formatManufactured('2026-12-07', '', '09:00')).toBe('07.12.2026 09:00')
  })
  it('время с секундами обрезается до ЧЧ:ММ', () => {
    expect(formatManufactured('2026-12-07', '14:30:15', '09:00')).toBe('07.12.2026 14:30')
  })
  it('по умолчанию — сегодня и текущий час, округлённый вниз (местное время)', () => {
    const d = new Date(2026, 11, 7, 14, 59)
    expect(todayIso(d)).toBe('2026-12-07')
    expect(hourNow(d)).toBe('14:00')
    expect(hourNow(new Date(2026, 0, 1, 7, 3))).toBe('07:00')
  })
})
