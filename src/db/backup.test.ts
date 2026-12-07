import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { BakeryDB } from './db'
import { exportBackup, importBackup } from './backup'

const dbs: BakeryDB[] = []
const freshDb = () => {
  const d = new BakeryDB(`test-${crypto.randomUUID()}`)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})

describe('backup', () => {
  it('новая БД заполняется стартовыми данными (seed.ts)', async () => {
    const d = freshDb()
    expect(await d.products.count()).toBe(5)
    expect((await d.recipes.toArray())[0].name).toBe('Ржано-пшеничный хлеб')
    expect(await d.settings.get('app')).toMatchObject({ laborRatePerHour: 375 })
  })

  it('обновление базы v1 → v2: цена 0 у не-воды становится «не указана»', async () => {
    const name = `test-${crypto.randomUUID()}`
    const v1 = new Dexie(name)
    v1.version(1).stores({ products: 'id, name', recipes: 'id, name, updatedAt', settings: 'id' })
    await v1.table('products').bulkAdd([
      { id: 'w', name: 'Вода питьевая', packPrice: 0, packWeight: 1000 },
      { id: 'c', name: 'Новый продукт', packPrice: 0, packWeight: 1000 },
    ])
    v1.close()

    const v2 = new BakeryDB(name)
    dbs.push(v2)
    expect(await v2.products.get('c')).toMatchObject({ packPrice: null })
    expect(await v2.products.get('w')).toMatchObject({ packPrice: 0 })
  })

  it('название в составе и «не указывать» сохраняются в копии', async () => {
    const a = freshDb()
    await a.products.update('p-salt', { labelName: 'соль поваренная', hideInLabel: true })
    await a.recipes.update('r-rye-wheat', { label: { name: 'Своё имя', ingredients: 'мука, вода' } })
    const backup = await exportBackup(a)

    const b = freshDb()
    await b.products.clear()
    await importBackup(JSON.parse(JSON.stringify(backup)), b)
    expect(await b.products.get('p-salt')).toMatchObject({ labelName: 'соль поваренная', hideInLabel: true })
    expect((await b.recipes.get('r-rye-wheat'))?.label).toEqual({ name: 'Своё имя', ingredients: 'мука, вода' })
  })

  it('экспорт → импорт в другую БД даёт те же данные', async () => {
    const a = freshDb()
    await a.products.update('p-salt', { packPrice: 42 })
    await a.settings.update('app', { laborRatePerHour: 500 })
    const backup = await exportBackup(a)

    const b = freshDb()
    await b.products.clear()
    await importBackup(JSON.parse(JSON.stringify(backup)), b)

    expect(await b.products.get('p-salt')).toMatchObject({ packPrice: 42 })
    expect(await b.recipes.count()).toBe(1)
    expect(await b.settings.get('app')).toMatchObject({ laborRatePerHour: 500 })
  })

  it('копия v1: продукт с ценой 0 становится «без цены», вода остаётся бесплатной', async () => {
    const b = freshDb()
    await importBackup(
      {
        format: 'baker-calc-backup',
        version: 1,
        exportedAt: '2026-01-01T00:00:00Z',
        products: [
          { id: 'w', name: 'Вода', packPrice: 0, packWeight: 1000 },
          { id: 'c', name: 'Сливки', packPrice: 0, packWeight: 1000 },
          { id: 'f', name: 'Мука', packPrice: 70, packWeight: 1000 },
        ],
        recipes: [],
        settings: [],
      },
      b,
    )
    expect((await b.products.toArray()).map((p) => [p.id, p.packPrice])).toEqual([
      ['c', null],
      ['f', 70],
      ['w', 0],
    ])
  })

  it('отклоняет чужой файл', async () => {
    await expect(importBackup({ hello: 1 }, freshDb())).rejects.toThrow(/не файл/)
  })
})
