import { useMemo } from 'react'
import type { World } from '../anything/world'
import { back, front } from '../art/figureShapes'
import type { View } from '../art/Figure'
import { piecesOf } from '../college/beam'
import { EVENING } from '../calendar/useCalendar'
import { headline } from '../data/copy'
import { addDays, daysBetween } from '../data/dates'
import { clock, type Snapshot } from '../data/derive'
import { mlText } from '../daily/useHabits'
import { longText } from '../daily/sleep'
import { gramsOf, kcalText, mealsOn, sumGrams } from '../food/meals'
import { slots, slotOf } from '../food/slots'
import { agoText, durationText, lastOf, musclesOf, nameFor, timeOf, tones, trained } from '../health/workouts'
import type { Place } from '../health/sides'
import { blanksOf } from '../home/evening'
import { listed, untouched } from '../home/glance'
import type { AreaId } from '../modules'
import type { RowId } from '../patterns/rows'
import { valueIn, weightText } from '../weight/trend'
import { weightsFor, type FieldId } from './plan'

/** Where each field leads. */
export const leads: Record<FieldId, { name: string; area: AreaId; place?: Place }> = {
  calendar: { name: 'Calendar', area: 'calendar' }, gym: { name: 'Gym', area: 'health', place: 'gym' }, food: { name: 'Food', area: 'health', place: 'food' },
  daily: { name: 'Daily', area: 'health', place: 'daily' }, wall: { name: 'Wall', area: 'health', place: 'wall' }, college: { name: 'College', area: 'college' },
  money: { name: 'Money', area: 'money' }, outreach: { name: 'Outreach', area: 'outreach' }, patterns: { name: 'Patterns', area: 'patterns' },
}
/** One enormous word or number, and a small plain line under it. */
export interface Said { big: string; line: string }
const FIRST: Record<FieldId, Said> = {
  calendar: { big: 'Begin with any one thing', line: 'Type what you have to do, like “Pay rent 8pm”. Every field here is a part of the app, and fills up with what you write down.' },
  gym: { big: 'Gym', line: 'Log a workout, and what you trained lights up.' },
  food: { big: 'Food', line: 'Write a meal in your own words.' },
  daily: { big: 'Daily', line: 'Sleep, water, weight and steps.' },
  wall: { big: 'Hang a line you like here', line: '' },
  college: { big: 'College', line: 'Add your timetable, and every subject gets a beam.' },
  money: { big: 'Money', line: 'Every spend is a step. Type “chai 20”.' },
  outreach: { big: 'Outreach', line: 'A thread for everyone you write to.' },
  patterns: { big: 'Patterns', line: 'Your days side by side. It fills by itself.' },
}
const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
const cut = (t: string, most: number) => (t.length <= most ? t : `${t.slice(0, most - 1).trimEnd()}…`)
const DAYS = 28
const ROWS: RowId[] = ['sleep', 'water', 'steps', 'calories', 'gym', 'study', 'done', 'spent', 'letters']

