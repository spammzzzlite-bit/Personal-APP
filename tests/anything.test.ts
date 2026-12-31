/** The line for everything: finding, dates, and what a line can mean. The hooks are the real ones, on invented data, and what they would save is caught. */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays } from '../src/data/dates'
import { emptyLists, readSaved, problemWith, type List } from '../src/data/format'
import type { World } from '../src/anything/world'
import { seed } from './seed'

const caught = vi.hoisted(() => {
  Object.assign(globalThis, { window: { location: { hash: '' }, addEventListener() {}, matchMedia: () => ({ matches: true }) }, document: { querySelector: () => null } })
  return { store: null as never, saved: [] as [string, unknown][] }
})
vi.mock('../src/data/store', () => ({
  useStore: () => caught.store,
  save: (list: string, x: unknown) => caught.saved.push([list, x]),
  remove: (list: string, id: string) => caught.saved.push([list, id]),
  setChoice: () => undefined, backUp: async () => null, keepPicture: async () => '', pictureUrl: (n: string) => n,
  saveWorkout: () => undefined, removeWorkout: () => undefined, saveMeal: () => undefined, removeMeal: () => undefined, saveUsual: () => undefined, removeUsual: () => undefined,
}))

import { answerTo, cantAnswer } from '../src/anything/answers'
import { elsewhere, lineOn } from '../src/anything/belongs'
import { apart, find, indexOf, likeness, marksIn } from '../src/anything/match'
import { datesIn, dayAside } from '../src/anything/dated'
import { fold, thingsOf } from '../src/anything/things'
import { missingIn, readAll } from '../src/anything/readers'
import { atRest, knownFrom, rowsFor } from '../src/anything/rows'
import { likely } from '../src/anything/likely'
import { goTo } from '../src/anything/ways'
import { readLine as readDay } from '../src/daily/line'
import { atNight, readTodo } from '../src/todos/words'
import { shortcutsFor } from '../src/anything/shortcuts'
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
const saved = readSaved(JSON.parse(JSON.stringify(seed(today)))).health
const none = new Set<string>()

