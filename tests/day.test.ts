/** What a line written in the evening puts into the file, on today and on a day that is over: what was shown, on that day, and what stays in the line. */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { emptyLists, readSaved, problemWith, type List } from '../src/data/format'
import type { World } from '../src/anything/world'
import { seed } from './seed'

const caught = vi.hoisted(() => {
  Object.assign(globalThis, { window: { location: { hash: '' }, addEventListener() {}, matchMedia: () => ({ matches: true }) }, document: { querySelector: () => null } })
  return { store: null as never, saved: [] as [string, unknown][] }
})
vi.mock('../src/data/store', () => ({
  useStore: () => caught.store, save: (list: string, x: unknown) => caught.saved.push([list, x]), remove: () => undefined,
  setChoice: () => undefined, backUp: async () => null, keepPicture: async () => '', pictureUrl: (n: string) => n,
  saveWorkout: (x: unknown) => caught.saved.push(['workouts', x]), removeWorkout: () => undefined, saveMeal: (x: unknown) => caught.saved.push(['meals', x]), removeMeal: () => undefined, saveUsual: () => undefined, removeUsual: () => undefined,
}))

import { elsewhere } from '../src/anything/belongs'
import { readAll } from '../src/anything/readers'
import { apart } from '../src/daily/apart'
import { readLine } from '../src/daily/line'
import { behind } from '../src/words/letters'
import { dayAside, wholeAside } from '../src/words/when'
import type { Undoer } from '../src/health/useUndo'
import { nameFor } from '../src/health/workouts'
import { useCalendar } from '../src/calendar/useCalendar'
import { useCollege } from '../src/college/useCollege'
import { useHabits } from '../src/daily/useHabits'
import { useFood } from '../src/food/useFood'
import { useGym } from '../src/health/useGym'
import { useMoney } from '../src/money/useMoney'
import { useOutreach } from '../src/outreach/useOutreach'
import { useLater } from '../src/later/useLater'
import { usePatterns } from '../src/patterns/usePatterns'
import { useTodos } from '../src/todos/useTodos'
import { useWall } from '../src/wall/useWall'

const today = '2026-12-17'
const past = '2026-12-15'
const saved = readSaved(JSON.parse(JSON.stringify(seed(today)))).health

