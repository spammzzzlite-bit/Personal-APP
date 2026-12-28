import { ago, clock, type Live, type Snapshot } from './derive'
import { dayText } from './dates'
import { durationText } from '../health/workouts'
import { sumText } from '../food/meals'
import { doseText } from '../supplements/kinds'

/** Titles that carry on a sentence: "and push day". */
const lower = (t: string) => t[0].toLowerCase() + t.slice(1)
const join = (list: string[]) => (list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)
export const mealCount = (n: number) => `${n} meal${n === 1 ? '' : 's'}`

/** A long name, cut where it still says what it is. */
const cut = (text: string, most: number) => (text.length <= most ? text : `${text.slice(0, most - 1).trimEnd()}…`)

/** The one sentence at the top of the main page, and the line under it. */
export function headline(_page: 'home', s: Snapshot): { title: string; note: string } {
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

/** How each area is going, in a few words, beside its name on the main page. */
export function status(area: 'health' | 'calendar', s: Snapshot): string {
  if (area === 'health') {
    const last = s.live.filter((x) => x.workout).sort((a, b) => a.day - b.day || a.did![0] - b.did![0]).at(-1)
    const trained = last ? `${last.title}, ${last.day > -14 ? ago(-last.day) : dayText(last.workout!.date)}` : 'Log your first workout'
    return trained
  }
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
