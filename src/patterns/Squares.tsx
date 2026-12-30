import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { still } from '../calendar/Answers'
import { dayName } from '../calendar/say'
import { SkyIcon, skies } from '../calendar/skies'
import { addDays, dayText, fromKey } from '../data/dates'
import { hold } from '../desk/kit'
import { shortAt } from '../daily/sleep'
import { clamp } from '../motion'
import { homeOf, layPiles, lineOf, longOf, pilesOf, placeOf, ruleOf, stepOf, stepsOf, strengthOf, stretchOf, valueAt, weeksOf, type Laid, type Pile, type Steps, type Weeks } from './arrange'
import { FITS, LEAST, OPEN, OTHER, rulesOn, sideOf, type Answer, type Question, type Stretch } from './ask'
import type { Ways } from './along'
import { useLive } from './live'
import { dateAt, dayNumber, rowOf, type Row, type RowId, type Table } from './rows'
import { days, dayValue, rangeText, typicalText, valueText } from './say'
import type { Edge, Patterns } from './usePatterns'

/* The squares of Patterns, one for every day, and what is around them. The large page and a small window only say where things stand. */

/** What the squares are about just now. */
export interface Seen {
  it: Patterns
  weeks: Weeks
  over: Stretch
  /** What they show, and in which steps. null while nothing is written down at all. */
  id: RowId | null
  row: Row | null
  steps: Steps | null
  /** What is asked, or tried out while you type or point. */
  q: Question
  answer: Answer | null
  sorted: boolean
}
export function useSeen(it: Patterns): Seen {
  const { live, table, shown, answerTo } = it
  const q = useLive(live, (s) => s.tryout ?? s.q)
  const thing = useLive(live, (s) => s.thing)
  const back = useLive(live, (s) => s.back)
  const sorted = useLive(live, (s) => s.sorted)
  const id = thing && shown.includes(thing) ? thing : shown[0] ?? null
  const [weeks, over] = useMemo(() => [weeksOf(table, back), stretchOf(table, back)], [table, back])
  const row = id && table.rows.get(id)!
  const steps = useMemo(() => row && stepsOf(row, over), [row, over])
  const answer = q.rules.length ? answerTo(table, q, over, shown) : null
  return useMemo(() => ({ it, weeks, over, id, row, steps, q, answer, sorted: sorted && !!steps }), [it, weeks, over, id, row, steps, q, answer, sorted])
}

/** Where the squares stand: the weeks, from the column `shift` on, and the room for the piles. */
export interface Plot { x: number; y: number; pitch: number; shift: number; cols: number; piles: { x: number; y: number; w: number; h: number; largest: number } }
export interface Sorting { piles: Pile[]; out: number; laid: Laid }
export function useSorting({ it: { table }, steps, over, answer, sorted }: Seen, plot: Plot): Sorting | null {
  return useMemo(() => {
    if (!sorted || !steps) return null
    const { piles, out } = pilesOf(table, steps, over, answer?.state ?? null)
    return { piles, out, laid: layPiles(piles, plot.piles.w, plot.piles.h, plot.piles.largest, !answer) }
  }, [sorted, steps, table, over, answer, plot])
}
/** The middle of a square and its size, or null where it isn't seen. */
export function spotOf(i: number, { weeks }: Seen, plot: Plot, sorting: Sorting | null): { x: number; y: number; size: number } | null {
  if (sorting) {
    const at = sorting.laid.at.get(i)
    const { pitch } = sorting.laid
    return at ? { x: plot.piles.x + at[0] + pitch / 2, y: plot.piles.y + at[1] + pitch / 2, size: pitch } : null
  }
  const [col, line] = homeOf(weeks, i)
  return col < plot.shift || col >= plot.shift + plot.cols ? null : { x: plot.x + (col - plot.shift + 0.5) * plot.pitch, y: plot.y + (line + 0.5) * plot.pitch, size: plot.pitch }
}

