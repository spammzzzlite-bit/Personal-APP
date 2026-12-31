import type { Supplement } from '../data/format'
import type { Dose, Meal, Sleep, Steps, Water, Weight, Workout } from '../data/format'
import { addDays, fromKey, minutesNow } from '../data/dates'
import { aboutLesson, breakDates, daysText, join } from '../calendar/say'
import { saidOf, stepsOf } from '../calendar/laid'
import { allOf, isOver, settle } from '../calendar/lay'
import { doneDraft, layDone, layLine } from '../calendar/line'
import { skies, skyOf } from '../calendar/skies'
import { typedOf } from '../daily/apart'
import { liftsIn, readLine, type Part } from '../daily/line'
import { longText, nightOf, spanText } from '../daily/sleep'
import { litres, mlText } from '../daily/useHabits'
import { kindOf as foodOf } from '../food/kinds'
import { timeFor } from '../food/useFood'
import { kcalText } from '../food/meals'
import { sameLift, setText } from '../health/lifts'
import { asOne, step, type Step, type Undoer } from '../health/useUndo'
import { aboutTime, durationText, minutesOf, musclesOf, nameFor, nowTime, timeOf } from '../health/workouts'
import type { AreaId } from '../modules'
import { rawOf } from '../later/pasted'
import { hasLink, readPaste } from '../later/read'
import { nameOf, partName, siteName } from '../later/say'
import { siteOf } from '../later/sites'
import { doseText } from '../supplements/kinds'
import { dayIn, draftOf, whenText, type Draft } from '../todos/when'
import { areaOf, atNight, kindOf, readLesson, readTodo } from '../todos/words'
import { valueIn, weightText } from '../weight/trend'
import { EXERCISE, noSuchDay } from '../money/read'
import { mealParts } from '../day/parts'
import { noneOn, type None } from '../front/evening'
import { noDoseText } from '../daily/useHabits'
import { splitLine, tenseOf, whyNot } from '../words/tense'
import { college, isMark, lacking, money, outreach } from './areas'
import { dayAside } from './dated'
import type { Look } from './look'
import type { World } from './world'

/** From this hour on something without a time has rather happened than is planned. */
const EVENING = 20

/** One way to understand what is typed, said exactly before anything is saved. */
export interface Reading {
  key: string
  /** null for several things of different pages. */
  area: AreaId | null
  /** What will be there afterwards: "8,200 steps", "To-do: Pay rent". */
  title: string
  /** The day, the hour, and what it takes the place of. */
  detail: string
  /** How likely it is meant, from 0 to 1. Below 0.25 it only shows when nothing else fits. */
  sure: number
  /** Does it, and says what was done. An empty sentence means that you were taken somewhere else to finish it. */
  does: () => string
  /** What the pane beside the list draws. Without one it says the title and the detail. */
  look?: Look
  /** Of several things, what each is called, for afterwards. */
  names?: string
  /** What Enter does with it, on the bar at the bottom. "Log" without one. */
  verb?: string
}
/** Whose undo takes it back. */
export type { Undoer }
export interface Reader {
  id: string
  area: AreaId
  by: Undoer
  /** Every way this one can understand the words. None is the usual answer, and it has to be quick: it runs with every letter. */
  read: (text: string, world: World) => Reading[]
}

const upper = (t: string) => t.replace(/^./, (c) => c.toUpperCase())
/** "today", or ", yesterday" behind something that isn't about today. */
const asideOf = (date: string, today: string) => (date === today ? '' : `, ${dayIn(date, today)}`)

/** What one change to a day says, as it will be saved. */
export function sayChange(s: Step, world: World, date: string): { title: string; detail: string } | null {
  const { today, daily } = world
  const day = dayIn(date, today)
  if (!s.is) return null
  if (s.list === 'steps') {
    const [was, is] = [s.was as Steps | null, s.is as Steps]
    return { title: `${is.count.toLocaleString()} steps`, detail: `${day}${was ? `, instead of ${was.count.toLocaleString()}` : ''}` }
  }
  if (s.list === 'water') {
    const [was, is] = [s.was as Water | null, s.is as Water]
    return { title: `${litres(is.ml)} of water`, detail: `${day}${was ? `, ${mlText(was.ml)} so far` : ''}` }
  }
  if (s.list === 'weights') {
    const [was, is] = [s.was as Weight | null, s.is as Weight]
    const say = (w: Weight) => `${weightText(valueIn(w, daily.unit))} ${daily.unit}`
    return { title: say(is), detail: `weighed ${day}${was ? `, instead of ${say(was)}` : ''}` }
  }
  if (s.list === 'sleeps') {
    const n = nightOf(s.is as Sleep)
    return { title: `${longText(n.to - n.from)} of sleep`, detail: `${spanText(n)}, up ${day}${s.was ? `, instead of ${longText(nightOf(s.was as Sleep).to - nightOf(s.was as Sleep).from)}` : ''}` }
  }
  if (s.list === 'doses') {
    const d = s.is as Dose
    const had = daily.dosesBy.get(date)?.get(d.supplement)?.length ?? 0
    return { title: doseText(d), detail: `taken ${date === today && d.time === nowTime() ? 'now' : `${day} at ${aboutTime(d.time)}`}${had ? ', one more: it is down for this day already' : ''}` }
  }
  if (s.list === 'workouts') {
    const w = s.is as Workout
    return { title: nameFor(musclesOf(w)), detail: `${durationText(w.minutes)}, ${whenText({ date, time: w.start, rough: w.rough }, today)}${w.lifts?.length ? `, ${w.lifts.map((l) => `${l.name} ${setText(l)}`).join(', ')}` : ''}` }
  }
  if (s.list === 'meals') {
    const m = s.is as Meal
    return { title: m.name, detail: `${kcalText(m.foods)}, ${whenText({ date, time: m.time, rough: m.rough }, today)}` }
  }
  return null
}

