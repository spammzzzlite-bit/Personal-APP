import { dayName } from '../calendar/say'
import { fromKey } from '../data/dates'
import { atText, longText } from '../daily/sleep'
import { durationText } from '../health/workouts'
import { convert, weightText } from '../weight/trend'
import { ENOUGH, rulesOn, type Answer, type Compared, type Question, type Rule, type Side } from './ask'
import { fromNumber, isRow, rowOf, type RowId, type Table } from './rows'

/** All the words of Patterns. Nothing in here claims that one thing makes another: it says "on those days" and "the others". */
export type Units = Pick<Table, 'unit' | 'currency' | 'today'>
export const join = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] ?? '')
const either = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} or ${list.at(-1)}` : list[0] ?? '')
export const days = (n: number) => `${n.toLocaleString()} day${n === 1 ? '' : 's'}`
const whole = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${n === 1 ? one : many}`
/** Rupees are grouped the way they are in India, 1,20,000. */
export const moneyText = (x: number, currency: string) => `${currency}${x.toLocaleString(currency === '₹' ? 'en-IN' : undefined, { maximumFractionDigits: Number.isInteger(x) ? 0 : 2 })}`
const water = (ml: number) => (ml < 1000 ? `${ml.toLocaleString()} ml` : `${(Math.round(ml / 10) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} l`)

const SKY = ['rough', 'grey', 'okay', 'good', 'golden']
/** 3.5 is between okay and good. */
const skyText = (v: number) => (Number.isInteger(v) ? SKY[v - 1] : `${SKY[Math.floor(v) - 1]} to ${SKY[Math.ceil(v) - 1]}`) ?? ''

/** A number of a row, with its unit. `bare` where the words around it say what it is. */
export function valueText(id: RowId, v: number, u: Units, bare = false): string {
  switch (id) {
    case 'sky': return skyText(v)
    case 'sleep': return longText(v)
    case 'bed': return atText(v)
    case 'weight': return `${weightText(convert(v, 'kg', u.unit))} ${u.unit}`
    case 'water': return water(Math.round(v))
    case 'steps': return `${Math.round(v).toLocaleString()}${bare ? '' : ' steps'}`
    case 'calories': return `${Math.round(v).toLocaleString()} kcal`
    case 'protein': return `${Math.round(v)} g${bare ? '' : ' of protein'}`
    case 'taken': return `${Math.round(v)}%${bare ? '' : ' of your list'}`
    case 'gym': case 'study': return v ? durationText(Math.round(v)) : 'none'
    case 'classes': return whole(v, 'class', 'classes')
    case 'done': return bare ? v.toLocaleString(undefined, { maximumFractionDigits: 1 }) : whole(v, 'thing')
    case 'spent': return moneyText(v, u.currency)
    case 'letters': return whole(v, 'letter')
  }
}
/** What stands beside the line that goes through a day. */
export function dayValue(t: Table, id: RowId, i: number): string {
  const row = t.rows.get(id)
  const v = row?.values[i] ?? NaN
  if (Number.isNaN(v)) return '–'
  const about = row!.rough[i] ? '~' : ''
  const more = row!.more[i]
  if (id === 'gym') return more ? `${more}, ${durationText(v)}` : '–'
  if (id === 'taken') return more ?? '–'
  if (id === 'letters' && t.replies[i]) return `${v ? `${valueText(id, v, t)}, ` : ''}${whole(t.replies[i], 'reply', 'replies')}`
  if (!v && row!.def.blank.includes('counts as')) return id === 'spent' ? 'nothing' : 'none'
  return about + valueText(id, id === 'spent' && v >= 1000 ? Math.round(v) : v, t, true)
}

/** A median, no finer than it is known. */
export function typicalText(id: RowId, side: Side, u: Units): string {
  if (Number.isNaN(side.typical)) return '–'
  const { near, often } = rowOf(id)
  if (often) return `${side.some} of ${side.n}`
  const fine = id === 'spent' && side.typical >= 200 ? 10 : near
  const v = Math.round(side.typical / fine) * fine
  return `${side.rough ? '~' : ''}${id === 'study' && !v ? 'none' : valueText(id, id === 'weight' ? side.typical : v, u, true)}`
}

