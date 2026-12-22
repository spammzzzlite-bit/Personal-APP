/**
 * SAMPLE DATA. Everything here is invented so the design can be judged with something in it.
 *
 * There is one list of entries. Health, College, Calendar, Money and the main page all read
 * from it, so one study session counts in every place it belongs.
 */
import type { Group } from '../art/figureShapes'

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
  workout?: { name: string; muscles: Group[] }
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

const push = { name: 'Push day', muscles: ['chest', 'shoulders', 'triceps'] as Group[] }
const pull = { name: 'Pull day', muscles: ['back', 'biceps', 'forearms'] as Group[] }
const legs = { name: 'Leg day', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] as Group[] }
const core = { name: 'Core and arms', muscles: ['core', 'biceps', 'triceps'] as Group[] }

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

  e(-5, 'health', 'Leg day', 'Legs', [7, 8.25], [7, 8.5], { workout: legs }),
  study(-5, 'kite', [15, 17], [15, 17]),
  e(-5, 'money', 'Buy string', 'String', [18, 18.5], [18, 18.5], { coins: 3 }),

  lecture(-4, 'naps', [10, 11.5]),
  study(-4, 'naps', [14, 15], null),
  e(-4, 'calendar', 'Pirate cinema', 'Cinema', null, [18.5, 21], { coins: 11 }),

  e(-3, 'health', 'Pull day', 'Pull', [7, 8.25], [7.75, 9], { workout: pull }),
  study(-3, 'moon', [13, 15.5], [13, 15.5]),
  e(-3, 'health', 'Walk', 'Walk', [17, 18], [17, 18]),

  lecture(-2, 'dragon', [9.5, 11]),
  e(-2, 'calendar', 'Market', 'Market', [12, 13.5], [12.5, 14], { coins: 8 }),
  study(-2, 'moon', [15, 16.5], [15, 16]),
  e(-2, 'calendar', 'Call the lighthouse', 'Call', [20, 20.75], [20, 20.75]),

  e(-1, 'health', 'Core and arms', 'Core', [7, 8], [7, 8], { workout: core }),
  lecture(-1, 'kite', [10, 11.5]),
  study(-1, 'moon', [14, 15.5], [15, 16.5]),
  e(-1, 'calendar', 'Dinner with a robot', 'Dinner', [19, 20.5], [19, 21], { coins: 5 }),

  e(0, 'health', 'Push day', 'Push', [7, 8.25], [7, 8.33], { workout: push }),
  lecture(0, 'moon', [9.5, 11]),
  e(0, 'calendar', 'Lunch with a robot', 'Lunch', [12.5, 13.5], [12.5, 13.75], { coins: 4 }),
  study(0, 'dragon', [14, 15.5], [14.25, 15.75]),
  e(0, 'health', 'Walk', 'Walk', [16.5, 17.25], [16.5, 17.33]),
  study(0, 'kite', [18, 19.25], [18, 19.25]),
  e(0, 'money', 'Count the coins', 'Coins', [20, 20.5], [20, 20.4]),
  e(0, 'calendar', 'Read and stretch', 'Read', [21.5, 22.25], null),

  e(1, 'health', 'Leg day', 'Legs', [7, 8.25], null, { workout: legs }),
  lecture(1, 'dragon', [9.5, 11], null),
  study(1, 'moon', [13, 15], null),
  e(1, 'calendar', 'Haircut', 'Haircut', [17, 18], null),

  e(2, 'calendar', 'Laundry', 'Laundry', [9, 10], null),
  study(2, 'dragon', [11, 13], null),
  e(2, 'health', 'Pull day', 'Pull', [17, 18.25], null, { workout: pull }),
]

/** Small spending that is not worth a calendar entry. */
export const purchases = [
  { day: -3, at: 16, what: 'Snacks', coins: 2 },
  { day: -1, at: 12, what: 'Bus', coins: 2 },
  { day: 0, at: 16.25, what: 'Snacks', coins: 2 },
]

export const meals = [
  { at: 8.5, protein: 38, carbs: 60, fat: 16 },
  { at: 12.75, protein: 44, carbs: 85, fat: 22 },
  { at: 16.2, protein: 26, carbs: 24, fat: 6 },
  { at: 19.5, protein: 40, carbs: 68, fat: 20 },
]
export const macroTargets = { protein: 150, carbs: 260, fat: 70 }

export const supplements = [
  { name: 'Creatine', at: 8.5 },
  { name: 'Vitamin D', at: 8.5 },
  { name: 'Omega-3', at: 12.75 },
  { name: 'Magnesium', at: 21.75 },
]

/** Steps counted by a given hour of the day. */
export const stepCurve: [number, number][] = [
  [6, 0], [7, 300], [8.5, 1900], [11, 3200], [14, 4700], [16.5, 5400], [17.33, 8600], [20, 9500], [24, 10300],
]
export const stepGoal = 10000

/** Kilograms, oldest first; the last one is this morning. */
export const weights = [71.4, 71.3, 71.5, 71.2, 71.0, 71.1, 70.9, 70.7, 70.9, 70.6, 70.5, 70.6, 70.3, 70.2]

export const goals = { workouts: 5, studyHours: 14 }
