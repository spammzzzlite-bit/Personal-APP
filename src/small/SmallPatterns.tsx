import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { World } from '../anything/world'
import { Choice, still } from '../calendar/Answers'
import { MonthGrid } from '../calendar/MonthGrid'
import { dayName } from '../calendar/say'
import { skies, SkyIcon } from '../calendar/skies'
import { addDays, dayText, daysBetween, fromKey } from '../data/dates'
import { Way } from '../desk/kit'
import type { Links } from '../desk/module'
import { clamp, reducedMotion } from '../motion'
import { About } from '../patterns/About'
import { FITS, NOTHING, UNKNOWN, type Answer, type Question } from '../patterns/ask'
import { canvasBox, Lanes, patternsAt, WORDS } from '../patterns/drawing'
import { wordsOn } from '../patterns/Labels'
import { useLineKeys, useLinePull } from '../patterns/Lines'
import { stretchOf, useLive } from '../patterns/live'
import { waysOf } from '../patterns/Look'
import { Acts, Ask, Change, held as together, Kept } from '../patterns/PatternsPanel'
import type { View } from '../patterns/PatternsWorld'
import { bodyOf, lineDown, padOf, scaleOf } from '../patterns/places'
import { dateAt, dayNumber, isRow, rowOf, type RowId } from '../patterns/rows'
import { days, dayValue, nameOfQuestion, rangeText, restText, sentence, shortDate } from '../patterns/say'
import { BEGINS, type Edge, type Patterns } from '../patterns/usePatterns'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { DATES, inOrder, inShort, KNOB, narrowPlaces, runsOf, SLIM } from './lanes'
import { Sheet } from './Sheet'
import { follow, pageWidth } from './touch'
import './patterns-small.css'

/** What you can pull in, or the days of the week. */
type Pick = RowId | 'weekday'

export function SmallPatterns({ world }: { world: World }) {
  const { patterns: it, links, hour } = world
  return it.begun ? <Asking it={it} links={links} hour={hour} /> : <Beginning it={it} links={links} />
}

const topOf = (el: Element | null) => { const main = el?.closest('.s-main'); if (main) main.scrollTop = 0 }

/**
 * Patterns in a narrow window: one row at a time is tall enough to pull a line in it, and what comes out stands over it in
 * words while you pull. All the others follow below over the same days, what differs clearly first.
 */
