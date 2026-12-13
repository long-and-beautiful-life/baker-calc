import { useLiveQuery } from 'dexie-react-hooks'
import { DEFAULT_SETTINGS, type Product, type Recipe, type Settings, type Stage, type StageItem } from '../domain/types'
import { canMoveStage, consumerOf } from '../domain/stages'
import { recipesUsingProduct } from '../domain/usage'
import { db } from './db'

export const newId = () => crypto.randomUUID()

/* ---------- Чтение (реактивно: компоненты перерисуются при любом изменении в БД) ---------- */

export const useProducts = () => useLiveQuery(() => db.products.orderBy('name').toArray(), [])
export const useRecipes = () => useLiveQuery(() => db.recipes.orderBy('name').toArray(), [])
/** undefined — ещё грузится, null — такого изделия нет */
export const useRecipe = (id: string | undefined) =>
  useLiveQuery(async () => (id ? ((await db.recipes.get(id)) ?? null) : null), [id])
export const useSettings = (): Settings | undefined =>
  useLiveQuery(async () => (await db.settings.get('app')) ?? { id: 'app' as const, ...DEFAULT_SETTINGS }, [])

/* ---------- Продукты ---------- */

/** Новый продукт — без цены: пока её не впишут, расчёт помечен как неполный. */
export async function addProduct(name = 'Новый продукт'): Promise<string> {
  const id = newId()
  await db.products.add({ id, name, packPrice: null, packWeight: 1000, unit: 'g' })
  return id
}

export const updateProduct = (id: string, patch: Partial<Omit<Product, 'id'>>) =>
  db.products.update(id, patch)

/**
 * Удаляет продукт и возвращает функцию, которая его вернёт (для «Отменить»).
 * Продукт из рецептов не удаляется — иначе себестоимость молча занизится: вернёт null.
 */
export async function deleteProduct(id: string): Promise<(() => Promise<unknown>) | null> {
  return db.transaction('rw', db.products, db.recipes, async () => {
    if (recipesUsingProduct(await db.recipes.toArray(), id).length) return null
    const p = await db.products.get(id)
    await db.products.delete(id)
    return async () => p && db.products.put(p)
  })
}

/* ---------- Изделия ---------- */

export async function addRecipe(name = 'Новое изделие'): Promise<string> {
  const id = newId()
  const now = Date.now()
  await db.recipes.add({
    id,
    name,
    stages: [{ id: newId(), name: 'Тесто', items: [] }],
    itemsPerBatch: 1,
    laborMinutes: 0,
    salePrice: 0,
    createdAt: now,
    updatedAt: now,
  })
  return id
}

export const COPY_SUFFIX = ' (копия)'

/**
 * Копия изделия: рецепт, замес и цена. У этапов и строк — новые id,
 * ссылки «этап целиком» переводятся на новые этапы. Возвращает id копии.
 */
export async function cloneRecipe(id: string): Promise<string | undefined> {
  const src = await db.recipes.get(id)
  if (!src) return undefined
  const stageIds = new Map(src.stages.map((s) => [s.id, newId() as string]))
  const now = Date.now()
  const copy: Recipe = {
    ...structuredClone(src),
    id: newId(),
    name: (src.name || 'Без названия') + COPY_SUFFIX,
    createdAt: now,
    updatedAt: now,
  }
  delete copy.label // ручные правки этикетки оригинала копия не наследует
  copy.stages = copy.stages.map((s) => ({
    ...s,
    id: stageIds.get(s.id)!,
    items: s.items.map((i) =>
      i.kind === 'stage' ? { ...i, id: newId(), stageId: stageIds.get(i.stageId) ?? i.stageId } : { ...i, id: newId() },
    ),
  }))
  await db.recipes.add(copy)
  return copy.id
}

/** Удаляет изделие и возвращает функцию, которая его вернёт. */
export async function deleteRecipe(id: string): Promise<() => Promise<unknown>> {
  const r = await db.recipes.get(id)
  await db.recipes.delete(id)
  return async () => r && db.recipes.put(r)
}

/** Изменить изделие через функцию-мутатор (выполняется в транзакции). */
export async function editRecipe(id: string, mutate: (r: Recipe) => void) {
  await db.transaction('rw', db.recipes, async () => {
    const r = await db.recipes.get(id)
    if (!r) return
    mutate(r)
    r.updatedAt = Date.now()
    await db.recipes.put(r)
  })
}

/**
 * Ручная правка текста этикетки. `undefined` или пустая строка снимают правку —
 * снова берётся авто-текст из рецепта; без правок поле `label` удаляется целиком.
 */
export const setLabelText = (recipeId: string, field: 'name' | 'ingredients', value: string | undefined) =>
  editRecipe(recipeId, (r) => {
    const label = { ...r.label }
    if (value?.trim()) label[field] = value
    else delete label[field]
    if (label.name === undefined && label.ingredients === undefined) delete r.label
    else r.label = label
  })

/** Имя нового этапа по умолчанию */
export const NEW_STAGE_NAME = 'Новый этап'

/** Добавляет этап в конец, возвращает его id (чтобы сразу открыть для правки). */
export async function addStage(recipeId: string): Promise<string> {
  const id = newId()
  await editRecipe(recipeId, (r) => {
    const prev = r.stages.at(-1)
    // результат предыдущего этапа сам идёт в новый — если он ещё никуда не идёт и не отдельная часть
    const takePrev = prev && !prev.standalone && !consumerOf(r, prev.id)
    const items: StageItem[] = takePrev ? [{ id: newId(), kind: 'stage', stageId: prev.id }] : []
    r.stages.push({ id, name: NEW_STAGE_NAME, items })
  })
  return id
}