/** Sentences of the day line that say it belongs somewhere else, which is no help here: this line is for everything. */
const ELSEWHERE = /Calendar|in Money|can’t be read|isn’t written down/
/** The day words are about that name none. */
const dayOf = (world: World) => world.on ?? world.today
/** What a number without a unit can be. The numbers of a day are all of very different sizes. */
function bare(text: string, { daily }: World): { line: string; sure: number }[] {
  if (!/^\+?\s*\d[\d.,]*\s*k?$/i.test(text)) return []
  const n = Number(text.replace(/[+,\s]/g, '').replace(/k$/i, '')) * (/k$/i.test(text) ? 1000 : 1)
  if (!Number.isFinite(n) || n <= 0) return []
  const kg = daily.last && valueIn(daily.last, daily.unit)
  const more = text.trim().startsWith('+')
  return [
    ...(kg && Math.abs(n - kg) < kg * 0.08 && !more ? [{ line: `${n} ${daily.unit}`, sure: 0.86 }] : []),
    ...(n >= 1000 && n <= 60_000 && Number.isInteger(n) ? [{ line: `${more ? '+' : ''}${n} steps`, sure: 0.8 }] : []),
    ...(n >= 100 && n <= 3000 && n % 50 === 0 ? [{ line: `+${n} ml`, sure: 0.7 }] : []),
  ]
}

