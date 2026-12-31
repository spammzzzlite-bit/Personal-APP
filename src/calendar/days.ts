import type { Break, DayNote, Dose, Lesson, Meal, Semester, Steps, Sleep, Water, Todo, Weight, Workout } from '../data/format'
import type { Store } from '../data/store'
import type { AreaId } from '../modules'
import type { Span } from '../data/dates'
import { keptBy } from '../data/derive'
import { addDays, daysBetween, EARLY, fromKey, LAST } from '../data/dates'
import { minutesOf, musclesOf, nameFor, timeOf } from '../health/workouts'
import { didOf, placeOf, planOf, routinesOn } from '../todos/when'
import { inOrder } from '../todos/order'
import { FIRST, stepOf } from '../todos/steps'
import { areaOf, roleOf } from '../todos/words'

/** A quarter of an hour of something with steps is only its next one: "Collect the numbers, of Finish the club deck". */
export const blockName = (t: Todo) => { const next = t.minutes === FIRST && !t.done ? stepOf(t) : null; return next ? `${next.step.text}, of ${t.text}` : t.text }
/** A class on one date. */
export interface Slot {
  lesson: Lesson
  from: number
  to: number
  /** It doesn't take place this time. */
  off: boolean
}
/** Something with a time: what was planned, what was done, or both. */
export interface Block {
  id: string
  title: string
  kind: string
  area: AreaId
  plan: Span | null
  did: Span | null
  todo?: Todo
  workout?: Workout
}
export interface Day {
  date: string
  /** 0 is today, 1 tomorrow. */
  off: number
  slots: Slot[]
  holiday: Break | null
  blocks: Block[]
  /** Without an hour. */
  tasks: Todo[]
  /** Exams and deadlines on this day, with an hour or without. */
  exams: Todo[]
  meals: Meal[]
  weight: Weight | null
  steps: Steps | null
  water: Water | null
  sleep: Sleep | null
  doses: Dose[]
  /** How it was, once you said so. */
  note: DayNote | null
  /** Where nothing is planned, from now on. */
  gaps: Span[]
}

/** The hours in which free time is offered for studying. The day itself is always shown whole. */
export const AWAKE: Span = [8, 26]

/** Whether a class is on its day of the week on this date, and in its semester. */
export function meets(l: Lesson, semesters: Semester[], date: string): boolean {
  if (!l.days.includes(fromKey(date).getDay())) return false
  if ((l.from && date < l.from) || (l.until && date > l.until)) return false
  const s = semesters.find((x) => x.id === l.semester)
  return !s || (date >= s.from && (!s.until || date <= s.until))
}
export const holidayOn = (breaks: Break[], date: string) => breaks.find((b) => date >= b.from && date <= b.until) ?? null
export const slotsOn = (s: Pick<Store, 'classes' | 'semesters'>, date: string): Slot[] =>
  s.classes.filter((l) => meets(l, s.semesters, date)).map((lesson) => {
    const from = minutesOf(lesson.start) / 60
    return { lesson, from, to: Math.min(LAST, from + lesson.minutes / 60), off: lesson.off.includes(date) }
  }).sort((a, b) => a.from - b.from || a.to - b.to)

/** What is left of a stretch when others are taken out. */
export function without(whole: Span, taken: Span[], least = 0): Span[] {
  const out: Span[] = []
  let at = whole[0]
  for (const [a, b] of [...taken].sort((x, y) => x[0] - y[0])) {
    if (Math.min(a, whole[1]) - at > least) out.push([at, Math.min(a, whole[1])])
    at = Math.max(at, b)
  }
  if (whole[1] - at > least) out.push([at, whole[1]])
  return out
}

/** An exam takes two hours unless you said how long. A deadline takes none. */
export const examSpan = (t: Todo): Span | null => (t.time ? [minutesOf(t.time) / 60, Math.min(LAST, (minutesOf(t.time) + (roleOf(t) === 'exam' ? t.minutes ?? 120 : 0)) / 60)] : null)
export const isBig = (t: Todo) => ['exam', 'due'].includes(roleOf(t) ?? '')

