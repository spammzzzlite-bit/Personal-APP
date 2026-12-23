import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { still } from '../calendar/Answers'
import { addDays, dayText, fromKey } from '../data/dates'
import { DAYS } from '../health/useDays'
import { MARGIN, type Stage } from '../layout'
import { readSteps } from '../steps/walks'
import { amountText } from '../supplements/kinds'
import { readWeight, weightText } from '../weight/trend'
import { readMl } from './Figure'
import { Pill } from './PillList'
import { weekPlaces } from './places'
import { atText, longText, readNight, shortAt, spanText, steadyText, usualOf, type Night } from './sleep'
import { mlText, type Habits, type What } from './useHabits'

const NAMES: Record<What, string> = { sleep: 'Sleep', weight: 'Weight', steps: 'Steps', water: 'Water', supplements: 'Supplements' }
type Typed = Exclude<What, 'supplements'>
const middle = (list: number[]) => { const s = [...list].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 }

/** The last four weeks of everything, over the same days as the bars. What the bars show isn't here twice. Every day can be written in. */
export function Weeks({ stage, habits }: { stage: Stage; habits: Habits }) {
  const { today, back, day, show, hovered, pinned, unit, spots, dosesBy } = habits
  const { top, height } = weekPlaces(stage)
  const width = (stage.w - 2 * MARGIN) / DAYS
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1 - back)), [today, back])
  const bands = (['sleep', 'weight', 'steps', 'water', 'supplements'] as What[]).filter((b) => b !== show)
  const each = height / bands.length
  const body = each - 42
  const [edit, setEdit] = useState<{ what: Typed; date: string; text: string } | null>(null)
  const [near, setNear] = useState<string | null>(null)
  const at = days.indexOf(day)
  const marked = hovered || pinned ? at : -1

  const said = (what: Typed, date: string): string => {
    if (what === 'sleep') { const n = habits.slept(date); return n ? `${shortAt(n.from)} to ${shortAt(n.to)}` : '' }
    if (what === 'weight') { const v = habits.heavy(date); return v === null ? '' : weightText(v) }
    const v = habits.amount(what, date)
    return v ? (what === 'steps' ? String(v) : mlText(v)) : ''
  }
  const read = (e: NonNullable<typeof edit>): (() => void) | string | null => {
    const { what, date, text } = e
    if (text.trim() === said(what, date)) return null
    if (!text.trim()) return what === 'weight' ? () => habits.weigh(null, { date }) : what === 'sleep' ? () => habits.rest(null, { date }) : () => habits.put(what, 0, { date })
    if (what === 'sleep') {
      const r = readNight(text, { usual: usualOf(nights.flatMap((n) => (n ? [n] : []))), latest: habits.latestOn(date), bare: true })
      return !r || 'why' in r ? r?.why ?? 'Like 1 to 9.' : () => habits.rest(r.night, { date })
    }
    const v = what === 'weight' ? readWeight(text, unit) : what === 'steps' ? readSteps(text, habits.amount('steps', date)) : readMl(text, habits.amount('water', date))
    return v === null ? `Like ${what === 'weight' ? '72.4' : what === 'steps' ? '8200' : '2.5 l'}.` : what === 'weight' ? () => habits.weigh(v, { date }) : () => habits.put(what, v, { date })
  }
  /** Leaves the field: what can be read is saved. `by` goes on to another day. */
  const leave = (by = 0) => {
    if (!edit) return
    const to = read(edit)
    if (typeof to === 'string' && by) return
    if (typeof to === 'function') to()
    const next = by && addDays(edit.date, by)
    setEdit(next && next <= today && days.includes(next) ? { what: edit.what, date: next, text: said(edit.what, next) } : null)
  }

  const nights = days.map((d) => habits.slept(d))
  const written = nights.filter((n): n is Night => !!n)
  const usual = usualOf(written)
  const [from, to] = [Math.min(-60, ...written.map((n) => n.from)) - 20, Math.max(600, ...written.map((n) => n.to)) + 20]
  const clock = (m: number) => ((m - from) / (to - from)) * body
  const line = days.map((d) => habits.trendOn(d))
  const heavy = days.map((d) => habits.heavy(d))
  const known = [...line, ...heavy].filter((v): v is number => v !== null)
  const aim = habits.aimOn('weight', today)
  const near_ = aim !== null && known.length && aim > Math.min(...known) - 3 && aim < Math.max(...known) + 3 ? [aim] : []
  const [low, high] = known.length ? [Math.min(...known, ...near_) - 0.3, Math.max(...known, ...near_) + 0.3] : [0, 1]
  const yOf = (v: number) => (1 - (v - low) / (high - low)) * body

  const value = (b: What): string => {
    const date = marked < 0 ? null : day
    if (b === 'supplements') {
      if (near) return near
      const n = date ? dosesBy.get(date)?.size ?? 0 : 0
      return date ? (n ? `${n} of ${Math.max(n, habits.listed(date))}` : '–') : ''
    }
    if (date) {
      if (b === 'sleep') { const n = habits.slept(date); return n ? `${longText(n.to - n.from)}, ${spanText(n)}` : '–' }
      if (b === 'weight') { const v = habits.heavy(date); return v === null ? '–' : `${weightText(v)} ${unit}` }
      const v = habits.amount(b, date)
      return v ? (b === 'steps' ? v.toLocaleString() : mlText(v)) : '–'
    }
    if (b === 'sleep') return steadyText(usual) ?? ''
    if (b === 'weight') {
      const all = line.filter((v): v is number => v !== null)
      const by = all.length ? all.at(-1)! - all[0] : 0
      return all.length > 1 ? (Math.abs(by) < 0.05 ? 'The line is where it was' : `${weightText(Math.abs(by))} ${unit} ${by < 0 ? 'less' : 'more'} at the end`) : ''
    }
    const all = days.map((d) => habits.amount(b, d)).filter(Boolean)
    return all.length > 2 ? `Typically ${b === 'steps' ? (Math.round(middle(all) / 100) * 100).toLocaleString() : mlText(Math.round(middle(all) / 50) * 50)}, from ${all.length} days` : ''
  }

  const column = (b: Typed, date: string, i: number) => {
    let inside = null
    if (b === 'sleep') {
      const n = nights[i]
      inside = n && <i className="week-night" data-rough={n.rough || undefined} style={{ top: clock(n.from), height: clock(n.to) - clock(n.from) }} />
    } else if (b === 'weight') inside = heavy[i] !== null && <i className="week-dot" style={{ top: yOf(heavy[i]!) }} />
    else {
      const most = Math.max(b === 'steps' ? 6000 : 2000, ...days.map((d) => Math.max(habits.amount(b, d), habits.aimOn(b, d) ?? 0)))
      const goal = habits.aimOn(b, date)
      const v = habits.amount(b, date)
      inside = <>{v > 0 && <i className={b === 'water' ? 'week-bar wet' : 'week-bar'} style={{ height: Math.max(3, (v / most) * body) }} />}{goal !== null && <i className="week-goal" style={{ bottom: (goal / most) * body }} />}</>
    }
    return (
      <button
        key={date} type="button" className="week-cell" style={{ left: i * width, width, '--nth': i } as CSSProperties} data-at={i === marked || undefined}
        aria-label={`${NAMES[b]}, ${dayText(date, today)}: ${said(b, date) || 'nothing yet'}. Click to write it`} {...still}
        onPointerMove={(e) => day !== date && (e.movementX || e.movementY) && habits.setHovered(date)} onClick={() => { leave(); setEdit({ what: b, date, text: said(b, date) }) }}
      >{inside}</button>
    )
  }
  const path = line.map((v, i) => (v === null ? '' : `${i && line[i - 1] !== null ? 'L' : 'M'}${(i + 0.5) * width} ${yOf(v).toFixed(1)}`)).join('')
  const problem = edit && edit.text.trim() ? read(edit) : null
  return (
    <div className="weeks" style={{ left: MARGIN, top, width: stage.w - 2 * MARGIN, height }} onPointerLeave={() => { habits.setHovered(null); setNear(null) }}>
      {marked >= 0 && <i className="week-at" style={{ left: marked * width, width }} />}
      {bands.map((b, n) => (
        <section key={b} className="week-band" aria-label={NAMES[b]} style={{ top: n * each, height: each, '--row': n } as CSSProperties}>
          <h2>{b === 'weight' ? NAMES[b] : <button type="button" title="Show it in the bars" {...still} onClick={() => habits.setShow(b)}>{NAMES[b]}</button>}<span>{value(b)}</span></h2>
          <div className="week-body" style={{ height: body }}>
            {b === 'sleep' && <>
              {usual && usual.nights >= 4 && [usual.from, usual.to].map((m, i) => <b key={i} className="week-usual" style={{ top: clock(m - usual.give), height: clock(m + usual.give) - clock(m - usual.give) }} />)}
              {[0, 240, 480].map((m) => <em key={m} style={{ top: clock(m) }}>{atText(m).replace(':00 ', ' ')}</em>)}
            </>}
            {b === 'weight' && spots.length > 0 && known.length > 0 && <svg width={stage.w - 2 * MARGIN} height={body} aria-hidden="true">
              {near_.length > 0 && <path className="week-aim" d={`M0 ${yOf(aim!)}H${stage.w - 2 * MARGIN}`} />}
              <path className="week-line" d={path} pathLength={1} />
            </svg>}
            {b === 'supplements' ? <Squares habits={habits} days={days} width={width} height={body} marked={marked} onNear={setNear} /> : days.map((d, i) => column(b as Typed, d, i))}
            {edit?.what === b && (
              <span className="week-edit" style={{ left: Math.min(stage.w - 2 * MARGIN - 126, Math.max(0, (days.indexOf(edit.date) + 0.5) * width - 63)), top: Math.max(0, body / 2 - 19) }}>
                <input
                  key={edit.date} autoFocus autoComplete="off" value={edit.text} aria-label={`${NAMES[edit.what]}, ${dayText(edit.date, today)}`} data-puzzled={typeof problem === 'string' || undefined}
                  placeholder={{ sleep: '1 to 9', weight: '72.4', steps: '8200', water: '2 l' }[edit.what]} onFocus={(e) => e.target.select()} onChange={(e) => setEdit({ ...edit, text: e.target.value })} onBlur={() => leave()}
                  onKeyDown={(e) => {
                    if (!['Tab', 'Enter', 'Escape'].includes(e.key)) return
                    e.preventDefault()
                    e.stopPropagation()
                    if (e.key === 'Escape') setEdit(null)
                    else if (e.key === 'Tab') leave(e.shiftKey ? -1 : 1)
                    else if (typeof problem !== 'string') leave()
                  }}
                />
                <small role={typeof problem === 'string' ? 'alert' : undefined}>{typeof problem === 'string' ? problem : `${dayText(edit.date, today)}. Tab for the next`}</small>
              </span>
            )}
          </div>
        </section>
      ))}
    </div>
  )
}

