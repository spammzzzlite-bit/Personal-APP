import './money-small.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { addDays, dayText } from '../data/dates'
import { still } from '../calendar/Answers'
import { Cross, Empty } from '../desk/kit'
import { BillBox, PersonBox, SpendBox } from '../money/Boxes'
import { wide, type Plot } from '../money/flight'
import { useHand } from '../money/hand'
import { useMoneyBars } from '../money/moneyBars'
import { Beside, Came, DayList, Found, Head, Kinds, Places, Reads, Write } from '../money/MoneyPanel'
import { Going, LimitPick, steps, tries } from '../money/MoneyWorld'
import { LimitLine } from '../money/Month'
import { useStairs } from '../money/stairs'
import { addMonths, climb, dayIn, daysIn, monthName, monthOf, sumOf } from '../money/sums'
import type { Money } from '../money/useMoney'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { along } from './along'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { daysToSay, shortMoney } from './narrow'
import { Sheet } from './Sheet'
import { Strip } from './Strip'
import { byFinger, pageWidth, useSideways } from './touch'

const SIDES = 32
/** Room for the scale beside the stairs, above them for a name, and below for the days. */
const [SCALE, TOP, DAYS] = [32, 24, 22]
/** What the parts of the large page need of a stage, in pixels of this window. */
const flat = (): Stage => ({ ...plainStage(), k: 1, w: window.innerWidth, h: window.innerHeight })

/**
 * Money in a narrow window: what the month comes to, one line to write in, the month as stairs to run along with a finger,
 * where it went, who owes whom and what is due. A swipe is the month before or the next one, or the day, once you are on one.
 */
export function SmallMoney({ world: { money: it } }: { world: World }) {
  const { view, month, current, pinned, today, query, parts } = it
  const root = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const stage = flat()
  const seen = useMoneyBars(stage, it)
  // In another month it is about the end of that, not about today.
  const bars = month === current || pinned || it.hovered ? seen : { ...seen, day: dayIn(month, daysIn(month) - 1) }
  const none = !it.spends.length && !parts.length
  const bare = none && !it.store.bills.length && !it.store.settles.length
  useSideways(root, bare ? null : (by) => {
    if (!pinned) return it.show(view === 'year' ? [addMonths(month, by * 12), current].sort()[0] : addMonths(month, by))
    const to = addDays(pinned, by)
    if (to <= today) it.look(to)
  })
  // On another day or month you begin at its top, where the stairs are.
  const there = `${view} ${month}`
  const was = useRef(there)
  useEffect(() => {
    if (was.current === there) return
    was.current = there
    const main = root.current?.closest('.s-main')
    if (main) main.scrollTop = 0
  }, [there])
  return (
    <div ref={root} className="s-page headline desk-words s-money money money-column" data-day={!!pinned || undefined}>
      <div>
        <Crest><Head it={it} title={title} />
          <Write it={it} />
          {parts.length > 0 && <Reads it={it} />}</Crest>
        {query !== null && query && <Found it={it} />}
        {none ? <First it={it} /> : (
          <>
            <div className="s-month-top"><Going it={it} />{view === 'month' && month === current && <LimitPick it={it} />}</div>
            {view === 'year' ? <Year it={it} /> : <Stairs it={it} />}
            <Out it={it} />
          </>
        )}
        {!parts.length && !query && <Lists it={it} stage={stage} />}
      </div>
      <InHand />
      {!none && view === 'month' && <Dock><div className="of-money"><Strip bars={bars} /></div></Dock>}
      <Opened it={it} stage={stage} />
    </div>
  )
}

/** Where it went and what is open, or all of one day. What can be taken out of the month goes to the side with a finger too. */
const nothing = () => {}
function Lists({ it: all, stage }: { it: Money; stage: Stage }) {
  // A finger that lands on a row to scroll points at nothing. Only a mouse does.
  const it = useMemo(() => (byFinger() ? { ...all, setPointed: nothing, setNear: nothing } : all), [all])
  const { pinned, at } = it
  const [knows, setKnows] = useState(false)
  useEffect(() => { if (it.lifts.length) setKnows(true) }, [it.lifts.length])
  if (pinned) return <div data-own><DayList it={it} stage={stage} /></div>
  if (at?.by === 'in') return <Came it={it} />
  return (
    <>
      {it.total > 0 && (
        <section className="s-kinds" aria-label="Where it went" data-own>
          <h2 className="s-h2">Where it went</h2>
          <Kinds it={it} stage={stage} />
          {!knows && <p className="s-note">{byFinger() ? 'Slide' : 'Pull'} one to the side, or take its arrow, to see the {it.view} without it.</p>}
        </section>
      )}
      {at?.by === 'kind' && <div data-own><Places it={it} stage={stage} kind={at.id} /></div>}
      <Beside it={it} />
    </>
  )
}