/** What happened to your body: the one line of Daily, for any day that is over or today. */
const day: Reader = {
  id: 'day', area: 'health', by: 'daily',
  read(text, world) {
    const { today, daily, food, gym, links } = world
    const aside = dayAside(text, today)
    const date = aside?.date ?? dayOf(world)
    /** Its day is said: in the words, or by the page they were typed on. */
    const told = date !== today || !!aside
    const line = (aside?.rest ?? text).trim().replace(/^(?:i\s+)?(?:took|take|had)\s+(?:all|everything)(?:\s+(?:of them|my (?:supplements|pills)))?$/i, 'all supplements')
    if (tenseOf(line) === 'not') return []
    const known = daily.knownOn(date)
    const log = (parts: Part[], sure: number, id: string): Reading[] => {
      const { changes, days } = daily.changesFor(parts, date)
      const said = days.flatMap((d) => d.changes.flatMap((c) => sayChange(c, world, d.date) ?? []))
      const on = join(days.map((d) => dayIn(d.date, today)))
      if (!said.length) return []
      const [one] = said
      const many = said.length > 1
      const all = parts.every((p) => p.is === 'dose')
      return [{
        key: `log-${id}`, area: 'health', sure, look: { is: 'log', date: days[0]?.date ?? date, changes },
        title: !many ? one.title : all ? join(said.map((x) => x.title.split(',')[0])) : `${said.length} things for ${on}`,
        detail: !many ? one.detail : days.length > 1 ? days.map((d) => `${d.names.join(', ')} ${dayIn(d.date, today)}`).join(', ') : all ? `taken ${on}` : said.map((x) => x.title).join(', '),
        does: () => {
          daily.log(parts, date)
          // What was added to is said as it is now.
          if (!many && changes[0].list === 'water' && changes[0].was) return `Logged. ${one.title} ${on}.`
          return `Logged ${many ? (all ? join(said.map((x) => x.title.split(',')[0])) : `${said.length} things`) : one.title}${days.length > 1 || days[0].date !== today ? `, ${on}` : ''}.`
        },
      }]
    }
    const numbers = bare(line, world)
    if (numbers.length) return numbers.flatMap(({ line, sure }) => log(readLine(line, known), sure, line))

    const parts = readLine(line, known)
    // At eight tonight it hasn't happened yet.
    const ahead = (p: Part) => p.is === 'gym' && !!p.time && (p.date ?? date) === today && minutesOf(p.time) > minutesNow()
    const isGood = (p: Part) => p.is !== 'puzzle' && !(p.is === 'meal' && !p.ready) && !ahead(p)
    const good = parts.filter(isGood)
    if (good.length && good.length === parts.length) {
      const sure = Math.min(...parts.map((p) => {
        if (p.is === 'dose') return daily.dosesBy.get(p.date ?? date)?.has(p.of.id) ? 0.5 : 0.9
        // With its day said, and there already, it is rather looked for than had twice.
        if (told && p.is === 'meal' && food.meals.some((m) => m.date === (p.date ?? date) && m.name === p.name)) return 0.5
        if (told && p.is === 'gym' && gym.workouts.some((w) => w.date === (p.date ?? date) && nameFor(musclesOf(w)) === nameFor(p.muscles))) return 0.5
        if (p.is === 'meal') return 0.88
        if (p.is === 'gym') return p.minutes || p.lifts.length || told || world.hour >= EVENING ? 0.88 : 0.72
        return 0.95
      }))
      return log(parts, parts.length > 1 ? 0.95 : sure, 'line')
    }
    if (good.length) {
      const [open] = parts.filter((p) => !isGood(p))
      return [{
        key: 'to-daily', area: 'health', sure: 0.8, verb: 'Open', title: 'Go on in Daily', detail: `${good.length} of ${parts.length} read. ${open.is === 'puzzle' && !ELSEWHERE.test(open.why) ? open.why : `“${open.words}” isn’t known here.`}`,
        look: { is: 'log', date, changes: daily.changesFor(good, date).changes, left: parts.filter((p) => !isGood(p)).map(typedOf) },
        does: () => {
          links.health('daily', date)
          daily.write(line)
          return ''
        },
      }]
    }
    // Only words nobody knows yet, as a meal: Food can ask Claude about them, or take your own numbers.
    if (parts.length !== 1 || parts[0].is !== 'meal') return []
    const [{ name, slot }] = parts
    return [{
      key: 'to-food', area: 'health', verb: 'Open', sure: told && food.meals.some((m) => m.date === date) ? 0.3 : foodOf(name) !== 'other' ? 0.55 : slot ? 0.7 : 0.2,
      title: `Open in Food: ${upper(name)}`, detail: 'its numbers aren’t known yet',
      does: () => {
        links.health('food', date)
        food.setWords(line)
        return ''
      },
    }]
  },
}
/** "bench 80x5": it goes to the workout of that day, and without one the Gym asks what else it was. */
const lift: Reader = {
  id: 'lift', area: 'health', by: 'gym',
  read(text, world) {
    if (!/\d/.test(text)) return []
    const { today, daily, gym, links } = world
    const aside = dayAside(text, today)
    const date = aside?.date ?? dayOf(world)
    const line = (aside?.rest ?? text).trim()
    const lifts = liftsIn(readLine(line, daily.knownOn(date)), daily.unit)
    if (!lifts) return []
    const sure = lifts.every((l) => EXERCISE.test(l.name) || gym.lifts.some((h) => sameLift(h.name, l.name))) ? 0.92 : 0.5
    const title = lifts.map((l) => `${l.name} ${setText(l)}`).join(', ')
    const w = gym.workouts.filter((x) => x.date === date).at(-1)
    if (w) return [{ key: 'lift', area: 'health', sure, title, detail: `added to ${nameFor(musclesOf(w)).toLowerCase()}, ${dayIn(date, today)}`, does: () => (gym.addLifts(w, lifts) ? `${title} added to ${nameFor(musclesOf(w)).toLowerCase()}.` : '') }]
    return [{ key: 'to-gym', area: 'health', verb: 'Open', sure, title: `Go on in Gym: ${title}`, detail: 'which workout was it? Like push day', does: () => { links.health('gym', date); gym.write(line); return '' } }]
  },
}
/** What is missing before a line can be logged, like when a night ended. Said under the line, and nothing is done. */
export function missingIn(text: string, world: World): string | null {
  const why = (tenseOf(text) === 'not' ? whyNot(text) : null) ?? noSuchDay(text) ?? missingToday(text, world) ?? lacking(text, world) ?? whyNot(text)
  return why && !(readAll(text, world)[0]?.sure >= 0.85) ? why : null
}
function missingToday(text: string, world: World): string | null {
  if (!/\s|\d/.test(text.trim()) && !/^(?:slept|water)$/i.test(text.trim())) return null
  if (bare(text, world).length) return null
  const aside = dayAside(text, world.today)
  const parts = readLine(aside?.rest ?? text, world.daily.knownOn(aside?.date ?? dayOf(world)))
  const [p] = parts
  return parts.length === 1 && p.is === 'puzzle' && !ELSEWHERE.test(p.why) ? p.why : null
}

