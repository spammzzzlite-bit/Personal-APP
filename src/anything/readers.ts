import type { Dose, Meal, Sleep, Steps, Water, Weight, Workout } from '../data/format'
import { addDays, fromKey, minutesNow, type Span } from '../data/dates'
import { aboutLesson, breakDates, daysText, join } from '../calendar/say'
import { usualMinutes } from '../calendar/days'
import { saidOf, stepsOf } from '../calendar/laid'
import { layDay, settle } from '../calendar/lay'
import { usualPart } from '../calendar/pieces'
import { skies, skyOf } from '../calendar/skies'
import { liftsIn, readLine, type Part } from '../daily/line'
import { longText, nightOf, spanText } from '../daily/sleep'
import { litres, mlText } from '../daily/useHabits'
import { partOf, possible, roughly } from '../day/parts'
import { kindOf as foodOf } from '../food/kinds'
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
    const date = aside?.date ?? today
    const line = (aside?.rest ?? text).trim().replace(/^(?:i\s+)?(?:took|take|had)\s+(?:all|everything)(?:\s+(?:of them|my (?:supplements|pills)))?$/i, 'all supplements')
    const known = daily.knownOn(date)
    const log = (parts: Part[], sure: number, id: string): Reading[] => {
      const { changes } = daily.changesFor(parts, date)
      const said = changes.flatMap((c) => sayChange(c, world, date) ?? [])
      if (!said.length) return []
      const [one] = said
      const many = said.length > 1
      const all = parts.every((p) => p.is === 'dose')
      return [{
        key: `log-${id}`, area: 'health', sure, look: { is: 'log', date, changes },
        title: !many ? one.title : all ? join(said.map((x) => x.title.split(',')[0])) : `${said.length} things for ${dayIn(date, today)}`,
        detail: !many ? one.detail : all ? `taken ${dayIn(date, today)}` : said.map((x) => x.title).join(', '),
        does: () => {
          daily.log(parts, date)
          // What was added to is said as it is now.
          if (!many && changes[0].list === 'water' && changes[0].was) return `Logged. ${one.title} ${dayIn(date, today)}.`
          return `Logged ${many ? (all ? join(said.map((x) => x.title.split(',')[0])) : `${said.length} things`) : one.title}${asideOf(date, today)}.`
        },
      }]
    }
    const numbers = bare(line, world)
    if (numbers.length) return numbers.flatMap(({ line, sure }) => log(readLine(line, known), sure, line))

    const parts = readLine(line, known)
    // At eight tonight it hasn't happened yet.
    const ahead = (p: Part) => p.is === 'gym' && !!p.time && date === today && minutesOf(p.time) > minutesNow()
    const isGood = (p: Part) => p.is !== 'puzzle' && !(p.is === 'meal' && !p.ready) && !ahead(p)
    const good = parts.filter(isGood)
    if (good.length && good.length === parts.length) {
      const sure = Math.min(...parts.map((p) => {
        if (p.is === 'dose') return daily.dosesBy.get(date)?.has(p.of.id) ? 0.5 : 0.9
        // With its day said, and there already, it is rather looked for than had twice.
        if (aside && p.is === 'meal' && food.meals.some((m) => m.date === date && m.name === p.name)) return 0.5
        if (aside && p.is === 'gym' && gym.workouts.some((w) => w.date === date && nameFor(musclesOf(w)) === nameFor(p.muscles))) return 0.5
        if (p.is === 'meal') return 0.88
        if (p.is === 'gym') return p.minutes || p.lifts.length || aside || world.hour >= EVENING ? 0.88 : 0.72
        return 0.95
      }))
      return log(parts, parts.length > 1 ? 0.95 : sure, 'line')
    }
    if (good.length) {
      const [open] = parts.filter((p) => !isGood(p))
      return [{
        key: 'to-daily', area: 'health', sure: 0.8, verb: 'Open', title: 'Go on in Daily', detail: `${good.length} of ${parts.length} read. ${open.is === 'puzzle' && !ELSEWHERE.test(open.why) ? open.why : `“${open.words}” isn’t known here.`}`,
        look: { is: 'log', date, changes: daily.changesFor(good, date).changes, left: parts.filter((p) => !isGood(p)).map((p) => p.words) },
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
      key: 'to-food', area: 'health', verb: 'Open', sure: aside && food.meals.some((m) => m.date === date) ? 0.3 : foodOf(name) !== 'other' ? 0.55 : slot ? 0.7 : 0.2,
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
  read(text, { today, daily, gym, links }) {
    if (!/\d/.test(text)) return []
    const aside = dayAside(text, today)
    const date = aside?.date ?? today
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
  const why = noSuchDay(text) ?? missingToday(text, world) ?? lacking(text, world)
  return why && !(readAll(text, world)[0]?.sure >= 0.85) ? why : null
}
function missingToday(text: string, world: World): string | null {
  if (!/\s|\d/.test(text.trim()) && !/^(?:slept|water)$/i.test(text.trim())) return null
  if (bare(text, world).length) return null
  const aside = dayAside(text, world.today)
  const parts = readLine(aside?.rest ?? text, world.daily.knownOn(aside?.date ?? world.today))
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
/** "gym 45 min, read 30 min": several things for one day, laid out like in the Calendar. Late in the day they are rather what you did. */
function laidOut(text: string, { today, hour, todos, calendar: { days }, gym: { store } }: World, now: number): Reading[] {
  const at = { today, now, date: today, start: null }
  const [plan, did] = [layDay(text, { ...at, done: false }, store, days), hour >= EVENING ? layDay(text, { ...at, done: true }, store, days) : null]
  const out = [plan, did?.strokes.every((x) => x.past) && !plan?.strokes.some((x) => x.past) ? did : null].flatMap((laid, i): Reading[] => {
    if (!laid || laid.left.length || laid.strokes.length + laid.loose.length < 2) return []
    const past = laid.strokes.every((x) => x.past)
    const drafts = laid.strokes.map((x): Draft => ({ text: x.text, date: x.date, time: x.time, minutes: x.minutes, kind: x.kind, said: { day: true, time: !x.rough }, ...(x.rough ? { rough: true } : {}), ...(x.past ? { past: true } : {}) })).concat(laid.loose.map((x): Draft => ({ text: x.text, date: x.date, time: null, kind: x.kind, said: { day: true, time: false }, ...(x.past ? { past: true } : {}) })))
    const all = drafts.map((d) => ({ title: d.text, detail: draftWhen(d, today), area: areaOf(d.kind) }))
    return [{
      key: i ? 'laid-did' : 'laid', area: 'calendar', sure: i ? 0.92 : 0.9, verb: past ? 'Log' : 'Add', title: `${past ? 'Done' : 'To do'}: ${join(all.map((x) => x.title))}`, detail: all.map((x) => `${x.title}, ${x.detail}`).join('. '),
      look: { is: 'several', all },
      does: () => { const [words, undone] = saidOf(laid, today); todos.act(stepsOf(laid, store, today), words, undone); return words },
    }]
  })
  return out
}
/** Said like this it has happened. */
const DID = /^(?:i\s+)?(?:ran|walked|jogged|swam|cycled|played|watched|cleaned|washed|cooked|met|finished|completed|attended|bunked|studied|revised)\b/i
/** Something to do, or something you did. */
const todo: Reader = {
  id: 'todo', area: 'calendar', by: 'todos',
  read(text, world) {
    const { today, todos, calendar, gym: { store } } = world
    const now = minutesNow()
    const several = laidOut(text, world, now)
    if (several.length) return several
    const read = atNight(readTodo(text, today, now, { date: today }), text)
    if (!read || !/\p{L}{2}/u.test(read.text)) return []
    const reading = (d: Draft, key: string, sure: number): Reading => ({
      key, sure, area: areaOf(d.kind), look: { is: 'plan', draft: d }, verb: d.past ? 'Log' : 'Add',
      title: `${d.past ? 'Done' : d.every ? 'Daily task' : roles[d.role ?? ''] ?? 'To-do'}: ${d.text}`, detail: draftWhen(d, today),
      does: () => {
        todos.add(d)
        return `${d.past ? 'Written down' : 'Added'}: ${d.text}, ${draftWhen(d, today)}.`
      },
    })
    const plan = settle(draftOf(read, today, now), calendar.days, today, now)
    const words = text.trim().split(/\s+/).length
    const said = read.said.day || read.said.time
    // "17 november" in December is the one that was: that rather looks for something. A question does too.
    const far = isMark(text) || (!/20\d\d/.test(text) && (plan.date > addDays(today, 200) || (plan.past && plan.date < addDays(today, -13) && plan.kind === 'plain' && !read.said.time && !plan.minutes))) || /^(?:what|when|how|where|did i)\b/i.test(text.trim())
    const out = [reading(plan, 'todo', far ? 0.3 : plan.past ? 0.86 : said ? 0.85 : words === 1 && plan.role ? 0.2 : kindOf(text) !== 'plain' && words > 1 ? 0.65 : 0.3)]

    // Late in the day, "study maths 2h" is what you did.
    const then = atNight(readTodo(text, today, now, { date: today, done: true }), text)
    if (!then || isMark(text) || /^(?:i\s+)?(?:(?:need|have|want|got)\s+to|must|should|gotta|remember to|don['’]?t forget)\b/i.test(text.trim()) || plan.past || then.date !== today || then.every || then.dates || then.role || then.kind === 'gym' || then.kind === 'meal') return out
    if (!(then.minutes || then.time || (world.hour >= EVENING && then.kind === 'study') || DID.test(text.trim())) || (then.time && !then.part && minutesOf(then.time) >= now)) return out
    const minutes = then.minutes ?? usualMinutes(store, then.kind)
    const busy = calendar.days.on(today).blocks.flatMap((b): Span[] => (b.did ? [b.did] : []))
    // Where it usually is, or if the day isn't that far yet, before now.
    const usual = usualPart(store, then.kind)
    const within = { before: now / 60 }
    const time = then.time ?? timeOf(Math.round(roughly(possible(usual, within) ? usual : partOf(Math.max(6, (now - minutes) / 60)), minutes, busy, within) * 60))
    const did = settle(draftOf({ ...then, time, ...(then.time && !then.part ? {} : { minutes, rough: true }) }, today, now, { done: true }), calendar.days, today, now)
    if (did.past) out.push(reading(did, 'did', DID.test(text.trim()) || (DONE.has(did.kind) && world.hour >= EVENING) ? 0.88 : 0.5))
    return out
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
  read(text, { today, todos, gym: { store } }) {
    const aside = dayAside(text, today)
    const date = aside?.date ?? today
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
export const laterIn = (text: string, world: World): Read | null => { const [r] = later.read(text, world); return r ? { ...r, by: ['later'] } : null }

export const readers: Reader[] = [day, lift, money, college, outreach, todo, lesson, sky, wall, later]

type Read = Reading & { by: Undoer[] }
function readWhole(text: string, world: World): Read[] {
  const found = readers.flatMap((r) => r.read(text, world).map((x) => ({ ...x, by: [r.by] })))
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
const countOf = ({ look }: Read) => (look?.is === 'log' ? look.changes.length : look?.is === 'money' ? look.parts.length : look?.is === 'several' ? look.all.length : 1)
/**
 * "8200 steps, chai 20, wrote to kite labs": several things for several pages, each saved where it belongs and all of it taken
 * back together. Only when every one of them is clear, and none is somebody's answer that goes on behind the comma.
 */
function readSeveral(text: string, world: World): Read | null {
  let cut = text.split(/[,;]\s+/).map((t) => t.trim()).filter(Boolean)
  if (cut.length < 2 || cut.length > 12) return null
  // A day that stands in front is for all of them.
  const front = dayAside(cut[0], world.today)
  const day = front && cut[0].toLowerCase().endsWith(front.rest.toLowerCase()) ? cut[0].slice(0, -front.rest.length) : ''
  if (day) cut = cut.map((t, i) => (i ? day + t : t))
  const groups: { by: Undoer; words: string; answer: boolean }[] = []
  for (const words of cut) {
    const [best] = readWhole(words, world)
    const clear = best && isClear(best) && !['Open', 'Show'].includes(best.verb ?? '')
    const [by] = clear ? best.by : [null]
    const last = groups.at(-1)
    if (last?.answer && (!by || by === 'todos')) last.words += `, ${words}`
    else if (!by) return null
    else {
      // What one page reads in one line is read together.
      const same = by === 'daily' || by === 'money' ? groups.find((g) => g.by === by) : null
      if (same) same.words += `, ${day && by === 'daily' ? words.slice(day.length) : words}`
      else groups.push({ by, words, answer: best.look?.is === 'lead' && best.look.news && best.look.lead.touches.at(-1)?.way === 'reply' })
    }
  }
  const of = new Set(groups.map((g) => g.by))
  if (of.size < 2 || groups.filter((g) => g.by === 'college').length > 1) return null
  // "wrote to kite labs, ping again next week" is one thing with its next step.
  if ([...of].every((b) => b === 'outreach' || b === 'todos')) {
    const [whole] = readWhole(text, world)
    if (whole?.look?.is === 'lead' && whole.sure >= 0.85 && whole.look.lead.next && whole.look.lead.next !== whole.look.was?.next) return null
  }
  const all = groups.map((g) => readWhole(g.words, world)[0])
  if (all.some((r, i) => !r || !isClear(r) || r.by[0] !== groups[i].by || ['Open', 'Show'].includes(r.verb ?? ''))) return null
  // Two things with the same one are not known to each other.
  const leads = all.flatMap((r) => (r.look?.is === 'lead' ? [r.look.lead.name] : []))
  if (new Set(leads).size < leads.length) return null
  const n = all.reduce((sum, r) => sum + countOf(r), 0)
  return {
    key: 'several', area: null, by: all.flatMap((r) => r.by), sure: 0.96, title: `${n} things at once`, detail: all.map((r) => `${countOf(r) > 1 ? r.detail : `${r.title} (${r.detail})`}`).join(', '), look: { is: 'several', all },
    does: () => {
      asOne(() => { for (const r of all) r.does() })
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