/** The month as stairs, as wide as the page. A finger runs along the days, a tap picks one, and up and down goes on scrolling. */
function Stairs({ it }: { it: Money }) {
  const { month, today, text, gone, hovered, pinned, limit } = it
  const width = pageWidth() - SIDES
  // In a low window all of it still fits above the bars.
  const tall = Math.round(clamp(width * 0.6, 190, Math.max(190, Math.min(330, window.innerHeight * 0.42))))
  const plot: Plot = { left: 0, right: width - SCALE, top: TOP, base: tall - DAYS, width: width - SCALE }
  const { root, holding, lit, n, col, here, until, now, things, blocks, ghosts, all, last, most, high, y, names, marks, planned, lastText, limitText, say } = useStairs(it, plot, 38)
  const on = (date: string | null) => (date && monthOf(date) === month ? Number(date.slice(8)) - 1 : null)
  const [sliding, setSliding] = useState(false)
  const day = on(hovered) ?? on(pinned)
  const touch = useRef<HTMLDivElement>(null)
  const dayAt = (x: number) => dayIn(month, clamp(Math.floor((x - touch.current!.getBoundingClientRect().left) / col), 0, until))
  const go = (date: string | null) => (date === null || date === pinned ? it.pin(null) : it.look(date))
  const about = day ?? (here ? until : null)
  const list = day === null ? [] : things[day].filter((t) => !gone.has(t.id))
  const hand = sliding && day !== null ? `${dayText(dayIn(month, day), today)}, ${list.length ? text(sumOf(list)) : 'nothing'}` : null
  const half = hand ? wide(hand, 14) / 2 + 12 : 0
  return (
    <div ref={root} className="month-stairs s-stairs" data-own data-lit={!!lit || undefined} data-out={gone.size > 0 || undefined} style={{ height: tall }}>
      <svg width={width} height={tall} aria-hidden="true">
        {marks.map((c) => <path key={c} className="scale-line" d={`M0 ${y(c).toFixed(1)}H${plot.right + 4}`} />)}
        {day !== null && <rect className="steps-column" data-fixed={!sliding || undefined} x={day * col} width={col} y={plot.top - 6} height={plot.base - plot.top + 26} rx={4} />}
        <g className="steps-all">
          {last > 0 && <path className="steps-last" />}
          <path className="steps-body" />
          {blocks.map((b) => <rect key={b.id} className="block" data-block={b.id} data-pale={(lit && !lit.has(b.id)) || undefined} data-near={(it.open?.is === 'spend' && it.open.id === b.id) || undefined} x={b.day * col + 0.5} width={Math.max(2, col - 1)} rx={1} />)}
          {ghosts.map((b) => <rect key={b.id} className="block new" data-block={b.id} x={b.day * col + 1} width={Math.max(2, col - 2)} rx={1} />)}
          <path className="steps-edge" />
          <path className="steps-were" data-on={gone.size > 0 || undefined} />
          {planned.length > 0 && (
            <g className="steps-ahead">
              <path d={`M${(until + 1) * col} ${y(now)}${planned.map((p) => `H${p.day * col}V${p.top}H${p.x1}`).join('')}`} />
              {planned.map((p) => <rect key={`${p.d.bill.id} ${p.d.date}`} x={p.day * col + 1} width={col - 2} y={p.top} height={Math.max(1.5, y(p.from) - p.top)} rx={1} />)}
            </g>
          )}
        </g>
        <path className="scale-base" d={`M0 ${plot.base}H${plot.right}`} />
      </svg>
      {marks.map((c) => <span key={c} className="scale-mark" data-off={(limit !== null && Math.abs(y(c) - y(limit)) < 10) || undefined} style={{ left: plot.right + 9, top: y(c) }}>{shortMoney(c, it.sign)}</span>)}
      {daysToSay(n, about, Math.ceil(19 / col)).map((i) => <span key={i} className="step-day" data-today={(here && i === until) || undefined} data-later={i > until || undefined} data-on={day === i || undefined} style={{ left: clamp(i * col + col / 2 - 14, -9, width - 28), width: 28, top: plot.base + 4 }}>{i + 1}</span>)}
      {names.map((b) => {
        const block = all.find((x) => x.id === b.id)!
        return <span key={b.id} className="step-name" data-name={b.id} data-x={b.x} data-off={b.off} data-side={b.side} data-pale={(lit && !lit.has(b.id)) || undefined}><b>{b.what}</b> {block.amount}</span>
      })}
      {planned.map((p) => p.named && <span key={`${p.d.bill.id} ${p.d.date}`} className="step-name" data-x={p.x1} data-due={p.top - 11}><b>{p.what}</b> {text(p.amount)}</span>)}
      {last > 0 && <span className="line-name" style={{ right: SCALE, top: y(last) - 19 }}>{lastText}</span>}
      <div
        ref={touch} className="s-stairs-touch" role="slider" tabIndex={0} data-arrows aria-label={`The days of ${monthName(month, today)}. Enter picks one`} aria-valuemin={1} aria-valuemax={until + 1} aria-valuenow={(day ?? until) + 1} aria-valuetext={say(day ?? until)}
        style={{ width: plot.right, height: tall }}
        onPointerDown={(e) => {
          let to: string | null = null
          const stop = () => { setSliding(false); it.setHovered(null) }
          along(e, {
            move: ({ x }) => { setSliding(true); if (to !== dayAt(x)) it.setHovered((to = dayAt(x))) },
            end: () => { stop(); if (to) it.look(to) }, cancel: stop,
          })
        }}
        // A mouse shows the day before you press, as on the large page.
        onPointerMove={(e) => { if (e.pointerType === 'mouse' && !e.buttons && (e.movementX || e.movementY)) { setSliding(true); it.setHovered(dayAt(e.clientX)) } }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !e.buttons) { setSliding(false); it.setHovered(null) } }}
        onClick={(e) => { setSliding(false); it.setHovered(null); go(dayAt(e.clientX)) }}
        onKeyDown={(e) => {
          const by = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -7, ArrowUp: 7, Home: -99, End: 99 }[e.key]
          if (by) {
            e.preventDefault()
            e.stopPropagation()
            setSliding(true)
            it.setHovered(dayIn(month, day === null ? until : clamp(day + by, 0, until)))
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            e.stopPropagation()
            setSliding(false)
            it.setHovered(null)
            go(dayIn(month, day ?? until))
          }
        }}
        onBlur={() => { setSliding(false); it.setHovered(null) }}
      />
      {limit !== null && <LimitLine plot={plot} k={1} it={it} limit={limit} y={y(limit)} text={limitText} most={most} high={high} free={here} />}
      {hand && !holding && <b className="s-hand" aria-hidden="true" style={{ left: clamp((day! + 0.5) * col, half, width - half), bottom: tall - Math.max(y(it.climb[day!]) - 8, 22) }}>{hand}</b>}
    </div>
  )
}

