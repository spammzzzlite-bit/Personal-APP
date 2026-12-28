/**
 * What the app worked out before the round of December 2026, kept as it was. The snapshots in `__snapshots__` were taken
 * from the code of that day. If one changes, either something broke, or it was a mistake that was put right:
 * then say so in PROGRESS.md before updating it.
 */
import { describe, expect, it } from 'vitest'
import { seed } from './seed'
import { emptyLists, readSaved, problemWith, lists } from '../src/data/format'
import { derive, keptBy, clock } from '../src/data/derive'
import { describe as about, headline } from '../src/data/copy'
import { addDays, dayText } from '../src/data/dates'
import { readLesson, readTodo, kindOf, guessRole } from '../src/todos/words'
import { readLine } from '../src/daily/line'
import { readNight, usualOf, nightOf, steadyText, offered } from '../src/daily/sleep'
import { historyOf, readLift, setText, strengthOf } from '../src/health/lifts'
import { nameFor, parseDuration, quickPicks, timesIn, tones, trained } from '../src/health/workouts'
import { notesFor } from '../src/health/notes'
import { kcalText, sumText } from '../src/food/meals'
import { splitOf } from '../src/food/energy'
import { offersFor } from '../src/food/slots'
import { spotsOf, trendAt, trendNow, targetOn } from '../src/weight/trend'
import { journey, readSteps } from '../src/steps/walks'
import { readSupplement } from '../src/supplements/kinds'
import { examsOf, lastWeek, makeDays, usualMinutes, weekOf } from '../src/calendar/days'
import { dayLine, didLine, examNote, weekLine } from '../src/calendar/say'
import { pieceOn } from '../src/wall/pieces'

const today = '2026-12-17'
const saved = readSaved(JSON.parse(JSON.stringify(seed(today)))).health
const store = { ...emptyLists(), ...saved, ready: true, backups: [], file: '', problem: null, waiting: 0, refused: null }

describe('words', () => {
  const typed = [
    'Pay rent 8pm', 'Dentist tomorrow at 10', 'Pack bag', 'Study maths fri 4-6pm', 'Physics exam 14 jan 9am', 'Lab report due 6 jan', 'Revise 20 cards every day',
    'tonight at 1 call home', 'fri 1am gaming', 'gym wed and fri 6pm', 'dinner with raj 3/4 at 8', 'read chapter 4 in the evening', 'meeting next monday 11:30 for 45 min', 'backchodi 2 h yesterday', 'exam', '',
  ]
  it.each(typed)('to-do: %s', (t) => expect({ read: readTodo(t, today, 14 * 60 + 20), kind: kindOf(t), role: guessRole(t) }).toMatchSnapshot())
  it.each(['Physics mon wed 10-11:30 room 204', 'Winter break 24 dec to 2 jan', 'Maths III tue thu 9am 1h', 'nonsense'])('class: %s', (t) => expect(readLesson(t, today)).toMatchSnapshot())
  it.each(['bench 70x8', 'squat 100 kg 5', 'pull ups x12', 'row 50', 'bench', '70x8', 'deadlift 225lb x 3'])('lift: %s', (t) => expect(readLift(t, 'kg')).toMatchSnapshot())
  it.each(['1h', '90', '1:30', '1 h 15', '45 min', 'x'])('length: %s', (t) => expect(parseDuration(t)).toMatchSnapshot())
  it.each(['1 to 9', '11pm-7am', 'slept 1:30 to 9:15', '8 h', 'late'])('night: %s', (t) => expect(readNight(t, { usual: null, latest: 30 * 60 })).toMatchSnapshot())
  it.each(['8200', '8.2k', '+1500', '12,000 steps', 'many'])('steps: %s', (t) => expect(readSteps(t, 3000)).toMatchSnapshot())
  it.each(['creatine 5g', 'vitamin d3 1 capsule', 'fish oil', ''])('supplement: %s', (t) => expect(readSupplement(t)).toMatchSnapshot())
})

describe('one line', () => {
  const known = { usuals: saved.usuals, meals: saved.meals, supplements: saved.supplements, workouts: saved.workouts, unit: 'kg' as const, usual: null, latest: 30 * 60, has: { steps: 3000, water: 500 } }
  it.each(['slept 1 to 9, 72.4 kg, 8200 steps, 2 l water, creatine, push day 1h, dal rice', '+1500 steps', 'blah blah', '500 ml', 'leg day 75 min and oats'])('%s', (t) => {
    // Things made on the spot have a new id each time.
    expect(JSON.parse(JSON.stringify(readLine(t, known), (k, v) => (k === 'key' ? undefined : v)))).toMatchSnapshot()
  })
})

