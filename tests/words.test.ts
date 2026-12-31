import { describe, expect, it } from 'vitest'
import { alike, makeDays } from '../src/calendar/days'
import { layDay } from '../src/calendar/lay'
import { layLine } from '../src/calendar/line'
import { emptyLists, readSaved } from '../src/data/format'
import { draftOf } from '../src/todos/when'
import { readLesson, readTodo } from '../src/todos/words'
import { datesIn, dayAside } from '../src/words/when'
import { seed } from './seed'

const today = '2026-12-17' // a Thursday
const night = 22 * 60 + 35

describe('the same subject', () => {
  it.each([['math', 'maths'], ['chem', 'chemistry'], ['physics', 'physics'], ['structure', 'structures'], ['econ', 'economics'], ['thermo', 'thermodynamics']])('%s and %s', (a, b) => expect([alike(a, b), alike(b, a)]).toEqual([true, true]))
  it.each([['data', 'databases'], ['data', 'database'], ['soft', 'software'], ['bio', 'biology'], ['maths', 'physics']])('not %s and %s', (a, b) => expect([alike(a, b), alike(b, a)]).toEqual([false, false]))
})

/** "Study physics, 2026-12-17 ~19:00 120 done" */
function said(typed: string, now: number, done: boolean): string {
  const read = readTodo(typed, today, now, { date: today, done })
  if (!read) return 'nothing'
  const d = draftOf(read, today, now, { done })
  return `${d.text}, ${[d.date.replace('2026-', ''), d.time && `${d.rough ? '~' : ''}${d.time}`, d.minutes, d.past && 'done'].filter(Boolean).join(' ')}`
}
describe('written down at night, under I did', () => {
  it.each([
    ['study physics 2h evening', 'Study physics, 12-17 ~19:00 120 done'], ['gym 1h evening', 'Gym, 12-17 ~19:00 60 done'], ['study physics afternoon', 'Study physics, 12-17 ~14:00 done'], ['gaming 1h30 night', 'Gaming, 12-17 ~21:00 90 done'],
    ['study physics evening 2 hours', 'Study physics, 12-17 ~19:00 120 done'], ['physics 90 min in the morning', 'Physics, 12-17 ~09:00 90 done'], ['evening: gaming', 'Gaming, 12-17 ~19:00 done'], ['morning gym 1h', 'Gym, 12-17 ~09:00 60 done'],
    ['2h study physics', 'Study physics, 12-17 120 done'], ['study 2h physics', 'Study physics, 12-17 120 done'], ['study physics half an hour', 'Study physics, 12-17 30 done'], ['study two and a half hours morning', 'Study, 12-17 ~09:00 150 done'], ['study 1:30 h', 'Study, 12-17 90 done'],
    ['gaming around 9 for 1h', 'Gaming, 12-17 ~21:00 60 done'], ['gym 6ish', 'Gym, 12-17 ~18:00 done'], ['study physics 2h from 4', 'Study physics, 12-17 16:00 120 done'], ['study 8 to 10', 'Study, 12-17 20:00 120 done'], ['study 9-11', 'Study, 12-17 09:00 120 done'],
    ['badminton 6 to 7 evening', 'Badminton, 12-17 18:00 60 done'], ['gym 6 evening', 'Gym, 12-17 18:00 done'], ['breakfast at 9', 'Breakfast, 12-17 09:00 done'],
    ['movie night', 'Movie night, 12-17 ~21:00 done'], ['movie night 8pm', 'Movie night, 12-17 20:00 done'], ['evening walk', 'Evening walk, 12-17 ~19:00 done'], ['study all night', 'Study all night, 12-17 done'], ['good night call', 'Good night call, 12-17 done'],
    ['watch 2 hours of video', 'Watch 2 hours of video, 12-17 done'], ['call about 5 people', 'Call about 5 people, 12-17 done'],
  ])('%s', (t, is) => expect(said(t, night, true)).toBe(is))
})
describe('days that were', () => {
  it.each([
    ['gym 12 dec', 'Gym, 12-12 done'], ['gym last saturday', 'Gym, 12-12 done'], ['gym 5 days ago', 'Gym, 12-12 done'], ['gym a week ago', 'Gym, 12-10 done'], ['gym on the 12th', 'Gym, 12-12 done'], ['gym the day before yesterday 6pm', 'Gym, 12-15 18:00 done'],
    ['study yesterday evening 2h', 'Study, 12-16 ~19:00 120 done'], ['reels last night at 1', 'Reels, 12-16 25:00 done'], ['gym 30 nov', 'Gym, 11-30 done'],
  ])('%s', (t, is) => expect([said(t, night, true), said(t, 14 * 60, false)]).toEqual([is, is]))
  it.each([['physics exam 14 jan', 'Physics exam, 2027-01-14'], ['dentist 3 mar', 'Dentist, 2027-03-03'], ['pay rent by the 5th', 'Pay rent, 2027-01-05'], ['gym friday', 'Gym, 12-18'], ['gym in 3 days', 'Gym, 12-20']])('%s is still to come', (t, is) => expect([said(t, night, true), said(t, 14 * 60, false)]).toEqual([is, is]))
  it.each([['what did i do on 12 dec', '2026-12-12'], ['12 dec', '2026-12-12'], ['12.12.2026', '2026-12-12'], ['5 days ago', '2026-12-12'], ['last sat', '2026-12-12'], ['the 5th', '2026-12-05'], ['17 no', '2026-11-17'], ['how was yesterday?', '2026-12-16'], ['3 jan', '2027-01-03']])('looked for: %s', (t, is) => expect(datesIn(t, today)).toEqual([is]))
  it('beside something', () => expect([dayAside('gym 12 dec', today), dayAside('2 weeks ago 8200 steps', today), dayAside('dal rice', today)]).toEqual([{ date: '2026-12-12', rest: 'gym' }, { date: '2026-12-03', rest: '8200 steps' }, null]))
  it('a break that has begun', () => expect(readLesson('winter break 10 dec to 2 jan', today)).toMatchObject({ from: '2026-12-10', until: '2027-01-02' }))
})
describe('a plan for a part of the day', () => {
  it.each([
    [14 * 60, 'study physics 2h evening', 'Study physics, 12-17 ~19:00 120'], [14 * 60, 'call home tonight', 'Call home, 12-17 ~21:00'], [14 * 60, 'gym tomorrow morning 1h', 'Gym, 12-18 ~09:00 60'], [14 * 60, 'party tonight at 1', 'Party, 12-17 25:00'], [14 * 60, 'study from 4 to 6 evening', 'Study, 12-17 16:00 120'],
    [14 * 60, 'buy 2 l milk', 'Buy 2 l milk, 12-17'], [14 * 60, 'night shift', 'Night shift, 12-17 ~21:00'], [night, 'gym evening', 'Gym, 12-18 ~19:00'], [night, 'study 2h morning', 'Study, 12-18 ~09:00 120'],
    // Late at night, with its length, it is what happened, also where nobody asked.
    [night, 'study physics 2h evening', 'Study physics, 12-17 ~19:00 120 done'],
  ])('%i: %s', (now, t, is) => expect(said(t, now, false)).toBe(is))
})

