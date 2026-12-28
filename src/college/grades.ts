import { LIMITS, type Subject } from '../data/format'

/** A grade: what it is called, what it counts in an average, and from how many of 100 it begins. */
export interface Grade {
  name: string
  points: number
  from: number
}
/** What stands there until you set your own. The cut-offs are a guess, and the page says so. */
export const USUAL: Grade[] = [['A', 10, 80], ['A-', 9, 70], ['B', 8, 60], ['B-', 7, 50], ['C', 6, 40], ['C-', 5, 35], ['D', 4, 30], ['E', 2, 0]].map(([name, points, from]) => ({ name, points, from }) as Grade)
export const MOST_GRADES = 12
const NAME = /^[^\s,]{1,4}$/

/** "A 10 80, A- 9 70": how your grades are kept in the settings. */
export const scaleText = (scale: Grade[]) => scale.map((g) => `${g.name} ${g.points} ${g.from}`).join(', ')
/** null when it can't be read, and then the usual ones stand there again. The last grade always begins at 0. */
export function readScale(text: string | undefined): Grade[] | null {
  if (!text) return null
  const all = text.split(',').map((x) => x.trim().split(/\s+/))
  if (all.length < 2 || all.length > MOST_GRADES || all.some((x) => x.length !== 3)) return null
  const scale = all.map(([name, points, from]) => ({ name, points: Number(points), from: Number(from) }))
  const fine = scale.every((g, i) => NAME.test(g.name) && g.points >= 0 && g.points <= LIMITS.points && g.from >= 0 && g.from <= 100 && (!i || g.from <= scale[i - 1].from))
  if (!fine || new Set(scale.map((g) => g.name.toLowerCase())).size !== scale.length) return null
  return scale.map((g, i) => (i === scale.length - 1 ? { ...g, from: 0 } : g))
}
/** Whether it can be kept: read back it has to be the same. */
export const fitsScale = (scale: Grade[]) => {
  const text = scaleText(scale)
  return text.length <= 200 && readScale(text) !== null
}

/** Where the grades of a subject begin: its own, or the usual ones. A grade that came later has no own cut yet. */
export function cutsOf(subject: Pick<Subject, 'cuts'> | null, scale: Grade[]): number[] {
  const own = subject?.cuts
  let least = 100
  return scale.map((g, i) => (least = i === scale.length - 1 ? 0 : Math.min(least, own?.[i] ?? g.from)))
}
/** Which grade so many of 100 are. */
export function gradeAt(total: number, cuts: number[]): number {
  const at = cuts.findIndex((c) => total >= c - 1e-6)
  return at < 0 ? cuts.length - 1 : at
}
/** Moves where a grade begins. It stays between the ones beside it. */
export function moveCut(cuts: number[], i: number, to: number): number[] {
  const [under, over] = [cuts[i + 1] ?? 0, cuts[i - 1] ?? 100]
  const least = Math.min(under + 1, over)
  const most = i ? Math.max(over - 1, least) : 100
  return cuts.map((c, k) => (k === i ? Math.min(most, Math.max(least, to)) : c))
}
