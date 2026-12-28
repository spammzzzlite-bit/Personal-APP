import { booksWidth } from '../art/Books'
import { rackSize } from '../art/Letters'
import { stairsHeight } from '../art/Stairs'
import type { Place } from '../health/sides'
import { ground, HOME_FLOOR, type Pose, type Stage } from '../layout'
import { clamp } from '../motion'
import type { AreaId } from '../modules'

/** How far you have gone to each area: 1 in it, 0 away from it. What is missing to 1 is the main page. */
export type Gone = Record<AreaId, number>

/** A doorway: its sides, its top and its foot, and how high the curve at the top is. */
export interface Door {
  x0: number
  x1: number
  top: number
  foot: number
  curve: number
}
/** Where a wall is on the screen: a point p of it is at s * p + (x, y). */
interface Frame {
  s: number
  x: number
  y: number
}

/** Everything on the walls begins on this line, under the words, and grows with the window up to a point. */
const TOP = 176
const TALLEST = 620

/**
 * The main page. You stand in front of Health's wall, beside a cabinet with what else belongs to Health. Through the
 * doorway is College's wall, with this semester's books on its floor and a rack of letters for Outreach. Through the
 * doorway between them is Money's, with a month of stairs and a round window, from which you look out over all your
 * days: Patterns. The four stand beside each other, each under its name, and the names stand on one line.
 */
export function doorsOf(s: Stage, talk = false) {
  const floor = s.h - HOME_FLOOR(s)
  const wall = Math.min(floor - TOP, TALLEST)
  const top = floor - wall
  /** The feet of College's and Money's walls: further away, so higher up. */
  const foot2 = floor - 44
  const foot3 = floor - 78
  const arch: Door = { x0: 504, x1: s.w - 38, top, foot: floor, curve: 112 }
  const from = arch.x0 + 30
  const wide = arch.x1 - 9 - from
  const door: Door = { x0: from + wide * 0.31, x1: from + wide * 0.812, top: top + 29, foot: foot2, curve: 0 }
  const names = top + 55
  /** Where the things begin, under their names. When the room explains itself (`talk`) the words need more. */
  const under = names + (talk ? 92 : 56)
  const fit = Math.min(1.4, wall / 398)
  const books: Pose = { x: from + 30, y: foot2 + 8, scale: Math.min(0.57 * fit, (door.x0 - 24 - from - 30) / booksWidth) }
  const [in0, in1] = [door.x0 + 22, door.x1 - 7]
  const r = Math.min(74 * fit, (in1 - in0) * 0.19, (foot3 - 16 - under) / 2 - 11)
  const gate = { x: in1 - 24 - r - 11, y: (under + foot3 - 16) / 2, r }
  const stairsAt = in0 + 22
  const stairs: Pose = { x: stairsAt, y: foot3, scale: Math.min(0.42 * fit, (foot3 - under - 10) / stairsHeight) }
  /** How wide a whole month may get, in its own units. */
  const month = (gate.x - r - 32 - stairsAt) / stairs.scale
  const rackAt = door.x1 + 24
  const rackScale = Math.min(1.1, (arch.x1 - 32 - rackAt) / rackSize.w)
  const rack: Pose = { x: rackAt, y: gate.y - (rackSize.h * rackScale) / 2, scale: rackScale }
  const feet = floor + 46
  const figure: Pose = { x: 190, y: feet, scale: (feet - top + 4) / 800 }
  const pitch = wall / 4
  const cabinet = { x: 352, w: 116, pitch, floor }
  return { floor, foot2, foot3, wall, top, names, arch, door, gate, books, stairs, month, rack, figure, cabinet }
}
export type Doors = ReturnType<typeof doorsOf>

const areas: AreaId[] = ['health', 'college', 'calendar', 'money', 'outreach', 'patterns']
/** Where something on a wall is when the wall is there. */
const on = (f: Frame, p: Pose): Pose => ({ x: f.s * p.x + f.x, y: f.s * p.y + f.y, scale: p.scale * f.s })