describe('a line lies along the day', () => {
  const store = { ...emptyLists(), ...readSaved(JSON.parse(JSON.stringify(seed(today)))).health } as never
  const none = emptyLists() as never
  const lay = (t: string, { now = night, done = true, date = today, of = none, slid = new Map<string, number>() } = {}) => {
    const l = layDay(t, { today, now, date, done, start: null }, of, makeDays(of, today, now / 60), slid)
    return l && l.strokes.map((s) => `${s.text} ${s.date === today ? '' : `${s.date.slice(5)} `}${s.rough ? '~' : ''}${s.time} ${s.minutes}${s.past ? '' : ' plan'}`)
  }
  it('one behind the other', () => expect(lay('study physics 2h evening, gaming 1h, then gym 45 min')).toEqual(['Study physics ~18:00 120', 'Gaming ~20:00 60', 'Gym ~21:00 45']))
  it('what has an hour stands there', () => expect(lay('study 4 to 6, gym, gaming 1h at 9')).toEqual(['Study 16:00 120', 'Gym ~18:00 60', 'Gaming 21:00 60']))
  it('it is over by now', () => expect(lay('study 2h evening, gaming 3h, reels 1h')).toEqual(['Study ~16:35 120', 'Gaming ~18:35 180', 'Reels ~21:35 60']))
  it('around what is there', () => expect(lay('gym morning 1h, study 2h then reels 30 min', { of: store })).toEqual(['Gym ~09:30 60', 'Study ~17:00 120', 'Reels ~19:00 30']))
  it('on another day', () => {
    expect(lay('yesterday: study 2h, gaming 1h')).toEqual(['Study 12-16 ~18:00 120', 'Gaming 12-16 ~20:00 60'])
    expect(lay('gym 7am 1h, study 2h, lunch with raj 1pm', { done: false, date: '2026-12-18', now: 500 })).toEqual(['Gym 12-18 07:00 60 plan', 'Study 12-18 ~08:00 120 plan', 'Lunch with raj 12-18 13:00 30 plan'])
  })
  it('pulled, and what follows comes along', () => expect(lay('study physics 2h evening, gaming 1h, gym 45 min', { slid: new Map([['study physics 2h evening 1', 15]]) })).toEqual(['Study physics 15:00 120', 'Gaming ~17:00 60', 'Gym ~18:00 45']))
  it('a night stays in the line', () => expect(layDay('slept 1 to 9, study 2h, gym 1h', { today, now: night, date: today, done: true, start: null }, none, makeDays(none, today, 22.5))).toMatchObject({ left: ['slept 1 to 9'], strokes: [{ text: 'Study' }, { text: 'Gym' }] }))
  it('what has no hour goes to Any time', () => {
    const both = (t: string, done = false) => { const l = layDay(t, { today, now: night, date: done ? today : '2026-12-18', done, start: null }, none, makeDays(none, today, 22.5)); return l && [l.strokes.map((s) => `${s.text} ${s.time} ${s.minutes}`), l.loose.map((x) => `${x.text}${x.past ? ' done' : ''} ${x.date.slice(8)}`)] }
    expect(both('call kite labs 11am, study physics 2h evening, groceries')).toEqual([['Call kite labs 11:00 30', 'Study physics 18:00 120'], ['Groceries 18']])
    expect(both('meet raj, study 2h')).toEqual([['Study 18:00 120'], ['Meet raj 18']])
    expect(both('gym 7am 1h, laptop charger, study 2h')).toEqual([['Gym 07:00 60', 'Study 08:00 120'], ['Laptop charger 18']])
    expect(both('groceries, study 2h evening', true)).toEqual([['Study 18:00 120'], ['Groceries done 17']])
  })
  it('an exam stays an exam, beside what lies on this day', () => expect(layDay('physics exam 14 jan 9am, study 2h', { today, now: night, date: today, done: true, start: null }, none, makeDays(none, today, 22.5))).toMatchObject({ strokes: [{ text: 'Study', date: today }], kept: [{ text: 'Physics exam', date: '2027-01-14', time: '09:00', role: 'exam' }] }))
  it.each(['buy milk, eggs, bread', 'call mom, dad 5pm', 'study 1 h', 'raj, study 2h', 'eggs, milk 5pm'])('one thing: %s', (t) => expect(lay(t)).toBeNull())
})

