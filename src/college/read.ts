import { alike, GENERIC, wordsOf } from '../calendar/days'
import { join } from '../calendar/say'
import { addDays, dayText } from '../data/dates'
import type { Mark, Term } from '../data/format'
import { Rest, takeDate } from '../todos/words'
import type { Grade } from './grades'
import { initials } from './study'
import { keyOf, sumOf, takes, type Course, type Ifs, type Takes } from './sums'

/** What a line for College means. `lines` say it in words, before anything is saved. */
export type Read =
  | { is: 'mark'; course: Course; name: string; got: number | null; most: number; weight: number; date?: string; was: Mark | null }
  /** Only how much it counts is missing. */
  | { is: 'weigh'; course: Course; name: string; left: number }
  | { is: 'if'; course: Course; id: string; got: number }
  | { is: 'takes'; course: Course; grade: number; takes: Takes }
  | { is: 'credits'; course: Course; credits: number }
  | { is: 'topics'; course: Course; list: string[] }
  | { is: 'cut'; course: Course | null; grade: number; from: number }
  | { is: 'subject'; name: string; credits: number | null }
  | { is: 'term'; name: string; points: number; credits: number; was: Term | null }
  | { is: 'open'; course: Course }
  | { is: 'puzzle'; why: string }
export interface Understood {
  read: Read
  lines: string[]
}
export interface Known {
  courses: Course[]
  /** The subject that is open: what names none is about it. */
  open: Course | null
  scale: Grade[]
  terms: Term[]
  ifs: Ifs
  today: string
}

/** At most one digit behind the point, and never more than it is: 69.96 isn't 70 yet. */
export const num = (n: number) => String(Math.floor(Math.abs(n) * 10 + 1e-6) / 10 * (n < 0 ? -1 : 1) || 0)
/** As it was typed. */
export const own = (n: number) => String(Math.round(n * 100) / 100)
const upper = (t: string) => t[0].toUpperCase() + t.slice(1)
/** "in the endsem", "in Quiz 2" */
export const within = (name: string) => (/\d$/.test(name) || !/^(?:mid|end|compre|final|lab|project|viva|exam|test|quiz|report|assignment|essay|presentation)/i.test(name) ? name : `the ${name[0].toLowerCase()}${name.slice(1)}`)

/** "A- takes 31 of 40 in the endsem." */
export function takesText(grade: string, t: Takes): string {
  if (t.is === 'yours') return `${grade} is yours already`
  if (t.is === 'never') return `${grade} isn’t possible any more. ${num(t.most)} is the most it can still be`
  if (t.parts.length === 1) {
    const [p] = t.parts
    return p.mark ? `${grade} takes ${own(t.ifs[p.id])} of ${own(p.most)} in ${within(p.name)}` : `${grade} takes ${own(t.ifs[p.id])} of the ${own(p.most)} not said yet`
  }
  return `${grade} takes ${Math.ceil(t.share * 100 - 1e-6)} % of what is left`
}

/** Whether words are the beginning of a subject's name, or its initials. */
function fits(words: string[], name: string): boolean {
  const all = wordsOf(name)
  if (words.join(' ') === all.join(' ')) return true
  if (words.every((w) => GENERIC.has(w)) || words.join('').length < 2) return false
  if (words.length === 1 && initials(name).includes(words[0])) return true
  return words.length <= all.length && words.every((w, i) => all[i].startsWith(w))
}
/** The subjects that so many words can mean. "mathematics" is only maths when nothing begins like that. */
function meant(words: string[], courses: Course[]): Course[] {
  const exact = courses.filter((c) => wordsOf(c.name).join(' ') === words.join(' '))
  if (exact.length) return exact
  const list = courses.filter((c) => fits(words, c.name))
  // "data" is Data Structures sooner than Databases.
  const whole = list.filter((c) => words.every((w, i) => wordsOf(c.name)[i] === w))
  if (whole.length) return whole
  return list.length || words.length > 1 || GENERIC.has(words[0]) ? list : courses.filter((c) => alike(words[0], wordsOf(c.name)[0] ?? ''))
}
/** Takes the subject from the front of the words, or from anywhere in them. */
function takeCourse(rest: Rest, courses: Course[]): Course | 'two' | null {
  const spots = [...rest.text.matchAll(/[\p{L}\p{N}]+/gu)]
  const words = spots.map((m) => m[0].toLowerCase())
  let two = false
  for (let at = 0; at < words.length; at++) {
    if (at && words[at].length < 3) continue
    for (let long = Math.min(6, words.length - at); long > 0; long--) {
      const said = words.slice(at, at + long)
      const list = meant(said, courses)
      if (list.length > 1) two = true
      if (list.length !== 1) continue
      const last = spots[at + long - 1]
      rest.cut(Object.assign([rest.text.slice(spots[at].index, last.index + last[0].length)], { index: spots[at].index }) as RegExpMatchArray)
      return list[0]
    }
    if (two) return 'two'
  }
  return null
}