/** Everything about any day, worked out from what is saved and kept until something changes. */
export function makeDays(store: Store, today: string, hour: number) {
  const { todos, routines, workouts, meals, weights, steps, water, sleeps, doses, breaks } = store
  // Daily tasks that are for the gym tick themselves like any other.
  const near = [-1, 0, 1].flatMap((i) => routinesOn(routines, todos, addDays(today, i), today))
  const kept = keptBy([...todos, ...near], workouts)
  const byWorkout = new Map([...kept].map(([id, w]) => [w, [...todos, ...near].find((t) => t.id === id)!]))
  const placed = new Map<string, { t: Todo; loose: boolean }[]>()
  const put = (t: Todo) => {
    if (kept.has(t.id)) return
    const { date, loose } = placeOf(t, today)
    placed.set(date, [...(placed.get(date) ?? []), { t, loose }])
  }
  todos.forEach(put)
  const known = new Map<string, Day>()

  const make = (date: string): Day => {
    const off = daysBetween(today, date)
    const holiday = holidayOn(breaks, date)
    const slots = holiday ? [] : slotsOn(store, date)
    const list = [...(placed.get(date) ?? []), ...routinesOn(routines, todos, date, today).filter((t) => !kept.has(t.id)).map((t) => ({ t, loose: !t.time }))]
    const exams = list.filter((x) => isBig(x.t) && (roleOf(x.t) === 'exam' || !x.t.done)).map((x) => (x.loose && x.t.time ? { ...x.t, time: null } : x.t))
    const rest = list.filter((x) => !(isBig(x.t) && (roleOf(x.t) === 'exam' || !x.t.done)))
    const blocks: Block[] = [
      ...rest.filter((x) => !x.loose).map(({ t }): Block => ({ id: t.id, title: blockName(t), kind: t.kind, area: areaOf(t.kind), plan: planOf(t), did: didOf(t), todo: t })),
      ...workouts.filter((w) => w.date === date).map((w): Block => {
        const t = byWorkout.get(w.id)
        const from = minutesOf(w.start) / 60
        return { id: w.id, title: nameFor(musclesOf(w)), kind: 'gym', area: 'health', plan: t && t.date === date ? planOf(t) : null, did: [from, Math.min(LAST, from + w.minutes / 60)], workout: w }
      }),
    ].sort((a, b) => (a.did ?? a.plan)![0] - (b.did ?? b.plan)![0])
    // In the order you gave them, or wrote them. A tick leaves it where it is, so the next click never hits another one.
    const tasks = rest.filter((x) => x.loose).map((x) => x.t).sort(inOrder)

    const classes = slots.filter((s) => !s.off).map((s): Span => [s.from, s.to])
    // What wasn't done leaves its hours free again once they are over.
    const taken = [...classes, ...blocks.map((b): Span => b.did ?? b.plan!), ...exams.map(examSpan).filter((s) => s !== null)]
    const from = off > 0 ? EARLY : off === 0 ? Math.max(hour, EARLY) : LAST
    const gaps = from < LAST ? without([from, LAST], taken, 0.24) : []
    const mine = <T extends { date: string }>(all: T[]) => all.filter((x) => x.date === date)
    return {
      date, off, slots, holiday, blocks, tasks, exams, gaps,
      meals: mine(meals).sort((a, b) => a.time.localeCompare(b.time)), weight: mine(weights).at(-1) ?? null, steps: mine(steps).at(-1) ?? null, water: mine(water).at(-1) ?? null, sleep: mine(sleeps).at(-1) ?? null, doses: mine(doses), note: mine(store.days).at(-1) ?? null,
    }
  }
  return {
    kept,
    on(date: string) {
      const day = known.get(date) ?? make(date)
      known.set(date, day)
      return day
    },
  }
}
export type Days = ReturnType<typeof makeDays>

