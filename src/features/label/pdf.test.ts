import { describe, it, expect } from 'vitest'
import { jpegToPdf } from './pdf'

describe('jpegToPdf', () => {
  const pdf = new TextDecoder('latin1').decode(
    jpegToPdf(new Uint8Array([0xff, 0xd8, 1, 2, 0xff, 0xd9]), 591, 354, 50, 30),
  )
  it('страница ровно 50×30 мм', () => expect(pdf).toContain('/MediaBox [0 0 141.73 85.04]'))
  it('картинка — JPEG нужного размера', () => {
    expect(pdf).toMatch(/\/Width 591 \/Height 354/)
    expect(pdf).toContain('/Filter /DCTDecode')
  })
  it('таблица xref указывает на начало каждого объекта', () => {
    const start = Number(pdf.match(/startxref\s+(\d+)/)![1])
    const offsets = [...pdf.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]))
    expect(offsets).toHaveLength(5)
    offsets.forEach((o, i) => expect(pdf.slice(o, o + 10)).toMatch(new RegExp(`^${i + 1} 0 obj`)))
  })
  it('начинается с %PDF-1.4 и кончается %%EOF', () => {
    expect(pdf.startsWith('%PDF-1.4')).toBe(true)
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true)
  })
})
