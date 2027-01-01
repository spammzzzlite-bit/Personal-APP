import { alike, GENERIC, wordsOf } from '../calendar/days'
import { join } from '../calendar/say'
import { addDays, dayText } from '../data/dates'
import type { Mark, MarkGroup, Term } from '../data/format'
import { Rest, takeDate } from '../todos/words'
import type { Grade } from './grades'
import { apart } from '../anything/match'
import { clockText } from '../health/workouts'
import { isAsked } from '../words/ask'
import { readTodo } from '../todos/words'
import { ADDRESS, folderOf, linkName } from './material'
import { calledOf, initials } from './study'
import { isRest, keyOf, sizeOf, sumOf, takes, type Course, type Ifs, type Takes } from './sums'

/** What a line for College means. `lines` say it in words, before anything is saved. */
export type Read =
  | { is: 'mark'; course: Course; name: string; got: number | null; most: number; weight: number; date?: string; avg?: number; group?: string; was: Mark | null }
  /** How many marks the whole course has. */
  | { is: 'total'; course: Course; total: number }
  /** Something to study from, or the folder of the subject itself. */
  | { is: 'material'; course: Course; link: string; name: string; folder: string | null; words: string; own: boolean }
  /** When one of its tests is: `part` is its mark or its group. It goes into the Calendar. */
  | { is: 'day'; course: Course; part: string; name: string; date: string; time: string | null }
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
  /** `offer` is what the line would be with each of the subjects that were likely meant. A click writes it, and nothing is learned. */
  | { is: 'puzzle'; why: string; offer?: { name: string; line: string }[] }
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
    return !isRest(p) ? `${grade} takes ${own(t.ifs[p.id])} of ${own(p.most)} in ${within(p.name)}` : `${grade} takes ${own(t.ifs[p.id])} of the ${own(p.most)} not said yet`
  }
  return `${grade} takes ${Math.ceil(t.share * 100 - 1e-6)} % of what is left`
}

