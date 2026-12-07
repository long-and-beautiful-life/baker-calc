# Этикетка 50×30 для NIIMBOT — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** с экрана изделия мама открывает «Этикетку», видит превью 50×30 мм (логотип, название, состав по убыванию веса, дата выпечки по желанию), при необходимости правит текст и жмёт «Поделиться» → NIIMBOT → печать.

**Architecture:** состав собирается чистой функцией в `src/domain/label.ts`. Этикетка рисуется на `<canvas>` 591×354 px (300 dpi) кодом из `src/features/label/`; раскладка текста — чистая функция с подставляемым измерителем ширины, чтобы её можно было тестировать в node. Canvas → JPEG → самописный одностраничный PDF 50×30 мм (без зависимостей) → `navigator.share({ files })`, на компьютере — скачивание.

**Tech Stack:** React 19, TypeScript, Dexie 4, Vitest (node + fake-indexeddb), lucide-react, шрифт Nunito Variable (уже в бандле).

**Spec:** итоговая спецификация из разговора 2026-12-07 (раздел «Итоговая спецификация „Этикетка 50×30“»); ключевые решения повторены ниже в «Global Constraints».

## Global Constraints

- Холст: 591×354 px = 50×30 мм при 300 dpi. PDF: одна страница `MediaBox [0 0 141.73 85.04]` (pt), картинка на всю страницу.
- Поля внутри этикетки: 2 мм = 24 px со всех сторон (печатная головка B1 Pro — 48 мм, края 50-мм этикетки не печатаются).
- 1 pt = 300/72 ≈ 4.17 px. Состав: от 9 pt (38 px) вниз до минимума 6.5 pt (27 px). Название: от 14 pt (58 px) до 9 pt (38 px), не больше 2 строк. Дата: 7 pt (29 px).
- Шрифт — `"Nunito Variable"`: название 800, состав и дата 500. Перед рисованием дождаться `document.fonts.load`.
- Только чёрный (#000) на белом (#fff), без полутонов в тексте.
- Строка состава начинается с «Состав: », ингредиенты через «, », в конце точка. Дата: «Испечено: ДД.ММ.ГГГГ».
- Название или состав не влезает даже на минимуме — превью показывает предупреждение «Текст не помещается — сократите название или состав», текст не обрезается молча (рисуется сколько влезло, но экспорт не блокируется).
- Нет прямой печати по Bluetooth, нет веса и цены на этикетке, нет «подписи изготовителя».
- Новые поля в БД — только необязательные (`?`), индексы не меняются → `this.version(...)` в `db.ts` НЕ добавляется, `BACKUP_VERSION` не меняется.
- Тексты интерфейса — по-русски, в тоне приложения; комментарии в коде — по-русски, как в остальном проекте.

## Порядок работы

- Ветка `feature/niimbot-label`; в `main` не мержить и не пушить без отдельного согласия Ольги.
- Выполнение: по задаче, после каждой — независимое ревью.
- **Всё, что меняет интерфейс, Ольга проверяет лично** до перехода к следующей задаче: после Task 2 (карточка продукта) и после Task 5 (экран «Этикетка», вместе с видом самой этикетки из Task 4). Для проверки — `npm run dev` и ссылка; задача не считается готовой без её «ок».

## Review Focus

1. **iOS теряет «жест пользователя» до `navigator.share`** — если PDF собирается внутри обработчика нажатия (`toBlob` асинхронный), Safari бросает `NotAllowedError`. Ожидание: файл готовится заранее при каждом изменении превью, кнопка вызывает `share` сразу. → Task 5, шаг с `useLabelFile` + ручная проверка.
2. **Шрифт ещё не загружен при первой отрисовке** — этикетка уйдёт на печать шрифтом по умолчанию. Ожидание: рисуем только после `document.fonts.load`. → Task 4.
3. **Продукт удалён / 0 г / все продукты скрыты** — ожидание: не попадают в состав; пустой состав — строки «Состав:» нет вовсе, ничего не падает. → Task 1, Task 4.
4. **Штучные продукты (яйца, `pcs`)** — у них нет веса; ожидание: идут после весовых, в порядке появления в рецепте. → Task 1.
5. **Очень длинное название или слово длиннее строки** — ожидание: шрифт уменьшается до 9 pt, затем перенос по символам, максимум 2 строки, лишнее → флаг `overflow`. → Task 4.

---

### Task 1: Состав этикетки (домен)

**Files:**
- Modify: `src/domain/types.ts` (поля `Product`, `Recipe`)
- Create: `src/domain/label.ts`
- Test: `src/domain/label.test.ts`

**Interfaces:**
- Produces:
  - `Product.labelName?: string` — «Название в составе»; пусто/нет → берётся `name`.
  - `Product.hideInLabel?: boolean` — «Не указывать в составе».
  - `Recipe.label?: { name?: string; ingredients?: string }` — ручные правки; нет поля → авто.
  - `ingredientName(p: Product): string` — имя продукта в составе (правило ниже, шаг 3); нужен и карточке продукта (Task 2) для подсказки.
  - `labelIngredients(recipe: Recipe, products: Product[]): string[]` — названия по убыванию суммарного веса.
  - `autoLabel(recipe: Recipe, products: Product[]): { name: string; ingredients: string }` — `ingredients` = `labelIngredients(...).join(', ')` (без «Состав:» и точки — их добавляет отрисовка).
  - `labelText(recipe: Recipe, products: Product[]): { name: string; ingredients: string; edited: { name: boolean; ingredients: boolean } }` — авто с наложенными `recipe.label`.

- [ ] **Step 1: Написать падающие тесты** (`src/domain/label.test.ts`, фикстуры из `./fixtures`)

```ts
it('складывает продукт из разных этапов и сортирует по убыванию веса', () => {
  // вода 285+345, рожь 285+270, пшеница 270, закваска 95, соль 24
  expect(labelIngredients(demoRecipe, demoProducts)).toEqual([
    'вода', 'мука ржаная', 'мука пшеничная', 'закваска ржаная', 'соль мелкая',
  ])
})
it('берёт «Название в составе» как есть, без смены регистра', () => {
  const products = demoProducts.map((p) => p.id === 'p-wheat' ? { ...p, labelName: 'мука пшеничная в/с' } : p)
  expect(labelIngredients(demoRecipe, products)).toContain('мука пшеничная в/с')
})
it('пропускает скрытые, удалённые и нулевые продукты', () => {
  const products = demoProducts
    .filter((p) => p.id !== 'p-salt')                                   // удалён
    .map((p) => p.id === 'p-water' ? { ...p, hideInLabel: true } : p)   // скрыт
  const recipe = structuredClone(demoRecipe)
  ;(recipe.stages[0].items[0] as { grams: number }).grams = 0          // закваска 0 г
  expect(labelIngredients(recipe, products)).toEqual(['мука ржаная', 'мука пшеничная'])
})
it('штучные продукты — после весовых, в порядке появления', () => {
  const egg = { id: 'p-egg', name: 'Яйцо', packPrice: 100, packWeight: 10, unit: 'pcs' as const }
  const recipe = structuredClone(demoRecipe)
  recipe.stages[0].items.unshift({ id: 'e', kind: 'product', productId: 'p-egg', grams: 2 })
  expect(labelIngredients(recipe, [...demoProducts, egg]).at(-1)).toBe('яйцо')
})
it('пустой рецепт — пустой состав', () => {
  expect(autoLabel({ ...demoRecipe, stages: [] }, demoProducts).ingredients).toBe('')
})
it('ручные правки перекрывают авто и помечаются', () => {
  const t = labelText({ ...demoRecipe, label: { ingredients: 'мука, вода, соль' } }, demoProducts)
  expect(t).toEqual({ name: 'Ржано-пшеничный хлеб', ingredients: 'мука, вода, соль', edited: { name: false, ingredients: true } })
})
```

- [ ] **Step 2: Запустить — падает**

Run: `npx vitest run src/domain/label.test.ts` → FAIL (модуля нет).

- [ ] **Step 3: Реализовать** поля в `types.ts` (с JSDoc в стиле файла) и функции в `src/domain/label.ts`.

Правила, которые не следуют из тестов однозначно:
- суммируются только строки `kind: 'product'` всех этапов (ссылки на этапы пропускаются — продукты этапа уже посчитаны в нём самом); вес `ml` = граммы;
- имя: `labelName?.trim()` если непусто — как есть; иначе `name.trim()` с маленькой первой буквой (`'Мука' → 'мука'`), но если вторая буква тоже заглавная (аббревиатура) — без изменений;
- сортировка стабильная (при равном весе — порядок первого появления);
- пустое `recipe.label.name`/`ingredients` (после trim) считается «нет правки».

- [ ] **Step 4: Запустить — проходит**

Run: `npx vitest run src/domain/label.test.ts` → PASS. Затем `npm run typecheck` → без ошибок.

- [ ] **Step 5: Commit** — `git commit -m "Состав для этикетки: по убыванию веса, со своими названиями"`

---

### Task 2: Поля этикетки в карточке продукта

**Files:**
- Modify: `src/features/products/ProductsPage.tsx` (`ProductEditor`, после блока «сколько в упаковке», ~стр. 257)
- Modify: `src/features/products/products.css`
- Test: `src/db/repo.test.ts`

**Interfaces:**
- Consumes: `Product.labelName`, `Product.hideInLabel` (Task 1); `updateProduct(id, patch)` из `src/db/repo.ts` — без изменений.

- [ ] **Step 1: Тест, что поля переживают сохранение и резервную копию** (в `src/db/backup.test.ts`, с той же БД, что и остальные тесты там):

```ts
it('название в составе и «не указывать» сохраняются в копии', async () => {
  await updateProduct('p-salt', { labelName: 'соль поваренная', hideInLabel: true })
  const backup = await exportBackup(db)
  await importBackup(JSON.parse(JSON.stringify(backup)), db)
  expect(await db.products.get('p-salt')).toMatchObject({ labelName: 'соль поваренная', hideInLabel: true })
})
```

- [ ] **Step 2: Запустить** — `npx vitest run src/db` → PASS сразу (Dexie хранит любые поля). Это страховочный тест, не TDD-красный; он ловит будущую «чистку» полей при импорте.

- [ ] **Step 3: UI.** В `ProductEditor`:
  - текстовое поле с подписью «Название в составе», `placeholder` = `ingredientName({ ...p, labelName: undefined })` (Task 1), `onChange` → `updateProduct(p.id, { labelName: v || undefined })`;
  - чекбокс «Не указывать в составе (упаковка, пергамент…)» → `updateProduct(p.id, { hideInLabel: checked || undefined })`; когда отмечен — поле названия `disabled`.
  - Подписи/классы — по образцу `products__caption`.

- [ ] **Step 4: Проверка** — `npm run lint && npm run typecheck && npm test` → всё зелёное; в `npm run dev` поля видны в карточке, значения переживают перезагрузку.

- [ ] **Step 5: Commit** — `git commit -m "Продукт: название в составе и «не указывать в составе»"`

---

### Task 3: Одностраничный PDF из JPEG

**Files:**
- Create: `src/features/label/pdf.ts`
- Test: `src/features/label/pdf.test.ts`

**Interfaces:**
- Produces: `jpegToPdf(jpeg: Uint8Array, imgW: number, imgH: number, pageWmm: number, pageHmm: number): Uint8Array`

- [ ] **Step 1: Падающие тесты** — на маленьком «JPEG» (любые байты, PDF их не разбирает):

```ts
const pdf = new TextDecoder('latin1').decode(jpegToPdf(new Uint8Array([0xff, 0xd8, 1, 2, 0xff, 0xd9]), 591, 354, 50, 30))
it('страница ровно 50×30 мм', () => expect(pdf).toContain('/MediaBox [0 0 141.73 85.04]'))
it('картинка — JPEG нужного размера', () => {
  expect(pdf).toMatch(/\/Width 591 \/Height 354/)
  expect(pdf).toContain('/Filter /DCTDecode')
})
it('таблица xref указывает на начало каждого объекта', () => {
  const start = Number(pdf.match(/startxref\s+(\d+)/)![1])
  const offsets = [...pdf.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]))
  offsets.forEach((o, i) => expect(pdf.slice(o, o + 10)).toMatch(new RegExp(`^${i + 1} 0 obj`)))
})
it('начинается с %PDF-1.4 и кончается %%EOF', () => {
  expect(pdf.startsWith('%PDF-1.4')).toBe(true)
  expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true)
})
```

- [ ] **Step 2: Запустить** — `npx vitest run src/features/label/pdf.test.ts` → FAIL.

- [ ] **Step 3: Реализовать.** 5 объектов: Catalog → Pages → Page (`MediaBox`, `Resources /XObject /Im0`, `Contents`) → поток картинки (`/Type /XObject /Subtype /Image /Width /Height /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length`) → поток содержимого `q W 0 0 H 0 0 cm /Im0 Do Q`. Размер в pt = мм × 72 / 25.4, округлить до 2 знаков. Байты собирать в массив частей, считая смещения в байтах (JPEG — бинарный, текст — ASCII). xref: строки по 20 байт `"%010d 00000 n \n"`.

- [ ] **Step 4: Запустить** — PASS. Дополнительно: тестовый скрипт не нужен, настоящий PDF проверяется в Task 6.

- [ ] **Step 5: Commit** — `git commit -m "PDF этикетки: одна страница 50×30 мм с картинкой"`

---

### Task 4: Раскладка и отрисовка этикетки

**Files:**
- Create: `src/features/label/logo-black.svg` — из `/Users/olgaserova/Downloads/khlebushek.svg`: `fill="#000"`, `viewBox="170 380 910 525"` (обрезка пустых полей вокруг буханки), `width="910" height="525"` (без размеров Safari не рисует SVG на canvas).
- Create: `src/features/label/layout.ts`
- Create: `src/features/label/render.ts`
- Test: `src/features/label/layout.test.ts`

**Interfaces:**
- Consumes: `labelText(...)` (Task 1) — в Task 5.
- Produces:
  - `LABEL = { wPx: 591, hPx: 354, wMm: 50, hMm: 30, marginPx: 24 }`
  - `type Measure = (text: string, fontPx: number, weight: 500 | 800) => number`
  - `wrap(text: string, maxW: number, fontPx: number, weight: 500 | 800, measure: Measure): string[]` — по словам; слово шире строки рвётся по символам.
  - `layoutLabel(input: { name: string; ingredients: string; date: string | null }, measure: Measure): LabelLayout`
  - `interface LabelLayout { name: { fontPx: number; lines: string[] }; ingredients: { fontPx: number; lines: string[] } | null; date: string | null; overflow: boolean }`
  - `drawLabel(ctx: CanvasRenderingContext2D, layout: LabelLayout, logo: HTMLImageElement): void`
  - `loadLabelAssets(): Promise<HTMLImageElement>` — ждёт `document.fonts.load` для 500 и 800 и загрузку логотипа.
  - `canvasMeasure(ctx: CanvasRenderingContext2D): Measure`

Геометрия (px):
- Логотип: слева вверху, ширина 150, высота по пропорции (≈87).
- Название: справа от логотипа (x = 24 + 150 + 16), до правого поля; вертикально по центру логотипа; 58 → 38 px шагом 2, до 2 строк.
- Состав: от низа шапки + 14 до низа (дата + 10, если есть дата); на всю ширину между полями; «Состав: » жирным 800 не нужно — весь текст 500; межстрочный 1.15; размер 38 → 27 шагом 1.
- Дата: внизу слева, 29 px.

- [ ] **Step 1: Падающие тесты** с фейковым измерителем `const m: Measure = (t, px) => t.length * px * 0.5`:

```ts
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
it('пустой состав — блока нет', () => {
  expect(layoutLabel({ name: 'Хлеб', ingredients: '', date: null }, m).ingredients).toBeNull()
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
```

- [ ] **Step 2: Запустить** — `npx vitest run src/features/label/layout.test.ts` → FAIL.

- [ ] **Step 3: Реализовать `layout.ts`** (чистые функции, без DOM). Подбор размера — перебор сверху вниз, первый, при котором все строки помещаются по высоте.

- [ ] **Step 4: Запустить** — PASS.

- [ ] **Step 5: Реализовать `render.ts`** — белая заливка всего холста, чёрный текст (`textBaseline = 'top'`), `ctx.font = \`${weight} ${px}px "Nunito Variable"\``, логотип `drawImage`. Логотип импортировать как URL: `import logoUrl from './logo-black.svg'`. Тестов нет (canvas в node нет) — проверяется в Task 5/6 глазами.

- [ ] **Step 6: Проверка** — `npm run lint && npm run typecheck && npm test` → зелёное.

- [ ] **Step 7: Commit** — `git commit -m "Этикетка: раскладка текста и отрисовка на холсте"`

---

### Task 5: Экран «Этикетка»

**Files:**
- Create: `src/features/label/LabelPage.tsx`, `src/features/label/label.css`, `src/features/label/share.ts`
- Modify: `src/app/router.tsx` (маршрут `recipes/:id/label`)
- Modify: `src/features/recipes/RecipePage.tsx` (`RecipeActions`: ссылка «Этикетка» первой)
- Modify: `src/ui/icons.tsx` (`Tag as IconLabel`, `Share as IconShare`)
- Modify: `src/db/repo.ts` + Test: `src/db/repo.test.ts`

**Interfaces:**
- Consumes: `labelText`, `autoLabel` (Task 1); `jpegToPdf` (Task 3); `LABEL`, `layoutLabel`, `drawLabel`, `loadLabelAssets`, `canvasMeasure` (Task 4).
- Produces:
  - `setLabelText(recipeId: string, field: 'name' | 'ingredients', value: string | undefined): Promise<void>` в `repo.ts` — `undefined` или пусто снимает правку; если `label` стал пустым — удалить поле целиком.
  - `shareOrDownload(file: File): Promise<void>` в `share.ts` — `navigator.canShare?.({ files: [file] })` → `navigator.share({ files: [file] })` (`AbortError` молча); иначе `<a download>` через `URL.createObjectURL`.

- [ ] **Step 1: Тест `setLabelText`** (`repo.test.ts`):

```ts
it('правка этикетки сохраняется и снимается', async () => {
  await setLabelText(RID, 'ingredients', 'мука, вода')
  expect((await get()).label).toEqual({ ingredients: 'мука, вода' })
  await setLabelText(RID, 'ingredients', undefined)
  expect((await get()).label).toBeUndefined()
})
```

- [ ] **Step 2:** `npx vitest run src/db/repo.test.ts` → FAIL; реализовать через `editRecipe`; → PASS.

- [ ] **Step 3: `LabelPage`** — сверху ссылка «← К изделию» (как `back-link`), затем:
  - превью: `<canvas width={591} height={354}>` с CSS-шириной `min(100%, 420px)`, тонкая рамка со скруглением как у этикетки;
  - предупреждение (`IconAlert`), если `layout.overflow`: «Текст не помещается — сократите название или состав»;
  - поле «Название» и многострочное «Состав» (без «Состав:» и точки в значении); значение = `labelText(...)`; ввод → `setLabelText` (пустая строка → снять правку);
  - если `edited.ingredients` — подсказка «Состав изменён вручную и не обновляется вместе с рецептом» и кнопка-ссылка «Вернуть из рецепта» (→ `setLabelText(id, 'ingredients', undefined)`); так же для названия;
  - переключатель «Дата выпечки» + `<input type="date">` (по умолчанию сегодня, не сохраняется); положение переключателя — `localStorage['label.showDate']` в `try/catch`, по умолчанию включён;
  - большая кнопка «Поделиться» (`IconShare`), под ней мелко: «Выберите NIIMBOT в списке».

- [ ] **Step 4: Готовый файл заранее (Review Focus 1).** Хук `useLabelFile(canvasRef, deps): File | null` в `LabelPage.tsx`: после каждой перерисовки (с задержкой 300 мс после последнего ввода) `canvas.toBlob(..., 'image/jpeg', 0.95)` → `jpegToPdf(...)` → `new File([pdf], \`Этикетка — ${name || 'изделие'}.pdf\`, { type: 'application/pdf' })`. Кнопка `disabled`, пока файла нет; `onClick` вызывает `shareOrDownload(file)` без единого `await` перед ним.

- [ ] **Step 5: Шрифт (Review Focus 2).** Рисовать только после `loadLabelAssets()`; до этого вместо превью — пустой холст того же размера.

- [ ] **Step 6: Маршрут и кнопка.** `{ path: 'recipes/:id/label', element: <LabelPage /> }`; в `RecipeActions` — `<Link to="label" className="btn-link"><IconLabel /> Этикетка</Link>` перед «Сделать копию».

- [ ] **Step 7: Проверка** — `npm run lint && npm run typecheck && npm test && npm run build` → зелёное. В `npm run dev` (Chrome): экран открывается с изделия, превью совпадает с полями, длинный состав даёт предупреждение, «Поделиться» на компьютере скачивает PDF.

- [ ] **Step 8: Commit** — `git commit -m "Экран «Этикетка»: превью, правка текста, отправка PDF"`

---

### Task 6: Проверка на настоящем PDF и телефоне

- [ ] **Step 1: PDF с компьютера.** Скачать PDF из `npm run dev`; `mdls -name kMDItemPageWidth -name kMDItemPageHeight <файл>` → `141.73` и `85.04` (или около; допуск ±0.1). Открыть в Preview: текст чёткий, логотип чёрный, поля по краям есть.
- [ ] **Step 2: Запуск в локальной сети по HTTPS (без выкладки!).** `navigator.share` с файлами работает только в защищённом контексте, поэтому:
  - `openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=baker-calc-lan" -addext "subjectAltName=IP:<IP Мака>" -keyout .cert/key.pem -out .cert/cert.pem`; `.cert/` — в `.gitignore`;
  - в `vite.config.ts` → `preview: { https: <key/cert из .cert/, если файлы есть, иначе undefined> }` (сборка в CI не меняется);
  - скрипт `"lan": "vite build && vite preview --host"`; открыть `https://<IP Мака>:4173/baker-calc/`.
  - Push и деплой на GitHub Pages НЕ делать: принтер — сюрприз для мамы.
- [ ] **Step 3: iPhone (делает Ольга).** Открыть адрес из Step 2 в Safari, пройти предупреждение о сертификате → изделие → «Этикетка» → «Поделиться» → NIIMBOT. Проверить: файл открылся с первого нажатия (нет ошибки жеста), этикетка ложится в размер 50×30 без масштабирования, мелкий состав читается на печати. Если NIIMBOT растягивает или обрезает — записать, как именно, и вернуться к плану (запасной путь: PNG + «Сохранить изображение»).

---

## Отложено (решения 2026-12-07)

- **Проверка размера в NIIMBOT** (Task 6, Step 3) — когда маме приедет принтер 50×30: NIIMBOT берёт размер этикетки от подключённого принтера, на другом рулоне тест некорректен.
- **Остальные обязательные сведения для продажи** (ТР ТС 022/2011, ст. 4.1): срок годности («годен до» с часом, ст. 4.7), условия хранения, изготовитель с адресом, масса (ст. 4.5), пищевая ценность (ст. 4.9), знак ЕАС; минимальная высота шрифта (ст. 4.12). Сначала выяснить статус мамы (самозанятая / ИП) и применимость послаблений ст. 4.12 ч. 5–6; на 50×30 вместе с составом, скорее всего, не уместится.
- **Составные компоненты** (ст. 4.4 ч. 2, напр. «цукаты (курага, изюм, коньяк)», «закваска ржаная (мука ржаная, вода)») — отдельной функции не делаем: мама правит состав вручную на экране «Этикетка» или пишет скобки в «Названии в составе» продукта.
- Компоненты ≤ 2 % — оставляем строгую сортировку по убыванию (ст. 4.4 ч. 3 лишь разрешает менять их порядок; опускать нельзя).