/** All hooks of the app, drawn once at an hour of the day. */
function worldAt(time: string, health: typeof saved = saved): World {
  // "25:30" is half past one of that night.
  const late = Number(time.slice(0, 2)) >= 24
  vi.setSystemTime(new Date(late ? `2026-12-18T0${Number(time.slice(0, 2)) - 24}${time.slice(2)}:00` : `${today}T${time}:00`))
  caught.store = { ...emptyLists(), ...health, ready: true, backups: [], file: 'data.json', problem: null, waiting: 0, refused: null } as never
  const hour = Number(time.slice(0, 2)) + Number(time.slice(3)) / 60
  let world: World | null = null
  const All = () => {
    const todos = useTodos()
    world = {
      today, hour, gym: useGym(), food: useFood(), daily: useHabits(), wall: useWall(), todos, calendar: useCalendar(todos, hour, false), college: useCollege(), money: useMoney(), outreach: useOutreach(), patterns: usePatterns(), later: useLater(),
      links: { go: vi.fn(), day: vi.fn(), health: vi.fn(), money: vi.fn(), subject: vi.fn() }, openBackups: vi.fn(),
      history: { undo: () => 'Taken back in Money: Chai, ₹20.', redo: () => 'There is nothing to do again.', next: () => ({ by: ['money'], what: 'Chai, ₹20', where: 'Money' }), again: () => null },
    }
    return null
  }
  renderToString(createElement(All))
  return world!
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const SAY: Record<string, (x: any) => string> = {
  steps: (x) => `${x.count} steps`, water: (x) => `${x.ml} ml`, weights: (x) => `${x.value} ${x.unit}`, sleeps: (x) => `slept ${x.bed} to ${x.up}`, doses: (x) => `took ${x.name}`, meals: (x) => `ate ${x.name}`,
  workouts: (x) => `trained ${nameFor(x.muscles)}${x.lifts ? ` ${x.lifts.map((l: any) => `${l.name} ${l.weight}x${l.reps}`).join(' ')}` : ''}`, todos: (x) => `${x.done ? 'did' : 'to do'} ${x.text}`, spends: (x) => `paid ${x.what} ${x.amount / 100}`, leads: (x) => `wrote ${x.name}`, wall: (x) => `card ${x.text}`, days: (x) => `day ${x.sky}`,
}
const dateOf = (list: string, x: any): string => (list === 'leads' ? x.touches.at(-1).date : list === 'wall' ? past : x.date)
/** What Enter puts into the file from the line of a page that shows a day, and what stays in the line. */
function put(text: string, date: string, by: Undoer = 'daily'): { is: string; days: string[] } {
  const w = worldAt('21:30')
  caught.saved.length = 0
  const aside = dayAside(text, today)
  const on = aside?.date ?? date
  const parts = readLine(aside?.rest ?? text, w.daily.knownOn(on))
  const there = elsewhere({ by, text, day: date === today ? null : date, clear: () => {} }, { ...w, daily: { ...w.daily, parts }, money: { ...w.money, parts: w.money.readFor(text, date).parts } } as World)
  let left = ''
  let all = caught.saved
  if (there) there.does()
  else if (by === 'daily') {
    const { now, words } = apart(parts, (p) => !!w.daily.foodsOf(p)?.whole)
    left = words
    all = w.daily.changesFor(now, on).changes.map((c) => [c.list, c.is])
  } else return { is: 'its own', days: [] }
  for (const [list, x] of all) expect(problemWith[list as List](x)).toBeNull()
  const cards = all.filter(([list]) => list !== 'wall')
  return { is: [...cards.map(([list, x]) => SAY[list]?.(x) ?? list), ...(left ? [`? ${left}`] : [])].join(', '), days: [...new Set(cards.map(([list, x]) => dateOf(list, x)))] }
}
beforeAll(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterAll(() => void vi.useRealTimers())

/** The line, what is saved today, and on a day before when that differs: what was planned today was done then, and what was taken that day already is asked about. "?" is what stays in the line. */
const LINES: [line: string, now: string, then?: string][] = [
  ['72.4 kg, creatine, veg puff', '72.4 kg, took Creatine, ? veg puff'],
  ['8000 steps, veg puff', '8000 steps, ? veg puff'],
  ['8000 steps', '8000 steps'],
  ['72.4 kg, 8200 steps, 2.5 l water, creatine, d3', '72.4 kg, 8200 steps, 2500 ml, took Creatine, took Vitamin D3'],
  ['slept 1 to 9, 72.4 kg, 8200 steps, 2 l water, creatine', 'slept 01:00 to 09:00, 72.4 kg, 8200 steps, 2000 ml, took Creatine'],
  ['d3', 'took Vitamin D3'],
  ['vit d', 'took Vitamin D3'],
  ['vitamin d3', 'took Vitamin D3'],
  ['vitd3', 'took Vitamin D3'],
  ['vitamn', '? vitamn'],
  ['creatin', 'took Creatine'],
  ['creatine 5g, d3', 'took Creatine, took Vitamin D3'],
  ['creatine 5 mg', '? creatine 5 mg'],
  ['all supplements', 'took Creatine, took Vitamin D3'],
  ['fish, 8000 steps', '8000 steps, ? fish'],
  ['went to a movie', 'did Went to a movie'],
  ['went to a movie, 72.4 kg', 'did Went to a movie, 72.4 kg'],
  ['72.4 kg, went to a movie, blorp', '72.4 kg, ? went to a movie, blorp'],
  ['watched a movie 2h', 'did Watched a movie'],
  ['movie with raj', 'to do Movie with raj', 'did Movie with raj'],
  ['party at night', 'to do Party', 'did Party'],
  ['8200 stps', '? 8200 stps'],
  ['8200 stps, 72.4 kg', '72.4 kg, ? 8200 stps'],
  ['2.5 l watr', '? 2.5 l watr'],
  ['2.5 l watr, d3', 'took Vitamin D3, ? 2.5 l watr'],
  ['72.4', '? 72.4'],
  ['8200', '? 8200'],
  ['8200, 72.4 kg', '72.4 kg, ? 8200'],
  ['72.4 kgs', '72.4 kg'],
  ['500', '? 500'],
  ['legs 45', '? legs 45'],
  ['legs 45, 8200 steps', '8200 steps, ? legs 45'],
  ['push day 1h, 8200 steps', 'trained Push day, 8200 steps'],
  ['push day 1h, bench 70x8, creatine', 'trained Push day Bench 70x8, took Creatine'],
  ['bench 70x8', '', 'trained Pull day Row 65x10 Bench 70x8'],
  ['bench 70x8, 8000 steps', '8000 steps, ? bench 70x8', 'trained Pull day Row 65x10 Bench 70x8, 8000 steps'],
  ['dal rice, 2 l water', 'ate Dal rice, 2000 ml'],
  ['veg puff', '? veg puff'],
  ['had veg puff', '? veg puff'],
  ['had maggi, 8000 steps', '8000 steps, ? maggi'],
  ['maggi, went to class', 'ate Maggi, did Went to class'],
  ['chai 20', 'paid Chai 0.2'],
  ['chai 20, 8000 steps', 'paid Chai 0.2, 8000 steps'],
  ['chai 20, 72.4 kg, veg puff', 'paid Chai 0.2, 72.4 kg, ate Veg puff'],
  ['spent 80 on auto, creatine', 'paid Auto 0.8, took Creatine', 'took Creatine, ? spent 80 on auto'],
  ['played cricket 5 to 7, 9000 steps', 'did Played cricket, 9000 steps'],
  ['played cricket 5 to 7, read 30 min', 'did Played cricket, did Read'],
  ['read 30 min', 'did Read'],
  ['studied maths 2h, d3, 2 l water', 'did Studied maths, took Vitamin D3, 2000 ml', 'took Vitamin D3, 2000 ml, ? studied maths 2h'],
  ['wrote to kite labs', 'wrote Kite Labs'],
  ['wrote to kite labs, 8000 steps', 'wrote Kite Labs, 8000 steps'],
  ['no gym, 8000 steps', 'settings, 8000 steps'],
  ['no gym today', 'settings'],
  ['skipped lunch, 2 l water, d3', 'settings, 2000 ml, took Vitamin D3', '2000 ml, took Vitamin D3, ? skipped lunch'],
  ['+500 ml, +1500 steps', '1250 ml, 1500 steps', '3250 ml, 11720 steps'],
  ['3 glasses of water, momos', '750 ml, ? momos'],
  ['water, 8000 steps', '8000 steps, ? water'],
  ['sleep, 72 kg', '72 kg, ? sleep'],
  ['8000 steps, 9000 steps', '8000 steps, ? 9000 steps'],
  ['good day', 'day clear'],
  ['good day, 8000 steps', 'day clear, 8000 steps'],
  ['paneer roll, 2l water, d3, went to a movie, 60 on chai', 'ate Paneer roll, 2000 ml, took Vitamin D3, did Went to a movie, paid Chai 0.6', '2000 ml, took Vitamin D3, ? paneer roll, went to a movie, 60 on chai'],
  ['yesterday 8000 steps, creatine, veg puff', '8000 steps, took Creatine, ? veg puff'],
  ['yesterday 8000 steps, chai 20', '8000 steps, paid Chai 0.2'],
  ['exam went well, 7000 steps', 'did Exam went well, 7000 steps'],
  ['call mom, 8000 steps', 'to do Call mom, 8000 steps', 'did Call mom, 8000 steps'],
  ['had lunch with raj, 72 kg', '72 kg, ? lunch with raj'],
  ['walked 8000 steps, had coffee', '8000 steps, ? coffee'],
  ['2 rotis and sabzi, creatine', 'took Creatine, ? 2 rotis and sabzi'],
]
describe('a line of the evening', () => {
  it.each(LINES)('%s', (line, now, then = now) => {
    const named = dayAside(line, today)?.date
    for (const [date, is] of [[today, now], [past, then]] as const) {
      const got = put(line, date)
      expect(got.is).toBe(is)
      // "None of it" is a setting and has its day inside.
      expect(got.days.filter(Boolean).every((d) => d === (named ?? date))).toBe(true)
    }
  })
})
/** A line of another page that belongs somewhere else goes to the day that page shows. */
const OTHER: [Undoer, string, string][] = [
  ['food', '8200 steps', '8200 steps'],
  ['food', 'chai 20', 'its own'],
  ['food', '72.4 kg, creatine', 'its own'],
  ['food', '8200 steps, went to a movie', '8200 steps, did Went to a movie'],
  ['food', 'slept 1 to 9', 'slept 01:00 to 09:00'],
  ['gym', '8200 steps', '8200 steps'],
  ['gym', 'chai 20', 'paid Chai 0.2'],
  ['gym', 'push day 1h, 8200 steps', 'trained Push day, 8200 steps'],
  ['gym', 'wrote to kite labs', 'wrote Kite Labs'],
  ['gym', 'd3', 'its own'],
  ['money', '8200 steps', '8200 steps'],
  ['money', 'push day 1h', 'its own'],
  ['money', 'chai 20, 8200 steps', 'paid Chai 0.2, 8200 steps'],
  ['money', '72.4 kg', '72.4 kg'],
  ['outreach', '8200 steps', '8200 steps'],
  ['outreach', 'chai 20', 'paid Chai 0.2'],
  ['outreach', 'wrote to kite labs, 8200 steps', 'wrote Kite Labs, 8200 steps'],
  ['wall', '8200 steps', '8200 steps'],
  ['college', '8200 steps', '8200 steps'],
  ['college', 'chai 20', 'paid Chai 0.2'],
  ['patterns', 'chai 20', 'paid Chai 0.2'],
  ['patterns', '8200 steps, creatine', 'its own'],
]
it.each(OTHER)('on %s: %s', (by, line, is) => {
  for (const date of [today, past]) {
    const got = put(line, date, by)
    expect(got.is).toBe(is)
    expect(got.days.every((d) => d === date)).toBe(true)
  }
})
it('says the day in what it offers', () => {
  const w = worldAt('21:30')
  expect(elsewhere({ by: 'gym', text: '8200 steps, chai 20', day: past, clear: () => {} }, w)!.detail).toMatch(/Tue, Dec 15/)
  expect(readAll('yesterday 8200 steps, chai 20, went to a movie', w)[0].detail).not.toMatch(/today/)
})
/** Lines with more than one day in them: what is saved on which one. The 17th is today, a Thursday. "?" is what stays in the line. */
const DAYS: [line: string, is: string][] = [
  ['water 1L, slept 5h yesterday', '17: 1000 ml | 16: slept 5h'],
  ['slept 5h yesterday, water 1L', '16: slept 5h | 17: 1000 ml'],
  ['yesterday slept 5h, water 1L', '16: slept 5h, 1000 ml'],
  ['yesterday: slept 5h, water 1L', '16: slept 5h, 1000 ml'],
  ['yesterday 8200 steps, water 2l', '16: 8200 steps, 2000 ml'],
  ['yesterday 8200 steps, water 2l today', '16: 8200 steps | 17: 2000 ml'],
  ['yesterday 8200 steps, today 3000 steps', '16: 8200 steps | 17: 3000 steps'],
  ['8200 steps yesterday, 3000 steps', '16: 8200 steps | 17: 3000 steps'],
  ['8200 steps yesterday, 3000 today', '16: 8200 steps | 17: 3000 steps'],
  ['3000 steps, 8200 steps yesterday, 9000 steps on tuesday', '17: 3000 steps | 16: 8200 steps | 15: 9000 steps'],
  ['weight 71.4 yesterday, 71.2 today', '16: 71.4 kg | 17: 71.2 kg'],
  ['weight 71.4 yesterday, 71.2', '16: 71.4 kg | 17: 71.2 kg'],
  ['weight 71.4 yesterday and 71.2 today', '16: 71.4 kg | 17: 71.2 kg'],
  ['71.4 kg yesterday, 71.2 kg today', '16: 71.4 kg | 17: 71.2 kg'],
  ['weighed 71.4 on tuesday, 71.2 kg', '15: 71.4 kg | 17: 71.2 kg'],
  ['walked 6k and slept 7h yesterday', '16: 6000 steps, slept 7h'],
  ['walked 6k, slept 7h yesterday', '17: 6000 steps | 16: slept 7h'],
  ['walked 9k yesterday', '16: 9000 steps'],
  ['walked 9k yesterday, walked 6000', '16: 9000 steps | 17: 6000 steps'],
  ['8000 steps, creatine yesterday', '17: 8000 steps | 16: took Creatine'],
  ['creatine yesterday, d3', '16: took Creatine | 17: took Vitamin D3'],
  ['creatine yesterday, creatine', '16: took Creatine | 17: took Creatine'],
  ['push day 1h yesterday, bench 70x8, 8000 steps', '16: trained Push day Bench 70x8 | 17: 8000 steps'],
  ['push day yesterday, 45 min, water 1 l', '16: trained Push day | 17: 1000 ml'],
  ['8000 steps, push day 1h yesterday', '17: 8000 steps | 16: trained Push day'],
  ['leg day yesterday 45 min, 2 l water', '16: trained Leg day | 17: 2000 ml'],
  ['dal rice yesterday, 2 l water', '16: ate Dal rice | 17: 2000 ml'],
  ['dal rice, slept 1 to 9 yesterday, 72.4 kg', '17: ate Dal rice, 72.4 kg | 16: slept 01:00 to 09:00'],
  ['slept 1 to 9, 72.4 kg yesterday, 8200 steps, 2 l water, creatine', '17: slept 01:00 to 09:00, 8200 steps, 2000 ml, took Creatine | 16: 72.4 kg'],
  ['2 l water 3 days ago, 1 l water', '14: 2000 ml | 17: 1000 ml'],
  ['8200 steps on monday, 9000 steps on tuesday', '14: 8200 steps | 15: 9000 steps'],
  ['8200 steps, 2 l water, yesterday', '16: 8200 steps, 2000 ml'],
  ['8200 steps, 2 l water, both yesterday', '16: 8200 steps, 2000 ml'],
  ['8200 steps, 2 l water, d3, all of it yesterday', '16: 8200 steps, 2000 ml, took Vitamin D3'],
  ['8200 steps, blorp yesterday', '17: 8200 steps | ? blorp yesterday'],
  ['8200 steps yesterday, blorp', '16: 8200 steps | ? blorp'],
  ['8200 steps yesterday, 9000 steps yesterday', '16: 8200 steps | ? 9000 steps yesterday'],
  ['yesterday 8200 steps, 9000 steps yesterday', '16: 8200 steps | ? 9000 steps yesterday'],
  ['yesterday 8200 steps and 3000 steps today', '16: 8200 steps | 17: 3000 steps'],
  ['walked 6 km and slept 7h', '17: slept 7h | ? walked 6 km'],
  ['slept 7h 8200 steps', '? slept 7h 8200 steps'],
  ['kal 8200 steps, aaj 3000 steps', '16: 8200 steps | 17: 3000 steps'],
  ['water 1L; slept 5h yesterday; 72 kg', '17: 1000 ml, 72 kg | 16: slept 5h'],
  ['+500 ml, +500 ml yesterday', '17: 1250 ml | 16: +'],
]
/** A line of Daily, read and taken apart as Enter does it. */
function dayLine(text: string) {
  const w = worldAt('21:30')
  const aside = wholeAside(text, today)
  const on = aside?.date ?? today
  const parts = readLine(aside?.rest ?? text, w.daily.knownOn(on))
  const { now, words } = apart(parts, (p) => !!w.daily.foodsOf(p)?.whole)
  return { aside, parts, words, days: w.daily.changesFor(now, on).days, water: w.daily.waterBy }
}
it('has forty of them', () => expect(DAYS.length).toBeGreaterThanOrEqual(40))
it.each(DAYS)('on its own day: %s', (line, is) => {
  const { days, words, water } = dayLine(line)
  const say = (date: string, c: { list: string; is: any }) => {
    if (is.endsWith('16: +') && date.endsWith('16')) return c.is.ml === (water.get(date)?.ml ?? 0) + 500 ? '+' : `${c.is.ml}`
    if (c.list === 'sleeps' && /\d+h\b/.test(is)) return `slept ${((Number(c.is.up.slice(0, 2)) * 60 + Number(c.is.up.slice(3)) - Number(c.is.bed.slice(0, 2)) * 60 - Number(c.is.bed.slice(3)) + 1440) % 1440) / 60}h`
    expect(problemWith[c.list as List](c.is)).toBeNull()
    expect(c.is.date).toBe(date)
    return SAY[c.list](c.is)
  }
  expect([...days.map((d) => `${d.date.slice(8)}: ${d.changes.filter((c) => c.list !== 'wall').map((c) => say(d.date, c as never)).join(', ')}`), ...(words ? [`? ${words}`] : [])].join(' | ')).toBe(is)
})
/** The little words around what is said, which mean nothing by themselves. */
const LITTLE = new Set('and then also plus i had ate drank took did khaya both all of it them on'.split(' '))
it('never loses a word of a line: what is saved and what stays is what was typed', () => {
  const words = (t: string) => t.toLowerCase().split(/[^\p{L}\p{N}.+]+/u).filter((x) => x && !LITTLE.has(x)).sort()
  const more = LINES.flatMap(([a], i) => [`${a} yesterday`, `yesterday ${a}`, `${a} and ${LINES[(i + 7) % LINES.length][0]}`, `${a}, ${LINES[(i + 11) % LINES.length][0]} yesterday`]).filter((l) => !l.includes('all supplements and') && !l.includes('and all supplements'))
  for (const line of [...LINES.map(([l]) => l), ...DAYS.map(([l]) => l), ...more, 'walked 6k and 8 and slept 7h yesterday', '8 and 9 and 2 l water', 'walked 6 km and 2 l water']) {
    const { aside, parts } = dayLine(line)
    const got = parts.flatMap((p, i) => (p.is === 'dose' && parts[i - 1]?.is === 'dose' && parts[i - 1].words === p.words && parts[i - 1].date === p.date ? [] : [p.words, ...(p.is === 'gym' ? p.more ?? [] : [])]))
    const said = [...new Set([aside?.said, ...parts.map((p) => p.said)].filter((x) => x !== undefined))]
    const typed = words(line)
    // A day that holds for several is said once.
    const days = new Set(said.flatMap(words))
    expect([line, words(got.join(' ')).filter((x) => !days.has(x))]).toEqual([line, typed.filter((x) => !days.has(x))])
  }
})
it('knows steps without the word', () => {
  const known = worldAt('21:30').daily.knownOn(today)
  const is = (t: string) => { const [p] = readLine(t, known); return p.is === 'steps' ? p.count : p.is }
  expect(['walked 9k', 'walked 6000', 'walked 6k', 'i walked 7.5k', 'walked about 6k', 'walked 8,200'].map(is)).toEqual([9000, 6000, 6000, 7500, 6000, 8200])
  expect(['walked 6 km', 'walked 6', 'walked 30 min'].map(is)).toEqual(['puzzle', 'puzzle', 'puzzle'])
  for (const t of ['walked 9k', 'walked 6000', 'walked 6k']) expect(readAll(t, worldAt('14:00'))[0]).toMatchObject({ key: 'log-line', by: ['daily'] })
})
it('goes to its own days from the line of any page, the Calendar too', () => {
  const w = worldAt('21:30')
  const best = elsewhere({ by: 'todos', text: 'water 1L, slept 5h yesterday', day: null, clear: () => {}, home: true }, w)!
  const { changes } = (best.look as { changes: { is: any }[] })
  expect(changes.map((c) => c.is.date)).toEqual([today, '2026-12-16'])
})
it('puts a space before what is typed behind words that are there', () => {
  expect([behind('', 'a'), behind('8200 steps', '7'), behind('8200 steps', '7', true), behind('8200 steps, ', '7', true), behind('8200 steps,', '7', true)]).toEqual(['a', '8200 steps 7', '8200 steps, 7', '8200 steps, 7', '8200 steps, 7'])
})
/** What a piece that isn't clear may have been, one click each. */
it.each([
  ['vitamn', 'Vitamin D3'], ['creatne', 'Creatine'], ['8200 stps', '8200 steps'], ['8200 setps', '8200 steps'], ['2.5 l watr', '2.5 l water'], ['72.4', '72.4 kg'], ['8200', '8200 steps'], ['1500', '1500 steps, 1500 ml'], ['500', '500 ml'], ['2.5', '2.5 l water'],
  ['legs 45', 'legs 45 min'], ['creatine 5 mg', 'Creatine'], ['blorp', null], ['veg puff', null], ['momos', null], ['steak', null],
])('%s may be %s', (text, may) => {
  const [p] = readLine(text, worldAt('21:30').daily.knownOn(today))
  expect(p.is === 'puzzle' && p.offer ? p.offer.map((o) => o.words).join(', ') : null).toBe(may)
})
it('asks which one when two on the list fit', () => {
  const known = worldAt('21:30').daily.knownOn(today)
  const [d] = known.supplements.filter((s) => s.name === 'Vitamin D3')
  const more = { ...known, supplements: [...known.supplements, { ...d, id: 'c', name: 'Vitamin C' }, { ...d, id: 'o', name: 'Omega-3 fish oil' }] }
  const one = (text: string) => { const [p] = readLine(text, more); return p.is === 'dose' ? p.of.name : p.is === 'puzzle' ? p.offer?.map((o) => o.name).join(' or ') ?? '?' : p.is }
  expect(['vitamin', 'vit c', 'd3', 'omega', 'omega 3', 'fish oil', 'fish', 'fish curry', 'vitamin b'].map(one)).toEqual(['Vitamin D3 or Vitamin C', 'Vitamin C', 'Vitamin D3', 'Omega-3 fish oil', 'Omega-3 fish oil', 'Omega-3 fish oil', 'meal', 'meal', 'Vitamin D3? or Vitamin C?'])
})
it('takes a number alone as the answer to what the page asks', () => {
  const known = worldAt('21:30').daily.knownOn(today)
  const is = (text: string, asks: string) => { const [p] = readLine(text, { ...known, asks }); return p.is === 'puzzle' ? p.why : p.is === 'weight' ? p.value : p.is === 'steps' ? p.count : p.is === 'water' ? p.ml : p.is }
  expect([is('72.9', 'weight'), is('8200', 'steps'), is('2.5', 'water'), is('750', 'water'), is('9k', 'steps')]).toEqual([72.9, 8200, 2500, 750, 9000])
  // Half typed, or another number than the one that is asked for.
  expect([is('72.', 'weight'), is('7', 'weight'), is('8200', 'weight'), is('72.9', 'steps')].every((x) => typeof x === 'string')).toBe(true)
})
it('never breaks on a line that is still being typed', () => {
  const known = worldAt('21:30').daily.knownOn(today)
  for (const [line] of LINES) for (let i = 1; i <= line.length; i++) for (const asks of ['weight', 'water', 'steps', undefined]) expect(readLine(line.slice(0, i), { ...known, asks }).length).toBeGreaterThanOrEqual(0)
})
