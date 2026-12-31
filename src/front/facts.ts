import { useCallback, useMemo } from 'react'
import type { World } from '../anything/world'
import { back, front } from '../art/figureShapes'
import type { View } from '../art/Figure'
import { EVENING } from '../calendar/useCalendar'
import { headline } from '../data/copy'
import { homeLine, nextOn } from '../calendar/say'
import { addDays, dayText, daysBetween } from '../data/dates'
import { clock, type Snapshot } from '../data/derive'
import { mlText } from '../daily/useHabits'
import { longText } from '../daily/sleep'
import { gramsOf, kcalText, mealsOn, sumGrams } from '../food/meals'
import { slots, slotOf } from '../food/slots'
import { agoText, minutesOf, durationText, lastOf, musclesOf, nameFor, timeOf, tones, trained } from '../health/workouts'
import type { Place } from '../health/sides'
import { nameOf, whenKept } from '../later/say'
import { blanksOf, listed, mealsLeft, nonesOn, untouched, type Blank } from './evening'
import type { AreaId } from '../modules'
import type { RowId } from '../patterns/rows'
import { allDone, stepOf } from '../todos/steps'
import { valueIn, weightText } from '../weight/trend'
import { loudOf, type FieldId } from './plan'

/** Where each field leads. */
export const leads: Record<FieldId, { name: string; area: AreaId; place?: Place }> = {
  calendar: { name: 'Calendar', area: 'calendar' }, gym: { name: 'Gym', area: 'health', place: 'gym' }, food: { name: 'Food', area: 'health', place: 'food' },
  daily: { name: 'Daily', area: 'health', place: 'daily' }, wall: { name: 'Wall', area: 'health', place: 'wall' }, college: { name: 'College', area: 'college' },
  money: { name: 'Money', area: 'money' }, outreach: { name: 'Outreach', area: 'outreach' }, patterns: { name: 'Patterns', area: 'patterns' }, later: { name: 'Later', area: 'later' },
}
/** Where what isn't written down yet is written. */
export const homeOf: Record<Blank['id'], FieldId> = { night: 'daily', weight: 'daily', water: 'daily', steps: 'daily', supplements: 'daily', meals: 'food', gym: 'gym', did: 'calendar', spent: 'money', sky: 'calendar' }
/** One enormous word or number, and a small plain line under it. `brief` says in a word or two what the number is, where the line has no room. */
export interface Said { big: string; line: string; brief?: string }
const FIRST: Record<FieldId, Said> = {
  calendar: { big: 'Begin with any one thing', line: 'Type what you have to do, like “Pay rent 8pm”.' },
  gym: { big: 'Gym', line: 'Log a workout, and what you trained lights up.' },
  food: { big: 'Food', line: 'Write a meal in your own words.' },
  daily: { big: 'Daily', line: 'Sleep, water, weight and steps.' },
  wall: { big: 'Hang a line you like here', line: '' },
  college: { big: 'College', line: 'Add your timetable, and every subject gets a beam.' },
  money: { big: 'Money', line: 'Every spend is a step. Type “chai 20”.' },
  outreach: { big: 'Outreach', line: 'A thread for everyone you write to.' },
  patterns: { big: 'Patterns', line: 'Your days side by side. It fills by itself.' },
  later: { big: 'Later', line: 'Copy a link and press Ctrl V on any page. It is kept here.' },
}
/** A number and its unit stay on one line. */
const whole = (s: string) => s.replace(/(\d) (?=ml|l\b|kg|lb|g\b|steps|min|h\b|kcal)/g, '$1\u00a0')
const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
const cut = (t: string, most: number) => (t.length <= most ? t : `${t.slice(0, most - 1).trimEnd()}…`)
const DAYS = 28
const NOON = 12
const ROWS: RowId[] = ['sleep', 'water', 'steps', 'calories', 'gym', 'study', 'done', 'spent', 'letters']

/** What is said of now: of something with steps the next one, and its whole name in the line under it. */
export function wordsNow(data: Snapshot): { title: string; whole: string; note: string } {
  const { title, note } = headline('home', data)
  const t = data.focus?.state !== 'done' ? data.focus?.todo : undefined
  const next = t && stepOf(t)
  return { title: next ? next.step.text : title, whole: next ? `${t.text}${title.match(/ (?:until|at) [\d:.]+$/)?.[0] ?? ''}.` : t && allDone(t) ? 'That was the last step. Is all of it done?' : '', note }
}