/** Whether words are the beginning of a subject's name, or its initials. */
function fits(words: string[], name: string, called: string[] = []): boolean {
  const all = wordsOf(name)
  if (words.join(' ') === all.join(' ')) return true
  if (called.includes(words.join(' '))) return true
  if (words.every((w) => GENERIC.has(w)) || words.join('').length < 2) return false
  if (words.length === 1 && initials(name).includes(words[0])) return true
  return words.length <= all.length && words.every((w, i) => all[i].startsWith(w))
}
/** "endsem 60/80 ds": the initials, or the whole first word, of only one subject at the end of a mark. */
function lastOf(rest: Rest, courses: Course[]): Course | null {
  const m = rest.text.match(/\d\s*%?\s+(?:in\s+|for\s+|of\s+)?(?:the\s+|my\s+)?(\p{L}{2,})(?=(?:\s+\d+(?:[.,]\d+)?\s*%)?[\s.!]*$)/iu)
  const word = m?.[1].toLowerCase()
  if (!word || /^(?:cr|am|pm|th|st|nd|rd)$/.test(word)) return null
  const list = courses.filter((c) => initials(c.name).includes(word) || calledOf(c).includes(word) || (wordsOf(c.name)[0] === word && !GENERIC.has(word)))
  if (list.length !== 1) return null
  const from = m!.index! + m![0].search(/\s/)
  rest.text = ` ${rest.text.slice(0, from).trim()}${rest.text.slice(m!.index! + m![0].length).trimEnd()} `
  return list[0]
}
const creditsIn = (r: Rest) => r.take(new RegExp(`${N}\\s*(?:credits?|cr|units?)\\b`, 'i')) ?? r.take(new RegExp(`\\b(?:credits?|units?)\\s*(?:is\\s+|are\\s+|=\\s*)?${N}`, 'i'))
/** "Chemistry 3 credits": a name, and what it counts when that is said with it. */
export function subjectIn(typed: string): { name: string; credits: number | null } {
  const r = new Rest(` ${typed} `)
  const credits = creditsIn(r)
  const name = credits ? r.text.replace(/^[\s,]+|[\s,(]+$/g, '') : typed.trim()
  return { name, credits: credits && value(credits[1]) }
}
/** The subjects that so many words can mean. "mathematics" is only maths when nothing begins like that. */
function meant(words: string[], courses: Course[]): Course[] {
  const exact = courses.filter((c) => wordsOf(c.name).join(' ') === words.join(' '))
  if (exact.length) return exact
  const called = courses.filter((c) => calledOf(c).includes(words.join(' ')))
  if (called.length) return called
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

/** What students call their subjects, where the name begins otherwise. It is only ever offered. */
const CALLED: Record<string, RegExp> = {
  dbms: /data ?base/, dbs: /data ?base/, db: /data ?base/, ds: /data (?:struct|sci)|discrete/, dsa: /data struct|algorithm/, dm: /discrete|data mining/, daa: /algorithm/, ada: /algorithm/, os: /operating/, coa: /computer (?:org|arch)/, ca: /computer arch/, co: /computer org/, cn: /network/, toc: /theory of comp|automata/, oop: /object/, oops: /object/, se: /software/,
  cp: /programming/, ml: /machine/, ai: /artificial/, dl: /deep/, nlp: /language/, m1: /^(?:math\w*|calc\w*).* ?(?:1|i)$|calculus/, m2: /^math.* ?(?:2|ii)$|linear|differential/, m3: /^math.* ?(?:3|iii)$|differential|complex/, m4: /^math.* ?(?:4|iv)$|probab|statist/, pns: /probab/, prob: /probab/, stats: /statist/, la: /linear/, de: /differential|digital/, ode: /differential/,
  eco: /econ/, poe: /econ/, fin: /financ/, fm: /fluid|financ/, em: /electro|mechanics/, emft: /electromag/, thermo: /thermo/, som: /strength|mechanics of/, mos: /mechanics of|strength/, tom: /theory of mach/, bio: /bio/, evs: /environment/, orgo: /organic/, ed: /engineering (?:draw|graph)|drawing/, eg: /graphics/, tro: /report/, soil: /geotech/, geotech: /soil/, dsp: /signal/, ps: /probab|power/,
}
/** The subjects somebody who writes this most likely means: a usual short name, or a slip. Only the first words are looked at. */
function likelyMeant(text: string, courses: Course[]): { name: string; line: string }[] {
  const spots = [...text.matchAll(/[\p{L}\p{N}]+/gu)].slice(0, 6)
  for (const m of spots) {
    const w = m[0].toLowerCase()
    if (GENERIC.has(w) || NOISE.test(w) || /^\d/.test(w)) continue
    const known = CALLED[w]
    const list = courses.filter((c) => known?.test(c.name.toLowerCase()) || (w.length > 4 && wordsOf(c.name).some((x) => x.length > 4 && x[0] === w[0] && apart(w, x, 2) <= (w.length > 6 ? 2 : 1))))
    if (list.length) return list.slice(0, 5).map((c) => ({ name: c.name, line: `${text.slice(0, m.index)}${c.name}${text.slice(m.index + m[0].length)}`.trim() }))
  }
  return []
}

/** The words of a sentence around a mark. They are no part of its name. */
const NOISE = /^(?:is|was|were|are|will|be|got|get|getting|scored?|scoring|received|have|has|had|having|did|gave|came|marks?|i|my|me|mein|main|mai|ka|ki|ke|ko|hai|tha|thi|aaya|aaye|aya|mila|mile|only|just|today|finally|about|with|the)$/i
/** Not there: nothing for it. */
export const ABSENT = /\b(?:was\s+)?(?:absent|missed|skipped|bunked|didn['’]?t (?:give|write|attend|go))\b/i
/** The same mark under another of its names. The compre is the endsem. */
export const canon = (name: string) => name.toLowerCase().replace(/\b(?:one|first|1st|i)\b/g, '1').replace(/\b(?:two|second|2nd|ii)\b/g, '2').replace(/\b(?:three|third|3rd|iii)\b/g, '3')
  .replace(/\bq(?=\d)|\bqu?iz+\b/g, 'quiz ').replace(/\b(?:end[\s-]*sem(?:ester)?s?|end|compre(?:hensive)?s?|finals?|endterm)\b(?:\s+(?:exam(?:ination)?|test|paper))?/g, 'end').replace(/\b(?:mid[\s-]*sem(?:ester)?s?|mid[\s-]*terms?|mids?)\b(?:\s+(?:exam(?:ination)?|test|paper))?/g, 'mid').replace(/\b(?:assgn|asgn|asg|assignments?|assn)\b/g, 'assignment').replace(/\blabs?\b/g, 'lab').replace(/\btut(?:orial|e)?s?\b/g, 'tut').replace(/\b(?:unannounced|surprise|pop)\b/g, 'surprise').replace(/\bct(?=\s*\d|$)|\bclass tests?\b/g, 'classtest ').replace(/^(\d) (quiz|assignment)$/, '$2 $1').replace(/[^\p{L}\p{N}]/gu, '')
/** The group of a subject that words are one of: "quiz 2" is one of its quizzes, "tut 3" one of its tutorials. */
export function groupIn(words: string, groups: MarkGroup[] | undefined): MarkGroup | null {
  const bare = canon(words).replace(/\d+$/, '')
  if (bare.length < 3 || !groups?.length) return null
  const one = (g: MarkGroup) => canon(g.one)
  const all = (g: MarkGroup) => canon(g.name)
  return groups.find((g) => one(g) === bare || all(g) === bare) ?? [...groups].sort((a, b) => one(a).length - one(b).length).find((g) => one(g).endsWith(bare) || bare.endsWith(one(g))) ?? groups.find((g) => all(g).includes(bare)) ?? null
}
/** What is no name of a subject: it is due, it happened, or it is something to do. */
const NO_NAME = /\b(?:due|deadline|submit(?:ted)?|submission|record|today|tomorrow|tmrw?|tonight|yesterday|kal|by|on|at|for|to|is|was|are|were|got|get|need|have|has|had|did|done|do|go|went|will|finish(?:ed)?|complete[d]?|revise[d]?|stud(?:y|ied|ying)|attend(?:ed)?|bunk(?:ed)?|class(?:es)?|lecture|quiz|quizzes|exams?|tests?|mid-?sems?|end-?sems?|compres?|viva|assignments?|homework|report|marks?|absent|missed|buy|pay|call|read|notes?|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun|(?:mon|tues|wednes|thurs|fri|satur|sun)day|i|my|me|what|how|when|why|where|who|which|gym|slept|spent|paid|with)\b/i

const N = '(\\d+(?:[.,]\\d+)?)'
const value = (t: string) => Number(t.replace(',', '.'))
const SEM = /^\s*((?:sem(?:ester)?|term|trimester|summer(?:\s+(?:sem(?:ester)?|term))?|year)\b\.?(?:\s*\d{1,2}(?:-\d)?(?![\d./]))?|\d-\d(?![\d/]))/i
const said = (list: (string | false | null | undefined)[]) => list.filter(Boolean).join(', ')

/** Said where a day is still to come. */
export const AHEAD = 'What is still to come goes into the Calendar.'
/** "pde midsem on mar 9": one of its own tests gets its day. Anything else that is still to come is no part of its marks. */
function dayIn(todo: { text: string; date: string; time: string | null }, { courses, open, today }: Known): Understood | null {
  const rest = new Rest(` ${todo.text} `)
  const course = takeCourse(rest, courses) ?? open
  if (!course || course === 'two') return null
  const words = rest.text.replace(/^\s*(?:(?:my|the|for|of|in)\s+)+/i, '').trim()
  const mark = course.marks.filter((m) => canon(m.name) === canon(words))
  const group = mark.length ? null : groupIn(words, course.subject?.groups)
  if (!words || (mark.length !== 1 && !group) || (mark[0] && mark[0].got !== null)) return null
  const number = words.match(/(\d+)\s*$/)?.[1]
  const name = mark[0]?.name ?? `${group!.one}${number ? ` ${number}` : ''}`
  return { read: { is: 'day', course, part: mark[0]?.id ?? group!.id, name, date: todo.date, time: todo.time }, lines: [`${course.name}, ${name}: ${dayText(todo.date, today)}${todo.time ? ` at ${clockText(todo.time)}` : ''}. In your Calendar too`] }
}
/** Reads one line. What is clear is taken, and what isn't is said, never guessed. */
export function readLine(typed: string, known: Known): Understood | null {
  const line = typed.replace(/\s+/g, ' ').trim()
  if (!line) return null
  const { courses, open, scale, terms, ifs, today } = known
  const puzzle = (why: string): Understood => ({ read: { is: 'puzzle', why }, lines: [] })
  const rest = new Rest(` ${line} `)
  if (isAsked(line)) return puzzle('That is a question, and nothing to write down.')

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
  const fresh = (words: string): Understood => {
    const r = new Rest(` ${words} `)
    const credits = creditsIn(r)
    const name = r.text.replace(/^[\s,]+|[\s,]+$/g, '')
    if (!name) return puzzle('What is it called?')
    if (courses.some((c) => c.key === keyOf(name))) return puzzle(`There is a ${upper(name)} already.`)
    const n = credits && value(credits[1])
    if (n !== null && n > 100) return puzzle('Those credits can’t be right.')
    return { read: { is: 'subject', name: upper(name).slice(0, 80), credits: n }, lines: [said([`New subject: ${upper(name)}`, n !== null && `${own(n)} credits`])] }
  }
  if (added) return fresh(added[1])
  // What is still to be done or written stands in the Calendar, unless it says how much it counts.
  if (!/%|\d\s*(?:\/|out of)\s*\d|\bcounts?\b|\bweight/i.test(line)) {
    const todo = readTodo(line, today, 0, { date: today })
    const ahead = todo?.said.day && (todo.date > today || (todo.date === today && /\b(?:today|tonight)\b/i.test(line)))
    if (/\b(?:due|deadline|submit|submission)\b/i.test(line) || (ahead && !ABSENT.test(line) && !/\bgot\b|\d\s+(?:today|tonight)\b/i.test(line)) || (todo?.said.time && /\d\s*[ap]\.?m\b|\d:\d\d/i.test(line))) return (todo && todo.date >= today && dayIn(todo, known)) || puzzle(AHEAD)
  }

  // An address is something to study from, or the folder of the subject.
  const link = typed.match(ADDRESS)?.[0]
  if (link) {
    const words = new Rest(` ${typed.replace(link, ' ').replace(/\s+/g, ' ').trim()} `)
    const course = takeCourse(words, courses) ?? open
    if (!course || course === 'two') return puzzle('Which subject is that for? Say its name in front.')
    const left = words.text.replace(/[\s,:;]+/g, ' ').trim()
    const own = /^(?:its |the |my )?(?:g(?:oogle)? ?)?drive(?: (?:folder|link))?$|^(?:its |the )?folder$/i.test(left)
    const folder = folderOf(left) ?? folderOf(linkName(link, ''))
    const name = linkName(link, left)
    return { read: { is: 'material', course, link, name, folder, words: left, own }, lines: [own ? `${course.name}: this is its folder` : said([course.name, name, folder && folder !== name && `in ${folder}`])] }
  }

  const what = rest.take(/\s(?:what )?if\b/i)
  // What stands behind it is about the open subject, unless its first words are another one's.
  const course = takeCourse(rest, courses) ?? lastOf(rest, courses) ?? open
  if (course === 'two') return puzzle(`That could be ${join(courses.filter((c) => fits(wordsOf(line).slice(0, 1), c.name)).map((c) => c.name)).replace(/ and (?=[^ ]+[^,]*$)/, ' or ')}. Say a little more of its name.`)
  if (!course) {
    const offer = likelyMeant(line, courses)
    if (offer.length) return { read: { is: 'puzzle', why: offer.length > 1 ? 'Which of these?' : `Is that ${offer[0].name}?`, offer }, lines: [] }
    // Only what is plainly a name, or comes with its credits, is offered as a new one.
    const bare = line.replace(new RegExp(`${N}\\s*(?:credits?|cr|units?)\\b`, 'i'), '').replace(/[\s,]+/g, ' ').trim()
    if (/\p{L}{3}/u.test(bare) && !NO_NAME.test(bare) && !/\d{2}|[/%?!:]/.test(bare) && bare.split(' ').length < 7 && (line !== bare || !courses.length || !GENERIC.has(bare.toLowerCase()))) return fresh(line)
    return puzzle(courses.length ? `Which subject? Yours are ${join(courses.map((c) => c.name))}. A new one begins with “add”.` : 'Add the subject first: only its name, and Enter.')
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

  const whole = left.match(new RegExp(`^(?:(?:course\\s+)?total(?:\\s+(?:is|of))?\\s*:?\\s*${N}(?:\\s*marks?)?|(?:out\\s+of\\s+)?${N}\\s*marks?(?:\\s+(?:in all|in total|total|course))?)$`, 'i'))
  if (whole) {
    const total = value(whole[1] ?? whole[2])
    if (!total || total > 10_000) return puzzle('How many marks does the whole course have?')
    const was = course.subject?.total
    return { read: { is: 'total', course, total }, lines: [said([course.name, `${own(total)} marks in all`, was !== undefined && was !== total && `instead of ${own(was)}`])] }
  }

  // A mark: what you got of how many, how much it counts, and when it was.
  const mean = rest.take(new RegExp(`\\b(?:with\\s+)?(?:the\\s+)?(?:class\\s+)?(?:avg|average|mean)\\s*(?:is\\s+|was\\s+|of\\s+|=\\s*|:\\s*)?${N}(?:\\s*(?:/|out of|of)\\s*\\d+(?:\\.\\d+)?)?`, 'i'))
  const avg = mean ? value(mean[1]) : null
  const absent = !!rest.take(ABSENT)
  const score = rest.take(new RegExp(`(?<![\\d.,/])(-?\\d+(?:[.,]\\d+)?)\\s*(?:/|\\s(?:out\\s+)?of\\s|\\son\\s)\\s*${N}(?!\\s*%|[\\d/])`, 'i'))
  const full = score ? null : rest.take(new RegExp(`(?:\\b(?:out\\s+)?of\\s+|\\s/\\s*)${N}(?!\\s*%)`, 'i'))
  const share = rest.take(new RegExp(`\\bgot\\s+${N}\\s*(?:%|percent\\b)`, 'i'))
  const counts = rest.take(new RegExp(`(?:\\b(?:weight(?:age)?|wt|counts?|worth|for)\\s*(?:is\\s+|of\\s+|for\\s+|=\\s*)?)${N}\\s*(?:%|percent\\b)?`, 'i')) ?? rest.take(new RegExp(`(?<![\\d.,/])${N}\\s*(?:%|percent\\b)`, 'i'))
  let date = takeDate(rest, today) ?? (rest.take(/\s(?:today)(?=[\s,.])/i) ? today : rest.take(/\s(?:yesterday)(?=[\s,.])/i) ? addDays(today, -1) : null)
  // A test is mostly over when its marks are there, so a date without a year is the nearest one.
  if (date && date > addDays(today, 180) && !/20\d\d/.test(line)) date = `${Number(date.slice(0, 4)) - 1}${date.slice(4)}`
  // "got 34/50 in the physics midsem"
  let words = rest.text.replace(/[\s,;:]+/g, ' ').trim().replace(/^(?:i\s+)?(?:got|scored)(?=\s|$)\s*/i, '').replace(/^(?:in|on|for)(?=\s|$)\s*(?:(?:the|my)(?=\s|$)\s*)?/i, '')
  const kept = words.split(' ').filter((w, i, all) => !NOISE.test(w) && !(/^(?:in|on|for|of|as)$/i.test(w) && (!i || i === all.length - 1 || NOISE.test(all[i + 1])))).join(' ')
  words = kept || words
  const letters = (w: string) => keyOf(w).replace(/[^\p{L}\p{N}]/gu, '')
  const same = (w: string) => {
    const exact = course.marks.find((m) => letters(m.name) === letters(w))
    const like = exact ? [exact] : course.marks.filter((m) => canon(m.name) === canon(w))
    return like.length === 1 ? like[0] : null
  }
  let was = same(words)
  let got = score ? value(score[1]) : share ? value(share[1]) : absent ? 0 : null
  // "endsem 31", when the endsem is there and it is known out of how many.
  const bare = got === null && !was ? words.match(/^(.*?)\s(-?\d+(?:[.,]\d+)?)$/) : null
  if (bare && same(bare[1])) {
    was = same(bare[1])
    words = bare[1]
    got = value(bare[2])
  }
  // "attended physics class" is something you did, and no mark.
  if ((got === null || (absent && !score)) && !counts && !full && !was && /\b(?:attend(?:ed)?|bunk(?:ed)?|stud(?:y|ied|ying)|revis(?:ed?|ing|ion)|finish(?:ed)?|complete[d]?|learn(?:ed|t)?|read|done|class(?:es)?|lectures?|notes|homework|record)\b/i.test(words)) return puzzle('What you do and did goes into the Calendar.')
  if (!words) return puzzle('What was it? Like “quiz 1” or “midsem”.')
  if (words.length > 80) return puzzle('That is a long name for a mark. Say it shorter.')
  const group = (was ? course.subject?.groups?.find((g) => g.id === was!.group) : counts ? null : groupIn(words, course.subject?.groups)) ?? null
  const its = group ? course.marks.filter((m) => m.group === group.id) : []
  const size = group && sizeOf(group, its.length + (was ? 0 : 1))
  const name = was?.name ?? (group && canon(group.name).includes(canon(words).replace(/\d+$/, '')) && !canon(group.one).endsWith(canon(words).replace(/\d+$/, '')) ? upper(words) : group ? `${group.one} ${words.match(/(\d+)\s*$/)?.[1] ?? Math.max(0, ...its.map((m) => Number(m.name.match(/\d+$/)?.[0] ?? 0))) + 1}` : upper(words))
  const total = course.subject?.total
  const byTotal = !counts && !was && !group && total && (score || full) ? Math.min(100, Math.round((value((score ?? full)![score ? 2 : 1]) / total) * 1e6) / 1e4) : null
  const weight = group ? Math.min(100, group.weight / size!.keep) : counts ? value(counts[1]) : was?.weight ?? byTotal
  if (weight !== null && weight > 100) return puzzle('A mark counts 100 of its subject at most.')
  const most = score ? value(score[2]) : full ? value(full[1]) : share ? 100 : was?.most ?? group?.most ?? (weight || null)
  if (most !== null && (most <= 0 || most > 10_000)) return puzzle('Out of how many?')
  if (got !== null && most !== null && got > most * 2) return puzzle(`${own(got)} of ${own(most)}? That can’t be right.`)
  if (what) {
    if (!was || was.got !== null) return puzzle(was ? `${name} is known already: ${own(was.got!)} of ${own(was.most)}.` : `${course.name} has no ${name} yet. Say how much it counts first.`)
    if (got === null) return puzzle(`If you get how much of ${own(was.most)}?`)
    return { read: { is: 'if', course, id: was.id, got: Math.min(got, was.most) }, lines: [`If ${course.name}, ${name} gives ${own(Math.min(got, was.most))} of ${own(was.most)}${got > was.most ? ', which is all of it' : ''}. Only supposed, not saved`] }
  }
  const spare = Math.max(0, 100 - course.marks.reduce((n, m) => n + (m === was ? 0 : m.weight), 0))
  const about = [course.name, name, got !== null ? (most === null ? 'absent, so nothing for it' : absent ? `absent, so 0 of ${own(most)}` : `${own(got)} of ${own(most)}`) : most !== null && (full || was) ? `not known yet, out of ${own(most)}` : 'not known yet']
  if (weight === null || most === null) return { read: { is: 'weigh', course, name, left: Math.round(spare * 100) / 100 }, lines: [`${said(about)}.`] }
  if (got === null && !full && !was) about[2] = `not known yet, taken as out of ${own(most)}`
  if (was && got === null && !counts && !full && !date && avg === null) return puzzle(`${name} is there already. What did you get, or how much does it count?`)
  if (avg !== null && avg > most * 2) return puzzle(`An average of ${own(avg)} of ${own(most)}? That can’t be right.`)
  const together = group ? 0 : Math.round((course.marks.reduce((n, m) => n + (m === was ? 0 : m.weight), 0) + weight) * 100) / 100
  return {
    read: { is: 'mark', course, name, got: got ?? was?.got ?? null, most, weight, ...(date ?? was?.date ? { date: date ?? was!.date } : {}), ...(avg !== null || was?.avg !== undefined ? { avg: avg ?? was!.avg } : {}), ...(group ? { group: group.id } : {}), was },
    lines: [
      said([...about, group ? groupText(group, size!) : `counts ${own(weight)} of 100`, date && dayText(date, today)]),
      ...(avg !== null ? [avgText(got ?? was?.got ?? null, avg)] : []),
      ...(got !== null && got > most ? [`That is ${own(Math.round((got - most) * 100) / 100)} more than it is out of, counted as a bonus.`] : []),
      ...(was && was.got !== null && got !== null && (was.got !== got || was.most !== most) ? [`Instead of ${own(was.got)} of ${own(was.most)}.`] : []),
      ...(together > 100 ? [`All its marks would then count ${own(together)} of 100.`] : []),
    ],
  }
}

/** "the best 2 of 3 count 20 together" */
export function groupText(g: MarkGroup, { all, keep }: { all: number; keep: number }): string {
  if (keep < all) return `the best ${keep} of ${g.of || g.best ? all : 'all'} count ${own(g.weight)} together`
  return g.of && g.of === 1 ? `counts ${own(g.weight)}` : `all of them count ${own(g.weight)} together`
}
/** How far that is from the class, and nothing more. */
export const avgText = (got: number | null, avg: number) => (got === null ? `The class got ${own(avg)} on average.` : got === avg ? `The class got as much on average.` : `The class got ${own(avg)} on average, so you are ${own(Math.abs(got - avg))} ${got > avg ? 'above' : 'below'} it.`)

/** The line for a supposition that is already there, in words: "24 of 40 in the endsem". */
export const ifText = (name: string, got: number, most: number) => (name ? `${own(got)} of ${own(most)} in ${within(name)}` : `${own(got)} of the ${own(most)} not said yet`)