function Asking({ it, links, hour }: { it: Patterns; links: Links; hour: number }) {
  const { live, table, today, shown } = it
  const asking = useLive(live, (s) => s.tryout ?? s.q)
  const q = useLive(live, (s) => s.q)
  const span = useLive(live, (s) => s.span)
  const back = useLive(live, (s) => s.back)
  const pulled = useLive(live, (s) => !!s.hand)
  const pinned = useLive(live, (s) => s.pinned)
  const about = useLive(live, (s) => s.about?.row ?? null)
  const root = useRef<HTMLDivElement>(null)

  // The row you pull in. A question that comes from elsewhere brings its own.
  const [picked, pick] = useState<Pick>(() => rowIn(q) ?? (table.rows.has('sleep') ? 'sleep' : shown[0] ?? 'weekday'))
  const asked = q.rules.map((r) => r.row).join()
  useEffect(() => {
    const next = rowIn(q)
    if (next && !q.rules.some((r) => r.row === picked)) pick(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked])

  const look = useMemo(() => [...new Set([...it.lookAt(asking), ...(isRow(picked) && table.rows.has(picked) ? [picked] : [])])], [it, asking, picked, table])
  const { from, n } = stretchOf(table, span, back)
  const on = asking.rules.length > 0
  const answer = on ? it.answerTo(table, asking, { from, n }, look) : null

  // While something is still moving the rows stay where they are. After that the clear ones come up.
  const now = answer?.clear.map((c) => c.id).join() ?? ''
  const [settled, settle] = useState(now)
  useEffect(() => {
    if (pulled || now === settled) return
    const wait = setTimeout(() => settle(now), 280)
    return () => clearTimeout(wait)
  }, [now, settled, pulled])
  const order = useMemo(() => inOrder(look, settled.split(',').filter(isRow), picked), [look, settled, picked])

  const width = pageWidth() - 32
  const tall = clamp(Math.round(window.innerHeight * 0.185), 108, 176)
  const view = useMemo(() => {
    const has = isRow(picked) && look.includes(picked)
    const ids: RowId[] = [...(has ? [picked as RowId] : []), ...order.clear, ...order.rest]
    // The first one says what the two marks are, too.
    const titles = new Map([[order.rest[0], !order.clear.length && answer?.lit ? 58 : 40], [order.clear[0], 58]] as const)
    const places = narrowPlaces(width, tall, has, ids, titles)
    const w = places.wide / n
    const scales = new Map(ids.map((id) => [id, scaleOf(id, table.rows.get(id)!, from, n)]))
    return {
      stage: plainStage(), it, places, from, n, answer, w, after: asking.after && on, asked: new Set(asking.rules.map((r) => r.row)), rows: ids.map((id, i) => ({ id, scale: scales.get(id)!, lane: places.lanes[i] })), near: null, lead: null,
      out: asking.rules.flatMap((r) => { const scale = isRow(r.row) && !(r.row === 'sky' && r.from === r.to) ? scales.get(r.row) : null; return scale ? [{ id: r.row as RowId, from: r.from === null ? null : lineDown(r.row as RowId, scale, 'from', r.from), to: r.to === null ? null : lineDown(r.row as RowId, scale, 'to', r.to) }] : [] }),
      dayAt: (x: number) => { const c = Math.floor((x - (root.current?.getBoundingClientRect().left ?? 0)) / w); return c < 0 || c >= n || from + c < 0 ? null : dateAt(table, from + c) },
    } satisfies View
  }, [it, table, look, order, picked, width, tall, from, n, answer, asking, on])

  // The words above can get longer while you pull. The row stays under your finger, and the page gives way.
  const held = useRef<number | null>(null)
  const grab = (e: React.PointerEvent) => {
    if (!(e.target as Element).closest('.s-knob, .s-pat-days')) return
    held.current = root.current!.getBoundingClientRect().top
    const over = () => { held.current = null; window.removeEventListener('pointerup', over); window.removeEventListener('pointercancel', over) }
    window.addEventListener('pointerup', over)
    window.addEventListener('pointercancel', over)
  }
  useLayoutEffect(() => {
    const [el, main] = [root.current, root.current?.closest('.s-main')]
    if (held.current === null || !el || !main) return
    const off = el.getBoundingClientRect().top - held.current
    if (Math.abs(off) > 0.5) main.scrollTop += off
  })

  const choose = useCallback((id: Pick) => { pick(id); live.set({ about: null }); topOf(root.current) }, [live])
  return (
    <div className="s-page headline desk-words s-pat" onPointerDownCapture={grab}>
      <Crest><Words it={it} q={q} answer={q.rules.length ? it.answerTo(table, q, { from, n }, shown) : null} /></Crest>
      <Picks it={it} picked={picked} q={asking} onPick={pick} />
      {picked === 'sky' && <div className="s-pat-five" role="group" aria-label="Only days like this">{skies.map((s, i) => <button key={s.id} type="button" aria-pressed={q.rules.some((r) => r.row === 'sky' && (r.from ?? 1) <= i + 1 && (r.to ?? 5) >= i + 1)} aria-label={s.name} {...still} onClick={() => it.toggle('sky', i + 1)}><SkyIcon sky={s.id} size={24} /></button>)}</div>}
      {picked === 'weekday' && <div className="s-pat-five" role="group" aria-label="Only on these days of the week">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} type="button" aria-pressed={q.rules.some((r) => r.row === 'weekday' && r.from === d)} aria-label={`Only ${dayName(d, 'long')}`} {...still} onClick={() => it.toggle('weekday', d)}>{dayName(d).slice(0, 2)}</button>)}</div>}
      <Rows key="rows" root={root} view={view} hour={hour} q={asking} picked={picked} clear={order.clear.length} />
      <Gone it={it} />
      <div onClickCapture={(e) => { if ((e.target as Element).closest('.pat-line-kept')) topOf(root.current) }}><Kept it={it} q={q} /></div>
      <Dock><div className="of-patterns headline desk-words s-pat-dock"><Days it={it} from={from} n={n} back={back} /><Ask it={it} /></div></Dock>
      {about && <Sheet label={rowOf(about).name} onClose={() => live.set({ about: null })}><div className="of-patterns pat s-pat-about"><About view={view}>{about !== picked && <button type="button" className="solid" onClick={() => choose(about)}>Pull a line here</button>}</About></div></Sheet>}
      {pinned && !about && <OneDay it={it} date={pinned} today={today} answer={answer} from={from} links={links} />}
    </div>
  )
}
const rowIn = (q: Question): Pick | null => q.rules.map((r) => r.row).reverse().find((r): r is Pick => isRow(r) || r === 'weekday') ?? null

