import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { labelText } from '../../domain/label'
import type { Product, Recipe } from '../../domain/types'
import { setLabelText, useProducts, useRecipe } from '../../db/repo'
import { IconAlert, IconBack, IconShare } from '../../ui/icons'
import { LABEL, layoutLabel, type LabelLayout } from './layout'
import { jpegToPdf } from './pdf'
import { canvasMeasure, drawLabel, loadLabelAssets } from './render'
import { shareOrDownload } from './share'
import './label.css'

/** Показывать ли дату выпечки — запоминается на этом устройстве */
const SHOW_DATE_KEY = 'label.showDate'

export function LabelPage() {
  const { id } = useParams()
  const recipe = useRecipe(id)
  const products = useProducts()

  if (recipe === null) {
    return (
      <div className="page empty">
        <h1 className="page__title">Изделие не найдено</h1>
        <p className="muted">Возможно, его удалили.</p>
        <Link to="/recipes" className="btn">
          К списку изделий
        </Link>
      </div>
    )
  }
  // undefined — БД ещё отвечает
  if (!recipe || !products) return null

  return <LabelEditor recipe={recipe} products={products} />
}

function LabelEditor({ recipe, products }: { recipe: Recipe; products: Product[] }) {
  const text = labelText(recipe, products)
  const [showDate, setShowDate] = useState(readShowDate)
  const [date, setDate] = useState(todayIso)
  const assets = useLabelAssets()
  const [canShare] = useState(canShareFiles)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const dateText = showDate && date ? isoToRu(date) : null
  const layout = useMemo(
    () =>
      assets.logo
        ? layoutLabel({ name: text.name, ingredients: text.ingredients, date: dateText }, measurer())
        : null,
    [assets.logo, text.name, text.ingredients, dateText],
  )

  // Рисуем только после загрузки шрифтов и логотипа — до этого холст пустой
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true })
    if (ctx && layout && assets.logo) drawLabel(ctx, layout, assets.logo)
  }, [layout, assets.logo])

  const file = useLabelFile(canvasRef, layout, `Этикетка — ${text.name || 'изделие'}.pdf`)

  const toggleDate = (on: boolean) => {
    setShowDate(on)
    try {
      localStorage.setItem(SHOW_DATE_KEY, on ? '1' : '0')
    } catch {
      // нет доступа к хранилищу (приватный режим) — просто не запомним
    }
  }

  return (
    <div className="label-page">
      <Link to={`/recipes/${recipe.id}`} className="back-link">
        <IconBack /> К изделию
      </Link>

      <h1 className="page__title">Этикетка</h1>

      <canvas
        ref={canvasRef}
        className="label-page__preview"
        width={LABEL.wPx}
        height={LABEL.hPx}
        role="img"
        aria-label={`Этикетка: ${text.name}. Состав: ${text.ingredients}`}
      />

      {assets.failed && (
        <div className="label-page__warning" role="alert">
          <IconAlert />
          <p>Не удалось загрузить шрифт или логотип — обновите страницу.</p>
        </div>
      )}
      {layout?.overflow && (
        <div className="label-page__warning" role="alert">
          <IconAlert />
          <p>Текст не помещается — сократите название или состав</p>
        </div>
      )}

      <div className="field">
        <label htmlFor="label-name">Название</label>
        <LabelInput
          id="label-name"
          value={recipe.label?.name ?? text.name}
          onSave={(v) => setLabelText(recipe.id, 'name', v)}
        />
        {text.edited.name && (
          <ResetHint
            text="Название изменено вручную и не обновляется вместе с рецептом."
            onReset={() => void setLabelText(recipe.id, 'name', undefined)}
          />
        )}
      </div>

      <div className="field">
        <label htmlFor="label-ingredients">Состав</label>
        <LabelInput
          id="label-ingredients"
          multiline
          value={recipe.label?.ingredients ?? text.ingredients}
          onSave={(v) => setLabelText(recipe.id, 'ingredients', v)}
        />
        {text.edited.ingredients && (
          <ResetHint
            text="Состав изменён вручную и не обновляется вместе с рецептом."
            onReset={() => void setLabelText(recipe.id, 'ingredients', undefined)}
          />
        )}
      </div>

      <div className="label-page__date">
        <label className="label-page__switch">
          <input type="checkbox" role="switch" checked={showDate} onChange={(e) => toggleDate(e.target.checked)} />
          Дата выпечки
        </label>
        {showDate && (
          <input
            type="date"
            className="input label-page__date-input"
            aria-label="Дата выпечки"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        )}
      </div>

      <div className="label-page__share">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!file}
          // Никаких await до shareOrDownload: iOS даёт «Поделиться» только сразу после нажатия
          onClick={() => file && void shareOrDownload(file)}
        >
          <IconShare /> Поделиться
        </button>
        <p className="field__hint">{canShare ? 'Выберите NIIMBOT в списке' : 'Файл PDF скачается'}</p>
      </div>
    </div>
  )
}

