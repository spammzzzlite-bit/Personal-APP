import type { ReactNode } from 'react'
import { likely } from '../anything/likely'
import type { World } from '../anything/world'
import { litres, mlText } from '../daily/useHabits'
import { nightOf } from '../daily/sleep'
import { status } from '../data/copy'
import { addDays } from '../data/dates'
import type { Snapshot } from '../data/derive'
import { kcalOf, mealsOn } from '../food/meals'
import { closer, FIRST, type Glance } from '../home/glance'
import { places, type PlaceId } from './things'

export interface Act {
  key: string
  text: string
  /** A key that does the same, said beside it. */
  by?: string
  /** What the words after it say comes from here. */
  place?: 'gym' | 'food' | 'daily' | 'wall' | 'todos'
  does: () => void
}
export interface Section {
  id: PlaceId
  /** The live number on the ring, very short, and what it counts. */
  value: string
  what: string
  /** How it is going, for the line under its name. */
  about: string
  acts: Act[]
  /** A tiny piece of its own drawing, 92 wide and 34 high around 0 0, in one colour. */
  art: ReactNode
}
const DAYS = [6, 5, 4, 3, 2, 1, 0]
const bar = (x: number, h: number, on = true, w = 7) => <rect key={x} x={x - w / 2} y={17 - h} width={w} height={h} rx={1.5} className={on ? 'on' : 'off'} />
const pound = (list: number[]) => Math.max(1, ...list)
const dots = Array.from({ length: 28 }, (_, i) => 27 - i)