/** The colour of the page it is written on. How a day was belongs to none of them, and is ink. */
export const inkOf = (id: RowId | null) => `pat-${!id || id === 'sky' || id === 'done' ? 'ink' : id === 'gym' ? 'gym' : id === 'calories' || id === 'protein' ? 'food' : rowOf(id).area === 'health' ? 'daily' : rowOf(id).area}`

interface One { day?: string; is: string; strong?: number; today: boolean; lit?: string; gone: boolean; far: boolean; x: number; y: number; k: number; from: number; wait: number }
/** One day. While a line is pulled only the ones that cross it are drawn again. */
const Square = memo(({ day, is, strong, today, lit, gone, far, x, y, k, from, wait }: One) => (
  <span
    className="pat-sq" data-day={day} data-is={is} data-s={strong} data-lit={lit} data-today={today || undefined} data-gone={gone || undefined} data-far={far || undefined}
    style={{ translate: `${x.toFixed(1)}px`, transform: `translateY(${y.toFixed(1)}px)${k === 1 ? '' : ` scale(${k.toFixed(3)})`}`, '--d': from, '--o': wait } as CSSProperties}
  ><i /></span>
))
/** All squares. Each keeps its day, so it goes along wherever that day belongs now. */
export function Squares({ seen, plot, sorting }: { seen: Seen; plot: Plot; sorting: Sorting | null }) {
  const { it: { live, table }, weeks, over, id, row, steps, answer, sorted } = seen
  const el = useRef<HTMLDivElement>(null)
  // Another thing goes over the days as a wave, from today outward.
  const last = useRef({ id, k: 0 })
  useLayoutEffect(() => {
    const box = el.current!
    if (last.current.id === id) return
    last.current = { id, k: last.current.k + 1 }
    box.dataset.wave = last.current.k % 2 ? 'a' : 'b'
    const over = setTimeout(() => delete box.dataset.wave, 1000)
    return () => clearTimeout(over)
  }, [id])
  // Written straight onto the squares: running along them draws nothing anew.
  const hovered = useLive(live, (s) => (s.hand ? null : s.hovered))
  useLayoutEffect(() => {
    if (!hovered) return
    const near = [0, ...(sorted ? [] : [-7, -1, 1, 7])].flatMap((by) => el.current!.querySelector<HTMLElement>(`[data-day="${addDays(hovered, by)}"]`) ?? [])
    near.forEach((x, k) => (x.dataset.near = k ? '1' : '0'))
    return () => near.forEach((x) => delete x.dataset.near)
  }, [hovered, sorted])
  const today = homeOf(weeks, table.n - 1)
  const cells = []
  for (let c = 0; c < weeks.cols * 7; c++) {
    const i = weeks.from + c
    if (i < 0) continue
    const [col, line] = homeOf(weeks, i)
    const v = i < table.n ? row?.values[i] ?? NaN : NaN
    const step = steps ? stepOf(steps, v) : -1
    const state = answer && i < table.n ? answer.state[i - over.from] : null
    const at = sorting?.laid.at.get(i)
    const [x, y, k] = at ? [plot.piles.x + at[0], plot.piles.y + at[1], sorting!.laid.pitch / plot.pitch] : [plot.x + (col - plot.shift) * plot.pitch, plot.y + line * plot.pitch, 1]
    const date = i < table.n ? dateAt(table, i) : undefined
    cells.push(
      <Square
        key={i} day={date} is={i >= table.n ? 'soon' : step < 0 ? 'blank' : step ? 'some' : 'none'} strong={step > 0 ? strengthOf(steps!, step) : undefined} today={i === table.n - 1}
        lit={sorting || state === null ? undefined : state === FITS ? 'yes' : state === OTHER || state === OPEN ? 'no' : 'unknown'} gone={!!sorting && !at} far={!sorting && (col < plot.shift || col >= plot.shift + plot.cols)}
        x={x} y={y} k={k} from={Math.round(Math.hypot(col - today[0], line - today[1]))} wait={(col % 7) + line}
      />,
    )
  }
  return <div ref={el} className={`pat-squares ${inkOf(id)}`} style={{ '--p': `${plot.pitch}px` } as CSSProperties}>{cells}</div>
}