/** Everything the fields say and draw, from what is saved. */
export function useFacts(world: World, data: Snapshot) {
  const { today, hour, gym, food, daily, wall, calendar, college, money, outreach, patterns } = world
  const { store, workouts } = gym
  const empty = useMemo(() => untouched(store), [store])
  const evening = hour >= EVENING
  const blanks = useMemo(() => (evening && !empty ? blanksOf(store, today) : []), [evening, empty, store, today])
  const missing = (...ids: string[]) => {
    const all = blanks.filter((b) => ids.includes(b.id)).map((b) => b.words)
    return all.length ? `${upper(listed(all, 4))} ${all.length > 1 || all[0] === 'steps' ? 'aren’t' : 'isn’t'} written down yet.` : ''
  }

  const body = useMemo(() => {
    const last = lastOf(workouts, today)
    const lit = tones(trained(workouts, today))
    const seen = (of: typeof front) => of.reduce((sum, p) => sum + (p.group !== 'none' && /c[0-3]/.test(lit[p.group] ?? '') ? 1 : 0) / of.length, 0)
    const view: View = seen(back) > seen(front) ? 'back' : 'front'
    return { last, lit, view }
  }, [workouts, today])
  const eaten = useMemo(() => mealsOn(food.meals, today), [food.meals, today])
  /** With nothing eaten yet, a day of before stands there, pale. */
  const plate = useMemo(() => {
    const of = eaten.length ? eaten : food.meals.length ? mealsOn(food.meals, food.meals.reduce((d, m) => (m.date < today && m.date > d ? m.date : d), '')) : []
    return of.map((m) => gramsOf(m.foods))
  }, [eaten, food.meals, today])
  const beams = useMemo(() => college.courses.slice(0, 7).map((c) => ({ name: c.name, pieces: piecesOf(college.sums.get(c.key)!, {}) })), [college.courses, college.sums])
  const threads = useMemo(() => outreach.leads.filter((l) => outreach.inView.includes(l)).slice(0, 9), [outreach.leads, outreach.inView])
  const waiting = useMemo(() => new Set(outreach.due.map((d) => d.lead.id)), [outreach.due])
  const rows = useMemo(() => {
    const { table } = patterns
    return ROWS.flatMap((id) => {
      const row = table.rows.get(id)
      return row ? [{ id, area: row.def.area as string, values: Array.from({ length: DAYS }, (_, i) => { const v = row.values[table.n - DAYS + i]; return v > 0 ? v : 0 }) }] : []
    })
  }, [patterns])
  const nights = useMemo(() => Array.from({ length: 7 }, (_, i) => { const n = daily.slept(addDays(today, i - 6)); return n ? Math.min(1, (n.to - n.from) / 600) : null }), [daily.slept, today])

  const slot = slots.find((s) => s.id === slotOf(timeOf(Math.round(hour * 60) % 1440)))!
  const usual = food.offers[slot.id]?.filter((o) => !eaten.some((m) => m.name === o.name)) ?? []
  const hungry = food.meals.length > 0 && hour >= slot.at - 0.5 && !eaten.some((m) => slotOf(m.time) === slot.id) && slot.id !== 'snack'
  const due = college.coming.find((c) => c.days >= 0) ?? null
  const bill = money.coming[0] ?? null
  const { focus } = data

  const said = ((): Record<FieldId, Said> => {
    if (empty) return FIRST
    const words = headline('home', data)
    const ml = daily.amount('water', today)
    const steps = daily.amount('steps', today)
    const night = daily.slept(today)
    const others = [night && 'slept', ml > 0 && mlText(ml), steps > 0 && `${steps.toLocaleString()} steps`, daily.last && `${weightText(valueIn(daily.last, daily.unit))} ${daily.unit}`].filter((x): x is string => !!x)
    const { last } = body
    const ago = last ? daysBetween(last.date, today) : 0
    const names = outreach.due.map((d) => (d.lead.person ?? d.lead.name).split(' ')[0])
    const grams = gramsOf(eaten.flatMap((m) => m.foods))
    const month = money.status.match(/^(\S+) in (.+)$/)
    return {
      calendar: {
        big: evening && !focus && !data.plannedToday ? 'How was today?' : words.title,
        line: blanks.length ? `Not written down yet: ${listed(blanks.map((b) => b.words), 9)}.` : words.note,
      },
      gym: last ? { big: nameFor(musclesOf(last)), line: `${upper(agoText(ago, last.date, today))}, ${durationText(last.minutes)}.` } : FIRST.gym,
      food: eaten.length ? { big: kcalText(eaten.flatMap((m) => m.foods)), line: missing('meals') || `${sumGrams(grams.protein)} g protein. Last was ${cut(eaten.at(-1)!.name, 24)}.` }
        : food.meals.length ? { big: 'Nothing yet', line: missing('meals') || (usual[0] ? `${slot.name} is often ${cut(usual[0].name, 26)}.` : 'Write down what you ate.') } : FIRST.food,
      daily: night ? { big: longText(night.to - night.from), line: missing('water', 'steps', 'supplements') || `${upper(others.join(', '))}.` }
        : daily.used ? { big: ml ? mlText(ml) : steps ? steps.toLocaleString() : 'Last night?', line: missing('night', 'water', 'steps', 'supplements') || (others.length ? `${upper(others.join(', '))}.` : 'Nothing written down yet today.') } : FIRST.daily,
      wall: wall.lit?.text ? { big: wall.lit.text, line: '' } : wall.lit ? { big: '', line: '' } : FIRST.wall,
      college: due && due.days <= 21 ? { big: due.days === 0 ? 'Today' : due.days === 1 ? 'Tomorrow' : `${due.days} days`, line: `${cut(due.todo.text, 40)}.${college.average.points !== null ? ` SGPA ${college.average.points.toFixed(2)} so far.` : ''}` } : college.courses.length ? { big: college.status.replace(/ so far$/, ''), line: 'Nothing due that is written down.' } : FIRST.college,
      money: month ? { big: month[1], line: `in ${month[2]}${money.limit ? `, of ${money.text(money.limit)}` : ''}.${bill && bill.date <= addDays(today, 3) ? ` ${cut(bill.bill.what, 20)} is due.` : ''}` } : money.spends.length ? { big: money.text(0), line: `${money.status}.` } : FIRST.money,
      outreach: names.length ? { big: String(names.length), line: `to write to: ${listed(names)}.` } : outreach.leads.length ? { big: String(outreach.letters.all), line: 'open, and nobody waits for you.' } : FIRST.outreach,
      patterns: patterns.table.written ? { big: `${patterns.table.written} day${patterns.table.written === 1 ? '' : 's'}`, line: 'written down, side by side.' } : FIRST.patterns,
    }
  })()

  const about: FieldId | null = !focus ? null : focus.area === 'health' ? 'gym' : focus.area === 'calendar' ? null : focus.area
  const soon = !!focus && !focus.loose && !!focus.plan && focus.plan[0] - hour <= 1 && hour < (focus.did ?? focus.plan)[1]
  const lacking: FieldId[] = blanks.flatMap((b): FieldId[] => (b.id === 'meals' ? ['food'] : b.id === 'sky' ? [] : ['daily']))
  const weights = useMemo(
    () => weightsFor({ hour, soon, about, due: due?.days ?? null, letters: outreach.due.length, bill: bill ? daysBetween(today, bill.date) : null, hungry, blanks: lacking, trained: body.last?.date === today, empty }),
    [Math.floor(hour * 4), soon, about, due?.days, outreach.due.length, bill?.date, hungry, lacking.join(), body.last, today, empty],
  )
  return { empty, evening, blanks, body, eaten, plate, beams, threads, waiting, rows, nights, slot, usual, due, said, weights, water: Math.min(1, daily.amount('water', today) / (daily.aimOn('water', today) ?? 3000)), day: calendar.days.on(today), now: clock(hour, true) }
}
export type Facts = ReturnType<typeof useFacts>