const N = '(\\d+(?:[.,]\\d+)?)'
const value = (t: string) => Number(t.replace(',', '.'))
const SEM = /^\s*((?:sem(?:ester)?|term|trimester|summer(?:\s+(?:sem(?:ester)?|term))?|year)\b\.?(?:\s*\d{1,2}(?:-\d)?(?![\d./]))?|\d-\d(?![\d/]))/i
const said = (list: (string | false | null | undefined)[]) => list.filter(Boolean).join(', ')

/** Reads one line. What is clear is taken, and what isn't is said, never guessed. */
export function readLine(typed: string, known: Known): Understood | null {
  const line = typed.replace(/\s+/g, ' ').trim()
  if (!line) return null
  const { courses, open, scale, terms, ifs, today } = known
  const puzzle = (why: string): Understood => ({ read: { is: 'puzzle', why }, lines: [] })
  const rest = new Rest(` ${line} `)

  // An earlier semester: "sem 1 8.2 22 credits"
  const sem = line.match(SEM)
  if (sem) {
    const more = new Rest(` ${line.slice(sem[0].length)} `)
    const credits = more.take(new RegExp(`${N}\\s*(?:credits?|cr|units?)\\b`, 'i')) ?? more.take(new RegExp(`\\b(?:credits?|units?)\\s*${N}`, 'i'))
    const points = more.take(new RegExp(`(?:\\b[sc]?gpa\\s*)?(?<![\\d.,])${N}(?:\\s*[sc]?gpa\\b)?`, 'i'))
    const words = more.text.replace(/[\s,]+/g, ' ').trim()
    const name = upper(sem[1].replace(/semester/i, 'Sem').replace(/^sem\b\.?\s*/i, 'Sem ').replace(/\s+/g, ' ').trim())
    if (words) return puzzle(`I can’t read “${words}”. An earlier semester is like “sem 1 8.2 22 credits”.`)
    if (!points) return puzzle(`What was its average? Like “${name.toLowerCase()} 8.2 22 credits”.`)
    if (!credits) return puzzle('How many credits did it have?')
    const [p, c] = [value(points[1]), value(credits[1])]
    if (p > Math.max(10, ...scale.map((g) => g.points))) return puzzle(`An average of ${own(p)} is more than your grades go up to.`)
    if (!c || c > 1000) return puzzle('Those credits can’t be right.')
    const was = terms.find((t) => keyOf(t.name) === keyOf(name)) ?? null
    return { read: { is: 'term', name: was?.name ?? name, points: p, credits: c, was }, lines: [said([name, `average ${own(p)}`, `${own(c)} credits`, was && `instead of ${own(was.points)} and ${own(was.credits)} credits`])] }
  }

  // Where a grade begins: "A from 78"
  const gradeOf = (word: string) => scale.findIndex((g) => g.name.toLowerCase() === word.toLowerCase())
  const cutIn = (text: string, course: Course | null): Understood | null => {
    const m = text.trim().match(new RegExp(`^(\\S{1,4})\\s+(?:from|at|starts at|begins at|is|>=?)\\s*${N}$`, 'i'))
    const grade = m ? gradeOf(m[1]) : -1
    if (!m || grade < 0) return null
    const from = value(m[2])
    if (from > 100 || grade === scale.length - 1) return puzzle(from > 100 ? 'Cut-offs are out of 100.' : `${scale[grade].name} is everything below ${scale[grade - 1].name}.`)
    return { read: { is: 'cut', course, grade, from }, lines: [`${scale[grade].name} begins at ${own(from)}, in ${course?.name ?? 'every subject without its own cut-offs'}`] }
  }
  const plain = cutIn(line, open)
  if (plain) return plain

  // A new subject: "add Design project 3 credits"
  const added = line.match(/^(?:add|new|\+)\s+(?:(?:a\s+)?subject\s+)?(.+)$/i)
  const creditsIn = (r: Rest) => r.take(new RegExp(`${N}\\s*(?:credits?|cr|units?)\\b`, 'i')) ?? r.take(new RegExp(`\\b(?:credits?|units?)\\s*(?:is\\s+|are\\s+|=\\s*)?${N}`, 'i'))
  const fresh = (words: string): Understood => {
    const r = new Rest(` ${words} `)
    const credits = creditsIn(r)
    const name = r.text.replace(/^[\s,]+|[\s,]+$/g, '')
    if (!name) return puzzle('What is it called?')
    if (courses.some((c) => c.key === keyOf(name))) return puzzle(`There is a ${upper(name)} already.`)
    const n = credits && value(credits[1])
    if (n !== null && n > 100) return puzzle('Those credits can’t be right.')
    return { read: { is: 'subject', name: upper(name).slice(0, 80), credits: n }, lines: [said([`${upper(name)} as a new subject`, n !== null && `${own(n)} credits`])] }
  }
  if (added) return fresh(added[1])

  const what = rest.take(/\s(?:what )?if\b/i)
  // What stands behind it is about the open subject, unless its first words are another one's.
  const course = takeCourse(rest, courses) ?? open
  if (course === 'two') return puzzle(`That could be ${join(courses.filter((c) => fits(wordsOf(line).slice(0, 1), c.name)).map((c) => c.name)).replace(/ and (?=[^ ]+[^,]*$)/, ' or ')}. Say a little more of its name.`)
  if (!course) {
    if (!/\d\s*(?:\/|%|of\b|out\b)|\b(?:counts?|weight)\b|\d\s*$/i.test(line)) return fresh(line)
    return puzzle(courses.length ? `Which subject? Yours are ${join(courses.map((c) => c.name))}.` : 'Add the subject first: only its name, and Enter.')
  }
  const left = rest.text.trim()
  if (!left) return { read: { is: 'open', course }, lines: [`Opens ${course.name}`] }

  const own1 = cutIn(left, course)
  if (own1) return own1
  if (gradeOf(left) >= 0) {
    const grade = gradeOf(left)
    const t = takes(sumOf(course, ifs), course.cuts[grade])
    return { read: { is: 'takes', course, grade, takes: t }, lines: [`${course.name}: ${takesText(scale[grade].name, t)}`] }
  }
  const list = left.match(/^topics?\b\s*:?\s*(.*)$/i)
  if (list) {
    const all = [...new Set(list[1].split(/[,;]/).map((x) => x.trim()).filter(Boolean))].map((t) => upper(t).slice(0, 200))
    if (!all.length) return puzzle('Which topics? With commas between them.')
    return { read: { is: 'topics', course, list: all }, lines: [`${course.name}, ${all.length === 1 ? `a topic: ${all[0]}` : `${all.length} topics: ${join(all)}`}`] }
  }
  const credits = creditsIn(rest)
  if (credits) {
    const words = rest.text.replace(/[\s,]+/g, ' ').trim()
    if (words) return puzzle(`I can’t read “${words}” together with credits.`)
    const n = value(credits[1])
    if (n > 100) return puzzle('Those credits can’t be right.')
    return { read: { is: 'credits', course, credits: n }, lines: [said([course.name, `${own(n)} credits`, course.credits !== null && course.credits !== n && `instead of ${own(course.credits)}`])] }
  }

  // A mark: what you got of how many, how much it counts, and when it was.
  const score = rest.take(new RegExp(`(?<![\\d.,/])(-?\\d+(?:[.,]\\d+)?)\\s*(?:/|\\s(?:out\\s+)?of\\s)\\s*${N}(?!\\s*%|[\\d/])`, 'i'))
  const full = score ? null : rest.take(new RegExp(`(?:\\b(?:out\\s+)?of\\s+|\\s/\\s*)${N}(?!\\s*%)`, 'i'))
  const share = rest.take(new RegExp(`\\bgot\\s+${N}\\s*(?:%|percent\\b)`, 'i'))
  const counts = rest.take(new RegExp(`(?:\\b(?:weight(?:age)?|wt|counts?|worth|for)\\s*(?:is\\s+|of\\s+|for\\s+|=\\s*)?)${N}\\s*(?:%|percent\\b)?`, 'i')) ?? rest.take(new RegExp(`(?<![\\d.,/])${N}\\s*(?:%|percent\\b)`, 'i'))
  let date = takeDate(rest, today) ?? (rest.take(/\s(?:today)(?=[\s,.])/i) ? today : rest.take(/\s(?:yesterday)(?=[\s,.])/i) ? addDays(today, -1) : null)
  // A test is mostly over when its marks are there, so a date without a year is the nearest one.
  if (date && date > addDays(today, 180) && !/20\d\d/.test(line)) date = `${Number(date.slice(0, 4)) - 1}${date.slice(4)}`
  // "got 34/50 in the physics midsem"
  let words = rest.text.replace(/[\s,;:]+/g, ' ').trim().replace(/^(?:i\s+)?(?:got|scored)(?=\s|$)\s*/i, '').replace(/^(?:in|on|for)(?=\s|$)\s*(?:(?:the|my)(?=\s|$)\s*)?/i, '')
  const same = (w: string) => course.marks.find((m) => keyOf(m.name).replace(/[^\p{L}\p{N}]/gu, '') === keyOf(w).replace(/[^\p{L}\p{N}]/gu, '')) ?? null
  let was = same(words)
  let got = score ? value(score[1]) : share ? value(share[1]) : null
  // "endsem 31", when the endsem is there and it is known out of how many.
  const bare = got === null && !was ? words.match(/^(.*?)\s(-?\d+(?:[.,]\d+)?)$/) : null
  if (bare && same(bare[1])) {
    was = same(bare[1])
    words = bare[1]
    got = value(bare[2])
  }
  if (!words) return puzzle('What was it? Like “quiz 1” or “midsem”.')
  if (words.length > 80) return puzzle('That is a long name for a mark. Say it shorter.')
  const name = was?.name ?? upper(words)
  const weight = counts ? value(counts[1]) : was?.weight ?? null
  if (weight !== null && weight > 100) return puzzle('A mark counts 100 of its subject at most.')
  const most = score ? value(score[2]) : full ? value(full[1]) : share ? 100 : was?.most ?? (weight || null)
  if (most !== null && (most <= 0 || most > 10_000)) return puzzle('Out of how many?')
  if (got !== null && most !== null && got > most * 2) return puzzle(`${own(got)} of ${own(most)}? That can’t be right.`)
  if (what) {
    if (!was || was.got !== null) return puzzle(was ? `${name} is known already: ${own(was.got!)} of ${own(was.most)}.` : `${course.name} has no ${name} yet. Say how much it counts first.`)
    if (got === null) return puzzle(`If you get how much of ${own(was.most)}?`)
    return { read: { is: 'if', course, id: was.id, got: Math.min(got, was.most) }, lines: [`If ${course.name}, ${name} gives ${own(Math.min(got, was.most))} of ${own(was.most)}${got > was.most ? ', which is all of it' : ''}. Only supposed, not saved`] }
  }
  const spare = Math.max(0, 100 - course.marks.reduce((n, m) => n + (m === was ? 0 : m.weight), 0))
  const about = [course.name, name, got !== null ? `${own(got)} of ${own(most!)}` : most !== null && (full || was) ? `not known yet, out of ${own(most)}` : 'not known yet']
  if (weight === null || most === null) return { read: { is: 'weigh', course, name, left: Math.round(spare * 100) / 100 }, lines: [`${said(about)}.`] }
  if (got === null && !full && !was) about[2] = `not known yet, taken as out of ${own(most)}`
  if (was && got === null && !counts && !full && !date) return puzzle(`${name} is there already. What did you get, or how much does it count?`)
  const together = Math.round((course.marks.reduce((n, m) => n + (m === was ? 0 : m.weight), 0) + weight) * 100) / 100
  return {
    read: { is: 'mark', course, name, got: got ?? was?.got ?? null, most, weight, ...(date ?? was?.date ? { date: date ?? was!.date } : {}), was },
    lines: [
      said([...about, `counts ${own(weight)} of 100`, date && dayText(date, today)]),
      ...(got !== null && got > most ? [`That is ${own(Math.round((got - most) * 100) / 100)} more than it is out of, counted as a bonus.`] : []),
      ...(was && was.got !== null && got !== null && (was.got !== got || was.most !== most) ? [`Instead of ${own(was.got)} of ${own(was.most)}.`] : []),
      ...(together > 100 ? [`All its marks would then count ${own(together)} of 100.`] : []),
    ],
  }
}

/** The line for a supposition that is already there, in words: "24 of 40 in the endsem". */
export const ifText = (name: string, got: number, most: number) => (name ? `${own(got)} of ${own(most)} in ${within(name)}` : `${own(got)} of the ${own(most)} not said yet`)
