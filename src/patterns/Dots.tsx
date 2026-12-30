import { memo, useMemo, type CSSProperties } from 'react'
import { still } from '../calendar/Answers'
import { dayText } from '../data/dates'
import { clamp } from '../motion'
import { strengthOf, stepOf, type Steps } from './arrange'
import { ENOUGH, FITS, OTHER } from './ask'
import { axisOf, layHeaps, roomFor, STATION, type Axis } from './along'
import { useLive } from './live'
import { dateAt, dayNumber, rowOf, type Row } from './rows'
import { dayValue, found, missingText, typicalText } from './say'
import { inkOf, short, type Seen } from './Squares'

/** Where the dots stand on the large page. */
export interface Room { x: number; y: number; w: number; h: number }
interface Line { days: number[]; base: number; heap: [number, number][]; words: string; typical: { x: number; text: string } | null }
export interface Dotted { axis: Axis; labels: { x: number; text: string }[]; size: number; lines: Line[]; missing: string; clear: boolean }
const LARGEST = 26
/** Under each of two lines there is room for its words, and over each for some air. */
const [WORDS, OVER] = [27, 14]

/**
 * The days on the line of what is shown. With a question about something else they lie on two lines, the ones that fit above. A question
 * about what is shown is only a part of the line, so there it stays one.
 */
export function useDots(seen: Seen, room: Room | null): Dotted | null {
  const { it: { table }, id, row, steps, over, q, answer, weeks } = seen
  return useMemo(() => {
    if (!room || !id || !row || !steps?.cuts.length) return null
    const all: number[] = []
    let gone = 0
    for (let i = over.from; i < Math.min(over.from + over.n, table.over); i++) {
      if (answer && answer.state[i - over.from] !== FITS && answer.state[i - over.from] !== OTHER) continue
      if (Number.isNaN(row.values[i])) gone++
      else all.push(i)
    }
    const axis = axisOf(steps, knownOf(row, over.from, Math.min(over.from + over.n, table.over)), room.w)
    const own = answer?.rows.get(id)
    const two = !!answer && !own?.asked && all.length > 0
    const parts = two ? [FITS, OTHER].map((s) => all.filter((i) => answer.state[i - over.from] === s)) : [all]
    const single = rowOf(id).whole ? (axis.wide / Math.max(1, axis.marks.length)) * 0.8 : STATION + 8
    const { size, heaps, tall } = layHeaps(parts.map((p) => p.map((i) => axis.x(row.values[i]))), room.h - (two ? 2 * (WORDS + OVER) : 0), LARGEST, single)
    // The words above compare just these two, or they don't name a typical day at all.
    const said = two && answer.lit >= ENOUGH && answer.others >= ENOUGH && found(answer, q, id).main === own && own && !own.few && !row.def.often ? own : null
    const low = room.h - (two ? WORDS : 0)
    // The upper line stays where it is, unless the days under it need more.
    const bases = two ? [Math.max(tall[0], Math.min(room.h * 0.46, low - tall[1] - OVER - WORDS)), low] : [low]
    const lines = parts.map((list, k): Line => {
      const side = said && (k ? said.others : said.lit)
      return { days: list, base: bases[k], heap: heaps[k], words: two ? `${list.length} ${k ? (list.length === 1 ? 'other' : 'others') : q.after ? 'after those' : 'of those'}` : '', typical: side ? { x: axis.x(side.typical), text: `typically ${typicalText(id, side, table)}` } : null }
    })
    return { axis, labels: roomFor(axis.marks.map((m) => ({ x: m.x, text: !m.v && steps.none ? 'none' : `${short(id, m.v, table)}${m.beyond ? '+' : ''}` }))), size, lines, missing: gone ? `${missingText(id, gone)}.` : '', clear: !!said && answer!.clear.includes(said) }
    // The weeks on the page are part of `over`.
  }, [room, id, row, steps, over, table, q, answer, weeks])
}
const knownOf = (row: Row, from: number, to: number) => Array.from(row.values.subarray(Math.max(0, from), to)).filter((v) => !Number.isNaN(v))