/** Where the walls are once you have gone to an area. By then the quiet ground of its page is there, so only the way counts. */
export function framesOf(s: Stage, d: Doors) {
  const ground2 = ground(s).inside
  const to = (scale: number, from: [number, number], at: [number, number]): Frame => ({ s: scale, x: at[0] - scale * from[0], y: at[1] - scale * from[1] })
  const still: Frame = { s: 1, x: 0, y: 0 }
  // The floor tips up, and the walls go up with its far edge.
  const up: Frame = { s: 1, x: 0, y: -80 - d.floor }
  const middle = (door: Door) => (door.x0 + door.x1) / 2
  const rack: [number, number] = [d.rack.x + (rackSize.w * d.rack.scale) / 2, d.rack.y + (rackSize.h * d.rack.scale) / 2]
  const front = {
    health: still, calendar: up, college: to(2.9, [middle(d.arch), d.floor], [s.w * 0.6, s.h + 70]), money: to(5, [middle(d.arch), d.floor], [s.w * 0.45, s.h + 240]),
    outreach: to(2.8, rack, [s.w * 0.5, s.h * 0.42]), patterns: to(6.4, [d.gate.x, d.gate.y], [s.w * 0.5, s.h * 0.44]),
  }
  const mid = {
    health: still, calendar: up, college: to(2.1, [d.books.x, d.foot2], [s.w * 0.2, ground2]), money: to(3.1, [middle(d.door), d.foot2], [s.w / 2, s.h + 60]),
    outreach: to(4.4, rack, [s.w * 0.5, s.h * 0.42]), patterns: to(5.2, [d.gate.x, d.gate.y], [s.w * 0.5, s.h * 0.44]),
  }
  const back = { ...mid, money: to(3, [d.stairs.x, d.foot3], [s.w * 0.36, ground2]), patterns: to(4.4, [d.gate.x, d.gate.y], [s.w * 0.5, s.h * 0.44]) }
  const all = <T,>(of: (id: AreaId) => T) => Object.fromEntries(areas.map((id) => [id, of(id)])) as Record<AreaId, T>
  return {
    front, mid, back,
    books: all((id) => on(mid[id], d.books)),
    rack: all((id) => on(mid[id], d.rack)),
    stairs: all((id) => on(back[id], d.stairs)),
    gate: all((id) => on(back[id], { x: d.gate.x, y: d.gate.y, scale: 1 })),
    figure: {
      calendar: { ...d.figure, y: d.figure.y + up.y }, college: { x: -900, y: s.h + 400, scale: d.figure.scale * 2.9 }, money: { x: -2100, y: s.h + 700, scale: d.figure.scale * 5 },
      outreach: { x: -1100, y: s.h + 500, scale: d.figure.scale * 2.8 }, patterns: { x: -3200, y: s.h + 900, scale: d.figure.scale * 6 },
    },
  }
}
export type Frames = ReturnType<typeof framesOf>

/** Mixes where something is by how far you have gone. Straight lines, so walking never swerves. */
export function mix<T extends object>(home: T, by: Partial<Record<AreaId, T>>, gone: Gone): T {
  const out = { ...home } as Record<string, number>
  const from = home as Record<string, number>
  for (const id of areas) {
    const to = by[id] as Record<string, number> | undefined
    if (to && gone[id]) for (const key in from) out[key] += (to[key] - from[key]) * gone[id]
  }
  return out as T
}
export const HERE: Frame = { s: 1, x: 0, y: 0 }
export const through = (f: Frame, d: Door): Door => ({ x0: d.x0 * f.s + f.x, x1: d.x1 * f.s + f.x, top: d.top * f.s + f.y, foot: d.foot * f.s + f.y, curve: d.curve * f.s })

const n = (v: number) => v.toFixed(1)
export const doorPath = ({ x0, x1, top, foot, curve }: Door) =>
  curve ? `M${n(x0)} ${n(foot)}V${n(top + curve)}A${n(curve)} ${n(curve)} 0 0 1 ${n(x0 + curve)} ${n(top)}H${n(x1 - curve)}A${n(curve)} ${n(curve)} 0 0 1 ${n(x1)} ${n(top + curve)}V${n(foot)}Z` : `M${n(x0)} ${n(foot)}V${n(top)}H${n(x1)}V${n(foot)}Z`
/** How thick the wall is, seen from where you stand: more of its left side than of its right. */
export const inner = (d: Door, by: number): Door => ({ ...d, x0: d.x0 + 30 * by, x1: d.x1 - 9 * by, top: d.top + 15 * by, curve: d.curve && d.curve - 10 * by })
/** The day runs along the floor, from early morning until you go to sleep. */
export const FLOOR = 6
export const floorAxis = (s: Stage) => ({ x0: 352, x1: s.w - 78 })
export function floorX(s: Stage, hour: number) {
  const { x0, x1 } = floorAxis(s)
  return x0 + ((clamp(hour, FLOOR, s.to) - FLOOR) / (s.to - FLOOR)) * (x1 - x0)
}
export function floorHour(s: Stage, x: number) {
  const { x0, x1 } = floorAxis(s)
  return clamp(FLOOR + ((x - x0) / (x1 - x0)) * (s.to - FLOOR), FLOOR, s.to)
}

/** What stands beside you in the wall. The gym is yourself, and the weight, which has a niche of its own, leads to Daily. */
export const nicheIds = ['weight', 'food', 'daily', 'wall'] as const
export type NicheId = (typeof nicheIds)[number]
export const placeOfNiche = (id: NicheId): Place => (id === 'weight' ? 'daily' : id)
/** How thick the cabinet's side is: the wall is seen from the same place as the doorway. */
export const SIDE = 11
/** The shelves of the cabinet, from the top. Those without anything in them stay plain. */
export const nicheBox = ({ cabinet: c }: Doors, i: number) => ({ x: c.x + SIDE, y: c.floor - (nicheIds.length - i) * c.pitch, w: c.w - SIDE - 3, h: c.pitch })
