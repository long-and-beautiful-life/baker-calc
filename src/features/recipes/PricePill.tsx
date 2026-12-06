import type { PriceVerdict } from '../../domain/calc'
import { formatRubShort } from '../../domain/format'
import { VERDICT_ICON, VERDICT_SHORT } from './verdict'

/** Цена изделия в цвете вердикта + значок (цвет не единственный сигнал). */
export function PricePill({ price, verdict, compact }: { price: number; verdict: PriceVerdict; compact?: boolean }) {
  return (
    <span
      className={`price-pill price-pill--${verdict.kind}${compact ? ' price-pill--compact' : ''}`}
      title={VERDICT_SHORT[verdict.kind]}
    >
      <span aria-hidden>{VERDICT_ICON[verdict.kind]}</span>
      {price > 0 ? formatRubShort(price) : 'нет цены'}
      <span className="sr-only">, {VERDICT_SHORT[verdict.kind]}</span>
    </span>
  )
}
