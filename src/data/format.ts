/**
 * The saved file, shared by the page and by the small server that writes it (server/).
 *
 * Rules that keep old data working:
 * - Dates and times are plain local ones ("2026-12-22", "17:15"). No log refers to a semester.
 * - A day lasts until 6 in the morning. What happens after midnight is "25:30" on the day before.
 * - A log carries everything about itself, muscles and foods included. It never looks them up elsewhere.
 * - Fields, muscles and drawings this version doesn't know are kept, never dropped.
 * - Pictures are files of their own beside this one (`pictures`). A piece on the wall only names its file.
 * - When the shape has to change, raise VERSION and upgrade older files in `readSaved`.
 */
export const VERSION = 1

/** The best set of one exercise. */
export interface Lift {
  name: string
  /** null when it was only your own weight. */
  weight: number | null
  unit: Unit
  /** null when you only said the weight. */
  reps: number | null
}

export interface Workout {
  id: string
  /** The day it started, "2026-12-22". */
  date: string
  /** "17:15" */
  start: string
  minutes: number
  /** You only said roughly when it was. */
  rough?: boolean
  muscles: string[]
  /** Your best lifts, if you wrote any down. The muscles stay what the body goes by. */
  lifts?: Lift[]
  /** When it was first logged and last changed, for the record only. */
  created: string
  changed: string
}

export type Macro = 'protein' | 'carbs' | 'fat'
/** A number of a food you can type, or Claude can guess. */
export type Count = Macro | 'calories'

/** One food in a meal, as it was eaten. */
export interface Food {
  name: string
  /** In everyday words, "2 rotis". May be empty. */
  amount: string
  /** What it weighed, when that is known. */
  grams?: number
  protein: number
  carbs: number
  fat: number
  /** In kcal, only when it isn't what the three add up to (4, 4 and 9 a gram): you typed it, or there is alcohol in it. */
  calories?: number
  /** Which of these are still Claude's guess. A number you typed is not in here. */
  estimated: Count[]
  /** An id from food/kinds.ts. */
  drawing: string
  /** It was only kept by its words. Its numbers are 0 here and mean nothing: nobody knows them yet. */
  unknown?: true
  /** You said some of its numbers, and these not: they are 0 here and mean nothing. */
  gaps?: Macro[]
}

export interface Meal {
  id: string
  date: string
  /** "13:10" */
  time: string
  name: string
  foods: Food[]
  /** You only said roughly when it was. */
  rough?: boolean
  /** The shelf meal it was logged from. The foods are a copy, so changing the shelf changes no log. */
  usual?: string
  created: string
  changed: string
}

/** A meal you eat often, kept on the shelf. */
export interface Usual {
  id: string
  name: string
  foods: Food[]
  created: string
  changed: string
}

export type Unit = 'kg' | 'lb'

/** One weigh-in, as it was typed. There is one for a day at most. */
export interface Weight {
  id: string
  date: string
  time: string
  value: number
  unit: Unit
  created: string
  changed: string
}

/** The steps of one whole day. */
export interface Steps {
  id: string
  date: string
  count: number
  /** The phone counted them by itself. A number you type stands over it. */
  from?: 'phone'
  created: string
  changed: string
}

/** What can have a target. There is none until you set one. */
export const AIMS = ['weight', 'steps', 'calories', 'protein', 'water'] as const
export type Aim = (typeof AIMS)[number]
/** Where a flag stands from this day on. The days before keep the target they had. */
export interface Target {
  id: string
  what: Aim
  date: string
  /** null: no target any more. */
  value: number | null
  /** For weight: the unit, and what you weighed when you set it. */
  unit?: Unit
  from?: number
  created: string
  changed: string
}

/** Something you take, on your own list. */
export interface Supplement {
  id: string
  name: string
  /** What you usually take. null when you only want to know that you took it. */
  amount: number | null
  /** "g", "capsules" */
  unit: string
  /** An id from supplements/kinds.ts, and one of its colours. */
  drawing: string
  tint: string
  created: string
  changed: string
}

/** One time you took something. It carries its own name and amount, so changing the list changes no log. */
export interface Dose {
  id: string
  date: string
  time: string
  supplement: string
  name: string
  amount: number | null
  unit: string
  drawing: string
  tint: string
  created: string
  changed: string
}

/** What you drank on a day, all of it together. */
/** One night. It belongs to the day you got up on. */
export interface Sleep {
  id: string
  date: string
  /** "01:30". When it is later than `up`, that was the evening before. A night is always shorter than a day, so there is only one way to read it. */
  bed: string
  /** From "04:00" on it is that day's morning. Up at two that night, still the same day for you, is "26:00". */
  up: string
  /** You only said roughly when. */
  rough?: boolean
  created: string
  changed: string
}

export interface Water {
  id: string
  date: string
  /** In millilitres. */
  ml: number
  created: string
  changed: string
}

/** Something on the wall: a picture, a line of yours, or a postcard from a long walk. */
export interface Piece {
  id: string
  kind: 'picture' | 'line' | 'postcard'
  /** The line itself, or what is written under a picture. */
  text: string
  /** The name of its file in `pictures`, and how wide it is for its height. */
  picture?: string
  shape?: number
  /** An id from steps/walks.ts. */
  card?: string
  /** Where it hangs: its pin, as a share of the wall, how big it is, and which lies on top. */
  x: number
  y: number
  size: number
  top: number
  /** When it was last the piece of the day. */
  shown?: string
  created: string
  changed: string
}