describe('a day belongs to its own part of a line', () => {
  const none = emptyLists() as never
  const lay = (t: string, now: number) => {
    const l = layLine(t, { today, now, evening: now >= 1200 }, none, makeDays(none, today, now / 60))
    const on = (d: string) => (d === today ? '' : ` ${d.slice(5)}`)
    return l && [...l.strokes.map((s) => `${s.text}${on(s.date)} ${s.rough ? '~' : ''}${s.time}${s.past ? ' done' : ''}`), ...l.loose.map((s) => `${s.text}${on(s.date)}${s.past ? ' done' : ''}`), ...l.kept.map((s) => `${s.text}${on(s.date)}${s.time ? ` ${s.time}` : ''}`)].join(' | ')
  }
  // Said first, or as "both" or "all", it is for all of them. null is one thing.
  it.each<[string, string | null]>([
    ['pay rent, call mom 8pm, physics report friday', 'Call mom 20:00 | Pay rent | Physics report 12-18'],
    ['laundry, dentist saturday 11am', 'Dentist 12-19 11:00 | Laundry'],
    ['call mom 8pm, dentist sat', 'Call mom 20:00 | Dentist 12-19'],
    ['friday: laundry, dentist 11am', 'Dentist 12-18 11:00 | Laundry 12-18'],
    ['tomorrow gym 6pm, call mom', 'Gym 12-18 18:00 | Call mom 12-18'],
    ['friday laundry, call mom 8pm', 'Call mom 12-18 20:00 | Laundry 12-18'],
    ['laundry, groceries, both friday', 'Laundry 12-18 | Groceries 12-18'],
    ['pay rent, laundry, all friday', 'Pay rent 12-18 | Laundry 12-18'],
    ['call mom, pay rent, all of it tomorrow', 'Call mom 12-18 | Pay rent 12-18'],
    ['gym 6pm, laundry, dentist, all on saturday', 'Gym 12-19 18:00 | Laundry 12-19 | Dentist 12-19'],
    ['gym tomorrow 6pm, call mom', 'Gym 12-18 18:00 | Call mom'],
    ['gym 6pm tomorrow, call mom 8pm', 'Gym 12-18 18:00 | Call mom 20:00'],
    ['pay rent, gym 7pm, study dbms tomorrow 2h', 'Gym 19:00 | Study dbms 12-18 ~18:00 | Pay rent'],
    ['buy milk, eggs saturday', null],
    ['call mom, dad 5pm', null],
    ['call mom, dad saturday', null],
    ['dentist sat 11am, haircut sun', 'Dentist 12-19 11:00 | Haircut 12-20'],
    ['recharge phone, exam form monday, gym 6pm', 'Gym 18:00 | Recharge phone | Exam form 12-21'],
    ['submit report friday, call raj 5pm', 'Call raj 17:00 | Submit report 12-18'],
    ['physics exam 14 jan, study 2h', 'Study ~18:00 | Physics exam 01-14'],
    ['laundry tomorrow, gym 7pm', 'Gym 19:00 | Laundry 12-18'],
    ['laundry tomorrow, gym', 'Laundry 12-18 | Gym'],
    ['report due monday, pay rent, call mom 9pm', 'Call mom 21:00 | Pay rent | Report 12-21'],
    ['send mail to prof, meeting 4pm friday', 'Meeting 12-18 16:00 | Send mail to prof'],
    ['lunch with raj 1pm sunday, laundry', 'Lunch with raj 12-20 13:00 | Laundry'],
    ['sat 11am dentist, haircut', 'Dentist 12-19 11:00 | Haircut 12-19'],
    ['20 dec: trip packing, call papa 6pm', 'Call papa 12-20 18:00 | Trip packing 12-20'],
    ['day after tomorrow bank, pay fees', 'Bank 12-19 | Pay fees 12-19'],
    ['print lab manual, lab 2 to 5 friday', 'Lab 12-18 14:00 | Print lab manual'],
    ['movie sat 9pm, dinner before', 'Movie 12-19 21:00 | Dinner before'],
    ['study 2h evening, reply to shobhit monday', 'Study ~18:00 | Reply to shobhit 12-21'],
    ['order charger, return library book by friday', 'Order charger | Return library book 12-18'],
    ['tonight laundry, call mom 9pm', 'Laundry ~21:30 | Call mom 21:00'],
    ['next monday quiz, revise 2h', 'Revise ~18:00 | Quiz 12-21'],
    ['gym 7am friday, breakfast with raj', 'Gym 12-18 07:00 | Breakfast with raj'],
    ['clean room sunday, groceries, laundry', 'Clean room 12-20 | Groceries | Laundry'],
    ['gym today 6pm, dentist tomorrow 10am, call mom', 'Gym 18:00 | Dentist 12-18 10:00 | Call mom'],
    ['call mom, dentist sat', 'Call mom | Dentist 12-19'],
    ['book cab for sunday, pack bags 8pm', 'Pack bags 20:00 | Book cab 12-20'],
    ['dentist tomorrow, all good', null],
  ])('%s', (t, is) => expect(lay(t, 14 * 60 + 5)).toBe(is))
  it.each<[string, string | null]>([
    ['gym 6pm tomorrow, call mom 8pm', 'Gym 12-18 18:00 | Call mom 12-18 20:00'],
    ['laundry tomorrow, studied 2h', 'Studied ~18:00 done | Laundry 12-18'],
    ['groceries, dentist sat 11am', 'Dentist 12-19 11:00 | Groceries'],
    ['played cricket 5 to 7, laundry tomorrow', 'Played cricket 17:00 done | Laundry 12-18'],
  ])('at 22:35: %s', (t, is) => expect(lay(t, 22 * 60 + 35)).toBe(is))
})
