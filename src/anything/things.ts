import type { List, Lists, Saved } from '../data/format'
import { dateKey, fromKey } from '../data/dates'
import { aboutLesson, breakDates, daysText } from '../calendar/say'
import { skyOf } from '../calendar/skies'
import { mlText } from '../daily/useHabits'
import { longText, nightOf, spanText } from '../daily/sleep'
import { aboutOf, hayOf, nameOf } from '../later/say'
import { kcalText } from '../food/meals'
import { slotOf, slots } from '../food/slots'
import { setText } from '../health/lifts'
import { cents, moneyText } from '../money/sums'
import { muscleName } from '../health/muscles'
import { durationText, musclesOf, nameFor } from '../health/workouts'
import type { AreaId } from '../modules'
import { amountText } from '../supplements/kinds'
import { placeOf } from '../todos/when'
import { areaOf, DAYS, roleOf } from '../todos/words'
import { weightText } from '../weight/trend'
import { MONTHS } from './dated'
import type { Fields, Hit } from './match'

/** Something that is saved, as it can be found. */
export interface Thing extends Fields {
  /** "meals/m1". People are worked out, and stand under the payment they are in. */
  key: string
  list: List
  id: string
  area: AreaId
  /** What it is, in a word or two. */
  kind: string
  /** The day it belongs to. null when it has none. */
  date: string | null
  /** Things with the same name are one row, like a meal you have had thirty times. */
  fold: string
  /** Not done yet, or not over. */
  open?: boolean
}
/** The words a day can be found by: "17 november tuesday 2026". Many things share a day. */
const spoken = new Map<string, string>()
function dayWords(date: string): string {
  let words = spoken.get(date)
  if (!words) {
    const d = fromKey(date)
    // In English, like everything else that is typed.
    words = `${d.getDate()} ${MONTHS[d.getMonth()]} ${DAYS[d.getDay()]} ${d.getFullYear()}`
    spoken.set(date, words)
  }
  return words
}
const upper = (t: string) => t[0].toUpperCase() + t.slice(1)
const plain = (x: number) => x.toLocaleString(undefined, { maximumFractionDigits: 2 })