/** The question as a sentence of words you can change, and at once what those days had in common. Before there is one: ways to begin. */
function Words({ it, q, answer: a }: { it: Patterns; q: Question; answer: Answer | null }) {
  const { table, finds, offers } = it
  const [open, setOpen] = useState<string | null>(null)
  const parts = a ? sentence(q, a.lit, table) : []
  const look = useLive(it.live, (s) => s.look)
  const short = a && inShort(a, q, table, look)
  const begin = useMemo(() => [
    ...[...finds].sort((x, y) => y.created.localeCompare(x.created)).filter((f) => f.rules.every((r) => isRow(r.row) || r.row === 'weekday' || r.row === 'dates')).slice(0, 2).map((f) => { const own = { rules: f.rules, after: !!f.after }; return { id: f.id, name: nameOfQuestion(own, table), says: 'kept', go: () => it.open(own) } }),
    ...offers.map((o) => ({ id: o.id, name: o.name, says: days(o.lit), go: () => it.play(o) })),
  ].filter((x, i, all) => all.findIndex((y) => y.name.replace(/^Days you slept|^Nights of/, '') === x.name.replace(/^Days you slept|^Nights of/, '')) === i).slice(0, window.innerHeight < 740 ? 2 : 3), [finds, offers, table, it])
  return (
    <div className="s-pat-words">
      <h1 tabIndex={-1} className={a && parts.map((p) => p.text).join(' ').length > 58 ? 'long' : undefined}>
        {!a ? 'What goes together?' : parts.map((p, i) => {
          const space = i && !p.text.startsWith(',') ? ' ' : ''
          return p.on ? <span key={p.on}>{space}<button type="button" className="fact fact-word" aria-haspopup="dialog" aria-label={`${p.text}. Change or take away`} onClick={() => setOpen(p.on!)} onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); it.without(p.on!) } }}>{together(p.text)}</button></span> : <span key={i}>{space}{p.text}</span>
        })}
      </h1>
      {short && a ? (
        <>
          <p className="s-pat-answer" aria-live="polite">{short.none ?? short.clear.map((c) => <span key={c.what}><b>{c.what}:</b> {c.lit ? `${together(c.lit)}, ${together(c.others)}.` : ''}</span>)}</p>
          <p className="s-note">{restText(a, q)}{!short.none && ' This can’t say why.'} <button type="button" className="quiet" {...still} onClick={it.clear}>Clear</button></p>
          <Acts it={it} q={q} />
        </>
      ) : (
        <>
          <p>{days(table.written)} written down. Pull the line below, or begin with one of these.</p>
          <div className="s-pat-begin">{begin.map((o) => <button key={o.id} type="button" {...still} onClick={o.go}><b>{o.name}</b><span>{o.says}</span></button>)}</div>
        </>
      )}
      {open && q.rules.some((r) => r.row === open) && <Sheet label="Change the question" quiet onClose={() => setOpen(null)}><div className="of-patterns box s-pat-change"><Change it={it} q={q} on={open} onClose={() => setOpen(null)} /></div></Sheet>}
    </div>
  )
}

