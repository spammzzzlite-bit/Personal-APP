import { gymPlaces } from '../health/places'
import type { Pose, Stage } from '../layout'
import { lerp } from '../motion'

type P = readonly [x: number, y: number]

/** The hill in Steps: a path that swings from side to side up to the flag, and what is beyond it. */
export function stepsPlaces(s: Stage) {
  const { days } = gymPlaces(s)
  const floor = days.top + 3
  const cx = s.w * 0.5
  const top = 214 + (floor - 628) * 0.22
  const rise = floor - 6 - top
  const swing = Math.min(400, s.w * 0.24)
  const N = 480

  // Sampled closely, then measured, so walking is as fast on every stretch.
  const raw: { p: P; near: number }[] = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N
    const up = 1 - (1 - t) ** 1.45
    const reach = swing * (1 - up) ** 0.82
    return { p: [cx + reach * Math.sin(-Math.PI / 2 + t * Math.PI * 3.5), floor - 6 - rise * up], near: 1 - up }
  })
  let sum = 0
  const at = raw.map(({ p }, i) => (sum += i ? Math.hypot(p[0] - raw[i - 1].p[0], p[1] - raw[i - 1].p[1]) : 0))
  const point = (share: number) => {
    const want = Math.min(1, Math.max(0, share)) * sum
    let [a, b] = [0, N]
    while (b - a > 1) {
      const mid = (a + b) >> 1
      if (at[mid] < want) a = mid
      else b = mid
    }
    const t = (want - at[a]) / Math.max(1e-6, at[b] - at[a])
    const [p, q] = [raw[a], raw[b]]
    return { x: lerp(p.p[0], q.p[0], t), y: lerp(p.p[1], q.p[1], t), near: lerp(p.near, q.near, t), turn: Math.atan2(q.p[1] - p.p[1], q.p[0] - p.p[0]) }
  }
  const half = (near: number) => 5.5 + near * 19

  /** The walked part of the path, as a shape that narrows into the distance. */
  const ribbon = (to: number, extra = 0) => {
    const n = Math.max(2, Math.ceil(to * 260))
    const left: string[] = []
    const right: string[] = []
    for (let i = 0; i <= n; i++) {
      const { x, y, near, turn } = point((i / n) * to)
      const w = half(near) + extra
      // Seen from the front, a path that runs across looks flatter than one that runs away.
      const [dx, dy] = [-Math.sin(turn) * w, Math.cos(turn) * w * 0.62]
      left.push(`${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`)
      right.push(`${(x - dx).toFixed(1)} ${(y - dy).toFixed(1)}`)
    }
    return `M${left.join('L')}L${right.reverse().join('L')}Z`
  }

  const side = (dir: 1 | -1) =>
    Array.from({ length: 41 }, (_, i) => {
      const up = i / 40
      const w = swing * (1 - up) ** 0.82 + 52 + 40 * (1 - up) + 330 * (1 - up) ** 7
      return `${(cx + dir * w).toFixed(1)} ${(floor + 8 - (rise + 12) * up ** 0.98).toFixed(1)}`
    })
  const land = `M${side(-1).join('L')}Q${cx} ${top - 26} ${side(1).reverse().join('L')}V${s.h}H${cx - swing - 420}Z`

  /** Beyond the flag you walk on clouds, one for every thousand steps. */
  const clouds = Array.from({ length: 6 }, (_, i) => ({ x: cx + 152 + i * 57, y: top + 4 - Math.sin((i + 1) * 0.4) * 66 }))
  return {
    days, floor, cx, top, point, half, ribbon, land, clouds,
    flag: { x: cx + 5, y: top - 2 },
    sun: { r: 118, low: top + 150, high: top - 14 },
    card: { x: s.w - 48 - 244, y: 92, w: 244, h: 164 },
  }
}
export type StepsPlaces = ReturnType<typeof stepsPlaces>

/** Where you stand when you are that far. */
export function walkAt(p: StepsPlaces, walk: number): Pose {
  if (walk <= 1) {
    const { x, y, near } = p.point(walk)
    // You don't stand on the flagpole.
    return { x: x - 24 * Math.max(0, walk - 0.9) * 10, y: y + 3, scale: 0.105 + near * 0.105 }
  }
  const over = Math.min(p.clouds.length, (walk - 1) / CLOUD)
  const spots = [{ x: p.cx - 24, y: p.top + 1 }, ...p.clouds]
  const i = Math.min(spots.length - 2, Math.floor(over))
  const t = over - i
  // From one cloud to the next is a jump.
  return { x: lerp(spots[i].x, spots[i + 1].x, t), y: lerp(spots[i].y, spots[i + 1].y, t) - Math.sin(t * Math.PI) * 26, scale: 0.105 }
}
/** How much `walk` grows from one cloud to the next. */
export const CLOUD = 0.12

/** How far a day's steps bring you. */
export function walkFor(count: number, target: number) {
  if (count <= target) return count / target
  return 1 + Math.min(6, Math.floor((count - target) / 1000)) * CLOUD
}