/** The day under the hand, or where the arrow keys are: a ring round it, and the day in one line. */
export function Reading({ seen, plot, sorting, width }: { seen: Seen; plot: Plot; sorting: Sorting | null; width: number }) {
  const { it: { live, table, today }, id } = seen
  const hovered = useLive(live, (s) => (s.hand ? null : s.hovered))
  const pinned = useLive(live, (s) => s.pinned)
  const among = useLive(live, (s) => s.among)
  const date = hovered ?? pinned
  if (!date) return null
  const i = dayNumber(date) - dayNumber(table.start)
  const at = spotOf(i, seen, plot, sorting)
  if (!at) return null
  const note = table.notes.get(date)
  const sky = note && skies.find((s) => s.id === note.sky)
  const text = id ? dayValue(table, id, i) : '–'
  const left = clamp(at.x, 130, width - 130)
  const ring = at.size * 1.12
  return (
    <>
      <i className="pat-ring" style={{ transform: `translate(${(at.x - ring / 2).toFixed(1)}px, ${(at.y - ring / 2).toFixed(1)}px)`, width: ring, height: ring }} />
      {hovered && !among && date !== pinned && (
        <p className="pat-tip" role="status" style={{ left, top: at.y - at.size / 2 - 7 }}>
          <b>{text === '–' ? 'Nothing written' : id === 'sky' ? sky?.name : text}</b>
          <span>{date === today ? 'Today' : dayText(date, today)}{i >= table.over ? ', isn’t over yet' : note?.text ? `. ${note.text}` : ''}</span>
        </p>
      )}
    </>
  )
}

/** The names of all things, of which one is shown. A dot stands at what is clearly different on the lit days, a line under what is asked about. */
export function Things({ seen, className = '' }: { seen: Seen; className?: string }) {
  const { it, id, q, answer } = seen
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const [box, at] = [el.current!, el.current!.querySelector<HTMLElement>('[aria-pressed="true"]')]
    if (at && box.scrollWidth > box.clientWidth) box.scrollLeft = at.offsetLeft - (box.clientWidth - at.offsetWidth) / 2
  }, [id])
  const keys = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!by || e.altKey) return
    e.preventDefault()
    const to = it.shown[(it.shown.indexOf(id!) + by + it.shown.length) % it.shown.length]
    it.show(to)
    el.current!.querySelector<HTMLElement>(`[data-thing="${to}"]`)?.focus({ preventScroll: true })
  }
  return (
    <div ref={el} className={`pat-things ${className}`} role="group" aria-label="What the squares show" data-arrows onKeyDown={keys}>
      {it.shown.map((x) => {
        const clear = answer?.clear.some((c) => c.id === x)
        return <button key={x} type="button" data-thing={x} className={`${inkOf(x)}`} tabIndex={x === id ? 0 : -1} aria-pressed={x === id} data-asked={rulesOn(q, x).length > 0 || undefined} data-clear={clear || undefined} aria-label={clear ? `${rowOf(x).name}, clearly different on those days` : undefined} title={rowOf(x).about} {...still} onClick={() => it.show(x)}>{rowOf(x).name}</button>
      })}
    </div>
  )
}

