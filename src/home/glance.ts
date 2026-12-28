import type { Volume } from '../art/Books'
import type { Coming } from '../college/study'
import { daysText, inDays } from '../college/study'
import type { Snapshot } from '../data/derive'
import { lists, type Saved } from '../data/format'
import type { AreaId } from '../modules'

/** A slip in a book: how far ahead, and from how close it is the dark one. */
const AHEAD = 14
const CLOSE = 3

const near = (coming: Coming[], today: string) => coming.filter((c) => c.course && c.todo.date >= today && c.days <= AHEAD)

/** The books of the shelf, each with a slip for what is next in it. */
export function volumesOf(shelf: Volume[], coming: Coming[], today: string): Volume[] {
  return shelf.map(({ name }) => {
    const next = near(coming, today).find((c) => c.course!.name === name)
    return next ? { name, slip: daysText(next.days), soon: next.days <= CLOSE } : { name }
  })
}

export const listed = (all: string[], most = 3) => {
  const list = all.length > most ? [...all.slice(0, most - 1), `${all.length - most + 1} more`] : all
  return list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
}

/** Nothing was ever written down here. A choice you made, like pounds, doesn't count. */
export const untouched = (of: Saved['health'] & { problem: string | null }) => !of.problem && lists.every((list) => list === 'settings' || !of[list].length)

/** An empty app: what each thing in the room is, and what to do first there. */
export const FIRST: Record<AreaId, { is: string; first: string }> = {
  health: { is: 'What you trained, in red.', first: 'Log one' },
  calendar: { is: 'Your day, hour by hour.', first: 'Plan something' },
  college: { is: 'A book for each subject, a slip when it’s due.', first: 'Add your timetable' },
  money: { is: 'What you spend, a step a day.', first: 'Write down a spend' },
  outreach: { is: 'Letters to whoever you write to.', first: 'Add someone' },
  patterns: { is: 'The sky, and all your days.', first: 'Fills by itself' },
}

export interface Glance {
  data: Snapshot
  today: string
  coming: Coming[]
  /** Who waits for a letter from you, first names first. */
  due: string[]
  letters: number
  spentToday: string | null
  subjects: number
  workouts: number
}
/** What a name on the wall says while you point at it: more of the same, and where a click leads. */
export function closer(id: AreaId, g: Glance): string {
  if (id === 'health') return `${g.workouts ? `${g.workouts} workout${g.workouts > 1 ? 's' : ''} in 7 days. ` : ''}Open the gym`
  if (id === 'college') {
    const all = near(g.coming, g.today).slice(0, 2).map((c) => `${c.course!.name} ${inDays(c.days)}`)
    return `${all.length ? `${listed(all)}. ` : ''}Go to your subjects`
  }
  if (id === 'money') return `${g.spentToday ? `${g.spentToday} today. ` : 'Nothing yet today. '}See the month`
  if (id === 'outreach') return `${g.letters ? `${g.letters} open. ` : ''}See everyone`
  if (id === 'patterns') return 'Look out over all your days'
  const left = g.data.plannedToday - g.data.doneToday
  return `${left ? `${left} still open. ` : ''}Open the day`
}
