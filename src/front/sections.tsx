import type { ReactNode } from 'react'
import { likely } from '../anything/likely'
import type { World } from '../anything/world'
import { nightOf } from '../daily/sleep'
import { addDays } from '../data/dates'
import { nextOn } from '../calendar/say'
import { clock, type Snapshot } from '../data/derive'
import { kcalOf, mealsOn } from '../food/meals'
import { quickPicks } from '../health/workouts'
import { wayOf } from '../outreach/leads'
import type { Undoer } from '../health/useUndo'
import type { Facts, Said } from './facts'
import { places, type PlaceId } from './things'

export interface Act {
  key: string
  text: string
  /** A key that does the same, said beside it. */
  by?: string
  /** Whose undo it is, when it wrote something down. */
  place?: Undoer
  /** Only a word, for what may well be left. */
  quiet?: boolean
  does: () => void
}
export interface Section {
  id: PlaceId
  /** The live number on the ring, very short, and what it counts. */
  value: string
  what: string
  /** The big words about it and the line under them. */
  said: Said
  acts: Act[]
  /** A tiny piece of its own drawing, 92 wide and 34 high around 0 0, in one colour. */
  art: ReactNode
}
const DAYS = [6, 5, 4, 3, 2, 1, 0]
const bar = (x: number, h: number, on = true, w = 5) => <rect key={x} x={x - w / 2} y={17 - h} width={w} height={h} className={on ? 'on' : 'off'} />
const cutTo = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t)
const most = (list: number[]) => Math.max(1, ...list)
const FIRST: Record<PlaceId, string> = { gym: 'Log a workout', food: 'Write a meal', daily: 'Write one', wall: 'Hang one', college: 'Add your timetable', calendar: 'Plan something', money: 'Type “chai 20”', outreach: 'Add someone', patterns: 'Fills by itself', later: 'Paste a link' }

/** What you probably want to write down right now, from any page. */
export const quickOf = (w: World): Act[] => likely(w).map((q) => ({ key: q.key, text: q.title.replace(/^Drank /, '+'), place: q.by[0], does: () => { q.does() } }))