/** What was made of the things that didn't change since, by name and change: after every save all lists come back as new ones. */
let kept = { today: '', sign: '', of: new Map<string, Thing>() }
/** Everything saved that has a name, a number or a day. Settings, targets and the ends of a semester are choices, not things. */
export function thingsOf(s: Saved['health'], today: string): Thing[] {
  const sign = s.settings.find((x) => x.id === 'currency')?.value || '₹'
  const money = (x: number) => moneyText(cents(x), sign)
  const out: Thing[] = []
  const before = kept.today === today && kept.sign === sign ? kept.of : new Map<string, Thing>()
  kept = { today, sign, of: new Map() }
  /** For the long lists, whose things depend on nothing but themselves. */
  const each = <T extends { id: string; changed: string }>(list: List, all: T[], make: (x: T) => void) => {
    for (const x of all) {
      const name = `${list}/${x.id}/${x.changed}`
      const was = x.changed ? before.get(name) : undefined
      if (was) out.push(was)
      else make(x)
      kept.of.set(name, out.at(-1)!)
    }
  }
  const put = (list: List, id: string, area: AreaId, kind: string, date: string | null, title: string, sub: string, more: string, fold: string, open?: boolean) =>
    out.push({ key: `${list}/${id}`, list, id, area, kind, date, title, sub, more: date ? `${more} ${dayWords(date)}` : more, fold: `${area}/${fold.toLowerCase()}`, ...(open ? { open } : {}) })

  each('todos', s.todos, (t) => {
    const role = roleOf(t)
    const { date } = placeOf(t, today)
    const kind = role === 'exam' ? 'Exam' : role === 'due' ? 'Deadline' : 'To-do'
    put('todos', t.id, areaOf(t.kind), kind, date, t.text, '', `${kind} ${t.kind} task ${t.done ? 'done' : 'open'}`, t.text, !t.done)
  })
  for (const r of s.routines) put('routines', r.id, areaOf(r.kind), 'Daily task', r.until, r.text, daysText(r.days), 'daily task routine every day', r.text, !r.until)
  each('workouts', s.workouts, (w) => {
    const muscles = musclesOf(w)
    put('workouts', w.id, 'health', 'Workout', w.date, nameFor(muscles), w.lifts?.length ? w.lifts.map((l) => `${l.name} ${setText(l)}`).join(', ') : durationText(w.minutes), `workout gym trained lift ${muscles.map(muscleName).join(' ')}`, nameFor(muscles))
  })
  each('meals', s.meals, (m) => {
    const foods = m.foods.map((f) => f.name).join(', ')
    put('meals', m.id, 'health', 'Meal', m.date, m.name, foods.toLowerCase() === m.name.toLowerCase() ? kcalText(m.foods) : foods, `meal food ate ${slots.find((x) => x.id === slotOf(m.time))!.name}`, m.name)
  })
  const had = new Set(s.meals.map((m) => m.name.toLowerCase()))
  // One you have logged is found by its days, and offers itself from there.
  for (const u of s.usuals) if (!had.has(u.name.toLowerCase())) put('usuals', u.id, 'health', 'Usual meal', null, u.name, u.foods.map((f) => f.name).join(', '), 'usual meal food', u.name)
  each('weights', s.weights, (w) => put('weights', w.id, 'health', 'Weight', w.date, `${weightText(w.value)} ${w.unit}`, 'weight', 'weighed weigh-in scale', 'weight'))
  each('steps', s.steps, (x) => put('steps', x.id, 'health', 'Steps', x.date, `${x.count.toLocaleString()} steps`, '', 'walked walk', 'steps'))
  each('water', s.water, (x) => put('water', x.id, 'health', 'Water', x.date, `${mlText(x.ml)} of water`, '', 'drank drink', 'water'))
  each('sleeps', s.sleeps, (x) => {
    const n = nightOf(x)
    put('sleeps', x.id, 'health', 'Night', x.date, `${longText(n.to - n.from)} of sleep`, spanText(n), 'slept night bed woke', 'sleep')
  })
  const taken = new Map<string, { date: string; id: string; name: string }>()
  for (const d of s.doses) if (d.date > (taken.get(d.supplement)?.date ?? '')) taken.set(d.supplement, { date: d.date, id: d.id, name: d.name })
  for (const x of s.supplements) put('supplements', x.id, 'health', 'Supplement', taken.get(x.id)?.date ?? null, x.name, amountText(x), 'supplement supplements pill took take', x.name)
  // What is off the list by now was still taken.
  for (const [of, d] of taken) if (!s.supplements.some((x) => x.id === of)) put('doses', d.id, 'health', 'Supplement', d.date, d.name, 'not on your list any more', 'supplement supplements pill took', d.name)
  for (const p of s.wall) put('wall', p.id, 'health', p.kind === 'line' ? 'Line on the wall' : p.kind === 'picture' ? 'Picture' : 'Postcard', dateKey(new Date(p.created)), p.text.replace(/\s+/g, ' ').trim() || 'A picture', '', `wall ${p.kind} quote`, p.text ? p.text : p.id)
  each('days', s.days, (d) => put('days', d.id, 'calendar', 'Day', d.date, d.text || skyOf(d.sky).name, d.text ? skyOf(d.sky).name.toLowerCase() : '', 'how the day was', d.text || `sky ${d.sky}`))
  for (const l of s.classes) {
    const over = l.until ?? s.semesters.find((x) => x.id === l.semester)?.until ?? null
    put('classes', l.id, 'college', 'Class', over && over < today ? over : null, l.name, aboutLesson(l), 'class lecture timetable', l.name, !over || over >= today)
  }
  for (const b of s.breaks) put('breaks', b.id, 'calendar', 'Days off', b.from, b.text, breakDates(b, today), 'break holiday no classes', b.text, b.until >= today)

  const subject = new Map(s.subjects.map((x) => [x.id, x.name]))
  for (const x of s.subjects) put('subjects', x.id, 'college', 'Subject', null, x.name, x.credits === null ? '' : `${x.credits} credits`, 'subject course grade', `subject ${x.name}`)
  for (const m of s.marks) put('marks', m.id, 'college', 'Mark', m.date ?? null, `${subject.get(m.subject) ?? ''} ${m.name}`.trim(), m.got === null ? `counts ${m.weight} %, no mark yet` : `${plain(m.got)} of ${plain(m.most)}, counts ${m.weight} %`, 'mark marks grade test', m.id)
  for (const t of s.topics) put('topics', t.id, 'college', 'Topic', t.done, t.text, subject.get(t.subject) ?? '', `topic ${t.done ? 'done' : 'open'}`, t.id, !t.done)
  for (const t of s.terms) put('terms', t.id, 'college', 'Semester', null, t.name, `average ${t.points}, ${t.credits} credits`, 'semester term average cgpa', t.id)
  const people = new Map<string, Thing>()
  const met = (who: string, list: 'spends' | 'settles', id: string, date: string) => {
    const was = people.get(who.toLowerCase())
    if (was && was.date! >= date) return
    people.set(who.toLowerCase(), { key: `${list}/${id}#${who}`, list, id, area: 'money', kind: 'Person', date, title: who, sub: 'you shared a payment', more: 'person people owe owes split', fold: `money/person ${who.toLowerCase()}` })
  }
  each('spends', s.spends, (x) => put('spends', x.id, 'money', x.way === 'in' ? 'Money in' : 'Payment', x.date, upper(x.what), `${x.way === 'in' ? '+' : ''}${money(x.amount)}`, `spent paid money ${x.kind} ${x.amount}`, `${x.what}/${x.way}`))
  for (const x of s.spends) {
    for (const p of x.split ?? []) met(p.who, 'spends', x.id, x.date)
    if (x.paidBy) met(x.paidBy, 'spends', x.id, x.date)
  }
  for (const x of s.settles) met(x.who, 'settles', x.id, x.date)
  out.push(...people.values())
  for (const b of s.bills) put('bills', b.id, 'money', 'Bill', b.until, b.what, `${money(b.amount)} every ${b.every}`, 'bill subscription pay', `bill ${b.what}`, !b.until || b.until >= today)
  for (const l of s.leads) {
    const last = l.touches.reduce<string | null>((most, t) => (!most || t.date > most ? t.date : most), null)
    put('leads', l.id, 'outreach', l.kind === 'client' ? 'Client' : l.kind === 'internship' ? 'Internship' : 'Lead', l.next?.date ?? last ?? dateKey(new Date(l.created)), l.name, [l.person, l.role].filter(Boolean).join(', '), `lead outreach ${l.kind} ${l.stage} ${l.next?.what ?? ''} ${l.pay ?? ''} ${l.touches.map((t) => t.text ?? '').join(' ')}`, l.id, !!l.next)
  }
  for (const f of s.finds) put('finds', f.id, 'patterns', 'Question to your days', null, f.text, '', 'pattern question', f.id)
  for (const x of s.slips) put('slips', x.id, 'later', 'Kept for later', x.date, nameOf(x), aboutOf(x, today), `later saved kept link ${x.done ? 'done' : 'open'} ${hayOf(x)}`, x.id)
  return out
}