const SKY = ['rough', 'grey', 'okay', 'good', 'golden']
/** A number where there is little room. */
export const short = (id: RowId, v: number, t: Table) => (id === 'sky' ? SKY[v - 1] : id === 'bed' ? shortAt(v) : id === 'classes' || id === 'letters' || id === 'done' ? String(v) : id === 'steps' || id === 'calories' ? Math.round(v).toLocaleString() : id === 'gym' || id === 'study' ? valueText(id, v, t, true).replace(' min', ' m') : valueText(id, v, t, true))
/** What the steps begin at stands between them, and where a step is one number it stands under it. */
const single = (s: Steps) => rowOf(s.id).whole && s.cuts.every((c, i) => !i || c === s.cuts[i - 1] + 1)

/**
 * Less to more: the steps of the colour, and at both ends a line to pull. What is between the lines are the days that fit. A click on a
 * step lights just those days. `k` is how large the page is drawn. Under the dots it is their line, each step as long as it really is,
 * with `along` and the words there is room for.
 */
export function Scale({ seen, wide, k, along }: { seen: Seen; wide: number; k: number; along?: { axis: Ways & { breaks: number[] }; labels: { x: number; text: string }[] } }) {
  const { it, id, steps, answer } = seen
  const { live, table } = it
  const q = useLive(live, (s) => s.q)
  const [hand, setHand] = useState<Edge | null>(null)
  const was = useRef<Question | null>(null)
  const commit = () => {
    if (!was.current) return
    const { q: now } = live.state
    it.ask(now, was.current)
    was.current = null
    setHand(null)
  }
  useEffect(() => () => { was.current = null }, [id])
  if (!id || !steps || !steps.cuts.length) return null
  const long = longOf(steps)
  const one = Math.min(wide / long, 72)
  const zero = steps.none ? 1 : 0
  const line = lineOf(q, id)
  const names = single(steps)
  const ways: Ways = along?.axis ?? {
    wide: long * one, spans: Array.from({ length: long }, (_, b) => [b * one, (b + 1) * one]),
    place: (side, v) => placeOf(steps, side, v) * one, value: (side, x) => valueAt(steps, side, x / one),
  }
  const labels = along?.labels ?? [
    ...(zero ? [{ x: one / 2, text: 'none' }] : []),
    ...(names ? steps.cuts.map((c, j) => ({ x: (j + zero + 0.5) * one, text: short(id, c, table) })) : steps.cuts.slice(1).map((c, j) => ({ x: (j + 1 + zero) * one, text: short(id, c, table) }))),
  ]
  const [from, to] = [ways.place('from', line?.from ?? null), ways.place('to', line?.to ?? null)]
  const { step, big, name } = rowOf(id)
  const on = rulesOn(q, id)
  const say = on.length ? on.map((r) => rangeText(id, r.from, r.to, table)).join(', ') : 'all of them'
  const pull = (e: React.PointerEvent, side: Edge) => {
    const start = side === 'from' ? from : to
    const before = live.state.q
    hold(e, k, {
      cursor: 'ew',
      move: ({ dx }) => { setHand(side); live.set({ hand: { x: 0, y: 0, big: '', small: '' }, hovered: null }); it.edge(id, side, ways.value(side, start + dx), false, before) },
      end: () => { setHand(null); live.set({ hand: null }); it.ask(live.state.q, before) },
      cancel: () => { setHand(null); live.set({ hand: null, q: before }) },
    })
  }
  const keys = (e: React.KeyboardEvent, side: Edge) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return it.edge(id, side, null) }
    if (!by || e.altKey) return
    e.preventDefault()
    was.current ??= live.state.q
    setHand(side)
    const v = side === 'from' ? line?.from ?? null : line?.to ?? null
    const bounds = [zero ? 0 : steps.cuts[0], steps.most]
    let next: number | null = v === null ? (side === 'from' ? (by > 0 ? steps.cuts[zero ? 0 : Math.min(1, steps.cuts.length - 1)] : null) : by < 0 ? steps.cuts.at(-1)! - (rowOf(id).whole ? 1 : 0) : null) : Math.round((v + by * (e.shiftKey ? big : step)) * 1000) / 1000
    if (next !== null && (side === 'from' ? next <= bounds[0] : next >= bounds[1])) next = null
    if (next !== null) next = clamp(next, bounds[0], bounds[1])
    it.edge(id, side, next, false, was.current)
  }
  const lit = (n: number) => !on.length || on.some((r) => { const v = n ? steps.cuts[n - 1] : 0; const next = n ? steps.cuts[n] ?? steps.most : 0; return (r.from === null || (rowOf(id).whole || !n ? v >= r.from : next > r.from)) && (r.to === null || v <= r.to) })
  return (
    <div className={`pat-scale ${inkOf(id)}`} data-held={hand ? '' : undefined} style={{ width: ways.wide }} role="group" aria-label={`${name}, from less to more`}>
      {ways.spans.map(([left, right], b) => {
        const n = b + 1 - zero
        const rule = ruleOf(steps, n)
        const text = rangeText(id, rule.from, rule.to, table)
        return (
          <button
            key={b} type="button" className="pat-step" data-s={n ? strengthOf(steps, n) : 0} data-off={!lit(n) || undefined} aria-label={`Only ${text}`} style={{ left, width: right - left }} {...still}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !e.buttons) live.set({ tryout: { rules: [...live.state.q.rules.filter((r) => r.row !== id), { row: id, ...rule }], after: live.state.q.after } }) }}
            onPointerLeave={() => it.write(live.state.text)}
            onClick={() => (on.length === 1 && on[0].from === rule.from && on[0].to === rule.to ? it.without(id) : it.rule(id, [rule]))}
          ><i /></button>
        )
      })}
      {labels.map((l) => <small key={l.x} className="pat-cut" style={{ left: l.x }}>{l.text}</small>)}
      {along?.axis.breaks.map((x) => <i key={x} className="pat-break" style={{ left: x }} />)}
      {(['from', 'to'] as const).map((side) => {
        const v = side === 'from' ? line?.from ?? null : line?.to ?? null
        return (
          <span
            key={side} className="pat-pull" data-side={side} data-on={v !== null || undefined} style={{ left: side === 'from' ? from : to }} role="slider" tabIndex={0} data-arrows
            aria-label={`${name}, ${side === 'from' ? 'at least' : 'at most'}`} aria-valuemin={Math.round(steps.cuts[0])} aria-valuemax={Math.round(steps.most)} aria-valuenow={v ?? Math.round(side === 'from' ? steps.cuts[0] : steps.most)} aria-valuetext={v === null ? 'No line. The arrow keys draw one' : say}
            onPointerDown={(e) => pull(e, side)} onKeyDown={(e) => keys(e, side)} onKeyUp={commit} onBlur={commit}
          ><i /></span>
        )
      })}
      {hand && <b className="pat-says">{say}{answer && <span>{days(answer.lit)}</span>}</b>}
    </div>
  )
}

