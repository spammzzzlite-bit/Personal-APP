import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { asOne, type Undoer } from '../health/useUndo'
import { isGyms } from '../health/useGym'
import { useLive } from '../patterns/live'
import { askedIn, elsewhere, lineOn, whereOf } from './belongs'
import { countOf } from './readers'
import type { World } from './world'
import './elsewhere.css'

/** The field on the page with these words in it. */
const fieldWith = (text: string) => [...document.querySelectorAll('input')].find((el) => el.value === text && !el.closest('.anything') && el.getBoundingClientRect().width > 0) ?? null

/** Under the line of any page: whose words they are, when they plainly aren't for this one. Enter puts them there. */
export function Elsewhere({ world, here, k = 1, onDone }: { world: World; here: Undoer; k?: number; /** `many` when several things were saved at once, all of them named in `said`. */ onDone: (by: Undoer[], said: string, many: boolean) => void }) {
  // The line of Patterns is drawn on its own.
  useLive(world.patterns.live, (s) => (here === 'patterns' ? s.text : ''))
  // What of a workout isn't clear is asked in the gym itself.
  const line = here === 'gym' && isGyms(world.gym.typed) ? null : lineOn(here, world)
  const text = line?.text.trim() ? line.text : ''
  /** You said they stay where they are. */
  const [left, setLeft] = useState('')
  useEffect(() => { if (!text) setLeft('') }, [text])
  const read = useMemo(() => (line && text && !(left && text.startsWith(left)) ? elsewhere(line, world) : null), [text, line?.day, left, here, world.gym.store, world.gym.typed, world.daily.parts, world.money.parts, world.college.understood, world.outreach.reading])
  /** A question is answered where it is typed. */
  const asked = useMemo(() => (line && text && !read ? askedIn(line, world) : null), [text, read, here, world.gym.store, world.college.understood])
  const answer = asked && typeof asked === 'object' ? asked : null
  const [at, setAt] = useState<{ x: number; y: number; w: number; tall: number; up: boolean } | null>(null)
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const field = (read || asked) && fieldWith(text)
    if (!field) return setAt(null)
    const box = field.getBoundingClientRect()
    // In a small box it stands over all the answers under the name, which are about something else.
    const small = field.closest('[role="dialog"]')?.getBoundingClientRect()
    const line = small ?? field.closest('.write-line, .lift-line')?.getBoundingClientRect() ?? box
    const up = box.bottom + 110 > window.innerHeight
    const w = Math.min(Math.max(line.width / k, 330), 460)
    const y = up ? window.innerHeight - box.top : box.bottom
    const next = { x: Math.max(8, Math.min(line.left / k, window.innerWidth / k - w - 8)), y: y / k + 9, w, tall: small && !up ? (small.bottom - y) / k - 9 : 0, up }
    setAt((was) => (was && (Object.keys(next) as (keyof typeof next)[]).every((x) => was[x] === next[x]) ? was : next))
  }, [read, asked, text, k])

  const put = () => {
    if (line && answer) {
      line.clear()
      answer.go(world)
      return
    }
    if (!line || !read) return
    asOne(() => { read.does() })
    line.clear()
    // The strip about what was kept says it.
    if (read.by[0] === 'later') return
    const many = countOf(read) > 1
    onDone(read.by, `In ${whereOf(read)} now: ${many ? read.names ?? read.detail : read.title.replace(/\.$/, '')}.`, many)
  }
  const words = useRef(text)
  words.current = text
  const latest = useRef(put)
  latest.current = put
  const shown = (!!read || !!asked) && !!at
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
  if ((!read && !asked) || !at) return null
  const still = { onPointerDown: (e: React.PointerEvent) => e.preventDefault(), onMouseDown: (e: React.MouseEvent) => e.preventDefault() }
  const place = { left: at.x, [at.up ? 'bottom' : 'top']: at.y, width: at.w, minHeight: at.tall }
  if (!read) return (
    <div ref={el} className="any-else on-desk" role="status" data-up={at.up || undefined} style={{ ...place, ...(answer ? { '--bar': `var(--${answer.area}-line)` } : {}) } as CSSProperties}>
      {answer ? <p><b>{answer.title}</b><span>{answer.note}.</span>{answer.lines?.slice(0, 5).map(([name, value]) => <span key={name}>{name}: {value}</span>)}</p> : <p>{asked as string}</p>}
      {answer && <div><button type="button" className="any-else-put" {...still} onClick={put}>Open {answer.where}<kbd>Enter</kbd></button></div>}
    </div>
  )
  return (
    <div
      ref={el} className="any-else on-desk" role="status" data-up={at.up || undefined}
      style={{ ...place, ...(read.area ? { '--bar': `var(--${read.area}-line)` } : {}) } as CSSProperties}
    >
      <p><b>That’s {whereOf(read)}:</b> {read.key === 'several' ? read.detail : <>{read.title}{read.detail && <span>{read.detail.replace(/\.$/, '')}</span>}</>}</p>
      <div>
        <button type="button" className="any-else-put" {...still} onClick={put}>Put it there<kbd>Enter</kbd></button>
        <button type="button" className="any-else-keep" {...still} onClick={() => { setLeft(text); if (here === 'todos') world.todos.setStays(text) }}>Leave it here</button>
      </div>
    </div>
  )
}