/** Everything the fields say and draw, from what is saved. */
export function useFacts(world: World, data: Snapshot) {
  const { today, hour, gym, food, daily, wall, calendar, college, money, outreach, patterns, later } = world
  const { store, workouts } = gym
  const empty = useMemo(() => untouched(store), [store])
  const evening = hour >= EVENING
  const blanks = useMemo(() => (evening && !empty ? blanksOf(store, today, nonesOn(store.settings, today)) : []), [evening, empty, store, today])
  /** What a day that is over still lacks, with the meals by name. */
  const openOn = useCallback((date: string) => {
    if (empty) return { blanks: [], left: '' }
    const none = nonesOn(store.settings, date)
    return { blanks: blanksOf(store, date, none), left: mealsLeft(store.meals, date, none).join(' ') }
  }, [empty, store])
  /** You fell asleep over it: until noon the evening before can still be finished. */
  const yesterday = useMemo(() => hour < NOON && !!openOn(addDays(today, -1)).blanks.length, [hour < NOON, openOn, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const missing = (...ids: string[]) => {
    const all = blanks.filter((b) => ids.includes(b.id)).map((b) => b.words)
    return !all.length ? '' : all.length > 3 ? 'Not written down yet.' : `Not yet: ${listed(all)}.`
  }

  const body = useMemo(() => {
    const last = lastOf(workouts, today)
    const lit = tones(trained(workouts, today))
    const seen = (of: typeof front) => of.reduce((sum, p) => sum + (p.group !== 'none' && /c[0-3]/.test(lit[p.group] ?? '') ? 1 : 0) / of.length, 0)
    const view: View = seen(back) > seen(front) ? 'back' : 'front'
    return { last, lit, view }
  }, [workouts, today])
  const eaten = useMemo(() => mealsOn(food.meals, today), [food.meals, today])
  const rows = useMemo(() => {
    const { table } = patterns
    return ROWS.flatMap((id) => {
      const row = table.rows.get(id)
      return row ? [{ id, area: row.def.area as string, values: Array.from({ length: DAYS }, (_, i) => { const v = row.values[table.n - DAYS + i]; return v > 0 ? v : 0 }) }] : []
    })
  }, [patterns])
  const slot = slots.find((s) => s.id === slotOf(timeOf(Math.round(hour * 60) % 1440)))!
  const usual = useMemo(() => food.offers[slot.id]?.filter((o) => !eaten.some((m) => m.name === o.name)) ?? [], [food.offers, slot, eaten])
  const hungry = food.meals.length > 0 && hour >= slot.at - 0.5 && !eaten.some((m) => slotOf(m.time) === slot.id) && slot.id !== 'snack'
  const due = college.coming.find((c) => c.todo.date >= today) ?? null
  /** A deadline whose day is over and that is still open. */
  const late = college.coming.find((c) => c.todo.date < today) ?? null
  const bill = money.coming[0] ?? null
  const { focus } = data

  const days = calendar.days.on(today)
  /** The class you are in, when nothing you planned yourself is on. */
  const begun = !!focus && !focus.loose && !!focus.plan && focus.plan[0] <= hour
  const lesson = begun ? null : days.slots.find((s) => !s.off && s.from <= hour && hour < s.to) ?? null
  const about: FieldId | null = !focus || lesson ? null : focus.area === 'health' ? 'gym' : focus.area === 'calendar' ? null : focus.area
  const soon = !!lesson || (!!focus && !focus.loose && !!focus.plan && focus.plan[0] - hour <= 1 && hour < (focus.did ?? focus.plan)[1])
  const lacking = useMemo(() => [...new Set(blanks.map((b) => homeOf[b.id]))], [blanks])
  const standing = { hour, soon, about, due: due?.days ?? null, letters: outreach.due.length, bill: bill ? daysBetween(today, bill.date) : null, hungry, blanks: lacking, trained: body.last?.date === today, empty }
  const loud = loudOf(standing)

  /** What is on right now, for where the big words are about something else. */
  let doing = ''
  /** What comes after what is on, in one sentence. */
  let after = ''
  const said = ((): Record<FieldId, Said> => {
    if (empty) return FIRST
    const words = wordsNow(data)
    const ml = daily.amount('water', today)
    const steps = daily.amount('steps', today)
    const night = daily.slept(today)
    const others = [night && 'slept', ml > 0 && mlText(ml), steps > 0 && `${steps.toLocaleString()} steps`, daily.last?.date === today && `${weightText(valueIn(daily.last, daily.unit))} ${daily.unit}`].filter((x): x is string => !!x)
    const { last } = body
    const ago = last ? daysBetween(last.date, today) : 0
    const names = outreach.due.map((d) => cut(d.lead.name, 24))
    const grams = gramsOf(eaten.flatMap((m) => m.foods))
    const month = money.status.match(/^(\S+) in (.+)$/)
    const next = nextOn(days, hour, lesson ? null : focus?.id ?? null)
    const note = homeLine(words.note, days, calendar.days.on(addDays(today, 1)), hour, focus?.id ?? null)
    const now = lesson ? `${lesson.lesson.name} until ${clock(lesson.to)}` : headline('home', data).title
    if (focus || lesson) doing = now
    const of: Record<FieldId, Said> = {
      calendar: blanks.length ? { big: 'Write the day down', line: `${focus || lesson ? `${now}. ` : ''}What isn’t written down yet lies open on the dial.` }
        : lesson ? { big: now, line: `${lesson.lesson.place ? `${lesson.lesson.place}.` : ''}${next ? ` Then ${cut(next.title, 26)} at ${clock(next.at, true)}.` : ''}`.trim() || note }
          : evening && !data.plannedToday ? { big: days.note ? 'Nothing left for today' : 'How was today?', line: note } : { big: words.title, line: [words.whole, note].filter(Boolean).join(' ') },
      gym: last ? { big: nameFor(musclesOf(last)), line: `${upper(agoText(ago, last.date, today))}, ${whole(durationText(last.minutes))}.`, brief: agoText(ago, last.date, today) } : FIRST.gym,
      food: eaten.length ? { big: kcalText(eaten.flatMap((m) => m.foods)), line: missing('meals') || `${sumGrams(grams.protein)} g protein. Last was ${cut(eaten.at(-1)!.name, 24)}.`, brief: 'today' }
        : food.meals.length ? { big: 'Nothing yet', line: missing('meals') || (usual[0] ? `${slot.name} is often ${cut(usual[0].name, 26)}.` : 'Write down what you ate.') } : FIRST.food,
      daily: night ? { big: longText(night.to - night.from), line: missing('weight', 'water', 'steps', 'supplements') || whole(`${upper(others.join(', '))}.`), brief: 'slept' }
        : daily.used ? { big: ml ? mlText(ml) : steps ? steps.toLocaleString() : 'Last night?', line: missing('night', 'weight', 'water', 'steps', 'supplements') || (others.length ? whole(`${upper(others.join(', '))}.`) : 'Nothing written down yet today.'), brief: ml ? 'of water' : steps ? 'steps' : undefined } : FIRST.daily,
      wall: wall.lit?.text ? { big: wall.lit.text, line: '' } : wall.lit ? { big: '', line: '' } : FIRST.wall,
      college: due && due.days <= 21 ? { big: due.days === 0 ? 'Today' : due.days === 1 ? 'Tomorrow' : `${due.days} days`, line: `${cut(due.todo.text, 40)}.${college.stands ? ` SGPA ${college.stands}.` : ''}`, brief: due.days > 1 ? `to ${cut(due.todo.text, 26)}` : cut(due.todo.text, 28) } : college.courses.length ? { big: college.status.replace(/ so far$/, ''), line: late ? `${cut(late.todo.text, 40)}: open, ${dayText(late.todo.date, today)}.` : 'Nothing due that is written down.' } : FIRST.college,
      money: month ? { big: month[1], line: `in ${month[2]}${money.limit ? `, of ${money.text(money.limit)}` : ''}.${bill && bill.date <= addDays(today, 3) ? ` ${cut(bill.bill.what, 20)} is due.` : ''}`, brief: `in ${month[2]}` } : money.spends.length ? { big: money.text(0), line: `${money.status}.` } : FIRST.money,
      outreach: names.length ? { big: String(names.length), line: `to write to: ${listed(names)}.`, brief: 'to write to' } : outreach.leads.length ? { big: String(outreach.letters.all), line: 'open, and nobody waits for you.', brief: 'open' } : FIRST.outreach,
      patterns: patterns.table.written ? { big: `${patterns.table.written} day${patterns.table.written === 1 ? '' : 's'}`, line: 'written down.', brief: 'written down' } : FIRST.patterns,
      later: later.newest ? { big: nameOf(later.newest), line: `Kept ${whenKept(later.newest, today)}. Nothing here is due.`, brief: 'kept last' } : FIRST.later,
    }
    if (loud === 'calendar') return of
    // What matters now says it itself, and the Calendar what comes after that.
    if (loud === 'college' && due && due.days <= 1) of.college = { big: `${cut(due.todo.text, 40)} ${due.days ? 'tomorrow' : 'today'}`, line: `${due.todo.time ? `At ${clock(minutesOf(due.todo.time) / 60, true)}. ` : ''}${of.college.line.split('. ').slice(1).join('. ')}`.trim() }
    else {
      of[loud] = { big: words.title, line: [words.whole, of[loud].line].filter(Boolean).join(' ') }
      const far = words.note.replace(/(?:^| )Then .*$/, '')
      after = next ? `Then ${cut(next.title, 26)} at ${clock(next.at, true)}.` : 'It is the last thing with an hour today.'
      of.calendar = next ? { big: `Then ${cut(next.title, 26)} at ${clock(next.at)}`, line: far } : { big: 'Nothing after that', line: far }
    }
    return of
  })()

  const list = {
    empty, evening, blanks, openOn, yesterday, loud, doing, after, rows, usual, due, lesson, day: days, said: JSON.stringify(said),
    /** The meals of today that are still to be written down. */
    left: mealsLeft(food.meals, today, nonesOn(store.settings, today)).join(' '),
    /** What fills the glass: what you want to drink, or three litres. */
    glass: daily.aimOn('water', today) ?? 3000,
  }
  // The same object as long as nothing in it changes, so that nothing is drawn again for nothing.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ({ ...list, said }), Object.values(list))
}
export type Facts = ReturnType<typeof useFacts>