/** The thing itself, as it is now. */
export const itemOf = <L extends List>(s: Saved['health'], list: L, id: string) => (s[list] as Lists[L][]).find((x) => x.id === id)

/** One row of what was found: the best of the things with one name, and how many more there are. */
export interface Found {
  thing: Thing
  score: number
  /** All of them, the latest first. */
  all: Thing[]
}
/** The ones that happened: what is still open, or was planned and didn't, is no time it was. */
export const happened = (all: Thing[], today: string) => all.filter((t) => t.date && t.date <= today && !t.open)
export const timesOf = (all: Thing[], today: string) => happened(all, today).length
/** To the nearest twentieth, so that nearly the same counts as the same and the newer one comes first. */
const step = (x: number) => Math.round(x * 20)
const later = (a: Thing, b: Thing) => (b.date ?? '9999').localeCompare(a.date ?? '9999')
export function fold(hits: Hit<Thing>[], today: string): Found[] {
  // What is next comes before what has been, and that with the latest first.
  const next = (t: Thing) => (t.open && t.date && t.date >= today ? t.date : null)
  const order = (a: Thing, b: Thing) => {
    const [x, y] = [next(a), next(b)]
    return x && y ? x.localeCompare(y) : Number(!!a.date) - Number(!!b.date) || Number(!!y) - Number(!!x) || later(a, b)
  }
  const by = new Map<string, Hit<Thing>[]>()
  for (const h of hits) {
    const list = by.get(h.of.fold)
    if (list) list.push(h)
    else by.set(h.of.fold, [h])
  }
  return [...by.values()].map((list): Found => {
    const best = list.reduce((a, b) => ((step(b.score) - step(a.score) || order(a.of, b.of)) > 0 ? b : a))
    return { thing: best.of, score: best.score, all: list.map((h) => h.of).sort(later) }
  }).sort((a, b) => step(b.score) - step(a.score) || order(a.thing, b.thing) || a.thing.title.localeCompare(b.thing.title, undefined, { numeric: true }))
}