/** A year, one month under the other, each a small flight of stairs on the same scale. A tap goes into it. */
function Year({ it }: { it: Money }) {
  const { month, days, today, text, gone, lit, limitOf } = it
  const year = month.slice(0, 4)
  const first = [...days.keys()].reduce((a, b) => (a < b ? a : b), today).slice(0, 7)
  const all = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).filter((m) => m <= monthOf(today) && m >= first)
    .map((m) => {
      const until = m === monthOf(today) ? Number(today.slice(8)) : daysIn(m)
      const own = (of: (id: string) => boolean) => climb(days, m, (t) => !of(t.id)).slice(0, until)
      return { m, steps: own((id) => !gone.has(id)), full: climb(days, m).slice(0, until), strong: lit && own((id) => lit.has(id) && !gone.has(id)), limit: limitOf(m) }
    })
  const most = Math.max(...all.map((f) => Math.max(f.full.at(-1) ?? 0, f.limit ?? 0)), 1)
  const [w, h] = [clamp(pageWidth() - SIDES - 190, 90, 380), 42]
  const y = (c: number) => h - (c / most) * (h - 2)
  const flight = (list: number[], m: string) => list.map((c, d) => `V${y(c).toFixed(1)}H${(((d + 1) / daysIn(m)) * w).toFixed(1)}`).join('')
  if (!all.length) return <p className="s-none">Nothing in {year}.</p>
  return (
    <ul className="s-year" aria-label={`The months of ${year}`}>
      {all.map((f) => {
        const sum = f.steps.at(-1) ?? 0
        return (
          <li key={f.m}>
            <button type="button" data-now={f.m === monthOf(today) || undefined} aria-label={`${monthName(f.m, today)}, ${text(sum)}. Go into it`} onClick={() => { it.setView('month'); it.show(f.m) }}>
              <b>{monthName(f.m, `${year}-01-01`)}</b>
              <svg width={w} height={h} aria-hidden="true">
                {sum > 0 && <><path className="steps-body" d={`M0 ${h}${flight(f.steps, f.m)}V${h}Z`} data-pale={!!lit || undefined} />{f.strong && <path className="s-year-lit" d={`M0 ${h}${flight(f.strong, f.m)}V${h}Z`} />}<path className="s-year-edge" data-pale={!!lit || undefined} d={`M0 ${h}${flight(f.steps, f.m)}`} /></>}
                {f.limit !== null && <path className="year-limit" d={`M0 ${y(f.limit).toFixed(1)}H${w}`} />}
                <path className="scale-base" d={`M0 ${h - 0.5}H${w}`} />
              </svg>
              <span>{sum ? text(Math.round(sum / 100) * 100) : 'nothing'}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** What is taken out of the month. A tap puts it back. */
function Out({ it }: { it: Money }) {
  if (!it.taken.length) return null
  return (
    <div className="s-slide s-out" data-own role="group" aria-label="Taken out of the month">
      {it.taken.map(({ lift, sum }) => <button key={`${lift.by} ${lift.id}`} type="button" className="taken-one" aria-label={`${it.liftName(lift)}, ${it.text(sum)}. Put it back`} {...still} onClick={() => it.putBack(lift)}><b>{it.liftName(lift)}</b><span>{it.text(sum)}</span><Cross /></button>)}
      {it.taken.length > 1 && <button type="button" className="act" {...still} onClick={() => it.putBack(null)}>Put all back</button>}
    </div>
  )
}

/** What is being taken out, above the hand. A few pixels are still a scroll that begins. */
function InHand() {
  const hand = useHand()
  if (!hand || hand.t < 0.15) return null
  return <div className="s-in-hand" data-out={hand.t > 0.5 || undefined} role="status" style={{ left: clamp(hand.x, 100, window.innerWidth - 100), top: Math.max(70, hand.y - 66) }}><b>{hand.words}</b><span>{hand.t > 0.5 ? 'Let go to see it without this' : 'A little further'}</span></div>
}

/** One spend, a bill or a person, from below. */
function Opened({ it, stage }: { it: Money; stage: Stage }) {
  const { open } = it
  if (!open) return null
  const spend = open.is === 'spend' ? it.spends.find((s) => s.id === open.id) : undefined
  const bill = open.is === 'bill' ? it.store.bills.find((b) => b.id === open.id) : undefined
  const person = open.is === 'person' ? it.balances.get(open.id) : undefined
  if (!spend && !bill && !person) return null
  return (
    <Sheet label={spend?.what ?? bill?.what ?? 'Between the two of you'} quiet onClose={() => it.setOpen(null)}>
      <div className="on-desk of-money s-money-sheet">
        {spend && <SpendBox key={spend.id} stage={stage} it={it} spend={spend} />}
        {bill && <BillBox key={bill.id} stage={stage} it={it} bill={bill} />}
        {person && <PersonBox key={open.id} stage={stage} it={it} balance={person} />}
      </div>
    </Sheet>
  )
}

/** Before anything is written down: what will stand here, and lines to begin with. */
function First({ it }: { it: Money }) {
  const [w, h] = [pageWidth() - SIDES, 96]
  const col = w / steps.length
  return (
    <div className="s-first">
      <svg width={w} height={h} aria-hidden="true"><path className="first-steps" d={`M0 ${h - 1}${steps.map((s, i) => `V${(h - 1 - s * h * 1.2).toFixed(1)}H${((i + 1) * col).toFixed(1)}`).join('')}`} /><path className="scale-base" d={`M0 ${h - 0.5}H${w}`} /></svg>
      <Empty title="Your month, as stairs" tries={tries} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('.s-money [data-line]')?.focus() }}>
        Every day becomes a step, as high as what you spent. Then you can take things out and see what the month would be without them. It also keeps who owes whom, and what is still due.
      </Empty>
    </div>
  )
}
