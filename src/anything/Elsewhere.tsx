import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { asOne, type Undoer } from '../health/useUndo'
import { elsewhere, lineOn, whereOf } from './belongs'
import type { World } from './world'
import './elsewhere.css'

/** The field on the page with these words in it. */
const fieldWith = (text: string) => [...document.querySelectorAll('input')].find((el) => el.value === text && !el.closest('.anything') && el.getBoundingClientRect().width > 0) ?? null

/** Under the line of any page: whose words they are, when they plainly aren't for this one. Enter puts them there. */
export function Elsewhere({ world, here, k = 1, onDone }: { world: World; here: Undoer; k?: number; onDone: (by: Undoer[], said: string) => void }) {
  const line = lineOn(here, world)
  const text = line?.text.trim() ? line.text : ''
  /** You said they stay where they are. */
  const [left, setLeft] = useState('')
  useEffect(() => { if (!text) setLeft('') }, [text])
  const read = useMemo(() => (line && text && !(left && text.startsWith(left)) ? elsewhere(line, world) : null), [text, line?.day, left, here, world.gym.store, world.daily.parts, world.money.parts])
  const [at, setAt] = useState<{ x: number; y: number; w: number; up: boolean } | null>(null)
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = read && fieldWith(text)?.getBoundingClientRect()
    if (!box) return setAt(null)
    const up = box.bottom + 110 > window.innerHeight
    const w = Math.max(box.width / k, 330)
    const next = { x: Math.max(8, Math.min(box.left / k, window.innerWidth / k - w - 8)), y: (up ? window.innerHeight - box.top : box.bottom) / k + 9, w, up }
    setAt((was) => (was && was.x === next.x && was.y === next.y && was.w === next.w && was.up === up ? was : next))
  }, [read, text, k])

  const put = () => {
    if (!line || !read) return
    asOne(() => { read.does() })
    line.clear()
    onDone(read.by, `In ${whereOf(read)} now: ${read.key === 'several' ? read.detail : read.title}.`)
  }
  const words = useRef(text)
  words.current = text
  const latest = useRef(put)
  latest.current = put
  const shown = !!read && !!at
  useEffect(() => {
    if (!shown) return
    // Before the page takes it for its own.
    const key = (e: KeyboardEvent) => {
      const on = e.target as HTMLElement
      if (e.key !== 'Enter' || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || (on.closest('button, a, .anything, [role="dialog"]') && (on as HTMLInputElement).value !== words.current)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (!e.repeat) latest.current()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [shown])
  if (!read || !at) return null
  const still = { onPointerDown: (e: React.PointerEvent) => e.preventDefault(), onMouseDown: (e: React.MouseEvent) => e.preventDefault() }
  return (
    <div
      ref={el} className="any-else on-desk" role="status" data-up={at.up || undefined}
      style={{ left: at.x, [at.up ? 'bottom' : 'top']: at.y, width: at.w, ...(read.area ? { '--bar': `var(--${read.area}-line)` } : {}) } as CSSProperties}
    >
      <p><b>That’s {whereOf(read)}:</b> {read.key === 'several' ? read.detail : <>{read.title}{read.detail && <span>{read.detail.replace(/\.$/, '')}</span>}</>}</p>
      <div>
        <button type="button" className="any-else-put" {...still} onClick={put}>Put it there<kbd>Enter</kbd></button>
        <button type="button" className="any-else-keep" {...still} onClick={() => setLeft(text)}>Leave it here</button>
      </div>
    </div>
  )
}
