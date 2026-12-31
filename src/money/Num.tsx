import { useEffect, useRef, useState } from 'react'
import { LIMITS } from '../data/format'
import { cents, plainText } from './sums'

/** An amount as it is typed into a field, in hundredths. null when it isn't one. */
export function readAmount(typed: string): number | null {
  const m = typed.trim().replace(/^\D{0,4}(?=\d)/, '').replace(/,(?=\d{2,3}(?!\d))/g, '').match(/^(\d+(?:\.\d{1,2})?)\s*(k|lakh)?$/i)
  if (!m) return null
  const value = cents(Number(m[1]) * (m[2] ? (/^k/i.test(m[2]) ? 1e3 : 1e5) : 1))
  return value <= LIMITS.money * 100 ? value : null
}
/** An amount you can type over. It counts when you leave the field or press Enter; Escape leaves it as it was. */
export function Num({ value, sign, label, onSet, onEnter, none, className = '' }: { value: number; sign: string; label: string; onSet: (value: number) => void; /** What Enter does with it, where that is more than leaving the field. */ onEnter?: (value: number) => void; /** Nothing at all is an answer too. */ none?: boolean; className?: string }) {
  const [typed, setTyped] = useState<string | null>(null)
  const el = useRef<HTMLInputElement>(null)
  const left = useRef(false)
  useEffect(() => setTyped(null), [value])
  const text = typed ?? plainText(value, sign)
  const settle = () => {
    const read = typed === null ? null : readAmount(typed)
    if (!left.current && read !== null && read !== value && (none || read > 0)) onSet(read)
    left.current = false
    setTyped(null)
  }
  return (
    <span className={`num ${className}`} onPointerDown={(e) => { if (e.target !== el.current) { e.preventDefault(); el.current?.focus() } }}>
      <i>{sign}</i>
      <input
        ref={el} inputMode="decimal" autoComplete="off" aria-label={label} value={text} style={{ width: `${Math.max(2, text.length) * 0.62 + 0.3}em` }}
        onChange={(e) => setTyped(e.target.value)} onFocus={(e) => e.target.select()} onBlur={settle}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== 'Escape') return
          e.preventDefault()
          e.stopPropagation()
          e.nativeEvent.stopImmediatePropagation()
          left.current = e.key === 'Escape'
          const read = readAmount(text)
          if (e.key === 'Enter' && onEnter && read) {
            left.current = true
            e.currentTarget.blur()
            return onEnter(read)
          }
          e.currentTarget.blur()
        }}
      />
    </span>
  )
}