type Clause = [before: string, value: string]
/** A question about a row that hardly ever has any is simply whether there was some. */
const SOME: Partial<Record<RowId, [yes: Clause, no: Clause]>> = {
  gym: [['you', 'trained'], ['you', 'didn’t train']], study: [['you', 'studied'], ['you', 'didn’t study']], classes: [['you had', 'classes'], ['you had', 'no classes']],
  done: [['you got', 'something done'], ['you got', 'nothing done']], spent: [['you spent', 'something'], ['you spent', 'nothing']], letters: [['you', 'wrote letters'], ['you', 'wrote no letters']],
  taken: [['you took', 'some of your supplements'], ['you took', 'none of your supplements']],
}
const VERB: Record<Exclude<RowId, 'sky'>, string> = {
  sleep: 'you slept', bed: 'you went to bed at', weight: 'you weighed', water: 'you drank', steps: 'you walked', calories: 'you ate', protein: 'you ate', taken: 'you took', gym: 'you trained', study: 'you studied',
  classes: 'you had', done: 'you did', spent: 'you spent', letters: 'you sent',
}
/** "7 h or more", "1:30 AM or earlier", "6 h to 7 h 30". Both ends are included, and the words say so. */
export function rangeText(id: RowId, from: number | null, to: number | null, u: Units): string {
  const [some, none] = SOME[id] ?? []
  if (some && from !== null && from > 0 && from <= (rowOf(id).whole ? 1 : rowOf(id).step) && to === null) return some[1]
  if (none && to !== null && to <= 0) return none[1]
  if (id === 'taken' && from !== null && from >= 100) return 'everything on your list'
  const say = (v: number) => valueText(id, v, u)
  const [more, less] = id === 'bed' ? ['or later', 'or earlier'] : id === 'sky' ? ['or better', 'or worse'] : ['or more', 'or less']
  // "6 to 7 h 30"
  const first = (v: number) => valueText(id, v, u, true).replace(/^(\d+) h$/, '$1')
  if (from !== null && to !== null) return from === to ? say(from) : `${first(from)} to ${say(to)}`
  return from !== null ? `${say(from)} ${more}` : to !== null ? `${say(to)} ${less}` : ''
}
const verbOf = (id: Exclude<RowId, 'sky'>, r: Rule) => {
  const [some, none] = SOME[id] ?? []
  if (some && r.from !== null && r.from > 0 && r.from <= (rowOf(id).whole ? 1 : rowOf(id).step) && r.to === null) return some[0]
  return none && r.to !== null && r.to <= 0 ? none[0] : VERB[id]
}

const MONTH_DAY = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const MONTH_DAY_YEAR = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
export const shortDate = (date: string, today: string) => (date.slice(0, 4) === today.slice(0, 4) ? MONTH_DAY : MONTH_DAY_YEAR).format(fromKey(date))
export const datesText = (r: Rule, today: string) => {
  const [a, b] = [r.from, r.to].map((x) => (x === null ? null : shortDate(fromNumber(x), today)))
  return a && b ? (a === b ? a : `${a} to ${b}`) : a ? `${a} on` : `up to ${b}`
}
/** Mondays first, and a whole working week or weekend by its name. */
export function weekdaysText(list: number[], many = true): string {
  const s = many ? 's' : ''
  const on = [1, 2, 3, 4, 5, 6, 0].filter((d) => list.includes(d))
  if (on.join() === '1,2,3,4,5') return `weekday${s}`
  if (on.join() === '6,0') return many ? 'weekend days' : 'weekend day'
  // Only English makes many of them with an s.
  const plural = many && dayName(1, 'long') === 'Monday' ? 's' : ''
  return join(on.map((d) => (on.length > 2 ? dayName(d) : dayName(d, 'long') + plural)))
}

