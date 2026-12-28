import './money.css'
import { useLayoutEffect, useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { Cross, Empty, Way } from '../desk/kit'
import type { Links } from '../desk/module'
import { Bars } from '../health/Bars'
import { Drop } from '../health/Drop'
import type { Stage } from '../layout'
import { reducedMotion } from '../motion'
import { BillBox, PersonBox, SpendBox } from './Boxes'
import { plotOf } from './flight'
import { useHand } from './hand'
import { Month } from './Month'
import { useMoneyBars } from './moneyBars'
import { readAmount } from './Num'
import { addMonths, monthName, plainText } from './sums'
import type { Money } from './useMoney'
import { Year } from './Year'

/** Money: the month as stairs, what is lifted out of it, and the days along the bottom. */
export function MoneyWorld({ stage, it }: { stage: Stage; it: Money; hour: number; links: Links }) {
  const bars = useMoneyBars(stage, it)
  if (it.store.problem) return null
  const plot = plotOf(stage)
  const empty = !it.spends.length && !it.parts.length
  return (
    <div className="fill money-world">
      {empty ? <First stage={stage} it={it} /> : it.view === 'year' ? <Year stage={stage} it={it} /> : <Month stage={stage} it={it} />}
      {!empty && <Taken stage={stage} it={it} />}
      {!empty && (
        <div className="look money-look" style={{ right: stage.w - plot.right - 70, top: plot.top - 80 }}>
          <Going it={it} />
          {it.view === 'month' && it.month === it.current && <LimitPick it={it} />}
        </div>
      )}
      <Bars {...bars} />
      <InHand stage={stage} it={it} />
      {it.open?.is === 'spend' && <SpendBox key={it.open.id} stage={stage} it={it} spend={it.spends.find((s) => s.id === it.open!.id)} />}
      {it.open?.is === 'bill' && <BillBox key={it.open.id} stage={stage} it={it} bill={it.store.bills.find((b) => b.id === it.open!.id)} />}
      {it.open?.is === 'person' && <PersonBox key={it.open.id} stage={stage} it={it} balance={it.balances.get(it.open.id)} />}
    </div>
  )
}

/** To the month or the year before, and back. */
export function Going({ it }: { it: Money }) {
  const { month, current, view } = it
  const by = view === 'year' ? 12 : 1
  const later = addMonths(month, by)
  const next = later > current ? (month < current && view === 'year' ? current : null) : later
  const name = view === 'year' ? month.slice(0, 4) : monthName(month, it.today)
  const what = view === 'year' ? 'year' : 'month'
  return (
    <div className="going">
      <button type="button" className="round-button" aria-label={`The ${what} before`} title="Page up" {...still} onClick={() => it.show(addMonths(month, -by))}><Way back /></button>
      <b aria-live="polite">{name}</b>
      <button type="button" className="round-button" aria-label={`The next ${what}`} title="Page down" disabled={!next} {...still} onClick={() => next && it.show(next)}><Way /></button>
    </div>
  )
}

/** The most for a month, only if you want one. The app never suggests a number. */
export function LimitPick({ it }: { it: Money }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const { limit, sign } = it
  const read = readAmount(typed)
  const set = () => {
    if (read) it.setLimit(read)
    setOpen(false)
  }
  return (
    <span className="answer aim">
      <button type="button" className="quiet" aria-expanded={open} {...still} onClick={() => { setTyped(limit ? plainText(limit, sign) : ''); setOpen(!open) }}>{limit ? 'Change the limit' : 'Set a limit'}</button>
      {open && (
        <Drop label="The most you want to spend in a month" onClose={() => setOpen(false)}>
          <div className="choices">
            <span>{sign}</span>
            <input className="room-field" autoFocus inputMode="decimal" aria-label={`The most for a month, in ${sign}`} value={typed} onChange={(e) => setTyped(e.target.value)} onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); set() } }} />
            <span>a month</span>
            <button type="button" className="choice" {...still} disabled={!read} onClick={set}>Set</button>
            {limit !== null && <button type="button" className="choice" {...still} onClick={() => { it.setLimit(null); setOpen(false) }}>Take away</button>}
          </div>
        </Drop>
      )}
    </span>
  )
}