/** Which row you pull in. One that is asked about has a mark. */
function Picks({ it, picked, q, onPick }: { it: Patterns; picked: Pick; q: Question; onPick: (id: Pick) => void }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const [box, at] = [el.current!, el.current!.querySelector<HTMLElement>('[aria-pressed="true"]')]
    if (at) box.scrollLeft = at.offsetLeft - (box.clientWidth - at.offsetWidth) / 2
  }, [picked])
  const all: { id: Pick; name: string }[] = [...it.shown.map((id) => ({ id, name: rowOf(id).name })), { id: 'weekday', name: 'Day of the week' }]
  if (isRow(picked) && !it.shown.includes(picked)) all.unshift({ id: picked, name: rowOf(picked).name })
  return <div ref={el} className="s-slide s-pat-picks" data-own role="group" aria-label="What to ask about">{all.map((x) => <button key={x.id} type="button" aria-pressed={x.id === picked} data-asked={q.rules.some((r) => r.row === x.id) || undefined} {...still} onClick={() => onPick(x.id)}>{x.name}</button>)}</div>
}

/** All rows over the same days: the tall one with its lines, the dates, and the others. Run along them to read a day, and tap one to open it. */
function Rows({ root, view, hour, q, picked, clear }: { root: React.RefObject<HTMLDivElement | null>; view: View; hour: number; q: Question; picked: Pick; clear: number }) {
  const { it, places, rows, answer, from, n, w } = view
  const { live, table } = it
  const canvas = useRef<HTMLCanvasElement>(null)
  const lanes = useRef<Lanes | null>(null)
  const latest = useRef(rows)
  latest.current = rows
  /** The words over a row go along with it. */
  const put = (id: RowId, top: number) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-row="${id}"]`)
    if (el) el.style.transform = `translateY(${(top - WORDS - (id === latest.current[0]?.id && latest.current[0].lane.high > SLIM ? KNOB : 0)).toFixed(1)}px)`
  }
  useLayoutEffect(() => {
    const made = new Lanes(canvas.current!, patternsAt(hour, true), reducedMotion())
    made.onPlace = (id, _, top) => put(id, top)
    lanes.current = made
    return () => made.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useLayoutEffect(() => {
    if (!lanes.current) return
    lanes.current.paint = patternsAt(hour, true)
    lanes.current.wake()
  }, [hour])
  const box = canvasBox(places)
  useLayoutEffect(() => lanes.current?.resize(box.w, box.h, Math.min(2.5, window.devicePixelRatio)), [box.w, box.h])
  useLayoutEffect(() => lanes.current?.set({ ...view, table }), [view, table])

  const look = useMemo(() => rows.map((r) => r.id), [rows])
  const all = it.answerTo(table, NOTHING, { from, n }, look)
  const date = useLive(live, (s) => (s.hand ? null : s.hovered ?? s.pinned))
  const i = date ? daysBetween(table.start, date) : -1
  const c = i - from
  const at = date && c >= 0 && c < n ? (c + 0.5) * w : null
  const mine = rows[0]?.id === picked ? rows[0] : null
  const first = rows[mine ? 1 : 0]?.id
  const next = clear ? rows[(mine ? 1 : 0) + clear]?.id : undefined
  /** Tapping looks at that day; a finger that goes to the side reads one after the other. */
  const read = (e: React.PointerEvent) => { if (e.pointerType === 'mouse' || e.buttons) live.set({ hovered: view.dayAt(e.clientX) }) }
  return (
    <div ref={root} className="s-pat-rows" data-own style={{ height: places.base + 6 }}>
      <canvas ref={canvas} aria-hidden="true" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />
      <div
        className="s-pat-read" onPointerDown={read} onPointerMove={read} onPointerLeave={() => live.set({ hovered: null })} onPointerCancel={() => live.set({ hovered: null })}
        onClick={(e) => { const d = view.dayAt(e.clientX); live.set({ hovered: null }); if (d) it.pin(d) }}
      />
      {at !== null && <i className="s-pat-at" style={{ left: at }} />}
      {mine && <div style={{ height: mine.lane.top + mine.lane.high }} />}
      <Dates view={view} at={at} date={date} />
      {rows.map(({ id, lane }) => {
        const { name, area } = rowOf(id)
        const title = id === first && clear ? 'Clearly different on those days' : id === first || id === next ? (answer ? clear ? 'The others' : 'The other rows' : 'On the same days') : null
        return (
          <div key={id} className={`s-pat-row of-${area}`} data-row={id} ref={(el) => { if (el && !el.style.transform) el.style.transform = `translateY(${lane.top - WORDS - (lane.high > SLIM ? KNOB : 0)}px)` }}>
            {title && <h2 className="s-h2">{title}{id === first && answer && answer.lit > 0 && <small><i data-is="lit" />those days<i data-is="others" />the others</small>}</h2>}
            <button type="button" className="pat-name" data-marked={!!answer?.rows.get(id) && !answer.rows.get(id)!.asked && !answer.rows.get(id)!.few || undefined} aria-label={`About ${name}`} onClick={() => live.set({ about: { row: id, held: true } })}>
              <span>{name}</span><small>{at !== null ? <b>{dayValue(table, id, i)}</b> : wordsOn(id, q, answer, all, table)}</small>
            </button>
          </div>
        )
      })}
      {mine && <Lines view={view} root={root} />}
    </div>
  )
}

/** The dates stay in sight while the rows go by under them. Pull along for a stretch of days. */
function Dates({ view, at, date }: { view: View; at: number | null; date: string | null }) {
  const { it, from, n, w, answer, places } = view
  const { live, table, today } = it
  const names = useMemo(() => {
    const out: { c: number; text: string }[] = []
    let [month, last] = ['', -99]
    for (let c = 0; c < n; c++) {
      const day = dateAt(table, from + c)
      const d = fromKey(day)
      const x = (c + 0.5) * w
      if ((w * 7 >= 40 ? d.getDay() !== 1 : d.getDate() !== 1) || x < 20 || x > places.wide - 18 || x - last < 46) continue
      out.push({ c, text: w * 7 >= 40 && month === day.slice(0, 7) ? String(d.getDate()) : w * 7 >= 40 ? shortDate(day, today) : d.toLocaleDateString(undefined, { month: 'short' }) })
      ;[month, last] = [day.slice(0, 7), x]
    }
    return out
  }, [n, w, from, table, today, places.wide])
  const [hand, setHand] = useState<string | null>(null)
  const pull = (e: React.PointerEvent) => {
    const begun = view.dayAt(e.clientX)
    if (e.button || !begun) return
    e.preventDefault()
    const was = live.state.q
    let to = begun
    follow(e, {
      move: ({ x, y }) => {
        const left = e.clientX - ((daysBetween(table.start, begun) - from + 0.5) * w)
        to = view.dayAt(clamp(x, left + 1, left + places.wide - 1)) ?? to
        const [a, b] = begun < to ? [begun, to] : [to, begun]
        it.stretch(a, b, false, was)
        const [big, small] = [a === b ? shortDate(a, today) : `${shortDate(a, today)} to ${shortDate(b, today)}`, days(dayNumber(b) - dayNumber(a) + 1)]
        live.set({ hovered: null, hand: { x, y, big, small } })
        setHand(`${big}, ${small}`)
      },
      end: (_, moved, off) => {
        live.set({ hand: null })
        setHand(null)
        if (!moved) return it.pin(begun)
        if (off) live.set({ q: was })
        else it.stretch(begun, to, true, was)
      },
    })
  }
  return (
    <div className="s-pat-days" style={{ height: DATES - 8 }} onPointerDown={pull}>
      {answer && runsOf(answer.state).map(([c, many]) => <i key={c} style={{ left: c * w, width: many * w }} />)}
      {names.map(({ c, text }) => <span key={c} data-off={at !== null && Math.abs(at - (c + 0.5) * w) < 52 || undefined} style={{ left: (c + 0.5) * w }}>{text}</span>)}
      {at !== null && date && <b className="s-hand" style={{ left: clamp(at, 46, places.wide - 46) }}>{date === today ? 'Today' : dayText(date, today)}</b>}
      {hand && <b className="s-hand" style={{ left: places.wide / 2 }}>{hand}</b>}
    </div>
  )
}

/** The lines in the tall row: from below on the right, from above on the left, so that two never lie under one finger. */
function Lines({ view, root }: { view: View; root: React.RefObject<HTMLDivElement | null> }) {
  const { it, rows: [{ id, scale, lane }], places, answer } = view
  const { live, table } = it
  // The hand is on the window, and the row is wherever the page has scrolled to.
  const inWindow = useMemo<View>(() => {
    const box = () => root.current!.getBoundingClientRect()
    return { ...view, stage: { ...view.stage, k: 1 }, rows: view.rows.map((r) => ({ ...r, lane: { high: r.lane.high, get top() { return box().top + r.lane.top } } })) }
  }, [view, root])
  const pull = useLinePull(inWindow)
  const { keys, commit } = useLineKeys(it)
  const hand = useLive(live, (s) => s.hand)
  const [mine, setMine] = useState<Edge | null>(null)
  const q = live.state.tryout ?? live.state.q
  const r = q.rules.find((x) => x.row === id && !(id === 'sky' && x.from === x.to))
  const { name } = rowOf(id)
  return (
    <>
      {(['from', 'to'] as const).map((edge) => {
        const v = r?.[edge] ?? null
        const down = v === null ? ((edge === 'from') === scale.hangs ? 4 : lane.high - 4) : padOf(lane.high) + lineDown(id, scale, edge, v) * bodyOf(lane.high)
        const says = v === null ? 'No line. The arrow keys draw one' : `${rangeText(id, r!.from, r!.to, table)}${answer ? `, ${days(answer.lit)}` : ''}`
        return (
          <div key={edge} className="s-pat-line" data-edge={edge} data-on={v !== null || undefined} style={{ top: lane.top + down, width: places.wide } as CSSProperties}>
            <span
              className="s-knob" role="slider" tabIndex={0} data-arrows aria-orientation="vertical" aria-label={`${name}, ${edge === 'from' ? 'at least' : 'at most'}`} aria-valuemin={Math.round(scale.lo)} aria-valuemax={Math.round(scale.hi)} aria-valuenow={v ?? Math.round(scale.lo)} aria-valuetext={says}
              onPointerDown={(e) => { setMine(edge); pull(e, id, edge) }} onKeyDown={(e) => keys(e, id, scale, edge, v)} onKeyUp={commit} onBlur={commit}
            ><i /></span>
            {hand && mine === edge && <b className="s-hand">{hand.big}<small>{hand.small}</small></b>}
          </div>
        )
      })}
    </>
  )
}

/** Which days these are, the way to earlier ones, and the day your finger is on with what you wrote about it. */
function Days({ it, from, n, back }: { it: Patterns; from: number; n: number; back: number }) {
  const { live, table, today } = it
  const [month, setMonth] = useState(false)
  const day = useLive(live, (s) => (s.hand ? null : s.hovered))
  const first = dateAt(table, Math.max(0, from))
  const last = addDays(today, -back)
  const go = (by: number) => { live.set({ hovered: null }); it.setBack((b) => b + by * Math.round(n / 2)) }
  const note = day && (table.notes.get(day)?.text ?? (daysBetween(table.start, day) >= table.over ? 'isn’t over yet, so it isn’t counted' : ''))
  return (
    <div className="s-strip-top">
      <button type="button" className="s-way" aria-label="Earlier days" disabled={from <= 0} onClick={() => go(1)}><Way back /></button>
      <button type="button" className="s-strip-day" aria-label="Look at one day" onClick={() => setMonth(true)}><b>{day ? (day === today ? 'Today' : dayText(day, today)) : `${shortDate(first, today)} to ${back ? shortDate(last, today) : 'today'}`}</b>{note && <span>{note}</span>}</button>
      <button type="button" className="s-way" aria-label="Later days" disabled={back <= 0} onClick={() => go(-1)}><Way /></button>
      {month && <Sheet label="Pick a day" onClose={() => setMonth(false)}><MonthGrid value={null} today={today} min={table.start} max={today} focus onPick={(d) => { setMonth(false); it.look(d) }} /></Sheet>}
    </div>
  )
}

/** One day through all the rows, and the ways to it on the other pages. */
function OneDay({ it, date, today, answer, from, links }: { it: Patterns; date: string; today: string; answer: Answer | null; from: number; links: Links }) {
  const { table, live, shown } = it
  const i = daysBetween(table.start, date)
  const note = table.notes.get(date)
  const lit = answer?.state[i - from] === FITS
  const rows = shown.map((id) => ({ id, text: dayValue(table, id, i) })).filter((r) => r.text !== '–' && !(r.id === 'sky' && note))
  const sky = note && skies.find((s) => s.id === note.sky)
  return (
    <Sheet label={dayText(date, today)} onClose={() => live.set({ pinned: null })}>
      <div className="of-patterns s-pat-day">
        <div className="s-pat-day-top">
          <button type="button" className="s-way" aria-label="The day before" disabled={date <= table.start} onClick={() => it.look(addDays(date, -1))}><Way back /></button>
          <h2>{date === today ? 'Today' : dayText(date, today)}</h2>
          <button type="button" className="s-way" aria-label="The next day" disabled={date >= today} onClick={() => it.look(addDays(date, 1))}><Way /></button>
        </div>
        {sky && <p className="s-pat-sky"><SkyIcon sky={sky.id} size={24} /><span><b>{sky.name}</b>{note.text && <>. {note.text}</>}</span></p>}
        {(answer || i >= table.over) && <p className="s-pat-lit">{i >= table.over ? 'It isn’t over yet, so it isn’t counted.' : lit ? 'One of those days.' : answer!.state[i - from] === UNKNOWN ? 'Left out: what you ask about isn’t written down.' : 'One of the others.'}</p>}
        {rows.length > 0 ? <dl>{rows.map((r) => <div key={r.id} className={`of-${rowOf(r.id).area}`}><dt>{rowOf(r.id).name}</dt><dd>{r.text}</dd></div>)}</dl> : !sky && <p className="s-pat-lit">Nothing written down.</p>}
        <div className="choices">{waysOf(table, i, links, date).map((o) => <Choice key={o.name} on={false} onClick={o.go}>{o.name}</Choice>)}</div>
      </div>
    </Sheet>
  )
}

/** Rows that were put away, to bring back. */
function Gone({ it }: { it: Patterns }) {
  if (!it.away.length) return null
  return <section className="s-pat-gone" aria-label="Rows you put away"><h2 className="s-h2">Put away</h2><div className="choices">{it.away.map((id) => <Choice key={id} on={false} onClick={() => it.bringBack(id)}>Bring back {rowOf(id).name}</Choice>)}</div></section>
}

/** Before there are enough days: what will be here, from when on, and what to write first. */
function Beginning({ it, links }: { it: Patterns; links: Links }) {
  const { table, today } = it
  const left = BEGINS - table.written
  return (
    <div className="s-page headline desk-words s-pat">
      <Crest><h1 tabIndex={-1}>What goes together?</h1>
        <p>{table.written ? `It begins with ${BEGINS} days. ${table.written === 1 ? 'One is' : `${table.written} are`} written down, so ${left === 1 ? 'one more is' : `${left} more are`} needed.` : `Here you ask your days a question. It begins once you have written something down on ${BEGINS} of them.`}</p></Crest>
      <div className="s-pat-first" aria-hidden="true">{Array.from({ length: BEGINS }, (_, i) => <i key={i} data-there={i < table.written || undefined} />)}</div>
      <div className="empty">
        <h2>Begin with tonight</h2>
        <p>One line in Daily is enough, like “slept 1 to 9, 8200 steps”. How the day was goes into the Calendar.</p>
        <div className="acts"><button type="button" className="solid" onClick={() => links.go('health', 'daily')}>Write in Daily</button><button type="button" className="act" onClick={() => links.day(today)}>Open the Calendar</button></div>
        <p>Later you pull a line across one thing, like sleep over 7 hours, and see what those days had in common and what the others had.</p>
      </div>
    </div>
  )
}
