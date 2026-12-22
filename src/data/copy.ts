import { ago, clock, dayDate, hoursText, type Live, type Snapshot } from './derive'
import { dayText } from './dates'
import { durationText } from '../health/workouts'
import { sumText } from '../food/meals'
import { doseText } from '../supplements/kinds'
import { courses, goals, type AreaId, type CourseId } from './sample'

/** Titles that carry on a sentence: "and push day". */
const lower = (t: string) => t[0].toLowerCase() + t.slice(1)
const join = (list: string[]) => (list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)
export const mealCount = (n: number) => `${n} meal${n === 1 ? '' : 's'}`

/** A long name, cut where it still says what it is. */
const cut = (text: string, most: number) => (text.length <= most ? text : `${text.slice(0, most - 1).trimEnd()}…`)

/** The one sentence at the top of each page, and the line under it. */
export function headline(page: Exclude<AreaId, 'health'> | 'home', s: Snapshot): { title: string; note: string } {
  if (page === 'home') {
    const trained = s.today.filter((x) => x.workout && !x.kept && x.state === 'done').map((x) => lower(x.title))
    const ate = s.today.filter((x) => x.meal).length
    const extra = [...trained, ...(ate ? [mealCount(ate)] : [])]
    const more = extra.length ? join(extra) : ''
    const tally = s.doneToday
      ? `${s.doneToday} of ${s.plannedToday} done today${more && `, plus ${more}`}.`
      : [s.plannedToday > 1 ? `${s.plannedToday} to do today.` : '', more && `Today so far: ${more}.`].filter(Boolean).join(' ')
    const { focus, then, tomorrow } = s
    if (focus) {
      const span = (focus.plan ?? focus.did)!
      const until = focus.workout || (focus.todo?.minutes && s.hour >= span[0])
      const name = cut(focus.title, 46)
      const title = until ? `${name} until ${clock(span[1])}` : focus.loose || s.hour >= span[0] ? name : `${name} at ${clock(span[0])}`
      return { title, note: [tally, then ? `Then ${cut(then.title, 26)} at ${clock(then.plan![0])}.` : ''].join(' ').trim() }
    }
    const next = tomorrow ? `Tomorrow starts with ${cut(tomorrow.title, 26)}${tomorrow.loose ? '' : ` at ${clock(tomorrow.plan![0])}`}.` : ''
    if (s.plannedToday) return { title: 'That’s today done', note: [tally, next].join(' ').trim() }
    return { title: 'What’s today for?', note: [tally, 'Type something to do, like “Pay rent 8pm”.'].join(' ').trim() }
  }
  if (page === 'college') {
    const soonest = [...courses].sort((a, b) => a.inDays - b.inDays)[0]
    return {
      title: `${soonest.name} ${soonest.next} in ${soonest.inDays} days`,
      note: `${hoursText(s.studyHours)} of ${goals.studyHours} study hours in the last 7 days. Point at a book for its course.`,
    }
  }
  if (page === 'calendar') {
    const next = s.live.filter((x) => x.todo && x.state !== 'done' && x.day >= 0 && !(x.day === 0 && x.plan![1] < s.hour)).sort((a, b) => a.day - b.day || a.plan![0] - b.plan![0])
    const [first] = next
    const day = first && (first.day === 0 ? 'today' : first.day === 1 ? 'tomorrow' : dayDate(first.day).toLocaleDateString(undefined, { weekday: 'long' }))
    return {
      title: first ? `${cut(first.title, 40)} ${day}${first.loose ? '' : ` at ${clock(first.plan![0])}`}` : 'Nothing planned ahead',
      note: 'Hollow is what you planned. Solid is what you did, and every hour of it grows a flower. Type to add something.',
    }
  }
  return {
    title: 'Money isn’t decided yet',
    note: `Until you choose what it tracks, here are ${s.spentWeek} sample coins spent over 7 days.`,
  }
}

/** How each area is going, in a few words, beside its name on the main page. */
export function status(area: AreaId, s: Snapshot): string {
  if (area === 'health') {
    const last = s.live.filter((x) => x.workout).sort((a, b) => a.day - b.day || a.did![0] - b.did![0]).at(-1)
    const trained = last ? `${last.title}, ${last.day > -14 ? ago(-last.day) : dayText(last.workout!.date)}` : 'Log your first workout'
    return trained
  }
  if (area === 'college') return `${hoursText(s.studyHours)} of ${goals.studyHours} study hours in 7 days`
  if (area === 'money') return `${s.spentWeek} coins spent in 7 days`
  if (!s.plannedToday) return 'Nothing planned yet'
  return s.doneToday ? `${s.doneToday} of ${s.plannedToday} done` : `${s.plannedToday} to do`
}

const span = ([a, b]: readonly [number, number]) => `${clock(a)} to ${clock(b)}`

/** One line about an entry: what was planned and what happened. */
export function describe(x: Live): string {
  const when = x.day === 0 ? '' : x.day === -1 ? 'Yesterday. ' : x.day === 1 ? 'Tomorrow. ' : ''
  if (x.workout) return `${x.title}. ${when}${span(x.did!)}, ${durationText(x.workout.minutes)}.`
  if (x.meal) return `${x.title}. ${when}${clock(x.did![0])}, ${sumText(x.meal.foods)}.`
  if (x.weight) return `${x.title}. ${when}Weighed at ${clock(x.did![0])}.`
  if (x.doses) return `${x.doses.map(doseText).join('. ')}. ${when}${clock(x.did![0])}.`
  if (x.todo) {
    const at = x.loose || !x.plan ? (x.state === 'done' ? '' : 'Any time') : x.todo.minutes ? span(x.plan) : clock(x.plan[0])
    return `${x.title}. ${when}${[at, x.state === 'done' ? (at ? 'done' : 'Done') : ''].filter(Boolean).join(', ')}.`
  }
  return `${x.title}.`
}

export function aboutCourse(id: CourseId, s: Snapshot): string {
  const c = courses.find((x) => x.id === id)!
  return `${c.name}: ${hoursText(s.byCourse[id])} h studied in 7 days, ${Math.round(c.covered * 100)}% covered, ${c.files} files, ${c.next} in ${c.inDays} days.`
}
export function aboutSpending(day: number, s: Snapshot): string {
  const d = s.spending.find((x) => x.day === day)!
  const name = day === 0 ? 'Today' : dayDate(day).toLocaleDateString(undefined, { weekday: 'long' })
  return d.items.length ? `${name}: ${d.items.map((i) => `${i.what} ${i.coins}`).join(', ')}.` : `${name}: nothing spent.`
}
