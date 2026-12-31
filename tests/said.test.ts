/** What a student writes into Home's line at three hours of the day, and what is really saved of it: the day, the hour, done or still to do, an exam or a deadline, and whose it is. A wrong "done" is worse than an open to-do. */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyLists, readSaved, problemWith, type List } from '../src/data/format'
import type { World } from '../src/anything/world'
import { seed } from './seed'

const caught = vi.hoisted(() => {
  Object.assign(globalThis, { window: { location: { hash: '' }, addEventListener() {}, matchMedia: () => ({ matches: true }) }, document: { querySelector: () => null } })
  return { store: null as never, saved: [] as [string, Record<string, never>][] }
})
vi.mock('../src/data/store', () => {
  const put = (list: string) => (x: never) => void caught.saved.push([list, x])
  return {
    useStore: () => caught.store, save: (list: string, x: never) => put(list)(x), remove: () => undefined, setChoice: () => undefined, backUp: async () => null, keepPicture: async () => '', pictureUrl: (n: string) => n,
    saveWorkout: put('workouts'), removeWorkout: () => undefined, saveMeal: put('meals'), removeMeal: () => undefined, saveUsual: put('usuals'), removeUsual: () => undefined,
  }
})

import { elsewhere } from '../src/anything/belongs'
import { missingIn, waysOf } from '../src/anything/readers'
import { layDone, layLine } from '../src/calendar/line'
import { stepsFor, stepsOf } from '../src/calendar/laid'
import { useCalendar } from '../src/calendar/useCalendar'
import { useCollege } from '../src/college/useCollege'
import { useHabits } from '../src/daily/useHabits'
import { useFood } from '../src/food/useFood'
import { minutesNow } from '../src/data/dates'
import { useGym } from '../src/health/useGym'
import type { Step } from '../src/health/useUndo'
import { useLater } from '../src/later/useLater'
import { useMoney } from '../src/money/useMoney'
import { useOutreach } from '../src/outreach/useOutreach'
import { usePatterns } from '../src/patterns/usePatterns'
import { areaOf } from '../src/todos/words'
import { useTodos } from '../src/todos/useTodos'
import { useWall } from '../src/wall/useWall'
import { readLine as readDay, type Known } from '../src/daily/line'
import { readLift } from '../src/health/lifts'
import { splitLine, tenseOf, whyNot } from '../src/words/tense'

const today = '2026-12-17' // a Thursday
const all = readSaved(JSON.parse(JSON.stringify(seed(today)))).health
function worldAt(time: string): World {
  const late = Number(time.slice(0, 2)) >= 24
  vi.setSystemTime(new Date(late ? `2026-12-18T0${Number(time.slice(0, 2)) - 24}${time.slice(2)}:00` : `${today}T${time}:00`))
  caught.store = { ...emptyLists(), ...all, sleeps: all.sleeps.filter((s) => s.date !== today), ready: true, backups: [], file: 'data.json', problem: null, waiting: 0, refused: null } as never
  const hour = Number(time.slice(0, 2)) + Number(time.slice(3)) / 60
  let world: World | null = null
  const All = () => {
    const todos = useTodos()
    world = {
      today, hour, gym: useGym(), food: useFood(), daily: useHabits(), wall: useWall(), todos, calendar: useCalendar(todos, hour, false), college: useCollege(), money: useMoney(), outreach: useOutreach(), patterns: usePatterns(), later: useLater(),
      links: { go: vi.fn(), day: vi.fn(), health: vi.fn(), money: vi.fn(), subject: vi.fn() }, openBackups: vi.fn(), history: { undo: () => '', redo: () => '', next: () => null, again: () => null },
    }
    return null
  }
  renderToString(createElement(All))
  return world!
}