/** Something you want to do. */
export interface Todo {
  id: string
  /** The day it is for. Without a time it stays with you from this day on until it is done. */
  date: string
  time: string | null
  /** How long it takes, if you said so. */
  minutes?: number
  /** You only said roughly when. */
  rough?: boolean
  text: string
  /** An id from todos/words.ts: which area it belongs to and what is drawn on it. */
  kind: string
  /** When you ticked it. */
  done: { date: string; time: string } | null
  /** When it really happened, if that wasn't as planned. */
  did?: { start: string; minutes: number }
  /** 'exam', 'due' for a deadline, or 'plain' when you said it is neither. Without one its words decide. */
  role?: string
  /** The exam or deadline this is a study session for, or '' for none. Without one its words decide. */
  for?: string
  /** The daily task this is one day of. */
  routine?: string
  /** Where you pulled it to among those without an hour. It counts like the moment it was written (`rankOf` in todos/order.ts). */
  order?: number
  /** What it is made of, one after the other, when it is too big to begin. */
  steps?: TodoStep[]
  /** Since when it has been with you, when its day says something else: put off for a few days it keeps the first one, and "Keep" begins anew. */
  since?: string
  /** What opens with it. Only http and https. */
  link?: string
  /** What of Later it is: a slip, or one part of it. Done here, it is done there too. */
  from?: { slip: string; part?: number }
  /** The subject it is about, and which mark or group of it. Without them its words decide. */
  subject?: string
  mark?: string
  /** It only says that topics were ticked that day, so it has no length and counts for none. */
  ticked?: boolean
  created: string
  changed: string
}
export interface TodoStep {
  text: string
  done: boolean
  link?: string
}
/** As many steps as one to-do can have. */
export const MOST_STEPS = 20

/** Something you do every day, or on some days of every week. Each day you tick or change is a to-do of its own. */
export interface Routine {
  id: string
  text: string
  /** As in a to-do. */
  kind: string
  time: string | null
  minutes?: number
  /** Days of the week, 0 is Sunday. */
  days: number[]
  /** The first day, and the last once you stopped. */
  from: string
  until: string | null
  /** Days it was taken away from. */
  off: string[]
  created: string
  changed: string
}

/** A stretch of the timetable. Past ones stay, so past weeks stay as they were. */
export interface Semester {
  id: string
  from: string
  /** null while you don't know yet. */
  until: string | null
  created: string
  changed: string
}

/** A class, once for all the weeks of its semester. */
export interface Lesson {
  id: string
  semester: string
  name: string
  place?: string
  /** Days of the week, 0 is Sunday. */
  days: number[]
  start: string
  minutes: number
  /** Set when it changed halfway: the old one ends, and a new one starts. */
  from: string | null
  until: string | null
  /** Dates on which it doesn't take place. */
  off: string[]
  created: string
  changed: string
}

/** Days without classes. */
export interface Break {
  id: string
  text: string
  from: string
  until: string
  created: string
  changed: string
}

/** How a day was, as you saw it at the end of it. Its id is its date, so there is only ever one. */
export interface DayNote {
  id: string
  date: string
  /** An id from calendar/skies.tsx. */
  sky: string
  /** A line about it, if you wrote one. */
  text?: string
  created: string
  changed: string
}

/** A subject of a semester. Its classes in the timetable have the same name, and so has what you study for it. */
export interface Subject {
  id: string
  semester: string
  name: string
  /** null while you haven't said. */
  credits: number | null
  /** From how many of 100 each grade begins, the best one first, when this subject has its own. Without them your usual ones count. */
  cuts?: number[]
  /** It stands in the timetable but is no subject: a club, or the gym. */
  out?: boolean
  /** Its code at college, "MATH F343", and what it is called for short, "PDE". Words with one of them are about it. */
  code?: string
  short?: string
  /** How many marks the whole course has. Every mark counts a share of 100 as before; with this, its real marks say which. */
  total?: number
  /** Its folder. Only http and https. */
  link?: string
  /** Tests of which only the best count, or that count something together. */
  groups?: MarkGroup[]
  /** From which year its split is, as long as this year's handout hasn't said it: "2025-26". */
  draft?: string
  /** What else there is to know about how it is marked. */
  note?: string
  created: string
  changed: string
}

/** Quizzes, class tests, tutorials: one part of the grade made of several. */
export interface MarkGroup {
  id: string
  /** "Quizzes", and what one of them is called: "Quiz". */
  name: string
  one: string
  /** How many of the 100 they are all together. */
  weight: number
  /** How many there will be, when that is known. */
  of?: number
  /** Only so many of them count, the best ones. */
  best?: number
  /** All of them count but so many, the worst ones. */
  drop?: number
  /** Out of how many each of them is. */
  most?: number
}
/** As many of them as a subject can have. */
export const MOST_GROUPS = 20