/** The ten places as they stand now. The words are those of facts.ts. */
export function sectionsOf(w: World, it: Facts, data: Snapshot, begin: () => void): Section[] {
  const { today, gym, food, daily, wall, college, money, outreach, patterns, later, links } = w
  const day = (i: number) => addDays(today, -i)
  const trained = new Set(gym.workouts.map((x) => x.date))
  const kcals = DAYS.map((i) => mealsOn(food.meals, day(i)).reduce((sum, m) => sum + kcalOf(m.foods), 0))
  const nights = DAYS.map((i) => { const s = daily.sleptBy.get(day(i)); return s ? nightOf(s) : null })
  const slept = nights[6] && nights[6].to - nights[6].from
  const ml = daily.amount('water', today)
  const coming = college.coming.filter((c) => c.todo.date >= today)
  const spans = [...it.day.slots.filter((s) => !s.off).map((s) => [s.from, s.to]), ...it.day.blocks.map((b) => (b.did ?? b.plan)!)]
  const ahead = nextOn(it.day, data.hour)
  const { steps } = money.stairs
  const letters = Math.min(4, outreach.letters.all)
  const month = money.status.match(/^(\S+) in (\S+)/)
  const lately = gym.workouts.filter((x) => x.date > addDays(today, -7) && x.date <= today).length
  const written = it.rows.length ? Array.from({ length: 28 }, (_, i) => it.rows.some((r) => r.values[i] > 0)) : []
  const usual = it.usual.slice(0, 3).map((u): Act => ({ key: u.key, text: `Had ${u.name}`, place: 'food', does: () => food.logAgain(u, { date: today }) }))
  const water: Act = { key: 'glass', text: '+250 ml', place: 'daily', does: () => daily.put('water', daily.amount('water', today) + 250, { date: today }) }
  const quick = quickOf(w)
  const made: Record<PlaceId, Omit<Section, 'id' | 'said'>> = {
    later: { value: '', what: '', acts: [], art: null },
    gym: { value: String(lately), what: 'in 7 days', acts: quickPicks(gym.workouts, today, 3).map((p) => ({ key: p.name, text: `Log ${p.name.toLowerCase()}`, does: () => { links.go('health', 'gym'); gym.pick(p.muscles) } })), art: DAYS.map((i, k) => bar(k * 14 - 42, trained.has(day(i)) ? 30 : 5, trained.has(day(i)))) },
    food: { value: kcals[6].toLocaleString(), what: 'kcal today', acts: usual, art: kcals.map((c, k) => bar(k * 14 - 42, 3 + (c / most(kcals)) * 29, k === 6)) },
    daily: {
      value: slept ? `${Math.floor(slept / 60)}:${String(Math.round(slept % 60)).padStart(2, '0')}` : ml ? ml.toLocaleString() : '0', what: slept ? 'hours slept' : 'ml of water', acts: [water, ...quick.filter((q) => q.key === 'slept' || q.key === 'took')],
      art: nights.map((s, k) => (s ? <rect key={k} x={k * 14 - 44.5} y={-17 + ((s.from + 180) / 960) * 34} width={5} height={Math.max(3, ((s.to - s.from) / 960) * 34)} className={k === 6 ? 'on' : 'off'} /> : <circle key={k} cx={k * 14 - 42} cy={0} r={1.5} className="off" />)),
    },
    wall: { value: String(wall.pieces.length), what: wall.pieces.length === 1 ? 'piece' : 'pieces', acts: [], art: wall.pieces.slice(0, 6).map((p, i) => { const [wide, high] = p.kind === 'line' ? [22, 7] : [13, 15]; return <rect key={p.id} x={-42 + (i % 3) * 31} y={i < 3 ? -15 : 4} width={wide} height={high} className={p === wall.lit ? 'on' : 'off'} /> }) },
    college: {
      value: String(coming[0]?.days ?? college.courses.length), what: coming[0] ? `day${coming[0].days === 1 ? '' : 's'} to ${coming[0].role === 'exam' ? 'an exam' : 'a deadline'}` : 'subjects', acts: [],
      art: Array.from({ length: 15 }, (_, i) => { const hit = coming.some((c) => c.days === i); return bar(i * 6.4 - 45, hit ? 32 : 8, hit, hit ? 3.5 : 1.5) }),
    },
    calendar: {
      // Its hour, or what is done. Never how much is left.
      value: ahead ? clock(ahead.at) : data.doneToday ? String(data.doneToday) : '', what: ahead ? cutTo(ahead.title, 18) : data.doneToday ? 'done today' : 'Nothing planned', acts: [{ key: 'add', text: 'Plan something', does: begin }],
      art: <><path d="M-46 12H46" className="rule" />{spans.map(([a, b], i) => <rect key={i} x={-46 + ((a - 6) / 24) * 92} y={-9} width={Math.max(2.5, ((b - a) / 24) * 92 - 1)} height={16} className={a <= data.hour ? 'on' : 'off'} />)}<path d={`M${-46 + ((data.hour - 6) / 24) * 92} -16V17`} className="rule" /></>,
    },
    money: { value: month?.[1] ?? money.text(0), what: month ? `in ${month[2].replace(/\.$/, '')}` : 'this month', acts: [], art: steps.length ? <path className="stair" d={`M-45 17${steps.map((s, i) => `V${(17 - s * 33).toFixed(1)}H${(-45 + ((i + 1) / money.stairs.days) * 90).toFixed(1)}`).join('')}V17Z`} /> : <path d="M-45 16H45" className="rule" /> },
    outreach: {
      value: String(outreach.due.length || outreach.letters.all), what: outreach.due.length ? 'to write to' : 'open', acts: outreach.due.slice(0, 2).map(({ lead, what }) => ({ key: lead.id, text: `${wayOf(what) === 'met' ? 'Talked to' : 'Wrote to'} ${lead.name}`, place: 'outreach', does: () => { outreach.log(lead.id, wayOf(what)) } })),
      art: Array.from({ length: letters }, (_, i) => <g key={i} transform={`translate(${i * 24 - (letters - 1) * 12} 2)`} className={i < outreach.due.length ? 'on' : 'off'}><path d="M-9.500 -7H9.500V7H-9.500Z" /><path d="M-9.500 -7L0 1L9.500 -7" className="fold" /></g>),
    },
    patterns: { value: String(patterns.table.written || 0), what: 'days written', acts: patterns.offers.slice(0, 2).map((o) => ({ key: o.id, text: o.name, does: () => { links.go('patterns'); patterns.open(o.q) } })), art: written.map((on, k) => <rect key={k} x={(k % 14) * 6.700 - 46} y={k < 14 ? -9 : 3} width={4.500} height={9} className={on ? 'on' : 'off'} />) },
  }
  made.later = {
    // No number: how much is in it says nothing.
    value: '', what: later.newest ? 'Pull one out' : FIRST.later, acts: later.newest ? [{ key: 'pull', text: 'Pull one out', does: () => { links.go('later'); later.pull() } }, { key: 'newest', text: 'Take out the newest', does: () => { links.go('later'); later.look(later.newest!.id) } }] : [],
    art: Array.from({ length: Math.min(9, later.open.length) || 1 }, (_, i) => <path key={i} className={i ? 'rule' : 'on'} d={`M${-40 + i * 1.6} ${15 - 6.4 * i + i * i * 0.34}H${40 - i * 1.6}`} />),
  }
  return places.map((id) => (it.empty ? { ...made[id], id, said: it.said[id], value: '', what: FIRST[id], acts: [] } : { ...made[id], id, said: it.said[id] }))
}