/** The nine places as they stand now. */
export function sectionsOf(w: World, data: Snapshot, glance: Glance, fresh: boolean): Section[] {
  const { today, gym, food, daily, wall, college, money, outreach, patterns, calendar } = w
  const day = (i: number) => addDays(today, -i)
  const quick = fresh ? [] : likely(w)
  const from = (keys: string[], place: 'food' | 'daily'): Act[] => quick.filter((q) => keys.includes(q.key)).map((q) => ({ key: q.key, text: q.title, place, does: () => { q.does() } }))
  const trained = new Set(gym.workouts.map((x) => x.date))
  const kcals = DAYS.map((i) => mealsOn(food.meals, day(i)).reduce((sum, m) => sum + kcalOf(m.foods), 0))
  const ml = daily.amount('water', today)
  const nights = DAYS.map((i) => { const s = daily.sleptBy.get(day(i)); return s ? nightOf(s) : null })
  const coming = college.coming.filter((c) => c.days >= 0)
  const slots = calendar.days.on(today)
  const spans = [...slots.slots.filter((s) => !s.off).map((s) => [s.from, s.to]), ...slots.blocks.map((b) => (b.did ?? b.plan)!)]
  const left = data.plannedToday - data.doneToday
  const written = new Set(gym.store.sleeps.map((s) => s.date).concat(food.meals.map((m) => m.date), gym.workouts.map((x) => x.date), money.spends.map((s) => s.date)))
  const water: Act = { key: 'glass', text: 'Drank 250 ml', place: 'daily', does: () => daily.log([{ is: 'water', words: '', ml: daily.amount('water', today) + 250 }], today) }
  const steps = money.stairs.steps
  const line = (wall.lit?.kind === 'line' ? wall.lit : wall.notes[0])?.text
  const first = { gym: FIRST.health, food: { is: 'What you eat, as you say it.', first: 'Write a meal' }, daily: { is: 'Sleep, water, steps, weight and what you take.', first: 'Write one' }, wall: { is: 'Pictures and lines you want to see.', first: 'Hang one' }, college: FIRST.college, calendar: FIRST.calendar, money: FIRST.money, outreach: FIRST.outreach, patterns: FIRST.patterns }
  const made: Record<PlaceId, Omit<Section, 'id'>> = {
    gym: { value: String(glance.workouts), what: 'in 7 days', about: `${status('health', data)}.`, acts: [], art: DAYS.map((i, k) => bar(k * 14 - 42, trained.has(day(i)) ? 32 : 6, trained.has(day(i)))) },
    food: { value: kcals[6].toLocaleString(), what: 'kcal', about: kcals[6] ? `${mealsOn(food.meals, today).map((m) => m.name).join(', ')}.` : 'Nothing written down today.', acts: from(['meal'], 'food'), art: kcals.map((c, k) => bar(k * 14 - 42, 3 + (c / pound(kcals)) * 29, k === 6)) },
    daily: {
      value: ml < 1000 ? String(ml) : litres(ml).replace(/ l$/, ''), what: ml < 1000 ? 'ml of water' : 'litres of water', about: [nights[6] ? `Slept ${Math.floor((nights[6].to - nights[6].from) / 60)} h ${Math.round((nights[6].to - nights[6].from) % 60)}` : 'Your night isn’t written down', `${mlText(ml)} of water`].join(', ') + '.', acts: [water, ...from(['slept', 'took'], 'daily')],
      art: nights.map((s, k) => (s ? <rect key={k} x={k * 14 - 45} y={-17 + ((s.from + 180) / 960) * 34} width={6} height={Math.max(3, ((s.to - s.from) / 960) * 34)} rx={3} className={k === 6 ? 'on' : 'off'} /> : <circle key={k} cx={k * 14 - 42} cy={0} r={1.5} className="off" />)),
    },
    wall: { value: String(wall.pieces.length || ''), what: wall.pieces.length === 1 ? 'piece' : 'pieces', about: line ? `“${line}”` : 'Your pictures and lines.', acts: [], art: wall.pieces.slice(0, 5).map((p, i) => <rect key={p.id} x={-40 + p.x * 62} y={-15 + p.y * 18} width={p.kind === 'line' ? 24 : 16} height={p.kind === 'line' ? 8 : 16} rx={1} className={i ? 'off' : 'on'} />) },
    college: {
      value: coming[0] ? String(coming[0].days) : String(college.shelf.length), what: coming[0] ? (`${coming[0].days === 1 ? 'day' : 'days'} to ${coming[0].role === 'exam' ? 'an exam' : 'a deadline'}`) : 'subjects', about: coming[0] ? `${coming[0].todo.text} ${coming[0].days === 0 ? 'today' : coming[0].days === 1 ? 'tomorrow' : `in ${coming[0].days} days`}.${coming[1] ? ` Then ${coming[1].todo.text}.` : ''}` : `${closer('college', glance)}.`, acts: [],
      art: Array.from({ length: 15 }, (_, i) => { const hit = coming.some((c) => c.days === i); return bar(i * 6.4 - 45, hit ? 34 : 9, hit, hit ? 4 : 1.8) }),
    },
    calendar: {
      value: left ? String(left) : String(data.doneToday), what: left ? 'still open' : 'done today', about: `${status('calendar', data)}.${data.tomorrow ? ` Tomorrow: ${data.tomorrow.title}.` : ''}`, acts: [{ key: 'day', text: 'Write about the day', does: () => { w.links.day(today); calendar.setNoting(today) } }],
      art: <><path d="M-46 12H46" className="rule" />{spans.map(([a, b], i) => <rect key={i} x={-46 + ((a - 6) / 24) * 92} y={-10} width={Math.max(3, ((b - a) / 24) * 92 - 1)} height={18} rx={1.5} className={a <= data.hour ? 'on' : 'off'} />)}<path d={`M${-46 + ((data.hour - 6) / 24) * 92} -16V17`} className="rule" /></>,
    },
    money: { value: glance.spentToday ?? '0', what: 'today', about: `${money.status}.`, acts: [], art: steps.length ? <path className="stair" d={`M-45 17${steps.map((s, i) => `V${(17 - s * 33).toFixed(1)}H${(-45 + ((i + 1) / money.stairs.days) * 90).toFixed(1)}`).join('')}V17Z`} /> : <path d="M-45 16H45" className="rule" /> },
    outreach: { value: String(outreach.due.length || outreach.letters.all), what: outreach.due.length ? 'to write to' : 'open', about: outreach.due.length ? `${outreach.due.slice(0, 2).map((d) => d.lead.person ?? d.lead.name).join(' and ')}${outreach.due.length > 2 ? ` and ${outreach.due.length - 2} more wait` : outreach.due.length > 1 ? ' wait' : ' waits'} for a letter.` : `${outreach.status}.`, acts: [], art: Array.from({ length: Math.min(4, outreach.letters.all) }, (_, i) => <g key={i} transform={`translate(${i * 24 - (Math.min(4, outreach.letters.all) - 1) * 12} 0)`} className={i < outreach.due.length ? 'on' : 'off'}><path d="M-10 -8H10V8H-10Z" /><path d="M-10 -8L0 1L10 -8" className="fold" /></g>) },
    patterns: { value: String([...written].length || ''), what: 'days written', about: `${patterns.status}.`, acts: [], art: dots.map((i, k) => <circle key={i} cx={(k % 7) * 12 - 36} cy={Math.floor(k / 7) * 10 - 15} r={3.2} className={written.has(day(i)) ? 'on' : 'off'} />) },
  }
  return places.map((id) => (fresh ? { ...made[id], id, value: '', what: first[id].first, about: first[id].is, acts: [] } : { id, ...made[id] }))
}