/** All hooks of the app, drawn once at an hour of the day. */
function worldAt(time: string, health: typeof saved = saved): World {
  vi.setSystemTime(new Date(`${today}T${time}:00`))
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
const said = (text: string, world: World) => readAll(text, world).map((r) => `${r.title} | ${r.detail}`)
/** Everything that would be saved is what the file takes. */
const saves = (text: string, world: World) => {
  caught.saved.length = 0
  const [r] = readAll(text, world)
  const words = r.does()
  for (const [list, x] of caught.saved) expect(problemWith[list as List](x)).toBeNull()
  return { words, lists: caught.saved.map(([list]) => list) }
}

beforeAll(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterAll(() => void vi.useRealTimers())
beforeEach(() => void (caught.saved.length = 0))

describe('one word and another', () => {
  it('counts what is wrong, also in the beginning of a word', () => {
    expect([apart('physcs', 'physics', 2), apart('hpysics', 'physics', 2), apart('databse', 'databases', 2), apart('xyz', 'physics', 1)]).toEqual([1, 1, 1, 2])
  })
  it('likes the same more than a beginning, and that more than a slip', () => {
    const of = (t: string) => likeness(t, 'physics')
    expect(of('physics')).toBe(1)
    expect(of('phys')).toBeGreaterThan(of('physcis'))
    expect(of('physcis')).toBeGreaterThan(of('phx'))
    expect(of('maths')).toBe(0)
  })
  it('never takes one number for another', () => expect([likeness('72', '73'), likeness('17', '117'), likeness('8200', '8300'), likeness('17', '178'), likeness('820', '8200'), likeness('72', '72.4')].map((x) => x > 0)).toEqual([false, false, false, false, true, true]))
  it('marks what was typed', () => {
    const cut = (text: string, typed: string) => marksIn(text, typed).map(([a, b]) => text.slice(a, b))
    expect(cut('Data Structures', 'struc')).toEqual(['Struc'])
    expect(cut('Data Structures', 'ds')).toEqual(['D', 'S'])
    expect(cut('Databases', 'dtb')).toEqual(['D', 't', 'b'])
    expect(cut('Dal rice', 'rice dal')).toEqual(['Dal', 'rice'])
    expect(cut('Physics', 'physcis')).toEqual(['Physics'])
  })
})

describe('days', () => {
  it.each([
    ['yesterday', '2026-12-16'], ['yest', '2026-12-16'], ['17 nov', '2026-11-17'], ['nov 17', '2026-11-17'], ['17th of november', '2026-11-17'], ['14 jan', '2027-01-14'], ['17 nov 2025', '2025-11-17'], ['3/12', '2026-12-03'],
    ['2026-11-17', '2026-11-17'], ['last friday', '2026-12-11'], ['last thu', '2026-12-10'], ['next monday', '2026-12-21'], ['3 days ago', '2026-12-14'], ['two weeks ago', '2026-12-03'], ['in 3 days', '2026-12-20'], ['the 5th', '2026-12-05'], ['29 feb', '2028-02-29'],
  ])('%s', (t, date) => (t === '29 feb' ? expect(datesIn(t, '2027-12-17')) : expect(datesIn(t, today))).toEqual([date]))
  it('a weekday is the next one and the last one', () => expect([datesIn('friday', today), datesIn('thursday', today)]).toEqual([['2026-12-18', '2026-12-11'], [today, '2026-12-10']]))
  it.each(['physics', '17', '31 feb', '99 nov', 'ma', 'dal rice', 'to', ''])('no day: %s', (t) => expect(datesIn(t, today)).toEqual([]))
  it('takes the day out of what happened', () => {
    expect(dayAside('yesterday 8200 steps', today)).toEqual({ date: '2026-12-16', rest: '8200 steps' })
    // Only the last of them is of that day, unless it stands in front or by itself.
    expect(dayAside('slept 1 to 9, 2 l water on 14 dec', today)).toBeNull()
    expect(dayAside('14 dec: slept 1 to 9, 2 l water', today)).toEqual({ date: '2026-12-14', rest: 'slept 1 to 9, 2 l water' })
    expect(dayAside('slept 1 to 9, 2 l water, all on 14 dec', today)).toEqual({ date: '2026-12-14', rest: 'slept 1 to 9, 2 l water' })
    expect(dayAside('push day last mon', today)).toEqual({ date: '2026-12-14', rest: 'push day' })
    expect(dayAside('8200 steps', today)).toBeNull()
    expect(dayAside('exam on 14 jan', today)).toBeNull()
  })
})

describe('finding', () => {
  const things = thingsOf(saved, today)
  const index = indexOf(things)
  const look = (t: string) => fold(find(index, t), today)
  it('has everything that is saved, each once', () => {
    expect(new Set(things.map((t) => t.key)).size).toBe(things.length)
    for (const list of ['todos', 'classes', 'meals', 'workouts', 'weights', 'wall', 'days', 'supplements', 'steps', 'sleeps', 'water', 'routines', 'breaks']) expect(things.some((t) => t.list === list)).toBe(true)
  })
  it('one row for a meal you had often, with the latest first', () => {
    const [first] = look('dal rice')
    expect(first.thing.title).toBe('Dal rice')
    expect(first.all.length).toBeGreaterThan(20)
    expect(first.thing.date).toBe(first.all[0].date)
  })
  it('by what is in it, by slips, by first letters', () => {
    expect(look('curd')[0].thing.title).toBe('Dal rice')
    expect(look('bench')[0].thing.title).toBe('Push day')
    expect(look('physcis exam')[0].thing.title).toBe('Physics exam')
    expect(look('ds')[0].thing.title).toBe('Data Structures')
    expect(look('hamstrings')[0].thing.title).toBe('Leg day')
  })
  it('by its day', () => expect(look('dal 17 november')[0].thing.date).toBe('2026-11-17'))
  it('what is next before what has been', () => expect(look('study physics')[0].thing.date! >= today).toBe(true))
  it('all words have to be there', () => expect(look('dal squat')).toEqual([]))
  it('is quick with thousands of things', () => {
    const many = Array.from({ length: 30 }, (_, i) => things.map((t) => ({ ...t, key: `${t.key}-${i}`, fold: `${t.fold}${i % 9}` }))).flat()
    expect(many.length).toBeGreaterThan(15_000)
    const big = indexOf(many)
    fold(find(big, 'warm'), today)
    const at = performance.now()
    for (const t of ['p', 'ph', 'phy', 'phys', 'physc', 'physcs', 'physcs e', 'physcs ex']) fold(find(big, t), today)
    // Eight letters, each far below a frame of 16 ms.
    expect((performance.now() - at) / 8).toBeLessThan(16)
  })
  it('a letter takes far less than a frame with 5,000 things, all of it: reading, finding and what is missing', () => {
    const lists = ['spends', 'meals', 'steps', 'sleeps', 'water', 'weights', 'workouts', 'doses', 'todos', 'leads', 'marks', 'topics'] as const
    const big = { ...saved, ...Object.fromEntries(lists.map((l) => [l, Array.from({ length: 12 }, (_, i) => saved[l].map((x) => ({ ...x, id: `${x.id}-${i}`, ...('date' in x && x.date ? { date: addDays(x.date, -41 * i) } : {}) }))).flat()])) } as typeof saved
    const world = worldAt('14:05', big)
    const known = knownFrom(thingsOf(big, today), world)
    expect(known.things.things.length).toBeGreaterThan(5000)
    const took: number[] = []
    for (const line of ['physics exam', 'chai 20, lunch 90', 'dinner 900 with raj', '8200 steps, chai 20, wrote to kite labs']) {
      for (let i = 1; i <= line.length; i++) {
        const at = performance.now()
        rowsFor(line.slice(0, i), known, world, none)
        missingIn(line.slice(0, i), world)
        took.push(performance.now() - at)
      }
    }
    expect(took.sort((a, b) => a - b)[took.length >> 1]).toBeLessThan(16)
  })
  it('has the lists of the new areas too, in the sign that is set', () => {
    for (const list of ['subjects', 'marks', 'topics', 'terms', 'spends', 'bills', 'leads', 'finds']) expect(things.some((t) => t.list === list)).toBe(true)
    expect(things.some((t) => t.kind === 'Person' && t.title === 'Raj')).toBe(true)
    const euros = thingsOf({ ...saved, settings: [{ id: 'currency', value: '€', changed: '' }] }, today)
    expect(euros.find((t) => t.list === 'bills')!.sub).toBe('€4,500 every month')
    expect(thingsOf(saved, today).find((t) => t.list === 'bills')!.sub).toBe('₹4,500 every month')
  })
})

describe('what a line can mean', () => {
  it('the whole day in one line', () => {
    const world = worldAt('14:05')
    expect(said('slept 1 to 9, 72.4 kg, 8200 steps', world)[0]).toBe('3 things for today | 8 h of sleep, 72.4 kg, 8,200 steps')
    expect(saves('slept 1 to 9, 72.4 kg, 8200 steps', world)).toEqual({ words: 'Logged 3 things.', lists: ['sleeps', 'weights', 'steps'] })
  })
  it('says what is there already', () => {
    const world = worldAt('14:05')
    expect(said('+500 ml', world)).toEqual(['1.25 l of water | today, 750 ml so far'])
    expect(saves('+500 ml', world).words).toBe('Logged. 1.25 l of water today.')
    expect(said('slept 1 to 9', world)[0]).toContain('instead of')
  })
  it('two readings of one word, the likelier first', () => {
    const [first, second] = said('creatine', worldAt('14:05'))
    expect(first).toBe('Creatine, 5 g | taken now')
    expect(second).toBe('To-do: Creatine | any time today')
  })
  it('a workout that was, and one that is still to come', () => {
    expect(said('push day 1h', worldAt('21:30'))[0]).toMatch(/^Push day \| 1 h, today around/)
    expect(said('push day 8pm', worldAt('14:05'))[0]).toBe('To-do: Push day | today at 8:00 PM')
    expect(said('push day tomorrow', worldAt('14:05'))[0]).toBe('To-do: Push day | tomorrow')
  })
  it('a meal it knows, and one it doesn’t', () => {
    const world = worldAt('14:05')
    expect(said('dal rice', world)[0]).toBe('Dal rice | 611 kcal, today at 2:05 PM')
    const open = readAll('paneer tikka', world).find((r) => r.key === 'to-food')!
    expect(open.does()).toBe('')
    expect(world.links.health).toHaveBeenCalledWith('food', today)
    expect(caught.saved).toEqual([])
  })
  it('to-dos, exams, daily tasks', () => {
    const world = worldAt('14:05')
    expect(said('pay rent 8pm', world)[0]).toBe('To-do: Pay rent | today at 8:00 PM')
    expect(said('study maths fri 4-6pm', world)[0]).toBe('To-do: Study maths | tomorrow, 4:00 PM to 6:00 PM')
    expect(said('physics exam 14 jan 9am', world)[0]).toBe('Exam: Physics exam | Thu, Jan 14, 2027 at 9:00 AM')
    expect(said('revise every day', world)[0]).toBe('Daily task: Revise | every day')
    expect(saves('revise every day', world)).toEqual({ words: 'Added: Revise, every day.', lists: ['routines'] })
    expect(saves('gym mon and wed 6pm', world).lists).toEqual(['todos', 'todos'])
  })
  it('at night it has rather happened', () => {
    const [first, second] = said('study maths 2h', worldAt('22:00'))
    expect(first).toMatch(/^Done: Study maths \| today around .*, 2 h$/)
    expect(second).toBe('To-do: Study maths | any time today, 2 h')
    expect(said('study maths 2h', worldAt('10:00'))[0]).toBe('To-do: Study maths | any time today, 2 h')
  })
  it('by day both, and what was never after now', () => {
    const [plan, did] = said('netflix 2h', worldAt('15:05'))
    expect(plan).toBe('To-do: Netflix | any time today, 2 h')
    expect(did).toMatch(/^Done: Netflix \| today around (?:[89]|1[0-2]|1):\d\d [AP]M, 2 h$/)
  })
  it('only one thing where it can be nothing else', () => {
    const world = worldAt('15:05')
    expect(said('bed 1:30 up 9:15', world)).toHaveLength(1)
    expect(said('meeting raj tomorrow 5', world)).toEqual(['To-do: Meeting raj | tomorrow at 5:00 PM'])
  })
  it('rough times and days that were', () => {
    const night = worldAt('22:35')
    expect(['study physics 2h evening', 'gym 12 dec', 'gym 1h evening', 'gaming 2h night'].map((t) => said(t, night)[0])).toEqual([
      'Done: Study physics | today around 6:00 PM, 2 h', 'Done: Gym | Sat, Dec 12', 'Done: Gym | today around 6:00 PM, 1 h', 'Done: Gaming | today around 8:30 PM, 2 h',
    ])
    expect(rowsFor('what did i do on 12 dec', knownFrom(thingsOf(night.gym.store, today), night), night, new Set())[0]).toMatchObject({ id: 'day', name: 'Day' })
  })
  it('a day of last year is no plan for next year', () => expect(readAll('dal 17 november', worldAt('15:05'))[0].sure).toBeLessThan(0.4))
  it('another day', () => {
    const world = worldAt('14:05')
    expect(said('yesterday 9100 steps', world)[0]).toMatch(/^9,100 steps \| yesterday, instead of /)
    expect(saves('yesterday 9100 steps', world).words).toBe('Logged 9,100 steps, yesterday.')
  })
  it('a number alone is offered as what it is likely to be', () => {
    const world = worldAt('14:05')
    expect(said('72', world)[0]).toMatch(/^72.0 kg \|/)
    expect(said('8200', world)[0]).toBe('8,200 steps | today')
    expect(said('500', world)[0]).toBe('1.25 l of water | today, 750 ml so far')
  })
  it('everything on your list at once', () => expect(said('took all', worldAt('14:05'))[0]).toBe('Creatine and Vitamin D3 | taken today'))
  it('how the day was, a line for the wall, a class', () => {
    const world = worldAt('22:00')
    expect(said('good day: the lab worked', world)[0]).toBe('A good day | how today was: “the lab worked”')
    expect(saves('good day: the lab worked', world).lists).toEqual(['days'])
    expect(said('“Do it anyway.”', world)[0]).toBe('“Do it anyway.” | a new line on your wall')
    expect(said('Biology mon wed 10-11:30 room 204', world)[0]).toMatch(/^Class: Biology \| Mon and Wed/)
  })
  it('says what is missing, and never guesses it', () => {
    const world = worldAt('14:05')
    expect(missingIn('slept 1', world)).toContain('And up when?')
    expect(missingIn('gym 1h', world)).toContain('What did you train?')
    expect(missingIn('physics', world)).toBeNull()
    expect(missingIn('call home', world)).toBeNull()
  })
  it('what can only partly be read goes on in Daily, with all of its words', () => {
    const world = worldAt('14:05')
    const [r] = readAll('8200 steps, zorbing', world)
    expect(r.title).toBe('Go on in Daily')
    expect(r.does()).toBe('')
    expect(caught.saved).toEqual([])
  })
})

/** A real line, the area its first reading is for, and how that begins. At five past two in the afternoon. */
const LINES: [line: string, area: string | null, title: string][] = [
  // Money
  ['chai 20', 'money', 'Chai, ₹20'], ['lunch 90', 'money', 'Lunch, ₹90'], ['kal chai 20', 'money', 'Chai, ₹20'], ['dinner 900 with raj', 'money', 'Dinner, ₹900'], ['auto 60 yesterday', 'money', 'Auto, ₹60'], ['raj gave back 450', 'money', 'From Raj, ₹450'], ['raj paid me back', 'money', 'From Raj, ₹535'],
  ['gave dev 200', 'money', 'To Dev, ₹200'], ['sent raj 500', 'money', 'To Raj, ₹500'], ['got 5000 from papa', 'money', 'From papa, ₹5,000'], ['stipend 12000', 'money', 'Stipend, ₹12,000'], ['wifi 450 every month on the 22nd', 'money', 'Bill: Wi-Fi, ₹450'], ['₹340 swiggy', 'money', 'Swiggy, ₹340'],
  ['notebook 60', 'money', 'Notebook, ₹60'], ['paid rent 4500', 'money', 'Rent, ₹4,500'], ['3 chai 20 each', 'money', 'Chai, ₹60'], ['chai 20, lunch 90, auto 60', 'money', '3 things for Money'], ['physics book 450', 'money', 'Physics book, ₹450'], ['coffee with dev 180', 'money', 'Coffee, ₹180'], ['dal rice 80', 'money', 'Dal rice, ₹80'],
  ['haircut 200', 'money', 'Haircut, ₹200'], ['500 petrol', 'money', 'Petrol, ₹500'], ['chai 20, raj', 'money', 'Go on in Money'],
  // What has a number and is no money
  ['pay rent 4500', 'money', 'To-do: Pay rent 4500'], ['pay rent 8pm', 'money', 'To-do: Pay rent'], ['read chapter 4', 'college', 'To-do: Read chapter 4'], ['meet raj friday 5', 'calendar', 'To-do: Meet raj'], ['call mom at 5', 'calendar', 'To-do: Call mom'], ['coffee with dev 5pm', 'calendar', 'To-do: Coffee with dev'], ['dinner 900 tomorrow with raj', 'health', 'To-do: Dinner 900'],
  ['2 eggs', 'health', 'Open in Food: 2 eggs'], ['1/2 cup milk', 'health', 'Open in Food: 1/2 cup milk'], ['project 3/4 done', 'college', 'To-do: Project 3/4 done'], ['call raj about the 500', 'calendar', 'To-do: Call raj'],
  // College
  ['physics midsem 34/50', 'college', 'Physics, Midsem: 34 of 50'], ['got 34/50 in physics midsem', 'college', 'Physics, Midsem: 34 of 50'], ['physics endsem 31', 'college', 'Physics, Endsem: 31 of 40'], ['maths endsem 58/80', 'college', 'Maths III, Endsem: 58 of 80'], ['physics quiz 1 8/10 5%', 'college', 'Physics, Quiz 1: 8 of 10'],
  ['physics quiz 8/10', 'college', 'Go on in College: Physics, Quiz'], ['databases endsem 40%', 'college', 'Databases, Endsem: not known yet'], ['physics a-', 'college', 'Physics: A- takes 69 %'], ['if physics endsem 30/40', 'college', 'If Physics, Endsem gives 30 of 40'], ['physics 5 credits', 'college', 'Physics, 5 credits'],
  ['physics topics: optics, waves', 'college', 'Physics, 2 topics: Optics, Waves'], ['sem 3 8.1 20 credits', 'college', 'Sem 3: 8.1'], ['add design 3 credits', 'college', 'New subject: Design'], ['physics a from 82', 'college', 'A begins at 82'], ['physics exam 14 jan 9am', 'college', 'Exam: Physics exam'], ['physics exam 3/4 at 9', 'college', 'Exam: Physics exam'],
  ['study physics 9pm', 'college', 'To-do: Study physics'], ['physics lab report due friday', 'college', 'Deadline: Physics lab report'],
  // Outreach
  ['wrote to kite labs', 'outreach', 'Kite Labs'], ['kite labs replied, wants a call friday 4pm', 'outreach', 'Kite Labs'], ['follow up fernway in 5 days', 'outreach', 'Fernway'], ['nova offer 9k a page', 'outreach', 'Nova Studio'], ['kite labs no', 'outreach', 'Kite Labs'], ['applied to blue finch', 'outreach', 'Blue Finch'],
  ['blue finch growth intern', 'outreach', 'Blue Finch'], ['kite labs 15k a month', 'outreach', 'Kite Labs'], ['talked with ana', 'outreach', 'Humble Robots'], ['emailed the samples to orbit tea', 'outreach', 'Orbit Tea'], ['kite labs: they moved offices', 'outreach', 'Kite Labs'],
  ['wrote to mom', 'calendar', 'Done: Wrote to mom'], ['texted raj', 'calendar', 'Done: Texted raj'], ['call kite labs', 'calendar', 'To-do: Call kite labs'],
  // Health and the Calendar, as before
  ['8200 steps', 'health', '8,200 steps'], ['dal rice', 'health', 'Dal rice'], ['push day 1h', 'health', 'Push day'], ['500', 'health', '1.25 l of water'], ['water 2l', 'health', '2 l of water'], ['good day', 'calendar', 'A good day'], ['dentist tomorrow 10', 'health', 'To-do: Dentist'], ['dinner with raj 3/4 at 8', 'health', 'To-do: Dinner with raj'],
  // Several at once
  ['8200 steps, chai 20', null, '2 things at once'], ['slept 1 to 9, 72.4 kg, chai 20, wrote to kite labs', null, '4 things at once'], ['yesterday 8200 steps, chai 20', null, '2 things at once'],
]
describe('one line over all areas', () => {
  it.each(LINES)('%s', (line, area, title) => {
    const [r] = readAll(line, worldAt('14:05'))
    expect([r.area, r.title.slice(0, title.length)]).toEqual([area, title])
  })
  it('what each of them saves is what the file takes, and says it', () => {
    for (const [line] of LINES) {
      const world = worldAt('14:05')
      const [r] = readAll(line, world)
      const { words, lists } = saves(line, world)
      if (['Open', 'Show'].includes(r.verb ?? '')) expect([words, lists]).toEqual(['', []])
      else expect([line, !!words, lists.length > 0]).toEqual([line, true, true])
    }
  })
  it('says all of it before it is saved', () => {
    const world = worldAt('14:05')
    expect(said('dinner 900 with raj', world)[0]).toBe('Dinner, ₹900 | food, today. Split evenly: your part ₹450, Raj owes you ₹450')
    expect(said('physics midsem 34/50', world)[0]).toBe('Physics, Midsem: 34 of 50 | counts 30 of 100. Instead of 31 of 50')
    expect(said('follow up fernway in 5 days', world)[0]).toBe('Fernway | Follow up, Tue, Dec 22. Instead of the follow-up on Mon, Dec 21')
    expect(said('8200 steps, chai 20, wrote to kite labs, pay rent friday 8pm', world)).toEqual(['4 things at once | 8,200 steps (today), Chai, ₹20 (food, today), Kite Labs (You wrote today), To-do: Pay rent (tomorrow at 8:00 PM)'])
    expect(said('yesterday 8200 steps, chai 20', world)[0]).toContain('Chai, ₹20 (food, yesterday)')
  })
  it('several things go back together, each with its own page', () => {
    const [r] = readAll('8200 steps, chai 20, wrote to kite labs', worldAt('14:05'))
    expect(r.by).toEqual(['daily', 'money', 'outreach'])
    expect(saves('8200 steps, chai 20, wrote to kite labs', worldAt('14:05')).lists).toEqual(['steps', 'spends', 'leads'])
  })
  it('nothing is saved by halves', () => {
    for (const line of ['chai 20, raj', '8200 steps, chai 20, zorbing', 'physics quiz 8/10']) {
      const { lists } = saves(line, worldAt('14:05'))
      expect(lists).toEqual([])
    }
  })
  it.each([['chem midsem 34/50', 'Which subject?'], ['raj 200', 'Which way did it go?'], ['wrote to', 'To whom?'], ['follow up fernway', 'When?'], ['spent 500', '500 for what?'], ['got 34/50 in physics', 'What was it?']])('%s lacks something', (line, why) => expect(missingIn(line, worldAt('14:05'))).toContain(why))
  it('eight in the evening is when you have dinner, unless you say the morning', () => {
    const world = worldAt('14:05')
    expect(said('dinner with raj 3/4 at 8', world)[0]).toBe('To-do: Dinner with raj | Sat, Apr 3, 2027 at 8:00 PM')
    expect(said('dinner tomorrow at 8', world)[0]).toBe('To-do: Dinner | tomorrow at 8:00 PM')
    expect(said('dinner prep tomorrow 8am', world)[0]).toContain('8:00 AM')
    expect(said('breakfast tomorrow at 8', world)[0]).toContain('8:00 AM')
  })
  it('the same line in the Calendar is the same hour', () => expect(atNight(readTodo('dinner with raj 3/4 at 8', today, 845), 'dinner with raj 3/4 at 8')).toMatchObject({ date: '2027-04-03', time: '20:00' }))
})

describe('opening', () => {
  const open = (list: string, world: World, name?: string) => goTo(thingsOf(world.gym.store, today).find((t) => t.list === list && (!name || t.title === name))!, world)
  it('each at its own place', () => {
    const world = worldAt('14:05')
    const spies = { look: vi.spyOn(world.outreach, 'look'), ask: vi.spyOn(world.patterns, 'open').mockReturnValue(undefined), box: vi.spyOn(world.money, 'setOpen').mockReturnValue(undefined), all: vi.spyOn(world.college, 'show').mockReturnValue(undefined) }
    spies.look.mockReturnValue(undefined)
    vi.spyOn(world.money, 'show').mockReturnValue(undefined)
    open('leads', world, 'Fernway'); expect(spies.look).toHaveBeenCalledWith('l-fern')
    open('topics', world, 'Lasers'); expect(world.links.subject).toHaveBeenCalledWith('Physics')
    open('spends', world, 'Shoes'); expect(world.links.money).toHaveBeenCalledWith('2026-11-11')
    open('bills', world, 'Wi-Fi'); expect(spies.box).toHaveBeenCalledWith({ is: 'bill', id: 'bill-wifi' })
    open('terms', world); expect(spies.all).toHaveBeenCalledWith('all')
    open('finds', world); expect(spies.ask).toHaveBeenCalledWith({ rules: [{ row: 'sleep', from: 450, to: null }], after: false })
  })
})

describe('the list', () => {
  const first = (text: string, world = worldAt('14:05')) => { const s = rowsFor(text, knownFrom(thingsOf(world.gym.store, today), world), world, none); return [s[0]?.id, s[0]?.rows[0].title] }
  it.each([
    ['food', 'go', 'Food'], ['mo', 'go', 'Money'], ['timetable', 'go', 'Timetable'], ['17 nov', 'day', 'Tuesday, November 17'], ['physics exam', 'college', 'Physics exam'], ['8200 steps', 'write', '8,200 steps'], ['pay rent 8pm', 'write', 'To-do: Pay rent'],
    ['keys', 'go', 'All keys'], ['back up', 'go', 'Back up now'], ['curd', 'health', 'Dal rice'], ['last friday', 'day', 'Friday, December 11'], ['tomorrow', 'day', 'Friday, December 18'], ['gym', 'go', 'Gym'], ['weight', 'health', '72.1 kg'], ['dal 17 november', 'health', 'Dal rice'], ['dal rice yesterday', 'health', 'Dal rice'], ['leg day 17 nov', 'health', 'Leg day'], ['call home', 'calendar', 'Call home'],
  ])('%s', (text, id, title) => { expect(first(text)).toEqual([id, title]) })
  it('every row has a name of its own', () => {
    const world = worldAt('21:00')
    const known = knownFrom(thingsOf(world.gym.store, today), world)
    for (const text of ['', 'p', 'physics', 'dal', 'water', '17 dec', 'push day', 'creatine', 'study physics 2h']) {
      const rows = (text ? rowsFor(text, known, world, none) : atRest(known, world)).flatMap((s) => s.rows.map((r) => r.key))
      expect(new Set(rows).size).toBe(rows.length)
      expect(rows.length).toBeGreaterThan(0)
    }
  })
  it('nonsense can still be written down', () => expect(first('zxqv wrpl')).toEqual(['write', 'To-do: Zxqv wrpl']))
})

describe('before anything is typed', () => {
  it('what is usual now and not there yet', () => {
    const keys = (w: World) => likely(w).map((r) => r.key)
    expect(keys(worldAt('14:05'))).toEqual(['took', 'water'])
    const bare = { ...saved, sleeps: saved.sleeps.filter((s) => s.date !== today), meals: saved.meals.filter((m) => m.date !== today) }
    expect(keys(worldAt('13:20', bare))).toEqual(['slept', 'meal', 'took', 'water'])
    // Nobody has slept until 9:10 at eight in the morning.
    expect(keys(worldAt('08:00', bare))).not.toContain('slept')
  })
  it('and what this day still holds: a class, a bill, who waits, one of each at most', () => {
    const rows = (w: World) => atRest(knownFrom(thingsOf(w.gym.store, today), w), w).find((s) => s.id === 'ahead')?.rows.map((r) => `${r.title} | ${r.detail}`.replace(/\u202f/g, ' ')) ?? []
    expect(rows(worldAt('13:35'))).toEqual(['Physics | class in 25 min, at 2:00 PM, Lab 2', 'Nova Studio | Answer their offer, planned for Monday, and 1 more'])
    const due = { ...saved, leads: [], bills: saved.bills.map((b) => (b.id === 'bill-wifi' ? { ...b, from: '2026-11-18', off: ['2026-11-18'] } : b)) }
    const world = worldAt('20:30', due)
    expect(rows(world)).toEqual(['Paid Wi-Fi, ₹450 | due tomorrow'])
    const exam = { ...due, todos: [...due.todos, { ...due.todos[0], id: 'zz', text: 'Maths quiz', date: '2026-12-18', time: '09:00', kind: 'study', done: null }] }
    expect(rows(worldAt('20:30', exam))[0]).toMatch(/^Maths quiz \| exam tomorrow (?:at|around) 9:00 AM/)
    // Never a wall of it.
    for (const at of ['08:00', '13:35', '21:00']) { const w = worldAt(at, exam); expect(atRest(knownFrom(thingsOf(w.gym.store, today), w), w).flatMap((s) => s.rows).length).toBeLessThanOrEqual(11) }
  })
  it('in the evening the day comes first', () => {
    const world = worldAt('21:00')
    expect(atRest(knownFrom(thingsOf(world.gym.store, today), world), world)[0].rows[0].title).toBe('What did you do today?')
  })
  it('an empty app offers lines to begin with, and nothing invented', () => {
    const world = worldAt('14:05', emptyLists())
    expect(likely(world)).toEqual([])
    const [s] = atRest(knownFrom([], world), world)
    expect(s.id).toBe('try')
    expect(s.rows[0].run()).toEqual({ write: 'slept 1 to 9, 8200 steps' })
  })
})

it('with a file that can’t be read nothing can be written down', () => {
  const world = worldAt('14:05')
  world.gym = { ...world.gym, store: { ...world.gym.store, problem: 'It is damaged.' } }
  const known = knownFrom([], world)
  expect(atRest(known, world).flatMap((s) => s.rows.map((r) => r.title))).toEqual(['Restore a backup', 'All keys'])
  expect(rowsFor('8200 steps', known, world, none).every((s) => s.id === 'go')).toBe(true)
})

it('the keys of every page are there', () => expect(shortcutsFor('').map((g) => g.name)).toEqual(['Everywhere', 'In this line', 'Home', 'Health', 'Gym', 'Food', 'Daily', 'Wall', 'Calendar', 'College', 'Money', 'Outreach', 'Patterns', 'Later']))
it('the keys can be looked through', () => expect(shortcutsFor('wall delete').map((g) => [g.name, g.keys.length])).toEqual([['Wall', 1]]))

describe('what belongs to another page', () => {
  /** Whose the words are, when they are written into the line of a page. */
  const from = (by: 'todos' | 'money' | 'daily' | 'food' | 'college' | 'outreach', text: string, at = '14:05') => {
    const w = worldAt(at)
    const is = { ...w, todos: { ...w.todos, ...(by === 'todos' ? { text } : {}) }, money: { ...w.money, words: by === 'money' ? text : '', parts: w.money.readFor(text).parts }, daily: { ...w.daily, text, parts: readDay(text, w.daily.knownOn(today)) }, food: { ...w.food, words: text }, college: { ...w.college, text }, outreach: { ...w.outreach, text } } as World
    const line = lineOn(by, is)
    const r = line && elsewhere(line, is)
    return r ? `${r.by.join('+')}: ${r.title}` : null
  }
  it.each([
    ['todos', 'chai 20', 'money: Chai, ₹20'], ['todos', 'slept 2 to 8', 'daily: 6 h of sleep'], ['todos', 'creatine', 'daily: Creatine, 5 g'], ['todos', '8200 steps', 'daily: 8,200 steps'], ['todos', 'physics midsem 34/50 30%', 'college: Physics, Midsem: 34 of 50'], ['todos', 'spent 80 on auto', 'money: Auto, ₹80'],
    ['daily', 'spent 80 on auto', 'money: Auto, ₹80'], ['daily', 'chai 20', 'money: Chai, ₹20'], ['daily', 'pay rent 8pm', 'todos: To-do: Pay rent'], ['daily', 'wrote to kite labs', 'outreach: Kite Labs'], ['daily', '8200 steps, auto 80', 'daily+money: 2 things at once'],
    ['money', '8200 steps', 'daily: 8,200 steps'], ['money', 'physics exam 14 jan 9am', 'todos: Exam: Physics exam'], ['food', 'spent 80 on auto', 'money: Auto, ₹80'], ['college', 'chai 20', 'money: Chai, ₹20'], ['outreach', 'auto 80', 'money: Auto, ₹80'],
  ] as const)('on %s: %s', (by, text, is) => expect(from(by, text)).toBe(is))
  it.each([
    ['todos', 'call kite labs friday 4pm'], ['todos', 'leg day 6pm'], ['todos', 'pay rent 4500'], ['todos', 'read chapter 4'], ['todos', 'dinner with raj 8pm'], ['todos', 'buy milk 2'], ['daily', 'dal rice'], ['daily', 'chicken roll'], ['daily', 'steps'], ['daily', '72.4 kg'],
    ['money', 'chai 20'], ['money', 'rent 6000 every month on the 5th'], ['food', 'chai 20'], ['food', 'dal rice'], ['college', 'physics quiz 8/10 5%'], ['college', 'chemistry 4 credits'], ['outreach', 'wrote to kite labs'],
  ] as const)('%s keeps: %s', (by, text) => expect(from(by, text)).toBeNull())
  it('says nothing about what is open, or a spot you clicked', () => {
    const w = worldAt('14:05')
    expect(lineOn('todos', { ...w, todos: { ...w.todos, text: 'chai 20', aim: { date: today, time: '15:00' } } } as World)).toBeNull()
    expect(lineOn('college', { ...w, college: { ...w.college, open: 'physics', text: 'chai 20' } } as World)).toBeNull()
  })
  it('on a day that is over it goes to that day', () => {
    const w = worldAt('14:05')
    expect(elsewhere({ by: 'todos', text: 'chai 20', day: '2026-12-15', clear: () => {} }, w)?.detail).toContain('Dec 15')
    expect(elsewhere({ by: 'todos', text: 'chai 20', day: '2026-12-19', clear: () => {} }, w)).toBeNull()
  })
})

describe('questions', () => {
  const w = () => worldAt('14:05')
  it('what is next, whom to write to and what was done are answered in place', () => {
    const t = (text: string) => answerTo(text, w())!.title.replace(/\u202f/g, ' ')
    for (const q of ['what next', 'whats next?', 'what is open', 'what should i do', 'what should i do now', 'what is left']) expect(t(q)).toBe('Pay hostel fees')
    for (const q of ['who is due', 'who do i write to', 'who should i email today']) expect(t(q)).toBe('Nova Studio: Answer their offer')
    expect([t('what did i do today'), t('what have i done yesterday')]).toEqual(['Today: Buy notebooks', 'Yesterday: Study Databases'])
    expect(answerTo('who do i write to', w())!.lines).toHaveLength(w().outreach.due.length - 1)
  })
  it.each([
    ['what do i need in physics', 'Physics: A takes 88 % of what is left'], ['need for a b in physics', 'Physics: B takes 51 % of what is left'], ['what do I need to pass economics?', 'Economics: D takes 30 of the 100 not said yet'], ['whats my sgpa', '9.00 so far this semester'],
    ['how much did i spend on food', '₹3,035 on food this month'], ['how much did i spend this week', '₹1,215 this week'], ['spent on swiggy last month', '₹1,400 on Swiggy in November'], ['spending vs last month', '₹11,329 so far, ₹145 more than by the 17th of November'], ['how much did i spend on rockets', 'Nothing in Money is called Rockets'],
    ['who owes me', 'Dev and Raj owe you ₹1,375'], ['how much does raj owe me', 'Raj owes you ₹535'], ['do i owe anyone', 'You owe nobody anything'],
    ['when did i last train legs', 'Leg day: 5 days ago'], ['when did i last bench', 'Bench: 3 days ago'], ['when did i last write to kite labs', 'Kite Labs: Thu, Dec 3'], ['last time i ate paneer', 'Paneer: yesterday'], ['when did i last eat sushi', 'Nothing about sushi is written down'],
    ['how did i sleep last night', '7 h 01 last night'], ['how did i sleep this week', 'Usually 7 h 19 a night in the last 7 days'], ['how much do i weigh', '72.1 kg, yesterday'],
    ['what is due', '7 things due in the next 30 days. First: Databases report due'], ['whats due tomorrow', 'Nothing is due tomorrow'], ['when is my physics exam', 'Physics exam: Sat, Dec 26, 9:30 AM to 12:30 PM'],
    ['free time tomorrow', 'Tomorrow: 8:00 AM to 10:00 AM, 11:00 AM to 12:15 PM, 1:15 PM to 5:00 PM and more'], ['best bench', 'Bench: 75 kg × 8'],
  ])('%s', (text, is) => expect(answerTo(text, w())?.title.replace(/\u202f/g, ' ')).toBe(is))
  it('says what it is based on', () => {
    expect(answerTo('how much did i spend on food', w())!.note).toBe('32 payments in Money, your own part of each')
    expect(answerTo('what do i need in physics', w())!.note).toBe('You have 32.1 of 100 for sure, and 55 are still open. Where the grades begin is a guess until you set it in College')
  })
  it.each(['spent 80 on auto', 'raj owes me 200', 'call mom', 'dinner with raj tomorrow 8pm', 'gym free weights', 'best of luck card for dev', 'sleep early', 'due diligence call friday', 'slept 1 to 9', 'free trial ends friday', 'what to buy for dev'])('is none: %s', (text) => expect([answerTo(text, w()), cantAnswer(text, w())]).toEqual([null, null]))
  it('one it doesn’t know is said, with three it does', () => {
    expect(cantAnswer('what is the meaning of life', w())).toBe('That question isn’t known here. Try “what do I need in Data Structures”, “how much did I spend on food this month” or “when did I last train legs”.')
    for (const t of cantAnswer('how do i cook rice', w())!.matchAll(/“(.+?)”/g)) expect(answerTo(t[1], w())).not.toBeNull()
  })
  it('an empty app says what is missing', () => {
    const empty = worldAt('14:05', emptyLists())
    for (const t of ['what do i need in physics', 'how much did i spend on food', 'who owes me', 'how did i sleep this week', 'what is due', 'best lift', 'free time tomorrow', 'when did i last go to the gym']) expect(answerTo(t, empty), t).not.toBeNull()
  })
  it('stands first in the list, and nothing is offered to write down', () => {
    const world = w()
    const all = rowsFor('how much did i spend on food', knownFrom(thingsOf(saved, today), world), world, none)
    expect([all[0].id, all[0].rows[0].verb, all.some((s) => s.id === 'write')]).toEqual(['answer', 'Open Money', false])
  })
})

describe('a number is not always money', () => {
  it.each([['31 feb exam', 'February has no 31st.'], ['feb 30 chai 20', 'February has no 30th.'], ['-50 chai', 'Did 50 come back to you? Then write refund 50 chai. If you paid it, leave the minus out.']])('%s is said', (text, why) => {
    expect([readAll(text, worldAt('14:05')).filter((r) => r.by[0] === 'money'), missingIn(text, worldAt('14:05'))]).toEqual([[], why])
  })
  it('an exam word beats money, and its fee is money', () => {
    expect(readAll('physics exam 14', worldAt('14:05')).some((r) => r.by[0] === 'money')).toBe(false)
    expect(readAll('exam fee 500', worldAt('14:05'))[0].title).toBe('Exam fee, ₹500')
  })
  it('a bill by its name alone', () => expect(readAll('paid wifi', worldAt('14:05'))[0].title).toBe('Wi-Fi, ₹450'))
})

it('undo and backup mean just that', () => {
  const world = worldAt('14:05')
  const first = (t: string) => rowsFor(t, knownFrom(thingsOf(saved, today), world), world, none)[0].rows.map((r) => r.title)
  expect([first('undo')[0], first('redo')[0], first('backup').slice(0, 2)]).toEqual(['Undo', 'Redo', ['Back up now', 'Restore a backup']])
})