const day = (d: string) => ({ '2026-12-16': 'yesterday', '2026-12-17': 'today', '2026-12-18': 'tomorrow' })[d] ?? new Date(`${d}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })
/** One thing as it stands in the file. */
function told([list, x]: [string, Record<string, unknown>]): string {
  expect(problemWith[list as List](x)).toBeNull()
  const at = x.time ?? x.start
  const when = [day(x.date as string), at && `${x.rough ? '~' : ''}${at}`, x.minutes && `${x.minutes}m`].filter(Boolean).join(' ')
  if (list === 'todos') return [x.text, when, x.done ? 'done' : 'open', ['exam', 'due'].includes(x.role as string) && x.role, areaOf(x.kind as string)].filter(Boolean).join(' | ')
  if (list === 'routines') return `${x.text} | every ${(x.days as number[]).join('')} ${x.time ?? ''} | daily task`
  if (list === 'settings') return `none: ${(x.value as string).split(';')[0]}`
  if (list === 'sleeps') return `night ${x.bed} to ${x.up}, ${day(x.date as string)}`
  if (list === 'spends') return `₹${x.amount} ${x.what}, ${day(x.date as string)}`
  if (list === 'workouts') return `workout ${(x.muscles as string[]).join('+')}${((x.lifts ?? []) as { name: string; weight: number; reps: number }[]).map((l) => ` ${l.name} ${l.weight}x${l.reps}`).join('')} | ${when}`
  if (list === 'meals') return `meal ${x.name}, ${day(x.date as string)}`
  if (list === 'steps') return `${x.count} steps, ${day(x.date as string)}`
  if (list === 'water') return `${x.ml} ml, ${day(x.date as string)}`
  if (list === 'weights') return `${x.value} kg, ${day(x.date as string)}`
  return `${list} ${x.name ?? ''}`.trim()
}
const run = (steps: Step[]) => steps.map((s) => told([s.list, s.is as never])).join(' + ')
const does = (r: { does: () => string; verb?: string; title: string }) => {
  if (['Open', 'Show'].includes(r.verb ?? '')) return `opens: ${r.title}`
  caught.saved.length = 0
  r.does()
  return caught.saved.map(told).join(' + ')
}
/** What Enter saves on Home. */
function home(text: string, w: World): string {
  const there = elsewhere({ by: 'todos', text, day: null, clear: () => {}, home: true }, w)
  if (there) return does(there)
  const laid = layLine(text, { today, now: minutesNow(), evening: w.hour >= 20 }, w.gym.store, w.calendar.days)
  if (laid) return `${run(stepsOf(laid, w.gym.store, today))}${laid.nots.length ? ` (not: ${laid.nots.join(', ')})` : ''}${laid.left.length ? ` (stays: ${laid.left.join(', ')})` : ''}`
  if (whyNot(text)) return `nothing. ${missingIn(text, w)}`
  const [d] = waysOf(text, w)
  return d ? run(stepsFor(d, today)) : 'nothing.'
}
/** What Enter saves under "What else did you do?". */
function asked(text: string, w: World, date = today): string {
  const there = elsewhere({ by: 'todos', text, day: date, clear: () => {}, home: true }, { ...w, asked: date })
  if (there && there.verb !== 'Open') return does(there)
  const laid = layDone(text, { today, now: minutesNow(), date }, w.gym.store, w.calendar.days)
  return laid ? `${run(stepsOf(laid, w.gym.store, today))}${laid.nots.length ? ` (not: ${laid.nots.join(', ')})` : ''}` : `nothing. ${whyNot(text) ?? ''}`.trim()
}
const worldless = (): Known => ({ supplements: [], usuals: [], meals: [], workouts: [], unit: 'kg', usual: null, latest: 9.5 * 60, has: { steps: 0, water: 0 } })
beforeAll(() => { vi.useFakeTimers() })
afterAll(() => { vi.useRealTimers() })
beforeEach(() => { caught.saved.length = 0 })

/* "~" is an hour that is only roughly known, and "(not: …)" is said and left out. After midnight an hour goes on past 24. */
const HOME: Record<string, [typed: string, saved: string][]> = {
  '22:30': [
    ['os quiz monday 10am, submit lab by friday', 'Os quiz | Mon 21 10:00 | open | exam | college + Submit lab | tomorrow | open | due | college'],
    ['buy milk 5pm, os assignment due monday', 'Buy milk | today 17:00 30m | done | money + Os assignment | Mon 21 | open | due | college'],
    ['physics quiz tuesday 9am, buy milk', 'Buy milk | today | open | money + Physics quiz | Tue 22 09:00 | open | exam | college'],
    ['lab 2 to 5, assignment due monday, buy milk', 'Lab | today 14:00 180m | done | college + Buy milk | today | open | money + Assignment | Mon 21 | open | due | college'],
    ['yoga every day 7am, buy milk', 'Buy milk | today | open | money + Yoga | every 0123456 07:00 | daily task'],
    ['gym mon wed fri 6pm, call mom 8pm', 'Call mom | today 20:00 30m | done | calendar + Gym | tomorrow 18:00 | open | health + Gym | Mon 21 18:00 | open | health + Gym | Wed 23 18:00 | open | health'],
    ['study 2h, os exam 14 jan 9am', 'Study | today ~18:00 120m | done | college + Os exam | Thu 14 09:00 | open | exam | college'],
    ['didn\'t study today', 'nothing. What didn’t happen isn’t written down.'],
    ['didnt go to gym', 'none: 2026-12-17 gym'],
    ['no gym today', 'none: 2026-12-17 gym'],
    ['skipped lunch', 'none: 2026-12-17 lunch'],
    ['skipped lunch, gym 6 to 7', 'none: 2026-12-17 lunch + Gym | today 18:00 60m | done | health'],
    ['didnt sleep', 'nothing. What didn’t happen isn’t written down.'],
    ['nahi gaya gym', 'none: 2026-12-17 gym'],
    ['gym nahi gaya, dal rice khaya', 'none: 2026-12-17 gym + meal Dal rice, today'],
    ['no steps today', 'none: 2026-12-17 steps'],
    ['forgot to call mom', 'nothing. What didn’t happen isn’t written down.'],
    ['bunked class', 'Bunked class | today ~18:00 90m | done | college'],
    ['bunked class 9am', 'Bunked class | today 09:00 | done | college'],
    ['skipped os lecture 9am', 'Skipped os lecture | today 09:00 | done | college'],
    ['wake up at 6', 'Wake up | tomorrow 06:00 | open | calendar'],
    ['wake up at 6 tomorrow', 'Wake up | tomorrow 06:00 | open | calendar'],
    ['alarm 7:30', 'Alarm | tomorrow 07:30 | open | calendar'],
    ['subah 6 baje uthna hai', 'Wake up | tomorrow 06:00 | open | calendar'],
    ['sleep by 12', 'Sleep | today 24:00 | open | calendar'],
    ['slept late, woke at 8', 'nothing. When was the night? Like slept 1 to 9.'],
    ['slept 1 to 9', 'night 01:00 to 09:00, today'],
    ['slept at 2 woke at 9:30, coffee, 6000 steps', 'opens: Go on in Daily'],
    ['will call mom at 9', 'Will call mom | tomorrow 09:00 | open | calendar'],
    ['need to pay rent at 8pm', 'Need to pay rent | tomorrow 20:00 | open | money'],
    ['have to study 2h', 'Have to study | today 120m | open | college'],
    ['gotta finish lab record', 'Gotta finish lab record | today | open | college'],
    ['must submit form tomorrow', 'Must submit form | tomorrow | open | college'],
    ['remind me to call dad at 8', 'Remind me to call dad | tomorrow 08:00 | open | calendar'],
    ['gym done', 'Gym | today ~18:00 60m | done | health'],
    ['gym done 6pm', 'Gym | today 18:00 | done | health'],
    ['gym done 6pm, 2 eggs and toast, spent 80 on auto', 'Gym | today 18:00 | done | health + meal 2 eggs and toast, today + ₹80 Auto, today'],
    ['gym done, water 2l', 'Gym | today ~18:00 60m | done | health + 2000 ml, today'],
    ['lab record done', 'Lab record | today ~18:00 90m | done | college'],
    ['assignment ho gaya', 'Assignment | today ~18:00 90m | done | college'],
    ['get lab record done tomorrow', 'Get lab record done | tomorrow | open | college'],
    ['went to gym on monday', 'Went to gym | Mon 14 | done | health'],
    ['went to gym on monday 6pm', 'Went to gym | Mon 14 18:00 | done | health'],
    ['gym on monday', 'Gym | Mon 21 | open | health'],
    ['played cricket on saturday', 'Played cricket | Sat 12 | done | calendar'],
    ['study from 10pm to 12am', 'Study | today 22:00 120m | open | college'],
    ['studied from 8 to 10', 'Studied | today 20:00 120m | done | college'],
    ['met rahul at 4pm', 'Met rahul | today 16:00 | done | calendar'],
    ['met rahul at 4pm, gym 6 to 7', 'Met rahul | today 16:00 30m | done | calendar + Gym | today 18:00 60m | done | health'],
    ['met rahul at 4pm, gym 6 to 7, dinner with priya 9pm', 'Met rahul | today 16:00 30m | done | calendar + Gym | today 18:00 60m | done | health + Dinner with priya | today 21:00 30m | done | health'],
    ['met rahul at 4pm, buy milk', 'Met rahul | today 16:00 30m | done | calendar + Buy milk | today | open | money'],
    ['call kite labs 11am, study 2h evening, groceries', 'Call kite labs | today 11:00 30m | done | calendar + Study | today ~18:00 120m | done | college + Groceries | today | open | money'],
    ['call kite labs 11am', 'Call kite labs | tomorrow 11:00 | open | calendar'],
    ['gym 6pm tomorrow, call mom 8pm', 'Gym | tomorrow 18:00 60m | open | health + Call mom | tomorrow 20:00 30m | open | calendar'],
    ['finished lab report, need to email prof tomorrow', 'Finished lab report | today ~18:00 90m | done | college + Need to email prof | tomorrow | open | calendar'],
    ['played cricket 5 to 7, groceries', 'Played cricket | today 17:00 120m | done | calendar + Groceries | today | open | money'],
    ['played cricket 5 to 7', 'Played cricket | today 17:00 120m | done | calendar'],
    ['studied from 8 to 10 and then watched anime till 12', 'Studied | today 08:00 120m | done | college + Watched anime | today 10:00 120m | done | calendar'],
    ['studied dbms 1h, scrolled 40 min, groceries', 'Studied dbms | today ~18:00 60m | done | college + Scrolled | today ~19:00 40m | done | calendar + Groceries | today | open | money'],
    ['did laundry, cleaned room, called mom', 'Did laundry | today | done | calendar + Cleaned room | today | done | calendar + Called mom | today | done | calendar'],
    ['met priya and rahul for chai at 5, paid 60', 'Met priya and rahul for chai, paid 60 | today 17:00 | done | calendar'],
    ['fifa 11pm', 'Fifa | today 23:00 | open | calendar'],
    ['exam went well', 'Exam went well | today ~18:00 90m | done | college'],
    ['gave os quiz', 'Gave os quiz | today ~18:00 90m | done | college'],
    ['study dbms now', 'Study dbms now | today | open | college'],
    ['study physics', 'Study physics | today | open | college'],
    ['cricket khela 5 to 7', 'Cricket khela | today 17:00 120m | done | calendar'],
    ['kal cricket khela', 'Cricket khela | yesterday | done | calendar'],
    ['kal lab record submit karna hai', 'Lab record submit | tomorrow | open | college'],
    ['shaam 6 baje gym', 'Gym | today 18:00 | done | health'],
    ['back day + 20 min run', 'workout upper-back+lower-back | today ~17:51 68m + Run | today ~18:00 20m | done | health'],
    ['push day 6 to 7, bench 70x8', 'workout shoulders+chest+triceps Bench 70x8 | today 18:00 60m'],
    ['electricity bill due yesterday', 'Electricity bill | yesterday | open | due | money'],
    ['buy milk, eggs, bread', 'Buy milk, eggs, bread | today | open | money'],
    ['call mom, dad 5pm', 'Call mom, dad | today 17:00 | done | calendar'],
    ['read, eat and sleep', 'Read, eat and sleep | today | open | calendar'],
    ['had maggi at 11pm', 'Had maggi | yesterday 23:00 | done | calendar'],
    ['8200 steps, buy milk', '8200 steps, today + Buy milk | today | open | money'],
    ['chai 20, auto 80', '₹20 Chai, today + ₹80 Auto, today'],
    ['chai 20, call mom tomorrow 9am', '₹20 Chai, today + Call mom | tomorrow 09:00 | open | calendar'],
    ['wrote to kite labs, no reply', 'leads Kite Labs'],
    ['https://youtu.be/abc12 learn sql', 'slips Sql'],
    ['movie with friends 9:30 to 12:30', 'Movie with friends | today 21:30 180m | open | calendar'],
    ['pay rent by 9pm', 'Pay rent | tomorrow 21:00 | open | money'],
    ['studied os 9 to 11, call mom 8pm', 'Studied os | today 09:00 120m | done | college + Call mom | today 20:00 30m | done | calendar'],
    ['no class today', 'nothing. What didn’t happen isn’t written down.'],
    ['finish assignment by 11pm', 'Finish assignment | today 23:00 | open | college'],
    ['play cricket tomorrow 5 to 7', 'Play cricket | tomorrow 17:00 120m | open | calendar'],
    ['study 2h, nap 1h', 'Study | today ~18:00 120m | done | college + Nap | today ~20:00 60m | done | calendar'],
    ['completed 3 leetcode problems', 'Completed 3 leetcode problems | today ~18:00 60m | done | calendar'],
    ['need to call mom 5 to 6', 'Need to call mom | tomorrow 17:00 60m | open | calendar'],
    ['spent 90 on auto, 8200 steps, gym done', '₹90 Auto, today + 8200 steps, today + Gym | today ~18:00 60m | done | health'],
  ],
  '25:30': [
    ['slept at 1', 'nothing. And up when? Like bed 1:30 up 9:15.'],
    ['wake up at 6', 'Wake up | tomorrow 06:00 | open | calendar'],
    ['wake up 9am', 'Wake up | tomorrow 09:00 | open | calendar'],
    ['alarm at 7', 'Alarm | tomorrow 07:00 | open | calendar'],
    ['gaming 11 to 1', 'Gaming | today 23:00 120m | done | calendar'],
    ['studied 11 to 1', 'Studied | today 23:00 120m | done | college'],
    ['study dbms 1h', 'Study dbms | today ~18:00 60m | done | college'],
    ['call mom tomorrow 9am', 'Call mom | tomorrow 09:00 | open | calendar'],
    ['met rahul at 4pm, gym 6 to 7', 'Met rahul | today 16:00 30m | done | calendar + Gym | today 18:00 60m | done | health'],
    ['didn\'t study', 'nothing. What didn’t happen isn’t written down.'],
    ['no creatine', 'none: 2026-12-17 no:sup-cr'],
    ['skipped d3', 'none: 2026-12-17 no:sup-d3'],
    ['no creatine and d3 today', 'none: 2026-12-17 no:sup-cr no:sup-d3'],
    ['skipped dinner', 'none: 2026-12-17 dinner'],
    ['no supplements today', 'none: 2026-12-17 supplements'],
    ['frankie 450 kcal', 'meal Frankie, today'],
    ['gym done', 'Gym | today ~18:00 60m | done | health'],
    ['submit os assignment by today 11:59pm', 'Submit os assignment | today 23:59 | open | due | college'],
    ['played cricket 5 to 7, groceries', 'Played cricket | today 17:00 120m | done | calendar + Groceries | today | open | money'],
    ['need to email prof', 'Need to email prof | today | open | calendar'],
    ['had maggi at 1', 'Had maggi | today 25:00 | done | calendar'],
  ],
  '08:30': [
    ['slept late, woke at 8', 'nothing. When was the night? Like slept 1 to 9.'],
    ['slept 1 to 9, dal rice, 2l water', 'opens: Go on in Daily'],
    ['slept 1 to 8', 'night 01:00 to 08:00, today'],
    ['woke up at 8', 'nothing. And to bed when? Like bed 1:30 up 9:15.'],
    ['got up at 7:30', 'nothing. And to bed when? Like bed 1:30 up 9:15.'],
    ['wake up at 6', 'Wake up | tomorrow 06:00 | open | calendar'],
    ['os quiz 10am, gym 6pm', 'Gym | today 18:00 60m | open | health + Os quiz | today 10:00 | open | exam | college'],
    ['gym 6pm, call mom 8pm', 'Gym | today 18:00 60m | open | health + Call mom | today 20:00 30m | open | calendar'],
    ['groceries, call mom 7pm, laundry', 'Call mom | today 19:00 30m | open | calendar + Groceries | today | open | money + Laundry | today | open | calendar'],
    ['standup 9am', 'Standup | today 09:00 | open | calendar'],
    ['met rahul yesterday 4pm, study dbms 5 to 7', 'Met rahul | yesterday 16:00 30m | done | calendar + Study dbms | today 17:00 120m | open | college'],
    ['played cricket 5 to 7', 'Played cricket | yesterday 17:00 120m | done | calendar'],
    ['studied dbms 2h', 'Studied dbms | today ~06:30 120m | done | college'],
    ['gym done', 'Gym | today ~07:30 60m | done | health'],
    ['skipped breakfast', 'none: 2026-12-17 breakfast'],
    ['went to gym on monday', 'Went to gym | Mon 14 | done | health'],
    ['lab 2 to 5, assignment due monday, buy milk', 'Lab | today 14:00 180m | open | college + Buy milk | today | open | money + Assignment | Mon 21 | open | due | college'],
    ['will study 2h evening', 'Will study | today ~17:30 120m | open | college'],
    ['call mom at 9', 'Call mom | today 09:00 | open | calendar'],
    ['ran 5 km', 'Ran 5 km | today ~07:30 60m | done | health'],
    ['pay rent 8pm', 'Pay rent | today 20:00 | open | money'],
    ['no class today', 'nothing. What didn’t happen isn’t written down.'],
    ['gym nahi jaunga', 'none: 2026-12-17 gym'],
  ],
}
for (const [time, lines] of Object.entries(HOME)) describe(`Home at ${time}`, () => {
  let w: World
  beforeAll(() => { w = worldAt(time) })
  beforeEach(() => { w = worldAt(time) })
  it.each(lines)('%s', (typed, is) => expect(home(typed, w)).toBe(is))
})
describe('what else did you do', () => {
  it.each([
    ['spent 90 on auto', '₹90 Auto, today'],
    ['8200 steps', '8200 steps, today'],
    ['gym tomorrow 6pm', 'Gym | tomorrow 18:00 | open | health'],
    ['call mom tomorrow 9am', 'Call mom | tomorrow 09:00 | open | calendar'],
    ['met rahul at 4pm', 'Met rahul | today 16:00 60m | done | calendar'],
    ['fifa, laundry', 'Fifa, laundry | today ~18:00 60m | done | calendar'],
    ['studied dbms 1h, gym tomorrow 6pm', 'Studied dbms | today ~18:00 60m | done | college + Gym | tomorrow 18:00 60m | open | health'],
    ['spent 90 on auto, met rahul at 4pm', '₹90 Auto, today + Met rahul | today 16:00 60m | done | calendar'],
    ['study from 10pm to 12am', 'Study | today 22:00 120m | open | college'],
    ['need to pay rent', 'Need to pay rent | today | open | money'],
    ['no gym', 'none: 2026-12-17 gym'],
    ['didnt study', 'nothing. What didn’t happen isn’t written down.'],
    ['groceries', 'Groceries | today ~18:00 60m | done | money'],
    ['had maggi', 'Had maggi | today ~18:00 60m | done | calendar'],
  ])('%s', (typed, is) => expect(asked(typed, worldAt('22:30'))).toBe(is))
  it('about yesterday', () => expect(['spent 90 on auto', 'met rahul at 4pm', 'played fifa 2h', 'gym tomorrow 6pm'].map((t) => asked(t, worldAt('08:30'), '2026-12-16'))).toEqual(['₹90 Auto, yesterday', 'Met rahul | yesterday 16:00 60m | done | calendar', 'Played fifa | yesterday ~18:30 120m | done | calendar', 'Gym | tomorrow 18:00 | open | health']))
})
describe('happened, to come, or not', () => {
  it.each<[string, ReturnType<typeof tenseOf>]>([
    ['i studied', 'did'], ['rahul and i played cricket', 'did'], ['gym done', 'did'], ['had to pay rent', 'did'], ['skipped class', 'did'], ['class was boring', 'did'], ['padhai hui', 'did'],
    ['will study', 'ahead'], ['i need to study', 'ahead'], ['i have to go', 'ahead'], ['gotta run', 'ahead'], ['don’t forget the lab record', 'ahead'], ['wake me up at 6', 'ahead'], ['get it done', null], ['submit it by 9', 'ahead'],
    ['didnt study', 'not'], ['i did not go', 'not'], ['haven’t eaten', 'not'], ['never went', 'not'], ['skipped gym', 'not'], ['no dinner', 'not'], ['gym nahi hua', 'not'], ['lab not done yet', 'not'],
    ['notes for os', null], ['nobel lecture 6pm', null], ['no sugar cake', null], ['study', null], ['gym 6 to 7', null], ['project 3/4 done', null], ['wasabi', null], ['willow park walk', null], ['mustard', null],
  ])('%s', (t, is) => expect(tenseOf(t)).toBe(is))
})
describe('a line is cut in one place', () => {
  it.each([
    ['8,200 steps, chai 20', ['8,200 steps', 'chai 20']], ['studied from 8 to 10 and then watched anime till 12', ['studied from 8 to 10', 'watched anime till 12']], ['studied 2h and watched dune', ['studied 2h', 'watched dune']], ['slept at 1, woke at 9, chai 20', ['slept at 1, woke at 9', 'chai 20']],
    ['met priya and rahul at 5, paid 60', ['met priya and rahul at 5, paid 60']], ['back day + 20 min run', ['back day', '20 min run']], ['chai + samosa 40', ['chai + samosa 40']], ['study 2h and a half', ['study 2h and a half']],
  ])('%s', (t, is) => expect(splitLine(t)).toEqual(is))
})
describe('the morning asks how you slept', () => {
  const known = { ...worldless(), asksNight: true }
  it.each([['1 to 9', '60 to 540'], ['2 to 7:30', '120 to 450'], ['12:30 8', '30 to 480'], ['1 se 9', '60 to 540'], ['late 3 to 8', '180 to 480'], ['1 to 9, dal rice, 2l water', '60 to 540']])('%s', (t, is) => { const [p] = readDay(t, known); expect(p.is === 'sleep' && `${p.night.from} to ${p.night.to}`).toBe(is) })
  it('and only then, and only hours', () => expect([readDay('1 to 9', worldless())[0].is, readDay('8200', known)[0].is, readDay('dal rice', known)[0].is]).toEqual(['meal', 'puzzle', 'meal']))
})
describe('sets in a row keep the best one', () => {
  it.each([['ohp 45x6 45x5 40x8', '45x6'], ['bench 80 8 8 6', '80x8'], ['bench 80kgx8', '80x8'], ['squat 60x10 80x5 80x6', '80x6'], ['bench 80x8x3', '80x8']])('%s', (t, is) => { const l = readLift(t, 'kg'); expect(l && `${l.weight}x${l.reps}`).toBe(is) })
})