/** Over each pile what its days are and what is typical of them, under each bar what it holds, and the ground they stand on. */
export function PileWords({ seen, plot, sorting }: { seen: Seen; plot: Plot; sorting: Sorting }) {
  const { it: { table }, id, row, steps, q, answer } = seen
  const { piles, laid } = sorting
  const { x, y, h } = plot.piles
  const typically = (list: number[]) => {
    const side = sideOf(row!, list)
    if (side.n < LEAST || (id === 'sky' && !answer)) return ''
    return rowOf(id!).often ? `${rowOf(id!).name.toLowerCase()} on ${side.some}` : `typically ${typicalText(id!, side, table)}`
  }
  return (
    <div className="pat-piles" aria-live="polite">
      {piles.map((p, k) => {
        const at = laid.piles[k]
        const sky = p.key.startsWith('sky') ? skies[+p.key.slice(3) - 1] : null
        const usual = typically(p.bars.flat())
        return (
          <div key={p.key}>
            <p className="pat-pile" data-tight={at.room < 100 || undefined} style={{ left: x + at.x, top: y + h - at.tall - 8, width: Math.max(at.room - 6, 40) }}>
              <b>{sky ? <><SkyIcon sky={sky.id} size={17} />{at.room < 100 ? p.days : days(p.days)}</> : p.key === 'all' ? days(p.days) : `${p.days} ${p.key === 'fits' ? q.after ? 'after those' : 'of those' : 'others'}`}</b>
              {usual && <span>{at.room < 100 ? usual.replace('typically ', '') : usual}</span>}
            </p>
            <i className="pat-ground" style={{ left: x + at.x, top: y + h, width: at.w }} />
            {sky ? <small className="pat-under" style={{ left: x + at.x, top: y + h + 7, width: at.w }} data-first="">{sky.name.replace(/^An? | day$/g, '')}</small> : at.bars.map((b, n) => {
              const text = steps!.none && !n ? 'none' : short(id!, steps!.cuts[n - (steps!.none ? 1 : 0)], table)
              return (b.w >= 38 || !n || n === at.bars.length - 1) && <small key={n} className="pat-under" data-first={b.w < 38 && !n ? '' : undefined} data-last={b.w < 38 && n ? '' : undefined} style={{ left: x + b.x, top: y + h + 7, width: b.w }}>{text}</small>
            })}
          </div>
        )
      })}
    </div>
  )
}