const roles: Record<string, string> = { exam: 'Exam', due: 'Deadline' }
/** When a to-do is for, in words, also one that comes back or is on several days. */
export function draftWhen(d: Draft, today: string): string {
  const at = d.time ? whenText({ ...d, date: today }, today).replace(/^(?:today|tonight)/, '') : d.minutes ? `, ${durationText(d.minutes)}` : ''
  if (d.every) return `${daysText(d.every)}${at}`
  if (d.dates) return `${join(d.dates.map((x) => (x === today ? 'today' : fromKey(x).toLocaleDateString(undefined, { weekday: 'short' }))))}${at}`
  return `${whenText(d, today)}${d.time ? '' : at}`
}
/** What you do of an evening and write down afterwards. */
const DONE = new Set(['study', 'fun', 'walk', 'read', 'people', 'home', 'shop', 'call'])
const isDeed = (words: string) => tenseOf(words) === 'did' || kindOf(words) !== 'plain'
/** "gym 45 min, read 30 min": several things in one line, each laid out like in the Calendar. */
function laidOut(text: string, { today, hour, asked, on, todos, calendar: { days }, gym: { store } }: World, now: number): Reading[] {
  // On a day that is over it was done then, as long as the words say that it is something one does.
  const then = asked ?? (on && on < today && splitLine(text).length > 1 && splitLine(text).every(isDeed) ? on : null)
  if (!then && on && on !== today) return []
  const laid = then ? layDone(text, { today, now, date: then }, store, days) : layLine(text, { today, now, evening: hour >= EVENING }, store, days)
  // The night in it is asked about by Daily.
  if (!laid || laid.left.length) return []
  const past = allOf(laid).every((x) => x.past)
  const drafts = laid.strokes.map((x): Draft => ({ text: x.text, date: x.date, time: x.time, minutes: x.minutes, kind: x.kind, said: { day: true, time: !x.rough }, ...(x.rough ? { rough: true } : {}), ...(x.past ? { past: true } : {}) }))
    .concat(laid.loose.map((x): Draft => ({ text: x.text, date: x.date, time: null, kind: x.kind, said: { day: true, time: false }, ...(x.past ? { past: true } : {}) })), laid.kept)
  const all = drafts.map((d) => ({ title: `${roles[d.role ?? ''] ? `${roles[d.role!]}: ` : ''}${d.text}`, detail: `${draftWhen(d, today)}${d.past && !past ? ', done' : ''}`, area: areaOf(d.kind) }))
  return [{
    key: 'laid', area: 'calendar', sure: past ? 0.92 : 0.9, verb: past ? 'Log' : 'Add', title: `${past ? 'Done' : drafts.some((d) => d.past) ? 'Done and to do' : 'To do'}: ${join(all.map((x) => x.title))}`, detail: `${all.length < 2 ? all[0].detail : all.map((x) => `${x.title}, ${x.detail}`).join('. ')}${laid.nots.length ? `. “${laid.nots.join(', ')}” isn’t kept` : ''}`,
    look: { is: 'several', all },
    does: () => { const [words, undone] = saidOf(laid, today); todos.act(stepsOf(laid, store, today), words, undone); return words },
  }]
}
/** Something to do, or something you did. */
const todo: Reader = {
  id: 'todo', area: 'calendar', by: 'todos',
  read(text, world) {
    const { today, todos, calendar, gym: { store } } = world
    const on = dayOf(world)
    const now = minutesNow()
    const several = laidOut(text, world, now)
    if (several.length) return several
    if (whyNot(text)) return []
    const read = atNight(readTodo(text, today, now, { date: on, ...(on < today ? { done: true } : {}) }), text)
    if (!read || !/\p{L}{2}/u.test(read.text)) return []
    const reading = (d: Draft, key: string, sure: number): Reading => ({
      key, sure, area: areaOf(d.kind), look: { is: 'plan', draft: d }, verb: d.past ? 'Log' : 'Add',
      title: `${d.past ? 'Done' : d.every ? 'Daily task' : roles[d.role ?? ''] ?? 'To-do'}: ${d.text}`, detail: draftWhen(d, today),
      does: () => {
        todos.add(d)
        return `${d.past ? 'Written down' : 'Added'}: ${d.text}, ${draftWhen(d, today)}.`
      },
    })
    const plan = settle(draftOf(read, today, now, { done: read.said.day && tenseOf(text) === 'did' }), calendar.days, today, now)
    const words = text.trim().split(/\s+/).length
    const said = read.said.day || read.said.time
    // "17 november" in December is the one that was: that rather looks for something. A question does too.
    const far = isMark(text) || (!/20\d\d/.test(text) && (plan.date > addDays(today, 200) || (plan.past && plan.date < addDays(today, -13) && plan.kind === 'plain' && !read.said.time && !plan.minutes))) || /^(?:what|when|how|where|did i)\b/i.test(text.trim())
    const out = [reading(plan, 'todo', far || (on < today && !read.said.day && (!isDeed(text) || (plan.kind === 'meal' && !read.said.time))) ? 0.3 : plan.past ? 0.86 : said ? 0.85 : words === 1 && plan.role ? 0.2 : kindOf(text) !== 'plain' && words > 1 ? 0.65 : 0.3)]

    const tense = tenseOf(text)
    if (isMark(text) || tense === 'ahead' || plan.past) return out
    const past = tense === 'did'
    const did = doneDraft(text, { today, now, date: on }, store, calendar.days)
    if (past) out[0].sure = 0.5
    if (!did) return out
    const { read: then, draft } = did
    const late = world.hour >= EVENING
    // Late in the day, "study maths 2h" is what you did, and so is what stood at an hour of this afternoon that is over.
    const over = isOver(text, { today, now, evening: late })
    // What was trained is asked in Gym, but how long you were there is known already.
    if ((then.kind === 'meal' && !(over && then.time)) || (then.kind === 'gym' && !over) || (!past && then.date !== today)) return out
    if (!(then.minutes || then.time || past || (late && then.kind === 'study'))) return out
    const clear = past || (over && (!!then.time || DONE.has(then.kind) || then.kind === 'gym'))
    out.push(reading(draft, 'did', clear ? 0.88 : 0.5))
    return out
  },
}