/** Something that counts towards a grade: a test, a lab, an assignment. */
export interface Mark {
  id: string
  subject: string
  name: string
  /** How many of the 100 of its subject it is. */
  weight: number
  /** What the most is that you can get, and what you got. null while you don't know it. */
  most: number
  got: number | null
  date?: string
  /** The group of its subject it is one of. What it counts is worked out from that then, and `weight` is only kept. */
  group?: string
  /** What the class got on average. */
  avg?: number
  created: string
  changed: string
}

/** Something to learn in a subject. */
export interface Topic {
  id: string
  subject: string
  text: string
  /** The day you were through with it. */
  done: string | null
  /** The exam it is for: a mark or a group of its subject. */
  for?: string
  /** The topic it is a part of. */
  under?: string
  /** It was opened again at this moment: what you studied before no longer ticks it. */
  again?: string
  created: string
  changed: string
}

/** What you study a subject from: a link, or a file that is kept beside the data. */
export interface Material {
  id: string
  subject: string
  name: string
  /** What kind it is, in your words: "PYQs", "Slides". */
  folder?: string
  /** The exam it is for: a mark or a group of its subject. Without one it is for all of it. */
  for?: string
  /** Only http and https. */
  link?: string
  /** The name of the file in the folder "files". */
  file?: string
  created: string
  changed: string
}

/** A semester that is over, as it stands on your grade sheet. */
export interface Term {
  id: string
  name: string
  credits: number
  /** Its grade point average. */
  points: number
  created: string
  changed: string
}

/** Money that went out or came in. */
export interface Spend {
  id: string
  date: string
  /** null when you didn't say. */
  time: string | null
  what: string
  /** All that was paid, in your currency. Always above zero. */
  amount: number
  way: 'out' | 'in'
  /** An id from money/kinds.ts. */
  kind: string
  /** What of it is for others. Your own part is what is left. */
  split?: { who: string; part: number }[]
  /** Someone else paid. Then your own part is what you owe them. */
  paidBy?: string
  /** The bill this was, and the day it was due. */
  bill?: string
  due?: string
  created: string
  changed: string
}

/** Money between you and someone, to settle what is owed. It is neither spent nor earned. */
export interface Settle {
  id: string
  date: string
  who: string
  amount: number
  /** You got it from them, or gave it to them. */
  way: 'got' | 'gave'
  created: string
  changed: string
}

/** Something you pay again and again. */
export interface Bill {
  id: string
  what: string
  amount: number
  kind: string
  every: 'week' | 'month' | 'year'
  /** The first day it is due. The others follow from it. */
  from: string
  /** The last day, once it has stopped. */
  until: string | null
  /** Days it was due and wasn't needed. */
  off: string[]
  created: string
  changed: string
}

/** The most you want to spend in a month, from the month of this day on. The months before keep the one they had. */
export interface Limit {
  id: string
  date: string
  /** null: none any more. */
  value: number | null
  created: string
  changed: string
}

/** Something that happened between you and someone, or a line you wrote about it. */
export interface Touch {
  date: string
  /** 'sent' went to them, 'reply' came from them, 'met' was a call or a meeting, 'note' is only for you. */
  way: 'sent' | 'reply' | 'met' | 'note'
  text?: string
}
/** An internship you are after, or someone you wrote to about work. */
export interface Lead {
  id: string
  /** The company, or the person when there is none. */
  name: string
  person?: string
  /** What it is about, "Growth intern". */
  role?: string
  /** 'internship', 'client' or 'other'. */
  kind: string
  /** An id from outreach/stages.ts. */
  stage: string
  /** When you want to do something about it, and what. */
  next: { date: string; what: string } | null
  link?: string
  /** What it pays, in your words. */
  pay?: string
  touches: Touch[]
  created: string
  changed: string
}

/** One thing a mail said: what it was, where the mail is, and what it changed. So nothing comes twice, and it can go back on any later day. */
export interface Mail {
  id: string
  /** The id Gmail gave the mail, and the address it came to. */
  mail: string
  account: string
  /** The day it was sent, and by whom. */
  date: string
  from: string
  /** What it says, in a few words of the app. */
  text: string
  /** What it changes, each thing before and after. None when there is nothing to change. */
  steps?: MailStep[]
  created: string
  changed: string
}
export type MailStep = { [L in 'todos' | 'marks' | 'classes' | 'leads']: { list: L; was: Lists[L] | null; is: Lists[L] } }['todos' | 'marks' | 'classes' | 'leads']

/** A question to your days that you kept: which of them it lights up. */
export interface Find {
  id: string
  text: string
  /** Between which numbers a row has to be. null is open. */
  rules: { row: string; from: number | null; to: number | null }[]
  /** It is about the day after those days. */
  after?: boolean
  created: string
  changed: string
}

/** One part of something kept for later: a topic, a video of a list. It has words, an address or both. */
export interface SlipPart {
  text: string
  link?: string
  /** The day you were through with it. */
  done: string | null
}
/** Something kept for later, on the page Later. It has no day it is for and is never due. */
export interface Slip {
  id: string
  /** When it was put in the drawer. Kept again, it stands in front again. */
  date: string
  time: string
  /** What it is called, when that is known. Without one it is called after its address (`later/sites.ts`). */
  name?: string
  /** Exactly as it was pasted. Only http and https. */
  link?: string
  /** On the side of what you have to learn. Without it, it is a maybe. */
  must?: boolean
  parts?: SlipPart[]
  note?: string
  /** How long it takes, when what was pasted said so. */
  minutes?: number
  /** The day you were done with it. It leaves the drawer and can still be found. */
  done: string | null
  created: string
  changed: string
}