/** What is lifted out floats in a row above the stairs. A click lets it fall back into its place. */
function Taken({ stage, it }: { stage: Stage; it: Money }) {
  const plot = plotOf(stage)
  const hand = useHand()
  /** Where the hand let go last: from there it flies into the row. */
  const from = useRef<{ x: number; y: number } | null>(null)
  if (hand) from.current = { x: hand.x, y: hand.y }
  const root = useRef<HTMLDivElement>(null)
  const count = useRef(0)
  /** Once you have done it the page needn't say how. */
  const [knows, setKnows] = useState(false)
  const n = it.taken.length
  if (n && !knows) setKnows(true)
  useLayoutEffect(() => {
    const at = from.current
    from.current = null
    const more = n > count.current
    count.current = n
    const el = [...(root.current?.querySelectorAll<HTMLElement>('.taken-one') ?? [])].at(-1)
    if (!more || !el || reducedMotion()) return
    const r = el.getBoundingClientRect()
    el.animate(at ? [{ transform: `translate(${at.x - (r.x + r.width / 2) / stage.k}px, ${at.y - (r.y + r.height / 2) / stage.k}px)` }, { transform: 'none' }] : [{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.25, 1.15, 0.35, 1)' })
  }, [n, stage.k])
  if (!n) return it.total > 0 && !knows && it.view === 'month' ? <p className="taken-how" style={{ left: plot.left, top: plot.top - 76 }}>Pull anything out of the stairs, or a line on the left, to see the month without it.</p> : null
  // As many as there is room for beside the month.
  let room = plot.width - 330
  const fits = it.taken.filter((t) => (room -= it.liftName(t.lift).length * 8 + it.text(t.sum).length * 8.5 + 52) > 0)
  return (
    <div ref={root} className="taken" style={{ left: plot.left, top: plot.top - 80 }} role="group" aria-label="Taken out of the month">
      {fits.map(({ lift, sum }) => (
        <button key={`${lift.by} ${lift.id}`} type="button" className="taken-one" aria-label={`${it.liftName(lift)}, ${it.text(sum)}. Put it back`} title="Put it back" {...still} onClick={() => it.putBack(lift)}><b>{it.liftName(lift)}</b><span>{it.text(sum)}</span><Cross /></button>
      ))}
      {fits.length < n && <span className="taken-more">and {n - fits.length} more</span>}
      <button type="button" className="quiet" {...still} onClick={() => it.putBack(null)}>{n > 1 ? 'Put all back' : 'Put it back'}</button>
    </div>
  )
}

/** What you are pulling out, beside your hand, with what is left without it. */
function InHand({ stage, it }: { stage: Stage; it: Money }) {
  const hand = useHand()
  if (!hand) return null
  const right = hand.x > stage.w - 300
  const out = hand.t > 0.5
  return (
    <div className="in-hand money-hand" data-out={out || undefined} role="status" style={{ transform: `translate(${(right ? hand.x - 14 : hand.x + 14).toFixed(1)}px, ${(hand.y - 54).toFixed(1)}px)${right ? ' translateX(-100%)' : ''}` }}>
      <b>{hand.words} {it.text(hand.sum)}</b>
      <span>{it.text(hand.left)} without it</span>
    </div>
  )
}

/** Lines to begin with, and how high the first steps are drawn. */
export const tries = ['chai 20', 'auto 80, lunch 120', 'dinner 900 with raj', 'got 5000 from papa', 'rent 6000 every month on the 5th']
export const steps = [0.05, 0.05, 0.12, 0.16, 0.16, 0.3, 0.34, 0.38, 0.38, 0.45, 0.62, 0.66, 0.7, 0.7, 0.78]
/** Before anything is written down: what will stand here, as an outline, and lines to begin with. */
function First({ stage, it }: { stage: Stage; it: Money }) {
  const plot = plotOf(stage)
  const col = plot.width / steps.length
  const high = (plot.base - plot.top) * 0.86
  return (
    <>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <path className="first-steps" d={`M${plot.left} ${plot.base}${steps.map((s, i) => `V${(plot.base - s * high).toFixed(1)}H${(plot.left + (i + 1) * col).toFixed(1)}`).join('')}`} />
        <path className="scale-base" d={`M${plot.left} ${plot.base}H${plot.right}`} />
      </svg>
      <div className="first-words" style={{ left: plot.left, top: plot.top - 20 }}>
        <Empty title="Your month, as stairs" tries={tries} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('.money [data-line]')?.focus() }}>
          Every day becomes a step, as high as what you spent. Then you can lift things out and see what the month would be without them. It also keeps who owes whom, and what is still due.
        </Empty>
      </div>
    </>
  )
}