/** What of a day the evening asks about by name, so that "none" is an answer to it. */
const NONES: [None, RegExp][] = [
  ['gym', /\b(?:gym|work-?\s?out|train(?:ed|ing)?|exercised?|(?:leg|push|pull|chest|back|arm)s? day)\b/i], ['breakfast', /\bbreakfast\b/i], ['lunch', /\blunch\b/i], ['dinner', /\bdinner\b/i], ['water', /\bwater\b/i],
  ['steps', /\b(?:steps|walk(?:ed)?)\b/i], ['weight', /\bweigh(?:ed|-?in)?\b/i], ['supplements', /\b(?:supp(?:lement)?s?|creatine|pills)\b/i], ['spent', /\b(?:spen[dt](?:ing)?|money|expenses?)\b/i],
]
const NO = /^\s*(?:i\s+)?(?:no|skipped|skip|forgot(?:\s+(?:the|my|to\s+take))?|missed|without|(?:did\s*n['’]?t|didnt|did\s+not|have\s*n['’]?t)\s+(?:take|had|have)(?:\s+(?:the|my|any))?)\s+/i
/** Those of the list that are named, when there is nothing else in the words but a day. */
function named(text: string, list: Supplement[]): Supplement[] {
  const words = text.toLowerCase().replace(/\b(?:today|yesterday|tonight|and|or|nor|my|the|any|either|aaj|no)\b|[,&.!]/g, ' ').split(/\s+/).filter(Boolean)
  const of = words.map((w) => list.filter((s) => { const all = s.name.toLowerCase().split(/[\s-]+/); return all.includes(w) || (w.length > 3 && all.some((a) => a.startsWith(w))) }))
  if (!words.length || of.some((s) => !s.length)) return []
  // "vitamin d3" is the one that has both words.
  const best = list.filter((s) => of.some((o) => o.length === 1 && o[0] === s))
  return best.length ? best : of[0].length === 1 ? of[0] : []
}
/** "no gym today", "skipped lunch": what the evening keeps as an answer is offered as that. */
const none: Reader = {
  id: 'none', area: 'health', by: 'daily',
  read(text, world) {
    const { today, daily } = world
    // "no creatine", "skipped d3": one of the list, and only that one.
    const some = NO.test(text) ? named(text.replace(NO, ' '), daily.list) : []
    if ((tenseOf(text) !== 'not' && !some.length) || splitLine(text).length > 1) return []
    const date = dayAside(text, today)?.date ?? dayOf(world)
    if (some.length && date <= today && date >= addDays(today, -2)) {
      const title = noDoseText(some, date, today)
      return [{ key: 'none', area: 'health', sure: 0.93, title, detail: some.length < daily.list.length ? 'the others are still asked for' : 'so the evening doesn’t ask for it', look: { is: 'words', title, note: 'It isn’t asked again, and nothing is written into a log.' }, does: () => { daily.noDose(some, date); return `${title}.` } }]
    }
    const what = NONES.find(([, is]) => is.test(text))?.[0]
    if (!what || date > today || date < addDays(today, -2)) return []
    const title = noneOn(what, date, today).replace(/\.$/, '')
    return [{ key: 'none', area: 'health', sure: 0.92, title, detail: 'so the evening doesn’t ask for it', look: { is: 'words', title, note: 'It isn’t asked again, and nothing is written into a log.' }, does: () => { daily.noneOf(what, date); return `${title}.` } }]
  },
}