/** A choice you made that isn't a log, by name. */
export interface Setting {
  id: string
  value: string
  changed: string
}

/** Everything the app saves, one list each. In the file they stand under `health`, which was there first. */
export interface Lists {
  workouts: Workout
  meals: Meal
  usuals: Usual
  weights: Weight
  steps: Steps
  water: Water
  sleeps: Sleep
  targets: Target
  supplements: Supplement
  doses: Dose
  wall: Piece
  todos: Todo
  routines: Routine
  semesters: Semester
  classes: Lesson
  breaks: Break
  days: DayNote
  subjects: Subject
  marks: Mark
  topics: Topic
  materials: Material
  terms: Term
  spends: Spend
  settles: Settle
  bills: Bill
  limits: Limit
  leads: Lead
  finds: Find
  slips: Slip
  mails: Mail
  settings: Setting
}
export type List = keyof Lists
export const lists: List[] = ['workouts', 'meals', 'usuals', 'weights', 'steps', 'water', 'sleeps', 'targets', 'supplements', 'doses', 'wall', 'todos', 'routines', 'semesters', 'classes', 'breaks', 'days', 'subjects', 'marks', 'topics', 'materials', 'terms', 'spends', 'settles', 'bills', 'limits', 'leads', 'finds', 'slips', 'mails', 'settings']

export interface Saved {
  app: 'personal-app'
  version: number
  health: { [L in List]: Lists[L][] }
}

export interface Backup {
  name: string
  /** You asked for it, the app made its daily one, or it was made just before a restore. */
  kind: 'manual' | 'daily' | 'before-restore'
  at: string
  /** How many of each there are in it. */
  counts: Record<List, number>
}

/** What the server answers to every request. */
export interface Snapshot {
  saved: Saved
  backups: Backup[]
  /** Where the file is on this laptop. */
  file: string
  /** Set when the file exists but can't be used. Nothing is written until it is settled. */
  problem: string | null
  /** The second place the copies go to, if you named one. */
  second?: Second | null
  /** The copy that is online, for your phone, if you made one. */
  online?: Online | null
}
export interface Online {
  url: string
  /** When both were last the same. */
  last: string | null
  trouble: string | null
}
export interface Second {
  at: string
  /** When the last copy was written there. */
  last: string | null
  trouble: string | null
}

export const emptyLists = () => Object.fromEntries(lists.map((list) => [list, []])) as unknown as Saved['health']
export const emptySaved = (): Saved => ({ app: 'personal-app', version: VERSION, health: emptyLists() })
export const countsOf = (health: Saved['health']) => Object.fromEntries(lists.map((list) => [list, health[list].length])) as Record<List, number>

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

