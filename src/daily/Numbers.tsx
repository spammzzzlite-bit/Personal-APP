import type { ReactNode } from 'react'
import { still } from '../calendar/Answers'
import { readSteps } from '../steps/walks'
import { readWeight, weightText } from '../weight/trend'
import { STEPS_BY, type Num } from './asks'
import { Figure, readMl } from './Figure'
import { longText, readNight, shortAt, spanText, type Night } from './sleep'
import { mlText, type Habits } from './useHabits'

/* The four numbers of a day, the same on every page that has them: click one and type it, step it with the arrows, or go through them with Tab. What they read and save is Daily's own. */

export interface NumberProps {
  habits: Habits
  held?: boolean
  /** Where the page goes from one to the next: Enter keeps and Tab only passes. */
  walk?: boolean
  corner?: ReactNode
  children?: ReactNode
}
const live = (h: Habits) => h.day === h.on
const [LEAST, MOST] = [60, 1200]

/** What all four share: whether it is in hand, and what is only offered. */
function walking<T>(habits: Habits, what: Num, walk: boolean | undefined, offer: T | null, say: (v: T) => string, is: (v: T) => Parameters<Habits['attempt']>[1]) {
  if (!walk) return {}
  return {
    open: habits.hand === what, onOpen: (open: boolean) => habits.setHand(open ? what : null), onGo: (by: 1 | -1, kept: boolean) => habits.goOn(what, by, kept),
    onTry: (v: T | null) => habits.attempt(what, v === null ? null : is(v)), onWords: habits.intoLine,
    offered: offer === null ? '' : say(offer),
    ...(what === 'sleep' ? {} : { onNone: () => habits.noneNow(what) }),
  }
}

export function SleepFigure({ habits, held = false, walk, children }: NumberProps) {
  const { day, on, usual, offers: { sleep: offer } } = habits
  const n = habits.slept(day)
  const say = (x: Night) => `${shortAt(x.from)} to ${shortAt(x.to)}`
  const read = (t: string) => { const r = readNight(t, { usual, latest: habits.latestOn(on), bare: true }); return r && ('night' in r ? { is: r.night } : r) }
  return (
    <Figure
      name="Sleep" value={n ? n.to - n.from : null} text={(v) => longText(Math.round(v))} held={held} live={live(habits)} typed={n ? say(n) : ''} hint="1 to 9" read={read}
      onSet={(to, asIs) => habits.rest(asIs && offer ? offer : to)} onDrop={n ? () => habits.rest(null) : undefined}
      {...walking<Night>(habits, 'sleep', walk, offer, say, (v) => v)} shown={!n && offer ? `~${longText(offer.to - offer.from)}` : undefined}
      // The hour the cursor is in is the one that moves.
      step={(t, way, far, at) => {
        const r = read(t)
        if (!r || !('is' in r)) return null
        const bed = at <= t.search(/\s*(?:-|–|to)\s*\d/i)
        const by = way * STEPS_BY.sleep[far ? 1 : 0]
        const to = bed ? { from: r.is.from + by, to: r.is.to } : { from: r.is.from, to: r.is.to + by }
        return to.to - to.from >= LEAST && to.to - to.from <= MOST && to.to <= habits.latestOn(on) && to.to >= 240 ? say(to) : t
      }}
    >
      {n ? <span className="times">{spanText(n)}</span> : live(habits) && offer && (walk ? <span className="times">~{say(offer)}</span> : <button type="button" className="pour" aria-label={`${habits.early ? 'Up just now' : 'As usual'}, about ${say(offer)}`} {...still} onClick={() => habits.rest(offer)}>{habits.early ? 'Up just now' : 'As usual'}, ~{say(offer)}</button>)}
      {children}
    </Figure>
  )
}
export function WeightFigure({ habits, held = false, walk, corner, children }: NumberProps) {
  const { day, on, unit, last, offers: { weight: offer } } = habits
  const heavy = habits.heavy(day)
  const read = (t: string) => { const v = readWeight(t, unit); return v === null ? null : { is: v } }
  return (
    <Figure
      name="Weight" value={heavy} text={(v) => `${weightText(v)} ${unit}`} held={held} live={live(habits)} typed={heavy === null ? '' : weightText(heavy)} hint={last ? weightText(habits.trendOn(day) ?? last.value) : '72.4'} keys="decimal"
      read={read} onSet={(v) => habits.weigh(v)} onDrop={habits.weighed.has(on) && heavy !== null ? () => habits.weigh(null) : undefined} corner={corner}
      {...walking<number>(habits, 'weight', walk, offer, weightText, (v) => v)} shown={heavy === null && offer !== null ? `~${weightText(offer)} ${unit}` : undefined}
      step={(t, way, far) => { const r = read(t); return r && weightText(r.is + way * STEPS_BY.weight[far ? 1 : 0]) }}
      beside={<button type="button" className="quiet" {...still} onClick={() => habits.setUnit(unit === 'kg' ? 'lb' : 'kg')}>{unit === 'kg' ? 'in lb' : 'in kg'}</button>}
    >{children}</Figure>
  )
}
export function WaterFigure({ habits, held = false, walk, more, corner }: NumberProps & { more?: boolean }) {
  const ml = habits.amount('water', habits.day)
  const { water: offer } = habits.offers
  const read = (t: string) => { const v = readMl(t, ml); return v === null ? null : { is: v } }
  return (
    <Figure
      name="Water" value={ml || null} text={(v) => mlText(held ? v : Math.round(v / 10) * 10)} held={held} live={live(habits)} typed={ml ? mlText(ml) : ''} hint="2 l"
      read={read} onSet={(v) => habits.put('water', v)} onDrop={ml ? () => habits.put('water', 0) : undefined} corner={corner}
      {...walking<number>(habits, 'water', walk, offer, mlText, (v) => v)} shown={!ml && offer !== null ? `~${mlText(offer)}` : undefined}
      step={(t, way, far) => { const r = read(t); return r && mlText(Math.max(0, r.is + way * STEPS_BY.water[far ? 1 : 0])) }}
    >
      {live(habits) && <span className="pours">{(more ? [250, 500, 1000] : [250, 500]).map((p) => <button key={p} type="button" className="pour" aria-label={`Add ${mlText(p)}`} {...still} onClick={() => habits.put('water', ml + p)}>+{p < 1000 ? p : '1 l'}</button>)}</span>}
    </Figure>
  )
}
export function StepsFigure({ habits, held = false, walk, corner, children }: NumberProps) {
  const walked = habits.amount('steps', habits.day)
  const { steps: offer } = habits.offers
  const read = (t: string) => { const v = readSteps(t, walked); return v === null ? null : { is: v } }
  const say = (n: number) => n.toLocaleString()
  return (
    <Figure
      name="Steps" value={walked || null} text={(v) => `${Math.round(v).toLocaleString()}${walk ? ' steps' : ''}`} held={held} live={live(habits)} typed={walked ? say(walked) : ''} hint="6,000" keys="numeric"
      read={read} onSet={(v) => habits.put('steps', v)} onDrop={walked ? () => habits.put('steps', 0) : undefined} corner={corner}
      {...walking<number>(habits, 'steps', walk, offer, say, (v) => v)} shown={!walked && offer !== null ? `~${say(offer)} steps` : undefined}
      step={(t, way, far) => { const r = read(t); return r && say(Math.max(0, r.is + way * STEPS_BY.steps[far ? 1 : 0])) }}
    >{children}</Figure>
  )
}