/**
 * Поле текста этикетки. Пока в фокусе — показывает то, что набрано, даже пустое:
 * пустая строка снимает правку, и без черновика поле тут же заполнилось бы авто-текстом.
 */
function LabelInput({
  id,
  value,
  multiline,
  onSave,
}: {
  id: string
  value: string
  multiline?: boolean
  onSave: (v: string | undefined) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const props = {
    id,
    className: 'input label-page__input',
    value: draft ?? value,
    onBlur: () => setDraft(null),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDraft(e.target.value)
      onSave(e.target.value || undefined)
    },
  }
  return multiline ? <textarea rows={4} {...props} /> : <input {...props} />
}

function ResetHint({ text, onReset }: { text: string; onReset: () => void }) {
  return (
    <p className="field__hint">
      {text}{' '}
      <button type="button" className="field__reset" onClick={onReset}>
        Вернуть из рецепта
      </button>
    </p>
  )
}

/** Шрифты и логотип для рисования; грузятся один раз при открытии экрана */
function useLabelAssets(): { logo: HTMLImageElement | null; failed: boolean } {
  const [state, setState] = useState<{ logo: HTMLImageElement | null; failed: boolean }>({ logo: null, failed: false })
  useEffect(() => {
    let alive = true
    loadLabelAssets().then(
      (logo) => alive && setState({ logo, failed: false }),
      () => alive && setState({ logo: null, failed: true }),
    )
    return () => {
      alive = false
    }
  }, [])
  return state
}

/**
 * Готовый PDF заранее: через 300 мс после последней правки холст → JPEG → PDF → File.
 * Пока файл не соответствует текущей раскладке, возвращает null (кнопка неактивна) —
 * так по нажатию остаётся только отдать файл, без ожиданий.
 */
function useLabelFile(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  layout: LabelLayout | null,
  fileName: string,
): File | null {
  const [ready, setReady] = useState<{ layout: LabelLayout; fileName: string; file: File } | null>(null)

  useEffect(() => {
    if (!layout) return
    let cancelled = false
    const timer = setTimeout(() => {
      canvasRef.current?.toBlob(
        (blob) => {
          if (cancelled || !blob) return
          void blob.arrayBuffer().then((buf) => {
            if (cancelled) return
            const pdf = jpegToPdf(new Uint8Array(buf), LABEL.wPx, LABEL.hPx, LABEL.wMm, LABEL.hMm)
            // jpegToPdf собирает байты в новом ArrayBuffer — приведение типа безопасно
            const file = new File([pdf as Uint8Array<ArrayBuffer>], fileName, { type: 'application/pdf' })
            setReady({ layout, fileName, file })
          })
        },
        'image/jpeg',
        0.95,
      )
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [canvasRef, layout, fileName])

  return ready && ready.layout === layout && ready.fileName === fileName ? ready.file : null
}

/** Измеритель на отдельном холсте: раскладку можно считать при рендере, до появления видимого холста */
let measureCtx: CanvasRenderingContext2D | null = null
function measurer() {
  measureCtx ??= document.createElement('canvas').getContext('2d')
  if (!measureCtx) throw new Error('Canvas 2D недоступен')
  return canvasMeasure(measureCtx)
}

/** Умеет ли устройство отдать PDF через «Поделиться» (телефон) — иначе файл скачается */
function canShareFiles(): boolean {
  try {
    return navigator.canShare?.({ files: [new File([''], 'label.pdf', { type: 'application/pdf' })] }) ?? false
  } catch {
    return false
  }
}

function readShowDate(): boolean {
  try {
    return localStorage.getItem(SHOW_DATE_KEY) !== '0'
  } catch {
    return true
  }
}

/** Сегодня по местному времени в формате поля даты: ГГГГ-ММ-ДД */
function todayIso(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** ГГГГ-ММ-ДД → ДД.ММ.ГГГГ */
function isoToRu(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}