/** Отметить этап отдельной частью изделия (или снять отметку) */
export const setStageStandalone = (recipeId: string, stageId: string, standalone: boolean) =>
  editRecipe(recipeId, (r) => {
    const s = findStage(r, stageId)
    if (s) s.standalone = standalone || undefined
  })

export const renameStage = (recipeId: string, stageId: string, name: string) =>
  editRecipe(recipeId, (r) => {
    const s = findStage(r, stageId)
    if (s) s.name = name
  })

/**
 * Удаляет этап вместе со ссылками на него из других этапов.
 * Отмена возвращает только то, что удалили, — правки, сделанные после, не теряются.
 */
export async function removeStage(recipeId: string, stageId: string) {
  let removed: { stage: Stage; index: number; refs: { hostId: string; index: number; item: StageItem }[] } | undefined
  await editRecipe(recipeId, (r) => {
    const index = r.stages.findIndex((s) => s.id === stageId)
    if (index < 0) return
    const refs: { hostId: string; index: number; item: StageItem }[] = []
    for (const s of r.stages) {
      s.items.forEach((item, i) => {
        if (item.kind === 'stage' && item.stageId === stageId) refs.push({ hostId: s.id, index: i, item })
      })
      s.items = s.items.filter((i) => !(i.kind === 'stage' && i.stageId === stageId))
    }
    removed = { stage: r.stages[index], index, refs }
    r.stages.splice(index, 1)
  })
  return () =>
    editRecipe(recipeId, (r) => {
      if (!removed || r.stages.some((s) => s.id === stageId)) return
      r.stages.splice(Math.min(removed.index, r.stages.length), 0, removed.stage)
      for (const ref of removed.refs) {
        const host = findStage(r, ref.hostId)
        host?.items.splice(Math.min(ref.index, host.items.length), 0, ref.item)
      }
    })
}

/**
 * Добавляет продукт в этап, возвращает id строки (чтобы сразу поставить в неё курсор).
 * Продукт уже есть в этапе — второй строки не будет: возвращается id имеющейся.
 */
export async function addIngredient(recipeId: string, stageId: string, productId: string) {
  let id: string = newId()
  await editRecipe(recipeId, (r) => {
    const s = findStage(r, stageId)
    const existing = s?.items.find((i) => i.kind === 'product' && i.productId === productId)
    if (existing) id = existing.id
    else s?.items.push({ id, kind: 'product', productId, grams: 0 })
  })
  return id
}

/** Добавляет в этап весь результат предыдущего этапа (например, опару в тесто). Результат идёт только в один этап. */
export const addStageRef = (recipeId: string, stageId: string, refStageId: string) =>
  editRecipe(recipeId, (r) => {
    const ref = findStage(r, refStageId)
    if (!ref || consumerOf(r, refStageId)) return
    // целиком — в начало: так рецепт и читается («опара, потом мука, вода…»)
    findStage(r, stageId)?.items.unshift({ id: newId(), kind: 'stage', stageId: refStageId })
    ref.standalone = undefined
  })

/** Меняет этап местами с соседом, если связи между этапами это позволяют. */
export const moveStage = (recipeId: string, stageId: string, dir: -1 | 1) =>
  editRecipe(recipeId, (r) => {
    const i = r.stages.findIndex((s) => s.id === stageId)
    if (i < 0 || !canMoveStage(r, i, dir).ok) return
    const j = i + dir
    ;[r.stages[i], r.stages[j]] = [r.stages[j], r.stages[i]]
  })

export const setItemGrams = (recipeId: string, stageId: string, itemId: string, grams: number) =>
  editRecipe(recipeId, (r) => {
    const item = findStage(r, stageId)?.items.find((i) => i.id === itemId)
    if (item?.kind === 'product') item.grams = grams
  })

/**
 * Строка ссылается на удалённый продукт — перепривязать к другому, граммы сохраняются.
 * Этот продукт уже есть в этапе — граммы прибавляются к его строке, а эта убирается.
 */
export const replaceItemProduct = (recipeId: string, stageId: string, itemId: string, productId: string) =>
  editRecipe(recipeId, (r) => {
    const s = findStage(r, stageId)
    const item = s?.items.find((i) => i.id === itemId)
    if (!s || item?.kind !== 'product') return
    const twin = s.items.find((i) => i.kind === 'product' && i.productId === productId && i.id !== itemId)
    if (twin?.kind === 'product') {
      twin.grams += item.grams
      s.items = s.items.filter((i) => i.id !== itemId)
    } else item.productId = productId
  })

/** Убирает строку этапа. Отмена вставляет её обратно на то же место. */
export async function removeItem(recipeId: string, stageId: string, itemId: string) {
  let removed: { item: StageItem; index: number } | undefined
  await editRecipe(recipeId, (r) => {
    const s = findStage(r, stageId)
    const index = s?.items.findIndex((i) => i.id === itemId) ?? -1
    if (!s || index < 0) return
    removed = { item: s.items[index], index }
    s.items.splice(index, 1)
  })
  return () =>
    editRecipe(recipeId, (r) => {
      const s = findStage(r, stageId)
      if (!removed || !s || s.items.some((i) => i.id === itemId)) return
      s.items.splice(Math.min(removed.index, s.items.length), 0, removed.item)
    })
}

const findStage = (r: Recipe, stageId: string): Stage | undefined =>
  r.stages.find((s) => s.id === stageId)

/* ---------- Настройки ---------- */

export const updateSettings = async (patch: Partial<Settings>) => {
  const cur = (await db.settings.get('app')) ?? { id: 'app' as const, ...DEFAULT_SETTINGS }
  await db.settings.put({ ...cur, ...patch })
}