/** The dots, their lines, and the day under the hand. A dot and its square are the same day: what lights one lights the other. */
export function Dots({ seen, room, dots, wide, k }: { seen: Seen; room: Room; dots: Dotted; wide: number; k: number }) {
  const { it, id, row, steps, answer, over, sorted } = seen
  const { live, table, today } = it
  const { size, lines, axis, clear } = dots
  const hovered = useLive(live, (s) => (s.hand ? null : s.hovered))
  const pinned = useLive(live, (s) => s.pinned)
  const among = useLive(live, (s) => s.among)
  const spots = useMemo(() => lines.flatMap((l) => l.days.map((i, n) => ({ i, x: l.heap[n][0], y: l.base - l.heap[n][1] }))), [lines])
  /** From less to more, the way the arrow keys go along them. */
  const along = useMemo(() => [...spots].sort((a, b) => row!.values[a.i] - row!.values[b.i] || a.i - b.i), [spots, row])
  const date = hovered ?? pinned
  const on = date ? spots.find((s) => s.i === dayNumber(date) - dayNumber(table.start)) : undefined
  /** The nearest one, so that it isn't a matter of hitting a small dot. */
  const under = (e: React.PointerEvent | React.MouseEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    const [x, y] = [(e.clientX - box.left) / k, (e.clientY - box.top) / k]
    let [best, far] = [null as number | null, Math.max(size, 14)]
    for (const s of spots) { const d = Math.hypot(s.x - x, s.y - y); if (d < far) [best, far] = [s.i, d] }
    return best === null ? null : dateAt(table, best)
  }
  const keys = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Enter' && hovered) { e.preventDefault(); e.stopPropagation(); return it.pin(hovered) }
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (!by || !along.length) return
    e.preventDefault()
    const at = on ? along.indexOf(on) : -1
    live.set({ hovered: dateAt(table, along[at < 0 ? (by > 0 ? 0 : along.length - 1) : clamp(at + by, 0, along.length - 1)].i), pinned: null, among: true })
  }
  return (
    <div
      className={`pat-dots ${inkOf(id)}`} data-gone={sorted || undefined} inert={sorted} style={{ left: room.x, top: room.y, width: room.w, height: room.h, '--p': `${size}px` } as CSSProperties}
      role="group" tabIndex={0} data-arrows aria-label={`${rowOf(id!).name}, the same days from less to more. The arrow keys go along them`} {...still}
      onPointerMove={(e) => { if (e.movementX || e.movementY) { const d = under(e); live.set({ hovered: d, among: !!d }) } }} onPointerLeave={() => live.set({ hovered: null, among: false })}
      onClick={(e) => { const d = under(e); if (d) it.pin(d) }} onBlur={() => { if (live.state.among) live.set({ hovered: null, among: false }) }} onKeyDown={keys}
    >
      {lines.map((l, n) => (
        <div key={n}>
          {l.words && <i className="pat-dots-line" style={{ top: l.base }} />}
          {l.words && <span className="pat-dots-words" data-right={(l.typical && l.typical.x < axis.wide * 0.45) || undefined} style={{ top: l.base + 5 }}>{l.words}</span>}
          {l.typical && <b className="pat-typical" data-clear={clear || undefined} style={{ left: l.typical.x, top: l.base, '--by': `${-clamp(((l.typical.x - 60) / (axis.wide - 120)) * 100, 0, 100).toFixed(0)}%` } as CSSProperties}><i /><span>{l.typical.text}</span></b>}
        </div>
      ))}
      {spots.map((s) => <DotOf key={s.i} day={dateAt(table, s.i)} x={s.x} y={s.y} strong={stepsOn(steps!, row!.values[s.i])} light={!!answer && answer.state[s.i - over.from] !== FITS} />)}
      {on && <i className="pat-dot-ring" style={{ transform: `translate(${on.x.toFixed(1)}px, ${on.y.toFixed(1)}px)` }} />}
      {on && among && hovered && hovered !== pinned && (
        <p className="pat-tip" role="status" style={{ left: clamp(room.x + on.x, 130, wide - 130) - room.x, top: on.y - size / 2 - 7 }}>
          <b>{id === 'sky' ? short('sky', row!.values[on.i], table) : dayValue(table, id!, on.i)}</b><span>{dayText(hovered, today)}</span>
        </p>
      )}
    </div>
  )
}
const stepsOn = (s: Steps, v: number) => { const at = stepOf(s, v); return at > 0 ? strengthOf(s, at) : 0 }
const DotOf = memo(({ day, x, y, strong, light }: { day: string; x: number; y: number; strong: number; light: boolean }) => (
  <span className="pat-dot" data-day={day} data-s={strong} data-light={light || undefined} style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}><i /></span>
))
