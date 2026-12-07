import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { addIngredient, addProduct, addStage, cloneRecipe, deleteProduct, addStageRef, moveStage, removeItem, removeStage, replaceItemProduct, setItemGrams, setLabelText } from './repo'

const RID = 'r-rye-wheat'
const get = async () => (await db.recipes.get(RID))!

beforeEach(async () => {
  await db.delete()
  await db.open() // populate кладёт стартовый рецепт (seed.ts): Опара → Тесто
})

describe('отмена удаления не затирает правки, сделанные после', () => {
  it('строка возвращается на своё место, новые граммы сохраняются', async () => {
    const undo = await removeItem(RID, 's-sponge', 'i2')
    await setItemGrams(RID, 's-sponge', 'i3', 300)
    await undo()
    const items = (await get()).stages[0].items
    expect(items.map((i) => i.id)).toEqual(['i1', 'i2', 'i3'])
    expect(items[2]).toMatchObject({ grams: 300 })
  })

  it('этап возвращается вместе со ссылкой на него', async () => {
    const undo = await removeStage(RID, 's-sponge')
    let r = await get()
    expect(r.stages.map((s) => s.id)).toEqual(['s-dough'])
    expect(r.stages[0].items.some((i) => i.kind === 'stage')).toBe(false)

    await setItemGrams(RID, 's-dough', 'i8', 30)
    await undo()
    r = await get()
    expect(r.stages.map((s) => s.id)).toEqual(['s-sponge', 's-dough'])
    expect(r.stages[1].items[0]).toMatchObject({ kind: 'stage', stageId: 's-sponge' })
    expect(r.stages[1].items.find((i) => i.id === 'i8')).toMatchObject({ grams: 30 })
  })
})

describe('правила этапов', () => {
  it('продукт не дублируется в этапе — возвращается имеющаяся строка', async () => {
    const id = await addIngredient(RID, 's-sponge', 'p-rye')
    const items = (await get()).stages[0].items
    expect(id).toBe('i3')
    expect(items).toHaveLength(3)
  })

  it('результат этапа идёт только в один этап', async () => {
    await addStage(RID)
    const r = await get()
    expect(r.stages[2].items).toEqual([{ id: expect.any(String), kind: 'stage', stageId: 's-dough' }])
    await addStageRef(RID, r.stages[2].id, 's-sponge') // опара уже в тесте
    expect((await get()).stages[2].items).toHaveLength(1)
  })

  it('этапы меняются местами, только если нижний не берёт результат верхнего', async () => {
    await moveStage(RID, 's-dough', -1) // тесто замешивается на опаре — нельзя
    expect((await get()).stages.map((s) => s.id)).toEqual(['s-sponge', 's-dough'])

    // начинка: новый этап сам берёт тесто — убираем, этапы становятся независимыми
    await addStage(RID)
    const filling = (await get()).stages[2]
    await removeItem(RID, filling.id, filling.items[0].id)
    await moveStage(RID, filling.id, -1)
    expect((await get()).stages.map((s) => s.id)).toEqual(['s-sponge', filling.id, 's-dough'])
    await moveStage(RID, filling.id, -1) // и выше опары — тоже можно
    expect((await get()).stages[0].id).toBe(filling.id)
  })

  it('замена удалённого продукта на уже имеющийся складывает граммы', async () => {
    await db.products.delete('p-starter')
    await replaceItemProduct(RID, 's-sponge', 'i1', 'p-rye')
    const items = (await get()).stages[0].items
    expect(items.map((i) => i.id)).toEqual(['i2', 'i3'])
    expect(items[1]).toMatchObject({ grams: 285 + 95 })
  })
})

describe('копия изделия', () => {
  it('копия не наследует ручные правки этикетки', async () => {
    await setLabelText(RID, 'name', 'Своё имя')
    const copyId = (await cloneRecipe(RID))!
    expect((await get()).label).toBeDefined()
    expect((await db.recipes.get(copyId))!.label).toBeUndefined()
  })

  it('копирует рецепт с новыми id и переводит ссылки на свои этапы', async () => {
    const copyId = (await cloneRecipe(RID))!
    const src = await get()
    const copy = (await db.recipes.get(copyId))!

    expect(copy.name).toBe(`${src.name} (копия)`)
    expect(copy.salePrice).toBe(src.salePrice)
    expect(copy.stages.map((s) => s.name)).toEqual(src.stages.map((s) => s.name))
    expect(copy.stages.some((s) => src.stages.some((o) => o.id === s.id))).toBe(false)

    const ref = copy.stages[1].items.find((i) => i.kind === 'stage')
    expect(ref).toMatchObject({ stageId: copy.stages[0].id })

    // правка копии не трогает оригинал
    const item = copy.stages[0].items[0]
    await setItemGrams(copyId, copy.stages[0].id, item.id, 999)
    expect((await get()).stages[0].items[0]).not.toMatchObject({ grams: 999 })
  })
})

describe('удаление продукта', () => {
  it('продукт из рецепта не удаляется', async () => {
    expect(await deleteProduct('p-salt')).toBeNull()
    expect(await db.products.get('p-salt')).toBeDefined()
  })

  it('неиспользуемый удаляется и возвращается отменой', async () => {
    const id = await addProduct('Кунжут')
    const undo = await deleteProduct(id)
    expect(await db.products.get(id)).toBeUndefined()
    await undo!()
    expect(await db.products.get(id)).toMatchObject({ name: 'Кунжут' })
  })
})

describe('этикетка', () => {
  it('правка этикетки сохраняется и снимается', async () => {
    await setLabelText(RID, 'ingredients', 'мука, вода')
    expect((await get()).label).toEqual({ ingredients: 'мука, вода' })
    await setLabelText(RID, 'ingredients', undefined)
    expect((await get()).label).toBeUndefined()
  })
})
