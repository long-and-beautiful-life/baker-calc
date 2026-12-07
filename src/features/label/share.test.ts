import { describe, expect, it } from 'vitest'
import { labelFileName } from './share'

describe('labelFileName', () => {
  it('заменяет запрещённые символы пробелом', () => {
    expect(labelFileName('Ржано-пшеничный 50/50')).toBe('Этикетка — Ржано-пшеничный 50 50.pdf')
    expect(labelFileName('a:*?"<>|\\b')).toBe('Этикетка — a b.pdf')
  })
  it('пустое имя → «изделие»', () => {
    expect(labelFileName('')).toBe('Этикетка — изделие.pdf')
    expect(labelFileName(' / ')).toBe('Этикетка — изделие.pdf')
  })
})
