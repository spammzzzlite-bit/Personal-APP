import { takes, type Sum, type Takes } from '../college/sums'

/* What College and Money work out only for a narrow window: what there is room to say, and how. */

/** Which of these words along a line have room, each as wide as `wide` says. The last ones come first: the best grades, or the latest days. */
export function roomFor(at: number[], wide: (i: number) => number, gap = 4): boolean[] {
  const out = at.map(() => false)
  let free = Infinity
  for (const i of at.map((_, i) => i).sort((a, b) => at[b] - at[a])) {
    if (at[i] + wide(i) / 2 > free) continue
    out[i] = true
    free = at[i] - wide(i) / 2 - gap
  }
  return out
}

/** What every grade takes that isn't yours yet and still can be, the best first. `at` is its place in the scale. */
export function grasp(sum: Sum, cuts: number[]): { at: number; takes: Extract<Takes, { is: 'takes' }> }[] {
  return cuts.flatMap((cut, at) => {
    const t = takes(sum, cut)
    return t.is === 'takes' ? [{ at, takes: t }] : []
  })
}

/** The average over all semesters after every bit of them, by credits: `along` is how far into its semester, `each` how many points one has. */
export function settling(steps: { credits: number; points: number }[], each = 12): { step: number; along: number; points: number }[] {
  const out: { step: number; along: number; points: number }[] = []
  let [sum, credits] = [0, 0]
  steps.forEach((s, step) => {
    for (let i = out.length ? 1 : 0; i <= each; i++) {
      const c = (s.credits * i) / each
      out.push({ step, along: i / each, points: credits + c ? (sum + c * s.points) / (credits + c) : s.points })
    }
    sum += s.credits * s.points
    credits += s.credits
  })
  return out
}

/** Widths side by side, each by how much it counts, but the last one wide enough to be taken hold of. */
export function widths(counts: number[], room: number, least: number): number[] {
  const all = counts.reduce((a, b) => a + b, 0) || 1
  const last = counts.at(-1) ?? 0
  const wide = Math.max((last / all) * room, counts.length > 1 ? Math.min(least, room / 2) : room)
  return counts.map((n, i) => (i === counts.length - 1 ? wide : (n / (all - last || 1)) * (room - wide)))
}

/** An amount in as few signs as possible, for a scale: "5k", "1.5L" in rupees, "2M" elsewhere. In hundredths. */
export function shortMoney(c: number, sign: string): string {
  const n = Math.round(c / 100)
  const say = (by: number, unit: string) => `${Math.round((n / by) * 10) / 10}${unit}`
  if (sign === '₹') return n >= 1e7 ? say(1e7, 'Cr') : n >= 1e5 ? say(1e5, 'L') : n >= 1e3 ? say(1e3, 'k') : String(n)
  return n >= 1e6 ? say(1e6, 'M') : n >= 1e3 ? say(1e3, 'k') : String(n)
}

/** Which days of a month have their number below them: some round ones that are `apart` days from it, and the one it is about. From 0. */
export function daysToSay(n: number, about: number | null, apart = 2): number[] {
  const round = [0, 4, 9, 14, 19, 24, n - 1]
  return about === null ? round : [...round.filter((i) => Math.abs(i - about) >= apart), about].sort((a, b) => a - b)
}

/** Below this the pages are laid out one under the other instead of on a stage. */
export const isSmall = (width: number, height: number) => width < 720 || (width < 1000 && width / height < 0.95)
