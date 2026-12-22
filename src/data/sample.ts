/**
 * SAMPLE DATA for College, Calendar and Money. Everything here is invented so the design can be
 * judged with something in it. Health is not in here: workouts are real and come from the saved
 * file (see store.ts). `derive` puts both in one list, which every page reads.
 */
import type { Muscle } from '../health/muscles'
import type { Workout } from './format'

export type AreaId = 'health' | 'college' | 'calendar' | 'money'
export type CourseId = 'dragon' | 'moon' | 'kite' | 'naps'
/** Start and end, in hours: 14.5 is 2:30 in the afternoon. */
export type Span = readonly [from: number, to: number]

export interface Entry {
  id: string
  /** 0 is today, -1 yesterday, 1 tomorrow. */
  day: number
  area: AreaId
  title: string
  /** Fits inside a one-hour block. */
  short: string
  plan: Span | null
  did: Span | null
  course?: CourseId
  /** Counts towards study hours. Lectures do not. */
  study?: boolean
  /** A real workout from the saved file. */
  workout?: Workout & { muscles: Muscle[] }
  /** Coins spent while doing it. */
  coins?: number
}

export interface Course {
  id: CourseId
  name: string
  next: string
  /** Days until `next`. */
  inDays: number
  /** How far through the course material. */
  covered: number
  files: number
}

export const courses: Course[] = [
  { id: 'dragon', name: 'Dragon Biology', next: 'exam', inDays: 9, covered: 0.55, files: 14 },
  { id: 'moon', name: 'Moon Geology', next: 'rock report', inDays: 4, covered: 0.7, files: 9 },
  { id: 'kite', name: 'Kite Engineering', next: 'test flight', inDays: 12, covered: 0.4, files: 11 },
  { id: 'naps', name: 'History of Naps', next: 'essay', inDays: 20, covered: 0.85, files: 6 },
]

export const semesters = [
  { name: 'Semester 1', courses: ['Cloud Counting', 'Sock Theory', 'Basic Wizardry'] },
  { name: 'Semester 2', courses: ['Puddle Physics', 'Yeti Studies', 'Toast Design', 'Echo Lab'] },
]

export const files: { name: string; course: CourseId; when: string }[] = [
  { name: 'fire-breath-diagram.pdf', course: 'dragon', when: 'today' },
  { name: 'crater-photos.zip', course: 'moon', when: 'yesterday' },
  { name: 'kite-plan-v7-final.pdf', course: 'kite', when: '2 days ago' },
  { name: 'nap-timeline.docx', course: 'naps', when: '5 days ago' },
]

let n = 0
const e = (day: number, area: AreaId, title: string, short: string, plan: Span | null, did: Span | null, more: Partial<Entry> = {}): Entry => ({
  id: `e${n++}`, day, area, title, short, plan, did, ...more,
})
const study = (day: number, course: CourseId, plan: Span | null, did: Span | null, more: Partial<Entry> = {}) => {
  const { name } = courses.find((c) => c.id === course)!
  return e(day, 'college', name, name.split(' ')[0], plan, did, { course, study: true, ...more })
}
const lecture = (day: number, course: CourseId, span: Span, did: Span | null = span) => {
  const { name } = courses.find((c) => c.id === course)!
  return e(day, 'college', `${name} lecture`, 'Lecture', span, did, { course })
}

export const entries: Entry[] = [
  lecture(-6, 'moon', [9.5, 11]),
  study(-6, 'dragon', [14, 15.5], [14, 15.5]),
  e(-6, 'calendar', 'Tea with a wizard', 'Tea', [17, 18], [17, 18.5], { coins: 6 }),

  study(-5, 'kite', [15, 17], [15, 17]),
  e(-5, 'money', 'Buy string', 'String', [18, 18.5], [18, 18.5], { coins: 3 }),

  lecture(-4, 'naps', [10, 11.5]),
  study(-4, 'naps', [14, 15], null),
  e(-4, 'calendar', 'Pirate cinema', 'Cinema', null, [18.5, 21], { coins: 11 }),

  study(-3, 'moon', [13, 15.5], [13, 15.5]),

  lecture(-2, 'dragon', [9.5, 11]),
  e(-2, 'calendar', 'Market', 'Market', [12, 13.5], [12.5, 14], { coins: 8 }),
  study(-2, 'moon', [15, 16.5], [15, 16]),
  e(-2, 'calendar', 'Call the lighthouse', 'Call', [20, 20.75], [20, 20.75]),

  lecture(-1, 'kite', [10, 11.5]),
  study(-1, 'moon', [14, 15.5], [15, 16.5]),
  e(-1, 'calendar', 'Dinner with a robot', 'Dinner', [19, 20.5], [19, 21], { coins: 5 }),

  lecture(0, 'moon', [9.5, 11]),
  e(0, 'calendar', 'Lunch with a robot', 'Lunch', [12.5, 13.5], [12.5, 13.75], { coins: 4 }),
  study(0, 'dragon', [14, 15.5], [14.25, 15.75]),
  study(0, 'kite', [18, 19.25], [18, 19.25]),
  e(0, 'money', 'Count the coins', 'Coins', [20, 20.5], [20, 20.4]),
  e(0, 'calendar', 'Read and stretch', 'Read', [21.5, 22.25], null),

  lecture(1, 'dragon', [9.5, 11], null),
  study(1, 'moon', [13, 15], null),
  e(1, 'calendar', 'Haircut', 'Haircut', [17, 18], null),

  e(2, 'calendar', 'Laundry', 'Laundry', [9, 10], null),
  study(2, 'dragon', [11, 13], null),
]

/** Small spending that is not worth a calendar entry. */
export const purchases = [
  { day: -3, at: 16, what: 'Snacks', coins: 2 },
  { day: -1, at: 12, what: 'Bus', coins: 2 },
  { day: 0, at: 16.25, what: 'Snacks', coins: 2 },
]

export const goals = { studyHours: 14 }