/** A row for each thing you take, a square for each day. A click fills one, and with the button held you go over several. */
function Squares({ habits, days, width, height, marked, onNear }: { habits: Habits; days: string[]; width: number; height: number; marked: number; onNear: (name: string | null) => void }) {
  const { list, dosesBy, today } = habits
  const rows = useMemo(() => {
    const all = new Map(list.map((s) => [s.id, { id: s.id, name: s.name, tint: s.tint, drawing: s.drawing, much: amountText(s), on: true }]))
    // What is off your list now, but was taken in these days, still has its row.
    for (const d of days) dosesBy.get(d)?.forEach((of, id) => { if (!all.has(id)) all.set(id, { id, name: of[0].name, tint: of[0].tint, drawing: of[0].drawing, much: amountText(of[0]), on: false }) })
    return [...all.values()]
  }, [list, days, dosesBy])
  const [run, setRun] = useState<{ to: boolean; cells: Map<string, { id: string; date: string }> } | null>(null)
  const live = useRef(run)
  live.current = run
  const stop = useRef<() => void>(() => undefined)
  useEffect(() => () => stop.current(), [])
  const has = (id: string, date: string) => dosesBy.get(date)?.has(id) ?? false
  const start = (id: string, date: string) => {
    setRun((live.current = { to: !has(id, date), cells: new Map([[id + date, { id, date }]]) }))
    const end = () => {
      stop.current()
      const { to, cells } = live.current!
      setRun(null)
      habits.mark([...cells.values()], to)
    }
    stop.current = () => { window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end) }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const over = (id: string, date: string) => {
    const r = live.current
    if (!r || date > today || has(id, date) === r.to || r.cells.has(id + date)) return
    setRun((live.current = { ...r, cells: new Map([...r.cells, [id + date, { id, date }]]) }))
  }
  if (!rows.length) return <p className="line-note">Nothing on your list yet.</p>
  const high = Math.min(20, height / rows.length)
  return (
    <>
      {rows.map((s, r) => <span key={s.id} className="week-pill" title={s.name} style={{ top: (r + 0.5) * high - 15 }}><Pill drawing={s.drawing} tint={s.tint} /></span>)}
      {rows.map((s, r) => days.map((d, i) => {
        const filled = run?.cells.has(s.id + d) ? run.to : has(s.id, d)
        return (
          <button
            key={s.id + d} type="button" className="week-square" data-on={filled || undefined} data-at={i === marked || undefined} disabled={!s.on && !has(s.id, d)} aria-pressed={filled}
            aria-label={`${s.name}, ${fromKey(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}`}
            style={{ left: i * width, top: r * high, width, height: high, '--tint': `var(--food-${s.tint})` } as CSSProperties}
            onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.releasePointerCapture?.(e.pointerId); start(s.id, d) }}
            onPointerEnter={() => { over(s.id, d); onNear(`${s.name}${s.much ? `, ${s.much}` : ''}`) }}
            onPointerMove={(e) => habits.day !== d && (e.movementX || e.movementY) && habits.setHovered(d)}
            onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) habits.mark([{ id: s.id, date: d }], !has(s.id, d)) }}
          ><i /></button>
        )
      }))}
    </>
  )
}
