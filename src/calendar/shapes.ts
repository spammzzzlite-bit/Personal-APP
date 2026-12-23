import { hourX, type Stage } from '../layout'
import { clamp } from '../motion'

/** A window in the wall. Always the same kind of path, so one can turn into another. */
export function pane(x0: number, x1: number, top: number, foot: number, most: number): string {
  const r = (x1 - x0) / 2
  const c = Math.min(r * 0.8, most, (foot - top) * 0.6)
  const q = Math.min(r, most * 1.25)
  const n = (v: number) => v.toFixed(1)
  return `M${n(x0)} ${n(foot)}V${n(top + c)}Q${n(x0)} ${n(top)} ${n(x0 + q)} ${n(top)}H${n(x1 - q)}Q${n(x1)} ${n(top)} ${n(x1)} ${n(top + c)}V${n(foot)}Z`
}
/** Something standing in it: an arch from 0 to w, on a foot at 0. */
export function arch(w: number, h: number): string {
  const r = w / 2
  const c = Math.min(r * 0.78, h * 0.5)
  return `M0 0V${(-(h - c)).toFixed(1)}A${r.toFixed(1)} ${c.toFixed(1)} 0 0 1 ${w.toFixed(1)} ${(-(h - c)).toFixed(1)}V0Z`
}
/** For CSS, where it can move from one shape to the next. */
export const as = (d: string) => ({ d: `path("${d}")` }) as React.CSSProperties

/** Where the parts of each view are. */
export const TRAY_Y = 178
export const HOURS_Y = 238
export const dayPlaces = (s: Stage) => ({ top: 276, foot: s.h - 254, sill: s.h - 98 })
export function weekPlaces(s: Stage) {
  const top = 270
  const pitch = (s.h - 14 - top) / 7
  return { top, pitch, h: pitch - 31 }
}
export const planPlaces = (s: Stage) => ({ today: { top: 266, foot: 308 }, sill: 424, tomorrow: { top: 474, foot: s.h - 102 } })
/** Where the names of the days stand. */
export const LEFT = 48

/** Where a stretch of hours is, wide enough to hit. */
export function stretch(s: Stage, from: number, to: number, least = 22) {
  const [a, b] = [hourX(s, from), hourX(s, to)]
  const w = Math.max(least, b - a)
  return { x: b - a < least ? clamp((a + b) / 2 - least / 2, hourX(s, s.from), hourX(s, s.to) - least) : a, w }
}

/** Names under things: as wide as they need, and never over each other. They move aside first, and get shorter only when that would take them too far. */
export function spread(items: { x: number; want: number }[], least: number, lo: number, hi: number): { x: number; w: number }[] {
  const wide = items.map((o) => o.want)
  for (let round = 0; ; round++) {
    // Those that touch become one group, which stands in the middle of where its parts want to be.
    const groups: { from: number; to: number; w: number; sum: number }[] = []
    items.forEach((o, i) => {
      let g = { from: i, to: i, w: wide[i], sum: o.x - wide[i] / 2 }
      const left = (q: typeof g) => clamp(q.sum / (q.to - q.from + 1), lo, Math.max(lo, hi - q.w))
      while (groups.length && left(groups.at(-1)!) + groups.at(-1)!.w > left(g)) {
        const was = groups.pop()!
        g = { from: was.from, to: g.to, w: was.w + g.w, sum: was.sum + g.sum - (g.to - g.from + 1) * was.w }
      }
      groups.push(g)
    })
    const out = groups.flatMap((g) => {
      let at = clamp(g.sum / (g.to - g.from + 1), lo, Math.max(lo, hi - g.w))
      return items.slice(g.from, g.to + 1).map((_, k) => {
        const w = wide[g.from + k]
        at += w
        return { x: at - w / 2, w }
      })
    })
    const far = out.map((o, i) => Math.abs(o.x - items[i].x) - 30 - o.w * 0.2)
    const worst = Math.max(0, ...far)
    if (worst <= 0 || round > 16 || wide.every((w) => w <= least)) {
      // Whoever has room left after all takes it.
      out.forEach((o, i) => {
        const left = i ? out[i - 1].x + out[i - 1].w / 2 : lo
        const right = i + 1 < out.length ? out[i + 1].x - out[i + 1].w / 2 : hi
        o.w = Math.max(o.w, Math.min(items[i].want, 2 * Math.min(o.x - left, right - o.x)))
      })
      return out
    }
    // The longest ones around it give way.
    const at = far.indexOf(worst)
    const g = groups.find((q) => at >= q.from && at <= q.to)!
    const most = Math.max(...wide.slice(g.from, g.to + 1))
    for (let i = g.from; i <= g.to; i++) if (wide[i] > most * 0.85) wide[i] = Math.max(Math.min(least, wide[i]), wide[i] * 0.88)
  }
}