/** A class with its days, or days off: the timetable checks and saves them. */
const lesson: Reader = {
  id: 'lesson', area: 'college', by: 'todos',
  read(text, world) {
    if (!/\d/.test(text) || text.trim().split(/\s+/).length < 3) return []
    const { today, links, calendar } = world
    const read = readLesson(text, today)
    if (!read) return []
    const off = read.what === 'break'
    if (off && (read.from === read.until || !/break|holiday|off|vacation|leave|recess/i.test(text))) return []
    const sure = off ? 0.9 : read.place ? 0.9 : read.slots.some((s) => s.days.length > 1) && kindOf(read.name) === 'plain' ? 0.6 : 0
    if (!sure) return []
    return [{
      key: 'lesson', area: off ? 'calendar' : 'college', sure, verb: 'Open',
      title: off ? `Days off: ${read.text}` : `Class: ${read.name}`,
      detail: `${off ? breakDates({ ...read, id: '', created: '', changed: '' }, today) : aboutLesson({ ...read.slots[0], ...(read.place ? { place: read.place } : {}) } as Parameters<typeof aboutLesson>[0])}, to check in the timetable`,
      does: () => {
        links.go('calendar')
        calendar.show('timetable')
        calendar.timetable.begin(text.trim())
        return ''
      },
    }]
  },
}

const SKY = new RegExp(`^(?:(?:it was|today was|had)\\s+)?(?:an?\\s+)?(rough|grey|gray|okay|ok|good|golden)\\s+day(?:\\s*[,:.]\\s*(.+))?$`, 'i')
/** How the day was: "good day", or "rough day: the lab broke". */
const sky: Reader = {
  id: 'sky', area: 'calendar', by: 'todos',
  read(text, world) {
    const { today, todos, gym: { store } } = world
    const aside = dayAside(text, today)
    const date = aside?.date ?? dayOf(world)
    const found = (aside?.rest ?? text).trim().match(SKY)
    if (!found) return []
    const word = { gray: 'grey', ok: 'okay' }[found[1].toLowerCase()] ?? found[1].toLowerCase()
    const { id, name } = skies.find((s) => s.name.toLowerCase().includes(` ${word} `))!
    const line = found[2]?.trim()
    const was = store.days.find((d) => d.id === date) ?? null
    return [{
      key: 'sky', area: 'calendar', sure: 0.92, title: name, detail: `how ${dayIn(date, today)} was${was && was.sky !== id ? `, instead of ${skyOf(was.sky).name.toLowerCase()}` : ''}${line ? `: “${line}”` : ''}`, look: { is: 'day', date, note: { sky: id, text: line ?? was?.text } },
      does: () => {
        const now = new Date().toISOString()
        todos.act([step('days', was, { ...(was ?? { id: date, date, created: now }), sky: id, ...(line ? { text: line } : {}), changed: now })], `${name}. Kept with ${dayIn(date, today)}.`, was ? 'As it was before.' : 'Taken back.')
        return `${name}. Kept with ${dayIn(date, today)}.`
      },
    }]
  },
}

/** Words in quotes, or after "wall", are a line for the Wall. */
const wall: Reader = {
  id: 'wall', area: 'health', by: 'wall',
  read(text, { wall }) {
    const line = text.trim().match(/^[“"„](.{3,}?)[”"“]?$/)?.[1] ?? text.trim().match(/^(?:wall|hang)\s*[: ]\s*(.{3,})$/i)?.[1]
    if (!line) return []
    return [{
      key: 'wall', area: 'health', sure: 0.9, verb: 'Hang it up', title: `“${line}”`, detail: 'a new line on your wall', look: { is: 'line', text: line },
      does: () => {
        wall.addLine(line)
        return 'It hangs on your wall.'
      },
    }]
  },
}

/** With a day, an hour or a length it is something to do, and about a job it is for Outreach. */
const PLANNED = /\b(?:to-?day|to-?morrow|tonight|tmrw|kal|every|daily|morning|afternoon|evening|night|noon|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?|by \w+|at \d|\d{1,2}(?::\d\d)?\s?[ap]m|\d+\s?(?:h|hrs?|hours?|min|mins|minutes|pages?|cards?|chapters?)|chapter \d+)\b/i
const HUNTING = /\b(?:applied|apply|wrote|sent|mailed|e-?mailed|messaged|replied|internship|intern|client)\b/i
const later: Reader = {
  id: 'later', area: 'later', by: 'later',
  read(text, { later: it, today }) {
    const raw = rawOf(text)
    const link = hasLink(raw)
    const front = /^\s*(?:for |read |watch )?later\s*[:–—-]\s*\S/i.test(text)
    if (!link && !front && !/^\s*(?:(?:must|have to|need to|gotta)\s+)?(?:learn|watch|read)\s+\S/i.test(text)) return []
    const words = raw.replace(/\S+\/\S+/g, ' ')
    if (!link && !front && (PLANNED.test(words) || dayAside(text, today))) return []
    const draft = readPaste(raw)
    if (!draft) return []
    const parts = draft.parts?.length ?? 0
    return [{
      key: 'later', area: 'later', title: nameOf(draft), verb: 'Keep', sure: front ? 0.97 : link ? (HUNTING.test(words) || (!raw.includes('\n') && PLANNED.test(words) && !draft.minutes) ? 0.6 : 0.97) : 0.9,
      detail: [draft.must ? 'on the side of must learn' : 'for later', parts > 1 && `${parts} parts`, siteName(draft)].filter(Boolean).join(', '),
      look: { is: 'words', title: nameOf(draft), note: draft.link ?? 'Kept for later. It has no day and is never due.', ...(parts ? { lines: draft.parts!.slice(0, 8).map((p) => [partName(p), p.link ? siteOf(p.link).name : '']) } : {}) },
      // It says so itself, with the way to the other side.
      does: () => { it.keep(draft); return '' },
    }]
  },
}
/** One thing for the Calendar in every way it can be meant, the likeliest first: what Home's line saves (`reads` in todos/useTodos.ts). */
export const waysOf = (text: string, world: World): Draft[] => todo.read(text, world).sort((a, b) => b.sure - a.sure).flatMap((r) => (r.look?.is === 'plan' ? [r.look.draft] : []))
export const laterIn = (text: string, world: World): Read | null => { const [r] = later.read(text, world); return r ? { ...r, by: ['later'] } : null }

