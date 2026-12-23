import type { Store } from '../data/store'
import { addDays } from '../data/dates'
import type { Muscle } from '../health/muscles'
import { minutesOf, quickPicks } from '../health/workouts'
import { kindOf, roleOf } from '../todos/words'
import { isBig, sessionName } from './days'
import { partOf, type PartId } from '../day/parts'

/** What can be put up in the Calendar. Each is a piece of glass above the day: pull it onto the day, or click it. */
export const pieces = [
  { id: 'study', name: 'Study', kind: 'study', role: null, text: 'Study', in: ['plan', 'did'] },
  { id: 'gym', name: 'Gym', kind: 'gym', role: null, text: 'Gym', in: ['plan', 'did'] },
  { id: 'fun', name: 'Backchodi', kind: 'fun', role: null, text: 'Backchodi', in: ['plan', 'did'] },
  { id: 'todo', name: 'To-do', kind: 'plain', role: null, text: '', in: ['plan'] },
  { id: 'exam', name: 'Exam', kind: 'study', role: 'exam', text: '', in: ['plan'] },
  { id: 'due', name: 'Assignment', kind: 'study', role: 'due', text: '', in: ['plan'] },
  { id: 'class', name: 'Class', kind: 'study', role: null, text: '', in: ['plan'] },
  { id: 'meal', name: 'Food', kind: 'meal', role: null, text: '', in: ['did'] },
  { id: 'other', name: 'Something else', kind: 'plain', role: null, text: '', in: ['did'] },
] as const satisfies { id: string; name: string; kind: string; role: string | null; text: string; in: ('plan' | 'did')[] }[]
export type Piece = (typeof pieces)[number]
export type PieceId = Piece['id']
export type Mode = 'plan' | 'did'
export const pieceOf = (id: PieceId) => pieces.find((p) => p.id === id)!
/** Which questions something asks, going by what it is. */
export const pieceFor = (kind: string, role?: string | null): PieceId =>
  role === 'exam' ? 'exam' : role === 'due' ? 'due' : kind === 'study' || kind === 'gym' || kind === 'fun' ? kind : 'todo'

export const lengths = [30, 60, 90, 120, 180, 240]

/** Something to click for "what": the words it gives, and what was trained. */
export interface What {
  name: string
  text: string
  muscles?: Muscle[]
}
const lower = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)
const unique = (list: string[]) => {
  const seen = new Set<string>()
  return list.filter((t) => t.trim() && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
}
/** Your subjects: from the timetable, the exams, and what you studied before. */
export function subjects(store: Store, today: string): string[] {
  const classes = store.classes.filter((c) => !c.until || c.until >= today).map((c) => c.name.replace(/\s+(?:labs?|lectures?|tutorials?|class)$/i, ''))
  const exams = store.todos.filter((t) => roleOf(t) === 'exam' && t.date >= addDays(today, -30)).map((t) => sessionName(t).replace(/^Study\s+/, ''))
  const before = store.todos.filter((t) => t.kind === 'study' && !isBig(t)).sort((a, b) => b.date.localeCompare(a.date)).flatMap((t) => t.text.match(/^(?:study|revise)\s+(?:for\s+)?(\S+)$/i)?.[1] ?? [])
  return unique([...classes, ...exams, ...before].map((t) => t[0].toUpperCase() + t.slice(1)))
}
export function whatsFor(id: PieceId, store: Store, today: string): What[] {
  if (id === 'gym') return quickPicks(store.workouts, today).map((p) => ({ name: p.name, text: p.name, muscles: p.muscles }))
  if (id === 'fun') {
    const own = store.todos.filter((t) => t.kind === 'fun' && t.text !== 'Backchodi').sort((a, b) => b.created.localeCompare(a.created)).map((t) => t.text)
    return unique([...own.slice(0, 3), 'Friends', 'Gaming', 'Reels', 'Series', 'Chai']).slice(0, 6).map((name) => ({ name, text: name }))
  }
  const names = subjects(store, today)
  if (id === 'study') return names.map((name) => ({ name, text: `Study ${lower(name)}` }))
  return names.map((name) => ({ name, text: name }))
}
/** An exam can be called more than one thing. */
export const calls: Partial<Record<PieceId, string[]>> = { exam: ['exam', 'midsem', 'endsem', 'quiz'], due: ['assignment', 'lab report', 'project', 'essay'] }
/** "Physics midsem" taken apart again. */
export function called(id: PieceId, text: string): { of: string; as: string } {
  const all = calls[id] ?? []
  const as = all.find((c) => text.toLowerCase().endsWith(c)) ?? all[0] ?? ''
  return { of: text.toLowerCase().endsWith(as) ? text.slice(0, text.length - as.length).trim() : text.trim(), as }
}

/** The part of the day you usually do this in. */
export function usualPart(store: Store, kind: string): PartId {
  const hours = (kind === 'gym'
    ? store.workouts.map((w) => ({ on: w.date, at: w.start }))
    : store.todos.filter((t) => t.kind === kind && t.done && t.time && !isBig(t)).map((t) => ({ on: t.date, at: t.did?.start ?? t.time! }))
  ).sort((a, b) => b.on.localeCompare(a.on)).slice(0, 7).map((x) => minutesOf(x.at) / 60).sort((a, b) => a - b)
  if (hours.length > 1) return partOf(hours[Math.floor(hours.length / 2)])
  return kind === 'fun' ? 'night' : 'evening'
}
/** The muscles behind "Leg day", so that typing it is as good as clicking it. */
export const musclesIn = (text: string, store: Store, today: string): Muscle[] | null =>
  kindOf(text) === 'gym' ? whatsFor('gym', store, today).find((w) => text.toLowerCase().includes(w.name.toLowerCase()))?.muscles ?? null : null
