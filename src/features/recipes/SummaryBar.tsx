import { isIncomplete, type PriceVerdict, type RecipeCalc } from '../../domain/calc'
import { formatRubShort } from '../../domain/format'
import { IconChevronUp } from '../../ui/icons'
import { VERDICT_ICON, VERDICT_SHORT } from './verdict'

interface Props {
  calc: RecipeCalc
  verdict: PriceVerdict
  price: number
  hidden: boolean
  onClick: () => void
}

/**
 * Телефон / узкий планшет: итог всегда перед глазами, пока редактируешь рецепт.
 * Прячется, когда полный расчёт уже на экране. На широком экране не нужен — расчёт справа.
 * Суммы до рубля: копейки здесь только мешают читать на ходу.
 */
export function SummaryBar({ calc, verdict, price, hidden, onClick }: Props) {
  const money = (n: number) => (calc.isEmpty || calc.itemsPerBatch <= 0 ? '—' : formatRubShort(n))
  const incomplete = isIncomplete(calc)

  return (
    <button
      type="button"
      className={`summary-bar summary-bar--${verdict.kind}`}
      data-hidden={hidden || undefined}
      aria-hidden={hidden || undefined}
      aria-label={`Показать полный расчёт: ${VERDICT_SHORT[verdict.kind]}${incomplete ? ', расчёт неполный' : ''}`}
      tabIndex={hidden ? -1 : undefined}
      onClick={onClick}
    >
      <span className="summary-bar__cell">
        <span className="summary-bar__label">
          Себестоимость{incomplete && <span className="summary-bar__warn"> !</span>}
        </span>
        <strong>{money(calc.unitCost)}</strong>
      </span>
      <span className="summary-bar__cell">
        <span className="summary-bar__label">Расчётная</span>
        <strong>{money(calc.unitPrice)}</strong>
      </span>
      <span className="summary-bar__cell summary-bar__price">
        <span className="summary-bar__label">Ваша цена</span>
        <strong>
          <span className="summary-bar__icon" aria-hidden>
            {VERDICT_ICON[verdict.kind]}
          </span>
          {price > 0 ? formatRubShort(price) : '—'}
        </strong>
      </span>
      <span className="summary-bar__more" aria-hidden>
        <IconChevronUp />
      </span>
    </button>
  )
}