/** The question as a sentence, in parts. A part with `on` is a word you can change: it says which row it is about. */
export interface Part { text: string; on?: string }
export function sentence(q: Question, count: number | null, u: Units): Part[] {
  const out: Part[] = []
  const say = (text: string, on?: string) => out.push({ text, on })
  const [sky, weekday, dates] = ['sky', 'weekday', 'dates'].map((row) => rulesOn(q, row))
  const one = count === 1 && !q.after
  const noun = () => {
    if (sky.length) say(either(sky.map((r) => rangeText('sky', r.from, r.to, u))), 'sky')
    if (weekday.length) say(weekdaysText(weekday.map((r) => r.from!), !one), 'weekday')
    else say(one ? 'day' : 'days')
  }
  const named = sky.length > 0 || weekday.length > 0
  if (count === null) {
    if (q.after) say('The day after')
    if (!q.after || named || dates.length) noun()
  } else if (!count) {
    say(q.after ? 'There were no days after' : 'There were no')
    if (!q.after || named || dates.length) noun()
  } else {
    say(q.after ? `On the ${count === 1 ? 'one day' : days(count)} after` : `On the ${count === 1 ? 'one' : count.toLocaleString()}`)
    if (!q.after || named || dates.length) noun()
  }
  const about = q.rules.filter((r) => isRow(r.row) && r.row !== 'sky')
  about.forEach((r, i) => {
    const id = r.row as Exclude<RowId, 'sky'>
    say(`${i ? (i === about.length - 1 ? 'and ' : ', ') : ''}${verbOf(id, r)}`)
    say(rangeText(id, r.from, r.to, u), id)
  })
  if (dates.length) {
    say(about.length ? ', from' : 'from')
    say(datesText(dates[0], u.today), 'dates')
  }
  return out
}
export const plain = (parts: Part[]) => parts.map((p) => p.text).join(' ').replace(/ ,/g, ',')
/** What a kept question is called. */
export const nameOfQuestion = (q: Question, u: Units) => {
  const text = plain(sentence(q, null, u))
  return text[0].toUpperCase() + text.slice(1)
}

const MORE: Record<RowId, [more: string, less: string]> = {
  sky: ['Brighter days', 'Greyer days'], sleep: ['Longer nights', 'Shorter nights'], bed: ['Later to bed', 'Earlier to bed'], weight: ['A higher weight', 'A lower weight'], water: ['More water', 'Less water'], steps: ['More steps', 'Fewer steps'],
  calories: ['More calories', 'Fewer calories'], protein: ['More protein', 'Less protein'], taken: ['More of your supplements', 'Fewer of your supplements'], gym: ['The gym more often', 'The gym less often'], study: ['More study', 'Less study'],
  classes: ['More classes', 'Fewer classes'], done: ['More things done', 'Fewer things done'], spent: ['More spent', 'Less spent'], letters: ['Letters more often', 'Letters less often'],
}
export const moreOrLess = (c: Compared) => MORE[c.id][c.apart > 0 ? 0 : 1]
/** Both numbers, and from how many days each is. */
export function findingText(c: Compared, u: Units): { lit: string; others: string; from: string } {
  if (rowOf(c.id).often) return { lit: `${c.lit.some} of ${days(c.lit.n)}`, others: `the others ${c.others.some} of ${c.others.n.toLocaleString()}`, from: '' }
  return { lit: typicalText(c.id, c.lit, u), others: `the others ${typicalText(c.id, c.others, u)}`, from: `from ${c.lit.n.toLocaleString()} and ${days(c.others.n)}` }
}
/** The other half of "sleep vs spending", as it is said of those days. */
export const WONDERED: Record<RowId, string> = {
  sky: 'how they were', sleep: 'your sleep', bed: 'when you went to bed', weight: 'your weight', water: 'what you drank', steps: 'your steps', calories: 'what you ate', protein: 'your protein', taken: 'your supplements', gym: 'the gym',
  study: 'your study', classes: 'your classes', done: 'what you got done', spent: 'what you spent', letters: 'your letters',
}
/** The row you wondered about gets its answer in any case, also that it isn't different. */
export function wonderedText(c: Compared, a: Answer, u: Units): { what: string; lit: string; others: string; from: string } {
  const clear = a.clear.some((x) => x.id === c.id)
  const { name } = rowOf(c.id)
  return { what: c.few ? `${name}: too few days to say` : clear ? moreOrLess(c) : `${name}: not clearly different`, ...(c.few ? { lit: '', others: '', from: '' } : findingText(c, u)) }
}
/**
 * What came out, for the one sentence under the question: of `thing`, which the squares show, and while that is what is asked about,
 * of what differs most clearly. `more` are the others that differ. Or why there is nothing to say.
 */
