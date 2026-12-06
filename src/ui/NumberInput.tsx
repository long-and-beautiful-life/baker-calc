import { type InputHTMLAttributes, useState } from 'react'
import { parseNumberOrNull } from '../domain/format'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  /** null — поле пустое (например, «как в настройках» или «цена не указана») */
  value: number | null
  onValue: (n: number) => void
  /**
   * Пустое поле что-то значит — вызвать при очистке.
   * Без него пустое поле — просто промежуточное состояние ввода: расчёт держит
   * прежнее число, а при уходе из поля текст возвращается.
   */
  onClear?: () => void
  /** Разрешить дробные (вес упаковки, цена) */
  decimal?: boolean
}

/**
 * Числовое поле для планшета: текстовый input с цифровой клавиатурой.
 * Хранит введённый текст локально (чтобы «12,» не превращалось в «12»),
 * а наружу сразу отдаёт число — расчёт обновляется на лету.
 *
 * Стёрли «2», чтобы вписать «12», — в расчёт НЕ уходит 0: иначе на миг
 * вылезает «себестоимость 0 ₽ · цена покрывает всё».
 */
export function NumberInput({ value, onValue, onClear, decimal, className = 'input', onBlur, ...rest }: Props) {
  const toText = (v: number | null) => (v == null ? '' : String(v))
  const [text, setText] = useState(() => toText(value))
  const [prevValue, setPrevValue] = useState(value)

  // Значение изменилось снаружи (кнопки ±, импорт) — синхронизируем текст.
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  if (value !== prevValue) {
    setPrevValue(value)
    if (parseNumberOrNull(text) !== value) setText(toText(value))
  }

  return (
    <input
      {...rest}
      className={className}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const n = parseNumberOrNull(e.target.value)
        if (n != null) onValue(n)
        else if (onClear && e.target.value.trim() === '') onClear()
      }}
      onFocus={(e) => e.target.select()}
      onBlur={(e) => {
        const n = parseNumberOrNull(text)
        // мусор или пусто там, где пусто ничего не значит, — вернуть то, что посчитано
        if (n == null && !(onClear && text.trim() === '')) setText(toText(value))
        onBlur?.(e)
      }}
    />
  )
}