const PREPARE = /\b(?:lectures?|class|seminars?|tutorials?|labs?)\b/i
export const GENERIC = new Set('exam exams test tests quiz midterm midterms midsem endsem finals final viva report essay lab labs assignment project paper due deadline submit hand part work write study revise revision practice practise read learn prepare the for and with chapter notes do my a an of on in to'.split(' '))
export const wordsOf = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
/** Four letters that stand for a longer word. Any other four, like "data", are a word of their own, and "databases" is another. */
const SHORT = new Set('chem phys econ stat algo comp elec mech prob calc trig geom hist phil prog'.split(' '))
/** "math" and "maths" are the same subject, and so are "chem" and "chemistry". */
export function alike(a: string, b: string): boolean {
  if (a === b) return true
  const [short, long] = a.length < b.length ? [a, b] : [b, a]
  return short.length >= 4 && long.startsWith(short) && (long.length - short.length <= 2 || short.length > 4 || SHORT.has(short))
}
/** Whether a study session is about an exam, going by its words. */
function about(text: string, exam: string): boolean {
  const said = wordsOf(text)
  const all = wordsOf(exam)
  const subject = all.filter((w) => !GENERIC.has(w) && w.length > 1)
  const words = subject.length ? subject : all.filter((w) => w.length > 2 && !['the', 'for', 'and', 'exam', 'due'].includes(w))
  if (!words.length) return false
  return subject.length ? words.some((w) => said.some((s) => alike(s, w))) : words.every((w) => said.some((s) => alike(s, w)))
}
const isStudy = (t: Todo) => t.kind === 'study' && !isBig(t) && !t.routine
/** The exam or deadline a study session is for: the one you chose, or the next one its words name. */
export function examOf(t: Todo, exams: Todo[]): Todo | null {
  if (t.for !== undefined) return exams.find((e) => e.id === t.for) ?? null
  if (!isStudy(t)) return null
  return exams.find((e) => e.date >= t.date && about(t.text, e.text) && (!PREPARE.test(t.text) || PREPARE.test(e.text))) ?? null
}

export interface Exam {
  todo: Todo
  role: 'exam' | 'due'
  days: number
  /** It has been. */
  over: boolean
  /** Its study sessions, in order. */
  sessions: Todo[]
  done: number
  /** The next one planned. */
  next: Todo | null
}
/** Every exam, and the deadlines that are still open, the earliest first. */
export function examsOf(store: Store, today: string, hour: number): Exam[] {
  const all = store.todos.filter(isBig).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'))
  const by = new Map<string, Todo[]>()
  for (const t of store.todos) {
    const e = examOf(t, all)
    if (e) by.set(e.id, [...(by.get(e.id) ?? []), t])
  }
  return all.flatMap((todo): Exam[] => {
    if (todo.done) return []
    const role = roleOf(todo) as Exam['role']
    const span = examSpan(todo)
    const over = role === 'exam' && (todo.date < today || (todo.date === today && !!span && hour >= span[1]))
    const sessions = (by.get(todo.id) ?? []).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))
    const next = sessions.find((s) => !s.done && (s.date > today || (s.date === today && (!s.time || planOf(s)![1] > hour)))) ?? null
    // What was planned and didn't happen isn't counted, neither for nor against you.
    const real = sessions.filter((s) => s.done || (!over && s.date >= today))
    return [{ todo, role, days: Math.max(0, daysBetween(today, todo.date)), over, sessions: real, done: real.filter((s) => s.done).length, next }]
  })
}
/** What a new session for an exam is called. */
export function sessionName(exam: Todo): string {
  const bare = exam.text.replace(/\b(?:exams?|midterms?|finals|tests?|quiz|viva|due|deadline)\b/gi, ' ').replace(/^\s*(?:submit|hand in|turn in)\b/i, ' ').replace(/\s+/g, ' ').trim()
  const name = bare || exam.text
  return /^[A-Z][a-z]/.test(name) && !/^(?:English|French|German|Spanish|Latin|Hindi|Chinese|Japanese)\b/.test(name) ? `Study ${name[0].toLowerCase()}${name.slice(1)}` : `Study ${name}`
}

/** Monday of the week a date is in. */
export const mondayOf = (date: string) => addDays(date, -((fromKey(date).getDay() + 6) % 7))
export const weekOf = (date: string) => Array.from({ length: 7 }, (_, i) => addDays(mondayOf(date), i))