export function found(a: Answer, q: Question, thing: RowId | null): { main: Compared | null; more: Compared[]; none: string | null } {
  if (a.lit < ENOUGH || a.others < ENOUGH) return { main: null, more: [], none: silence(a, q) }
  const at = thing ? a.rows.get(thing) : undefined
  const main = (at && !at.asked ? at : a.clear[0]) ?? null
  return { main, more: a.clear.filter((c) => c !== main).slice(0, 4), none: main ? null : silence(a, q) }
}
/** Why there is nothing to say, or null when there is. */
export function silence(a: Answer, q: Question): string | null {
  const only = (n: number) => (n === 1 ? 'Only 1 day' : `Only ${n} days`)
  if (!a.lit) return q.rules.length > 1 ? 'No day was all of that. Take one of them away, or pull a line back a little.' : 'Pull the line back a little, or look at more days.'
  if (a.lit < ENOUGH) return `${only(a.lit)}, too few to say anything.`
  if (a.others < ENOUGH) return a.others ? `Only ${a.others} other day${a.others === 1 ? '' : 's'}, too few to compare them with.` : 'That is all of them, so there is nothing to compare them with.'
  if (a.clear.length) return null
  const rest = [...a.rows.values()].filter((c) => !c.asked)
  return !rest.length ? 'There is no other row yet to hold against it.' : rest.every((c) => c.few) ? 'The other rows have too few days to say anything.' : 'Nothing else was clearly different on those days.'
}
const MISSING: Partial<Record<RowId, string>> = { sky: 'no word on how it was', sleep: 'no night written down', bed: 'no night written down', weight: 'no weigh-in', water: 'no water written down', steps: 'no steps written down', calories: 'no meal', protein: 'no meal' }
/** Why so many days aren't on the line of a row. */
export const missingText = (id: RowId, n: number) => (MISSING[id] ? `${days(n)} ${n === 1 ? 'has' : 'have'} ${MISSING[id]}` : `${days(n)} ${n === 1 ? 'says' : 'say'} nothing about ${WONDERED[id]}`)
/** What the days are that aren't lit. */
export function restText(a: Answer, q: Question): string {
  const about = q.rules.filter((r) => isRow(r.row)).map((r) => rowOf(r.row as RowId))
  const missing = about.length === 1 ? MISSING[about[0].id] ?? 'nothing known' : 'something not written down'
  const [one, have, out] = a.unknown === 1 ? ['One day', q.after ? 'comes after one with' : 'has', 'is'] : [`${a.unknown} days`, q.after ? 'come after ones with' : 'have', 'are']
  return [a.others ? `The others are ${days(a.others)}.` : '', a.unknown ? `${one} ${have} ${missing} and ${out} left out.` : ''].filter(Boolean).join(' ')
}
/** What hangs on the Wall: the question, what was found, and until when that was so. */
export function wallText(q: Question, a: Answer, u: Units): string {
  const head = plain(sentence(q, a.lit, u)).replace(/\byou\b/g, 'I').replace(/\byour\b/g, 'my')
  const found = a.clear.slice(0, 2).map((c) => { const f = findingText(c, u); return `${moreOrLess(c).toLowerCase()}, ${f.lit}, ${f.others}` })
  const until = shortDate(u.today, u.today)
  return `${head}: ${found.length ? found.join('; ') : 'nothing else was clearly different'}. (${until})`.slice(0, 400)
}