export const readers: Reader[] = [day, lift, money, college, outreach, todo, none, lesson, sky, wall, later]

type Read = Reading & { by: Undoer[] }
function readWhole(text: string, world: World): Read[] {
  const not = tenseOf(text) === 'not' && splitLine(text).length < 2
  // What didn't happen is at most an answer: that there was none, or that nobody wrote back.
  const found = readers.flatMap((r) => r.read(text, world).map((x) => ({ ...x, by: [r.by] }))).filter((x) => !not || x.key === 'none' || x.look?.is === 'lead')
  // What Health can write down properly is no done to-do as well, and what has its place in College is no payment and nobody new.
  const logs = found.some((x) => x.key.startsWith('log-'))
  const taught = found.some((x) => x.by[0] === 'college' && x.sure >= 0.85)
  const all = found.filter((x) => !(logs && x.look?.is === 'plan' && x.look.draft.past) && !(taught && ['money', 'outreach'].includes(x.key))).sort((a, b) => b.sure - a.sure)
  // "8,200 steps" can be nothing else, and what is to be done at five is no meal.
  const [first] = all
  return all.filter((x) => (first.sure < 0.93 || x.sure >= 0.9) && !(x.key === 'todo' && first.key === 'college-if') && (x.key !== 'to-food' || first.by[0] === 'daily' || first.sure < 0.6))
}
/** With a length beside other things it is something you do, whatever it is called. */
const isClear = (r: Read) => r.sure >= 0.8 || (r.sure >= 0.6 && r.look?.is === 'plan' && !!r.look.draft.minutes)
/** How many things one of them saves, and all of them in words. */
export const countOf = ({ look }: Read) => (look?.is === 'log' ? look.changes.length : look?.is === 'money' ? look.parts.length : look?.is === 'several' ? look.all.length : 1)
const EATS = /^\s*(?:i\s+)?(?:had|ate|eaten)\b|\skhay[ai][\s.!]*$/i
/** What you ate, by its words alone: in a line with other things it is kept, and its numbers can come later. */
function mealIn(words: string, world: World): Read | null {
  const { today, daily, food } = world
  const date = dayOf(world)
  const [p, more] = readLine(words, daily.knownOn(date))
  if (more || p?.is !== 'meal' || p.ready || !(p.slot || foodOf(p.name) !== 'other' || EATS.test(words))) return null
  const slot = p.slot === 'late' ? null : p.slot
  const hour = mealParts.find((m) => m.id === p.slot)?.at
  const at = hour === undefined ? minutesNow() : Math.min(minutesNow(), hour * 60)
  // On a day that is over it was at its usual hour, and not at this one.
  const time = date === today ? timeOf(Math.floor(at / 5) * 5) : timeFor(food.meals, date, today, { slot }).time
  return { key: 'meal', area: 'health', by: ['food'], title: upper(p.name), detail: `a meal${asideOf(date, today)}, its numbers can come later`, sure: 0.85, look: { is: 'words', title: upper(p.name), note: 'Kept without numbers.' }, does: () => { food.keepNamed(p.name, time, date); return `${upper(p.name)}, kept without numbers${asideOf(date, today)}.` } }
}
/**
 * "8200 steps, chai 20, wrote to kite labs": several things for several pages, each saved where it belongs and all of it taken
 * back together. Only when every one of them is clear, and none is somebody's answer that goes on behind the comma.
 */