/** A block that could be: from last week, or a session in a free gap. */
export interface Offer {
  id: string
  text: string
  kind: string
  date: string
  time: string
  minutes: number
}
const WEEKLY = new Set(['study', 'gym', 'walk'])
/** Last week's study and gym blocks, a week later, as far as they aren't there yet. */
export function lastWeek(days: Days, date: string, today: string, now: number): Offer[] {
  const out: Offer[] = []
  for (const day of weekOf(date)) {
    if (day < today) continue
    const before = days.on(addDays(day, -7))
    const there = days.on(day)
    for (const b of before.blocks) {
      if (!WEEKLY.has(b.kind) || b.todo?.routine || (b.todo && isBig(b.todo))) continue
      const [from, to] = (b.plan ?? b.did)!
      const start = Math.round(from * 12) * 5
      const minutes = Math.max(15, Math.round((to - from) * 12) * 5)
      const text = b.workout ? 'Gym' : b.title
      if (day === today && start <= now) continue
      const same = (x: { kind: string; title: string }) => (b.kind === 'gym' ? x.kind === 'gym' : x.title.toLowerCase() === text.toLowerCase())
      if (there.blocks.some(same) || there.tasks.some((t) => same({ kind: t.kind, title: t.text }))) continue
      if (out.some((o) => o.date === day && o.text === text && Math.abs(minutesOf(o.time) - start) < 30)) continue
      out.push({ id: `offer-${day}-${b.id}`, text, kind: b.kind, date: day, time: timeOf(start), minutes })
    }
  }
  return out
}

/** What takes up room on a day. Plans that didn't happen take none among the things that did. */
export const takenOn = (day: Day, did: boolean, but?: string): Span[] => [
  ...day.slots.filter((s) => !s.off).map((s): Span => [s.from, s.to]),
  ...day.blocks.filter((b) => b.id !== but && b.todo?.id !== but).flatMap((b) => (b.did ? [b.did] : did ? [] : [b.plan!])),
  ...day.exams.filter((t) => t.id !== but).map(examSpan).filter((s) => s !== null),
]

/** The place in a day for something of this length nearest to where you point. null when it doesn't fit anywhere there. */
export function fit(day: Day, hour: number, minutes: number, gapOnly = false): { from: number; long: number } | null {
  const quarter = Math.floor(hour * 4) / 4
  const gap = day.gaps.find(([a, b]) => hour >= a && hour < b)
  if (gap) {
    const start = Math.ceil(gap[0] * 12) / 12
    const long = Math.min(minutes / 60, Math.max(0.25, Math.floor((gap[1] - start) * 12) / 12))
    return { from: Math.max(start, Math.min(quarter, gap[1] - long)), long }
  }
  if (gapOnly) return null
  // Above something that is planned, the free time next to it is meant.
  if (day.blocks.some((b) => { const s = b.did ?? b.plan!; return hour >= s[0] && hour < s[1] })) {
    const far = ([a, b]: Span) => Math.max(a - hour, hour - b)
    const [near] = day.gaps.filter((g) => far(g) < 2).sort((x, y) => far(x) - far(y))
    if (near) return fit(day, near[0] > hour ? near[0] : near[1] - Math.min(minutes / 60, near[1] - near[0]), minutes)
  }
  const from = Math.min(LAST - 0.25, quarter)
  return { from, long: Math.min(minutes / 60, LAST - from) }
}

/** How long you usually study, or are at the gym, going by the last ones. */
export function usualMinutes(store: Store, kind: string): number {
  const last = kind === 'gym'
    ? store.workouts.map((w) => ({ at: `${w.date} ${w.start}`, minutes: w.minutes }))
    : store.todos.filter((t) => t.kind === kind && t.done && t.minutes && !isBig(t)).map((t) => ({ at: `${t.date} ${t.time}`, minutes: t.did?.minutes ?? t.minutes! }))
  const five = last.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5).map((x) => x.minutes).sort((a, b) => a - b)
  if (five.length < 2) return 60
  return Math.min(180, Math.max(15, Math.round(five[Math.floor(five.length / 2)] / 15) * 15))
}
