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

import { apart, find, indexOf, likeness, marksIn } from '../src/anything/match'
import { datesIn, dayAside } from '../src/anything/dated'
import { fold, thingsOf } from '../src/anything/things'
import { missingIn, readAll } from '../src/anything/readers'
import { atRest, knownFrom, rowsFor } from '../src/anything/rows'
import { likely } from '../src/anything/likely'
import { shortcutsFor } from '../src/anything/shortcuts'
import { useCalendar } from '../src/calendar/useCalendar'
import { useCollege } from '../src/college/useCollege'
import { useHabits } from '../src/daily/useHabits'
import { useFood } from '../src/food/useFood'
import { useGym } from '../src/health/useGym'
import { useMoney } from '../src/money/useMoney'
import { useOutreach } from '../src/outreach/useOutreach'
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
      today, hour, gym: useGym(), food: useFood(), daily: useHabits(), wall: useWall(), todos, calendar: useCalendar(todos, hour, false), college: useCollege(), money: useMoney(), outreach: useOutreach(), patterns: usePatterns(),
      links: { go: vi.fn(), day: vi.fn(), health: vi.fn(), money: vi.fn(), subject: vi.fn() }, openBackups: vi.fn(),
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
    expect(dayAside('slept 1 to 9, 2 l water on 14 dec', today)).toEqual({ date: '2026-12-14', rest: 'slept 1 to 9, 2 l water' })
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
  it('a letter takes less than a frame with 5,000 things, all of it: reading, finding and what is missing', () => {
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
    expect(took.sort((a, b) => a - b)[Math.floor(took.length * 0.9)]).toBeLessThan(16)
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

it('the keys can be looked through', () => expect(shortcutsFor('wall delete').map((g) => [g.name, g.keys.length])).toEqual([['Wall', 1]]))