describe('health', () => {
  it('muscles', () => expect({ tones: tones(trained(saved.workouts, today)), times: timesIn(saved.workouts, today), picks: quickPicks(saved.workouts, today), names: [['chest', 'triceps'], ['quads', 'calves', 'glutes', 'hamstrings']].map((m) => nameFor(m as never)) }).toMatchSnapshot())
  it('lifts', () => expect(historyOf(saved.workouts, today).map((h) => JSON.parse(JSON.stringify(h)))).toMatchSnapshot())
  it('a set in words', () => expect([{ name: 'x', weight: 70, unit: 'kg', reps: 8 }, { name: 'x', weight: null, unit: 'kg', reps: 12 }].map((l) => [setText(l as never), strengthOf(l as never)])).toMatchSnapshot())
  it('sleep', () => {
    const usual = usualOf(saved.sleeps.map(nightOf))
    expect({ usual, words: steadyText(usual), offered: offered(usual, 14 * 60) }).toMatchSnapshot()
  })
  it('weight', () => {
    const spots = spotsOf(saved.weights, 'kg')
    expect({ spots: spots.length, now: trendNow(spots), at: [0, 7, 14, 21].map((d) => trendAt(spots, spots.at(-1)!.day - d)) }).toMatchSnapshot()
  })
  it('steps', () => expect(journey(saved.steps)).toMatchSnapshot())
  it('targets', () => expect([targetOn(saved.targets, 'protein', today)?.value, targetOn(saved.targets, 'water', '2026-01-01')]).toMatchSnapshot())
  it('notes', () => expect(notesFor(saved, today)).toMatchSnapshot())
  it('the piece of the day', () => expect(pieceOn(saved.wall, today)?.id).toMatchSnapshot())
})

describe('food', () => {
  it('sums', () => expect(saved.usuals.map((u) => [u.name, kcalText(u.foods), sumText(u.foods), splitOf(u.foods)])).toMatchSnapshot())
  it('what is offered', () => expect(offersFor(saved.usuals, saved.meals, today)).toMatchSnapshot())
})

describe('calendar', () => {
  const days = makeDays(store as never, today, 14.33)
  const exams = examsOf(store as never, today, 14.33)
  it.each([-7, -1, 0, 1, 9])('a day, %i from today', (off) => {
    const { slots, blocks, tasks, exams, gaps, holiday } = days.on(addDays(today, off))
    expect({
      slots: slots.map((s) => [s.lesson.name, s.from, s.to, s.off]), blocks: blocks.map((b) => [b.id, b.title, b.area, b.plan, b.did]), tasks: tasks.map((t) => [t.id, t.text, !!t.done]), exams: exams.map((e) => e.id), gaps, holiday,
    }).toMatchSnapshot()
  })
  it('exams', () => expect(exams.map((e) => ({ id: e.todo.id, role: e.role, days: e.days, over: e.over, sessions: e.sessions.map((s) => s.id), done: e.done, next: e.next?.id, note: examNote(e) }))).toMatchSnapshot())
  it('the same as last week', () => expect(lastWeek(days, today, today, 860)).toMatchSnapshot())
  it('what it says', () => expect({ day: dayLine(days.on(today), days.on(addDays(today, 1)), 14.33), did: didLine(days.on(today), 21), week: weekLine(weekOf(today).map((d) => days.on(d)), exams, today), usual: [usualMinutes(store as never, 'gym'), usualMinutes(store as never, 'study')] }).toMatchSnapshot())
})

describe('main page', () => {
  it.each([9, 14.33, 21.5])('at %f', (hour) => {
    const d = derive(hour, saved, today)
    expect({
      title: headline('home', d), focus: d.focus?.id, then: d.then?.id, tomorrow: d.tomorrow?.id, done: [d.doneToday, d.plannedToday],
      today: d.today.map((x) => [x.id, x.title, x.state, x.plan, x.did, x.loose, about(x)]),
    }).toMatchSnapshot()
  })
  it('a gym to-do ticks itself', () => expect([...keptBy(saved.todos, saved.workouts)]).toMatchSnapshot())
  it('hours and dates', () => expect([clock(14.5), clock(25.5, true), dayText('2026-12-22', today), dayText('2025-01-02', today)]).toMatchSnapshot())
})

describe('the file', () => {
  it('reads what it wrote', () => expect(readSaved(JSON.parse(JSON.stringify({ app: 'personal-app', version: 1, health: saved }))).health).toEqual(saved))
  it('opens a file from before the newer lists', () => {
    const old = readSaved({ app: 'personal-app', version: 1, health: { workouts: saved.workouts, somethingNew: [1] } })
    expect(old.health.workouts).toEqual(saved.workouts)
    expect((old.health as never as { somethingNew: number[] }).somethingNew).toEqual([1])
    for (const list of lists) expect(Array.isArray(old.health[list])).toBe(true)
  })
  it('refuses what is not valid', () => {
    expect(() => readSaved({ app: 'other' })).toThrowErrorMatchingSnapshot()
    expect(problemWith.workouts({ id: 'a', date: '2026-02-30' })).toMatchSnapshot()
    expect(() => readSaved({ app: 'personal-app', version: 1, health: { workouts: [saved.workouts[0], saved.workouts[0]] } })).toThrowErrorMatchingSnapshot()
  })
})