/** The months over the weeks, and the days of the week beside them. A click asks about just those. */
export function Edges({ seen, plot, names = [1, 3, 5] }: { seen: Seen; plot: Plot; names?: number[] }) {
  const { it, weeks, q } = seen
  const { table, today, live } = it
  const hovered = useLive(live, (s) => (s.hand ? null : s.hovered))
  const months = useMemo(() => {
    const out: { col: number; first: string; key: string }[] = []
    for (let c = plot.shift; c < plot.shift + plot.cols; c++) {
      const sunday = dateAt(table, weeks.from + c * 7 + 6)
      const key = sunday.slice(0, 7)
      if (out.at(-1)?.key === key) continue
      out.push({ col: c, key, first: `${key}-01` })
    }
    // A month of which only the end is there gives its place to the next.
    return out.filter((m, i) => i || !out[1] || (out[1].col - m.col) * plot.pitch >= 40)
  }, [table, weeks, plot])
  const dates = rulesOn(q, 'dates')[0]
  const at = hovered && homeOf(weeks, dayNumber(hovered) - dayNumber(table.start))
  return (
    <div className="pat-edges">
      {months.map((m) => {
        const [year, month] = m.key.split('-').map(Number)
        const last = `${m.key}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`
        const [a, b] = [m.first < table.start ? table.start : m.first, last > today ? today : last]
        const on = !!dates && dates.from === dayNumber(a) && dates.to === dayNumber(b)
        return (
          <button key={m.key} type="button" className="pat-month" disabled={m.first > today} aria-pressed={on} data-near={hovered?.startsWith(m.key) || undefined} style={{ left: plot.x + (m.col - plot.shift) * plot.pitch, top: plot.y - 27 }} {...still} onClick={() => (on ? it.without('dates') : it.stretch(a, b))}>
            {fromKey(m.first).toLocaleDateString(undefined, month === 1 ? { month: 'short', year: 'numeric' } : { month: 'short' })}
          </button>
        )
      })}
      {[1, 2, 3, 4, 5, 6, 0].map((d, line) => (
        <button key={d} type="button" className="pat-weekday" data-shy={!names.includes(d) || undefined} data-near={at?.[1] === line || undefined} aria-pressed={rulesOn(q, 'weekday').some((r) => r.from === d)} aria-label={`Only ${dayName(d, 'long')}`} style={{ left: plot.x - 44, top: plot.y + line * plot.pitch, height: plot.pitch }} {...still} onClick={() => it.toggle('weekday', d)}>{dayName(d)}</button>
      ))}
    </div>
  )
}