export function isDate(x: unknown): x is string {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x)) return false
  const d = new Date(`${x}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x
}

const isId = (x: unknown) => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)
const isTime = (x: unknown) => typeof x === 'string' && /^[012]\d:[0-5]\d$/.test(x)
const isText = (x: unknown, least: number, most: number) => typeof x === 'string' && x.trim().length >= least && x.length <= most
const isGrams = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= MOST

/** The most of one thing a food can hold, in grams. */
export const MOST = 5000

/** What is wrong with a workout, or null. */
function workoutProblem(x: unknown): string | null {
  if (!isObject(x)) return 'it is not a workout'
  if (!isId(x.id)) return 'its id is not valid'
  if (!isDate(x.date)) return 'its date is not valid'
  if (!isTime(x.start)) return 'its start time is not valid'
  if (!Number.isInteger(x.minutes) || (x.minutes as number) < 1 || (x.minutes as number) > 1440) return 'its duration is not valid'
  if (!Array.isArray(x.muscles) || !x.muscles.length || !x.muscles.every((m) => typeof m === 'string' && /^[\w-]{1,40}$/.test(m))) return 'it has no muscles'
  if (x.lifts !== undefined && !(Array.isArray(x.lifts) && x.lifts.length <= MOST_LIFTS && x.lifts.every(isLift))) return 'one of its lifts is not valid'
  return null
}
/** As many lifts as one workout can hold. */
export const MOST_LIFTS = 20
const isLift = (x: unknown) =>
  isObject(x) && isText(x.name, 1, 60) && isUnit(x.unit) && (x.weight !== null || x.reps !== null) &&
  (x.weight === null || isNumber(x.weight, 0, LIMITS.lift)) && (x.reps === null || (Number.isInteger(x.reps) && isNumber(x.reps, 1, LIMITS.reps)))

function foodsProblem(x: Record<string, unknown>): string | null {
  if (!isId(x.id)) return 'its id is not valid'
  if (!isText(x.name, 1, 200)) return 'it has no name'
  if (!Array.isArray(x.foods) || !x.foods.length) return 'it has no food in it'
  for (const f of x.foods) {
    if (!isObject(f) || !isText(f.name, 1, 200) || !isText(f.amount, 0, 200)) return 'one of its foods is not valid'
    if (!isGrams(f.protein) || !isGrams(f.carbs) || !isGrams(f.fat)) return 'one of its numbers is not valid'
    if (f.grams !== undefined && !isGrams(f.grams)) return 'one of its weights is not valid'
    if (f.unknown !== undefined && f.unknown !== true) return 'one of its foods is not valid'
    if (f.gaps !== undefined && !(Array.isArray(f.gaps) && f.gaps.every((g) => ['protein', 'carbs', 'fat'].includes(g)))) return 'one of its foods is not valid'
    if (f.calories !== undefined && !isNumber(f.calories, 0, LIMITS.calories)) return 'one of its calories is not valid'
    if (!Array.isArray(f.estimated) || typeof f.drawing !== 'string') return 'one of its foods is not valid'
  }
  return null
}
function mealProblem(x: unknown): string | null {
  if (!isObject(x)) return 'it is not a meal'
  if (!isDate(x.date)) return 'its date is not valid'
  if (!isTime(x.time)) return 'its time is not valid'
  return foodsProblem(x)
}


const isUnit = (x: unknown) => x === 'kg' || x === 'lb'
const isNumber = (x: unknown, least: number, most: number) => typeof x === 'number' && Number.isFinite(x) && x >= least && x <= most
/** What a body, a day of steps and one amount can be. */
export const LIMITS = { weight: { kg: [20, 400], lb: [44, 880] }, steps: 200_000, amount: 100_000, lift: 2000, reps: 1000, calories: 20_000, protein: 1000, water: 20_000, money: 100_000_000, credits: 100, points: 100 } as const
const isWeight = (value: unknown, unit: unknown) => isUnit(unit) && isNumber(value, LIMITS.weight[unit as Unit][0], LIMITS.weight[unit as Unit][1])
/** A file to study from, named after what is in it. */
export const FILE = /^[0-9a-f]{32}\.[a-z0-9]{1,8}$/
const isCount = (x: unknown) => x === undefined || (Number.isInteger(x) && isNumber(x, 1, 100))
const isGroup = (x: unknown) =>
  isObject(x) && isId(x.id) && isText(x.name, 1, 80) && isText(x.one, 1, 60) && isNumber(x.weight, 0, 100) && isCount(x.of) && isCount(x.best) &&
  (x.drop === undefined || (Number.isInteger(x.drop) && isNumber(x.drop, 0, 100))) && (x.most === undefined || isNumber(x.most, 0.01, 10_000))
const isLink = (x: unknown) => isText(x, 1, 2000) && /^https?:\/\//i.test(x as string)
/** As many parts as one thing kept for later can have, and how long its note can be. */
export const MOST_PARTS = 60
export const MOST_NOTE = 4000
const isShort = (x: unknown) => typeof x === 'string' && /^[\w-]{1,40}$/.test(x)
/** The names the server gives picture files. */
export const PICTURE = /^[0-9a-f]{32}\.(webp|jpg|png)$/

/** Checks an object one rule at a time and gives the first that isn't kept. */
const rules = (what: string, list: (x: Record<string, unknown>) => [boolean, string][]) => (x: unknown) => {
  if (!isObject(x)) return `it is not ${what}`
  return [[isId(x.id), 'its id is not valid'] as [boolean, string], ...list(x)].find(([fine]) => !fine)?.[1] ?? null
}
const when = (x: Record<string, unknown>): [boolean, string][] => [[isDate(x.date), 'its date is not valid'], [isTime(x.time), 'its time is not valid']]
const taken = (x: Record<string, unknown>): [boolean, string][] => [
  [isText(x.name, 1, 60), 'it has no name'],
  [x.amount === null || isNumber(x.amount, 0, LIMITS.amount), 'its amount is not valid'],
  [isText(x.unit, 0, 20), 'its unit is not valid'],
  [isShort(x.drawing) && isShort(x.tint), 'its drawing is not valid'],
]

const isDays = (x: unknown) => Array.isArray(x) && x.length > 0 && x.length <= 7 && new Set(x).size === x.length && x.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
const isDates = (x: unknown) => Array.isArray(x) && x.every(isDate)
const isLong = (x: unknown) => Number.isInteger(x) && isNumber(x, 1, 1440)
/** From one day to another, which may be open. */
const isSpan = (from: unknown, until: unknown) => isDate(from) && (until === null || (isDate(until) && until >= from))

/** An amount of money: above zero, with two digits behind the point at most. */
export const isMoney = (x: unknown, least = 0.01) => isNumber(x, least, LIMITS.money) && Math.abs((x as number) * 100 - Math.round((x as number) * 100)) < 1e-4

/** What is wrong with something about to be saved, or null. */
export const problemWith: Record<List, (x: unknown) => string | null> = {
  workouts: workoutProblem,
  meals: mealProblem,
  usuals: (x) => (isObject(x) ? foodsProblem(x) : 'it is not a meal'),
  weights: rules('a weigh-in', (x) => [...when(x), [isWeight(x.value, x.unit), 'its weight is not valid']]),
  steps: rules('a day of steps', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [Number.isInteger(x.count) && isNumber(x.count, 0, LIMITS.steps), 'its count is not valid'],
  ]),
  water: rules('a day of water', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [Number.isInteger(x.ml) && isNumber(x.ml, 0, LIMITS.water), 'its amount is not valid'],
  ]),
  sleeps: rules('a night', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [isTime(x.bed) && (x.bed as string) < '24:00', 'when it began is not valid'],
    [isTime(x.up) && x.up !== x.bed, 'when it ended is not valid'],
  ]),
  targets: rules('a target', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [AIMS.includes(x.what as Aim), 'it is not for anything'],
    [x.value === null || (x.what === 'weight' ? isWeight(x.value, x.unit) : Number.isInteger(x.value) && isNumber(x.value, 1, LIMITS[x.what as Exclude<Aim, 'weight'>])), 'its number is not valid'],
    [x.from === undefined || isWeight(x.from, x.unit), 'where it started is not valid'],
  ]),
  supplements: rules('a supplement', taken),
  doses: rules('something you took', (x) => [...when(x), [isId(x.supplement), 'it is not on any list'], ...taken(x)]),
  wall: rules('something on the wall', (x) => [
    [['picture', 'line', 'postcard'].includes(x.kind as string), 'it is not a picture or a line'],
    [isText(x.text, x.kind === 'line' ? 1 : 0, 400), 'it has no words'],
    [x.kind !== 'picture' || (typeof x.picture === 'string' && PICTURE.test(x.picture) && isNumber(x.shape, 0.05, 20)), 'it has no picture'],
    [x.kind !== 'postcard' || isShort(x.card), 'it has no card'],
    [isNumber(x.x, 0, 1) && isNumber(x.y, 0, 1) && isNumber(x.size, 0.1, 10) && isNumber(x.top, 0, 1e12), 'its place is not valid'],
  ]),
  todos: rules('a to-do', (x) => [
    [isText(x.text, 1, 200), 'it has no words'],
    [isDate(x.date), 'its date is not valid'],
    [x.time === null || isTime(x.time), 'its time is not valid'],
    [x.minutes === undefined || isLong(x.minutes), 'how long it takes is not valid'],
    [isShort(x.kind), 'its kind is not valid'],
    [x.done === null || (isObject(x.done) && isDate(x.done.date) && isTime(x.done.time)), 'when it was done is not valid'],
    [x.did === undefined || (isObject(x.did) && isTime(x.did.start) && isLong(x.did.minutes)), 'when it happened is not valid'],
    [x.role === undefined || isShort(x.role), 'its role is not valid'],
    [x.for === undefined || x.for === '' || isId(x.for), 'what it is for is not valid'],
    [x.routine === undefined || isId(x.routine), 'its daily task is not valid'],
    [x.order === undefined || isNumber(x.order, -1e17, 1e17), 'its place is not valid'],
    [x.steps === undefined || (Array.isArray(x.steps) && x.steps.length <= MOST_STEPS && x.steps.every((s) => isObject(s) && isText(s.text, 1, 200) && typeof s.done === 'boolean' && (s.link === undefined || isLink(s.link)))), 'one of its steps is not valid'],
    [x.since === undefined || isDate(x.since), 'since when it is there is not valid'],
    [x.link === undefined || isLink(x.link), 'its link is not valid'],
    [x.from === undefined || (isObject(x.from) && isId(x.from.slip) && (x.from.part === undefined || (Number.isInteger(x.from.part) && isNumber(x.from.part, 0, MOST_PARTS)))), 'where it is from is not valid'],
    [x.subject === undefined || isId(x.subject), 'the subject it is about is not valid'],
    [x.mark === undefined || isId(x.mark), 'the mark it is about is not valid'],
  ]),
  routines: rules('a daily task', (x) => [
    [isText(x.text, 1, 200), 'it has no words'],
    [isShort(x.kind), 'its kind is not valid'],
    [x.time === null || isTime(x.time), 'its time is not valid'],
    [x.minutes === undefined || isLong(x.minutes), 'how long it takes is not valid'],
    [isDays(x.days), 'its days are not valid'],
    [isSpan(x.from, x.until), 'its dates are not valid'],
    [isDates(x.off), 'the days it is off are not valid'],
  ]),
  semesters: rules('a semester', (x) => [[isSpan(x.from, x.until), 'its dates are not valid']]),
  classes: rules('a class', (x) => [
    [isId(x.semester), 'it is in no semester'],
    [isText(x.name, 1, 80), 'it has no name'],
    [x.place === undefined || isText(x.place, 1, 60), 'its place is not valid'],
    [isDays(x.days), 'its days are not valid'],
    [isTime(x.start), 'its time is not valid'],
    [isLong(x.minutes), 'how long it takes is not valid'],
    [(x.from === null || isDate(x.from)) && (x.until === null || isDate(x.until)), 'its dates are not valid'],
    [isDates(x.off), 'the days it is off are not valid'],
  ]),
  breaks: rules('a break', (x) => [
    [isText(x.text, 1, 80), 'it has no name'],
    [x.until !== null && isSpan(x.from, x.until), 'its dates are not valid'],
  ]),
  days: rules('a day', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [isShort(x.sky), 'its sky is not valid'],
    [x.text === undefined || isText(x.text, 1, 400), 'its line is not valid'],
  ]),
  subjects: rules('a subject', (x) => [
    [isId(x.semester), 'it is in no semester'],
    [isText(x.name, 1, 80), 'it has no name'],
    [x.credits === null || isNumber(x.credits, 0, LIMITS.credits), 'its credits are not valid'],
    [x.cuts === undefined || (Array.isArray(x.cuts) && x.cuts.length > 0 && x.cuts.length <= 12 && x.cuts.every((c, i, all) => isNumber(c, 0, 100) && (!i || (c as number) <= (all[i - 1] as number)))), 'its grades are not valid'],
    [x.code === undefined || isText(x.code, 1, 40), 'its code is not valid'],
    [x.short === undefined || isText(x.short, 1, 40), 'its short name is not valid'],
    [x.total === undefined || isNumber(x.total, 1, 10_000), 'its marks in all are not valid'],
    [x.link === undefined || isLink(x.link), 'its link is not valid'],
    [x.groups === undefined || (Array.isArray(x.groups) && x.groups.length <= MOST_GROUPS && x.groups.every(isGroup)), 'one of its groups of tests is not valid'],
    [x.draft === undefined || isText(x.draft, 1, 40), 'where its split is from is not valid'],
    [x.note === undefined || isText(x.note, 1, 400), 'its note is not valid'],
  ]),
  marks: rules('a mark', (x) => [
    [isId(x.subject), 'it is in no subject'],
    [isText(x.name, 1, 80), 'it has no name'],
    [isNumber(x.weight, 0, 100), 'how much it counts is not valid'],
    [isNumber(x.most, 0.01, 10_000), 'the most you can get is not valid'],
    // A bonus can go over the top, but not without end.
    [x.got === null || isNumber(x.got, -10_000, (x.most as number) * 2), 'what you got is not valid'],
    [x.date === undefined || isDate(x.date), 'its date is not valid'],
    [x.group === undefined || isId(x.group), 'what it is one of is not valid'],
    [x.avg === undefined || isNumber(x.avg, -10_000, 20_000), 'the average of the class is not valid'],
  ]),
  materials: rules('something to study from', (x) => [
    [isId(x.subject), 'it is in no subject'],
    [isText(x.name, 1, 200), 'it has no name'],
    [x.folder === undefined || isText(x.folder, 1, 60), 'its folder is not valid'],
    [x.for === undefined || isId(x.for), 'what it is for is not valid'],
    [x.link === undefined || isLink(x.link), 'its link is not valid'],
    [x.file === undefined || (typeof x.file === 'string' && FILE.test(x.file)), 'its file is not valid'],
    [x.link !== undefined || x.file !== undefined, 'there is nothing to open'],
  ]),
  topics: rules('a topic', (x) => [
    [isId(x.subject), 'it is in no subject'],
    [isText(x.text, 1, 200), 'it has no words'],
    [x.done === null || isDate(x.done), 'when it was done is not valid'],
    [x.for === undefined || isId(x.for), 'what it is for is not valid'],
    [x.under === undefined || isId(x.under), 'what it is a part of is not valid'],
    [x.again === undefined || isText(x.again, 1, 40), 'when it was opened again is not valid'],
  ]),
  terms: rules('a semester that is over', (x) => [
    [isText(x.name, 1, 60), 'it has no name'],
    [isNumber(x.credits, 0, 1000), 'its credits are not valid'],
    [isNumber(x.points, 0, LIMITS.points), 'its average is not valid'],
  ]),
  spends: rules('a payment', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [x.time === null || isTime(x.time), 'its time is not valid'],
    [isText(x.what, 1, 120), 'it has no words'],
    [isMoney(x.amount), 'its amount is not valid'],
    [x.way === 'out' || x.way === 'in', 'it goes neither out nor in'],
    [isShort(x.kind), 'its kind is not valid'],
    [x.split === undefined || (Array.isArray(x.split) && x.split.length > 0 && x.split.length <= 30 && x.split.every((p) => isObject(p) && isText(p.who, 1, 40) && isMoney(p.part, 0)) && (x.split as { part: number }[]).reduce((sum, p) => sum + p.part, 0) <= (x.amount as number) + 0.005), 'how it is shared is not valid'],
    [x.paidBy === undefined || isText(x.paidBy, 1, 40), 'who paid is not valid'],
    [x.bill === undefined || isId(x.bill), 'its bill is not valid'],
    [x.due === undefined || isDate(x.due), 'when it was due is not valid'],
  ]),
  settles: rules('a repayment', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [isText(x.who, 1, 40), 'it is with no one'],
    [isMoney(x.amount), 'its amount is not valid'],
    [x.way === 'got' || x.way === 'gave', 'it goes neither way'],
  ]),
  bills: rules('a bill', (x) => [
    [isText(x.what, 1, 120), 'it has no words'],
    [isMoney(x.amount), 'its amount is not valid'],
    [isShort(x.kind), 'its kind is not valid'],
    [['week', 'month', 'year'].includes(x.every as string), 'how often it comes is not valid'],
    [isSpan(x.from, x.until), 'its dates are not valid'],
    [isDates(x.off), 'the days it is off are not valid'],
  ]),
  limits: rules('a limit', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [x.value === null || isMoney(x.value), 'its amount is not valid'],
  ]),
  leads: rules('a lead', (x) => [
    [isText(x.name, 1, 120), 'it has no name'],
    [x.person === undefined || isText(x.person, 1, 120), 'its person is not valid'],
    [x.role === undefined || isText(x.role, 1, 200), 'what it is about is not valid'],
    [isShort(x.kind), 'its kind is not valid'],
    [isShort(x.stage), 'how far it is is not valid'],
    [x.next === null || (isObject(x.next) && isDate(x.next.date) && isText(x.next.what, 1, 200)), 'its next step is not valid'],
    [x.link === undefined || isLink(x.link), 'its link is not valid'],
    [x.pay === undefined || isText(x.pay, 1, 120), 'what it pays is not valid'],
    [Array.isArray(x.touches) && x.touches.length <= 500 && x.touches.every((t) => isObject(t) && isDate(t.date) && ['sent', 'reply', 'met', 'note'].includes(t.way as string) && (t.text === undefined || isText(t.text, 1, 2000))), 'something that happened is not valid'],
  ]),
  finds: rules('a question to your days', (x) => [
    [isText(x.text, 1, 200), 'it has no words'],
    [Array.isArray(x.rules) && x.rules.length <= 20 && x.rules.every((r) => isObject(r) && isShort(r.row) && (r.from === null || isNumber(r.from, -1e9, 1e9)) && (r.to === null || isNumber(r.to, -1e9, 1e9))), 'what it asks is not valid'],
  ]),
  slips: rules('something kept for later', (x) => [
    [isDate(x.date), 'its date is not valid'],
    [isTime(x.time), 'its time is not valid'],
    [x.name === undefined || isText(x.name, 1, 200), 'its name is not valid'],
    [x.link === undefined || isLink(x.link), 'its link is not valid'],
    [x.name !== undefined || x.link !== undefined || (Array.isArray(x.parts) && x.parts.length > 0), 'there is nothing on it'],
    [x.must === undefined || typeof x.must === 'boolean', 'which side it is on is not valid'],
    [x.parts === undefined || (Array.isArray(x.parts) && x.parts.length <= MOST_PARTS && x.parts.every((p) => isObject(p) && isText(p.text, 0, 200) && (p.link === undefined || isLink(p.link)) && ((p.text as string).trim() !== '' || p.link !== undefined) && (p.done === null || isDate(p.done)))), 'one of its parts is not valid'],
    [x.note === undefined || isText(x.note, 1, MOST_NOTE), 'its note is not valid'],
    [x.minutes === undefined || (Number.isInteger(x.minutes) && isNumber(x.minutes, 1, 6000)), 'how long it takes is not valid'],
    [x.done === null || isDate(x.done), 'when you were done with it is not valid'],
  ]),
  mails: rules('something from a mail', (x) => [
    [typeof x.mail === 'string' && /^[0-9a-zA-Z_-]{6,40}$/.test(x.mail), 'which mail it was is not valid'],
    [isText(x.account, 0, 100) && isText(x.from, 0, 100), 'who wrote it is not valid'],
    [isDate(x.date), 'its date is not valid'],
    [isText(x.text, 1, 300), 'there is nothing in it'],
    [x.steps === undefined || (Array.isArray(x.steps) && x.steps.length <= 6 && x.steps.every((s) => isObject(s) && ['todos', 'marks', 'classes', 'leads'].includes(s.list as string) && problemWith[s.list as List](s.is) === null && (s.was === null || problemWith[s.list as List](s.was) === null))), 'what it changed is not valid'],
  ]),
  settings: rules('a setting', (x) => [[isText(x.value, 0, 200), 'its value is not valid']]),
}
export const nameOfOne: Record<List, string> = {
  workouts: 'workout', meals: 'meal', usuals: 'shelf meal', weights: 'weigh-in', steps: 'day of steps', water: 'day of water', sleeps: 'night', targets: 'target',
  supplements: 'supplement', doses: 'supplement log', wall: 'piece on the wall', todos: 'to-do',
  routines: 'daily task', semesters: 'semester', classes: 'class', breaks: 'break', days: 'day',
  subjects: 'subject', marks: 'mark', topics: 'topic', materials: 'material', terms: 'earlier semester', spends: 'payment', settles: 'repayment', bills: 'bill', limits: 'limit', leads: 'lead', finds: 'question to your days', slips: 'thing kept for later', mails: 'thing from your mail', settings: 'setting',
}

/** Reads a saved file, upgrading older versions. Throws a sentence that can be shown as it is. */
export function readSaved(x: unknown): Saved {
  if (!isObject(x) || x.app !== 'personal-app' || typeof x.version !== 'number') throw new Error('This is not a Personal App backup.')
  if (x.version > VERSION) throw new Error('This file was saved by a newer version of the app.')
  const health = x.health
  if (!isObject(health) || !Array.isArray(health.workouts)) throw new Error('This file has no workouts in it.')
  // Files from before there were meals, or anything newer, simply have none.
  const all = Object.fromEntries(lists.map((list) => [list, health[list] ?? []]))
  for (const list of lists) {
    const one = nameOfOne[list][0].toUpperCase() + nameOfOne[list].slice(1)
    const items = all[list]
    if (!Array.isArray(items)) throw new Error(`The ${list} in this file can’t be read.`)
    const ids = new Set<string>()
    items.forEach((x, i) => {
      const problem = problemWith[list](x)
      if (problem) throw new Error(`${one} ${i + 1} in this file can’t be read: ${problem}.`)
      if (ids.has(x.id)) throw new Error(`${one} ${i + 1} in this file is there twice.`)
      ids.add(x.id)
    })
  }
  return { ...x, health: { ...health, ...all } } as unknown as Saved
}