function readSeveral(text: string, world: World): Read | null {
  let cut = splitLine(text)
  if (cut.length < 2 || cut.length > 12) return null
  // A day that stands in front is for all of them.
  const front = dayAside(cut[0], world.today)
  if (front && cut[0].toLowerCase().endsWith(front.rest.toLowerCase())) {
    cut = [front.rest, ...cut.slice(1)]
    world = { ...world, on: front.date }
  }
  const groups: { by: Undoer; words: string; answer: boolean; is?: Read; firm: boolean }[] = []
  const nots: string[] = []
  for (const [i, words] of cut.entries()) {
    const [best] = readWhole(words, world)
    // "had maggi" beside other things is a meal, as long as it says no hour.
    const ate = best?.look?.is === 'plan' && EATS.test(words) && !best.look.draft.said.time && foodOf(words) !== 'other' ? mealIn(words, world) : null
    const clear = !ate && best && isClear(best) && !['Open', 'Show'].includes(best.verb ?? '')
    const last = groups.at(-1)
    if (!clear && !last?.answer && tenseOf(words) === 'not') { nots.push(words); continue }
    // What can be nothing but something to do or to eat is that, beside things that are clear.
    const meal = ate ?? (clear || last?.answer || (i > 0 && kindOf(cut[i - 1]) === 'shop') ? null : mealIn(words, world))
    const plan = !clear && !meal && !groups.some((g) => g.by === 'outreach') && best?.look?.is === 'plan' && !isMark(words) && (best.look.draft.kind !== 'plain' || !!tenseOf(words) || best.look.draft.said.time) ? best : null
    const by = clear ? best.by[0] : meal ? 'food' : plan ? 'todos' : null
    if (last?.answer && (!by || by === 'todos')) last.words += `, ${words}`
    else if (!by) return null
    else {
      // What one page reads in one line is read together.
      const same = by === 'daily' || by === 'money' || by === 'todos' ? groups.find((g) => g.by === by && g.is?.key !== 'none') : null
      const alone = best?.key === 'none' ? best : meal
      // One of them has to be plainly what it is: "buy milk, eggs" is one thing.
      const firm = (clear && by !== 'todos') || tenseOf(words) === 'did'
      if (same && !alone) same.firm ||= firm
      if (same && !alone) same.words += `, ${words}`
      else groups.push({ by, words, ...(alone ? { is: alone } : {}), firm, answer: best?.look?.is === 'lead' && best.look.news && best.look.lead.touches.at(-1)?.way === 'reply' })
    }
  }
  const of = new Set(groups.map((g) => g.by))
  if (!groups.some((g) => g.firm)) return null
  // How the body did, with a meal nobody knows yet, goes on in Daily.
  if (!world.asked && [...of].every((b) => b === 'daily' || b === 'food') && !groups.some((g) => g.is?.key === 'none')) return null
  if ((of.size < 2 && !groups.some((g) => g.is?.key === 'none')) || (groups.length < 2 && !nots.length) || groups.filter((g) => g.by === 'college').length > 1) return null
  // "wrote to kite labs, ping again next week" is one thing with its next step.
  if ([...of].every((b) => b === 'outreach' || b === 'todos')) {
    const [whole] = readWhole(text, world)
    if (whole?.look?.is === 'lead' && whole.sure >= 0.85 && whole.look.lead.next && whole.look.lead.next !== whole.look.was?.next) return null
  }
  const all = groups.flatMap((g): (Read | undefined)[] => {
    if (g.is) return [g.is]
    const [one] = readWhole(g.words, world)
    if (g.by !== 'todos' || one?.key === 'laid') return [one]
    // Things to do that can't be laid beside each other are each their own.
    return splitLine(g.words).map((w) => readWhole(w, world).find((r) => r.by[0] === 'todos'))
  })
  if (all.some((r) => !r || (r.by[0] !== 'todos' && !isClear(r)) || !of.has(r.by[0]) || ['Open', 'Show'].includes(r.verb ?? ''))) return null
  const each = all as Read[]
  // Two things with the same one are not known to each other.
  const leads = each.flatMap((r) => (r.look?.is === 'lead' ? [r.look.lead.name] : []))
  if (new Set(leads).size < leads.length) return null
  const n = each.reduce((sum, r) => sum + countOf(r), 0)
  return {
    key: 'several', area: null, by: each.flatMap((r) => r.by), sure: 0.96, names: each.map((r) => r.title).join(', '), title: `${n} things at once`, detail: each.map((r) => `${countOf(r) > 1 ? r.detail : `${r.title} (${r.detail})`}`).join(', ') + (nots.length ? `. “${nots.join(', ')}” isn’t kept` : ''), look: { is: 'several', all: each },
    does: () => {
      asOne(() => { for (const r of each) r.does() })
      return `${n} things written down.`
    },
  }
}
/** The rows and what is missing are about the same words. */
let latest: { text: string; world: World; got: Read[] } | null = null
/** Everything the words can mean, the likeliest first. */
export function readAll(text: string, world: World): Read[] {
  // The 31st of February is no day, and a guess about the rest would hide that.
  const link = hasLink(text)
  if (text.trim().length < 2 || (!link && noSuchDay(text))) return []
  if (latest?.text !== text || latest.world !== world) {
    const several = link ? null : readSeveral(text, world)
    latest = { text, world, got: several ? [several] : readWhole(text, world).slice(0, 4) }
  }
  return latest.got
}
/** The days up to one, for the pane. */
export const before = (date: string, days: number) => Array.from({ length: days }, (_, i) => addDays(date, i - days + 1))
