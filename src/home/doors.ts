import { booksWidth } from '../art/Books'
import { moneyPlaces } from '../areas/MoneyWorld'
import { collegePlaces } from '../areas/CollegeWorld'
import { gymPlaces } from '../health/places'
import type { Place } from '../health/sides'
import { DAY, ground, HOME_FLOOR, type Pose, type Stage } from '../layout'
import { clamp } from '../motion'
import type { AreaId } from '../data/sample'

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

/**
 * The main page. You stand in front of Health's wall. Through its doorway is College's wall, through
 * the doorway in that one is Money's, and in Money's is a round one with the sun in it. The floor
 * runs through all of them.
 */
export function doorsOf(s: Stage) {
  const floor = s.h - HOME_FLOOR(s)
  const wall = floor - 150
  /** The feet of College's and Money's walls: further away, so higher up. */
  const foot2 = floor - 44
  const foot3 = floor - 78
  const arch: Door = { x0: 504, x1: s.w - 38, top: 142, foot: floor, curve: wall * 0.42 }
  const door: Door = { x0: s.w * 0.546, x1: s.w * 0.928, top: 142 + wall * 0.19, foot: foot2, curve: 0 }
  const gate = { x: s.w * 0.8, y: 150 + wall * 0.5, r: Math.min(119, wall * 0.235) }
  const fit = Math.min(1, wall / 500)
  const scale = 0.61 * fit
  const books: Pose = { x: Math.min(560, door.x0 - 22 - booksWidth * scale), y: foot2 + 8, scale }
  const coins: Pose = { x: door.x0 + 34, y: foot3 + 8, scale: 0.29 * fit }
  const feet = floor + 46
  const figure: Pose = { x: 190, y: feet, scale: (feet - 172) / 800 }
  const pitch = Math.min(96, (floor - 12 - 180) / 5)
  const niches = { x: 368, y: 180, w: 104, h: pitch - 11, pitch }
  return { floor, foot2, foot3, wall, arch, door, gate, books, coins, figure, niches }
}
export type Doors = ReturnType<typeof doorsOf>

/** Where the walls are once you have gone to an area, so that its own wall fills the screen. */
export function framesOf(s: Stage, d: Doors) {
  const ground2 = ground(s).inside
  const to = (scale: number, from: [number, number], at: [number, number]): Frame => ({ s: scale, x: at[0] - scale * from[0], y: at[1] - scale * from[1] })
  const still: Frame = { s: 1, x: 0, y: 0 }
  // The floor tips up, and the walls go up with its far edge.
  const up: Frame = { s: 1, x: 0, y: -80 - d.floor }
  const middle = (door: Door) => (door.x0 + door.x1) / 2
  const college = to(2.1, [d.door.x0, d.foot2], [s.w + 40, ground2])
  const { coins } = moneyPlaces(s)
  const money = to(coins.scale / d.coins.scale, [d.coins.x, d.foot3], [coins.x, ground2])
  return {
    front: { health: still, calendar: up, college: to(2.9, [middle(d.arch), d.floor], [s.w * 0.6, s.h + 70]), money: to(5, [middle(d.arch), d.floor], [s.w * 0.45, s.h + 240]) },
    mid: { health: still, calendar: up, college, money: to(3.1, [middle(d.door), d.foot2], [s.w / 2, s.h + 60]) },
    back: { health: still, calendar: up, college, money },
    books: { health: d.books, calendar: { ...d.books, y: d.books.y + up.y }, college: collegePlaces(s).books, money: { x: -s.w * 0.9, y: s.h + 60, scale: d.books.scale * 3.1 } },
    coins: { health: d.coins, calendar: { ...d.coins, y: d.coins.y + up.y }, college: { x: college.s * d.coins.x + college.x, y: college.s * d.coins.y + college.y, scale: d.coins.scale * college.s }, money: coins },
    gate: {
      health: { x: d.gate.x, y: d.gate.y, scale: 1 }, calendar: { x: d.gate.x, y: d.gate.y + up.y, scale: 1 },
      college: { x: college.s * d.gate.x + college.x, y: college.s * d.gate.y + college.y, scale: college.s },
      money: { x: s.w + d.gate.r * 3.2, y: s.h * 0.24, scale: 2.4 },
    },
    figure: { calendar: { ...d.figure, y: d.figure.y + up.y }, college: { x: -900, y: s.h + 400, scale: d.figure.scale * 2.9 }, money: { x: -2100, y: s.h + 700, scale: d.figure.scale * 5 } },
  }
}
export type Frames = ReturnType<typeof framesOf>

const areas: AreaId[] = ['health', 'college', 'calendar', 'money']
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
  curve ? `M${n(x0)} ${n(foot)}V${n(top + curve)}A${n((x1 - x0) / 2)} ${n(curve)} 0 0 1 ${n(x1)} ${n(top + curve)}V${n(foot)}Z` : `M${n(x0)} ${n(foot)}V${n(top)}H${n(x1)}V${n(foot)}Z`
/** How thick the wall is, seen from where you stand: more of its left side than of its right. */
export const inner = (d: Door, by: number): Door => ({ ...d, x0: d.x0 + 30 * by, x1: d.x1 - 9 * by, top: d.top + 17 * by })
/** The doorway in Health, turned into the gym's mirror. */
export function mirrorDoor(s: Stage): Door {
  const { mirror } = gymPlaces(s)
  return { x0: mirror.x - mirror.half, x1: mirror.x + mirror.half, top: mirror.top, foot: mirror.y, curve: mirror.half }
}

/** The day runs along the floor, from early morning to midnight. */
export const FLOOR = { from: 6, to: DAY.to }
export const floorAxis = (s: Stage) => ({ x0: 352, x1: s.w - 78 })
export function floorX(s: Stage, hour: number) {
  const { x0, x1 } = floorAxis(s)
  return x0 + ((clamp(hour, FLOOR.from, FLOOR.to) - FLOOR.from) / (FLOOR.to - FLOOR.from)) * (x1 - x0)
}
export function floorHour(s: Stage, x: number) {
  const { x0, x1 } = floorAxis(s)
  return clamp(FLOOR.from + ((x - x0) / (x1 - x0)) * (FLOOR.to - FLOOR.from), FLOOR.from, FLOOR.to)
}

/** The five places beside you in the wall. The gym is yourself. */
export const nicheIds = ['weight', 'food', 'steps', 'supplements', 'wall'] as const satisfies Place[]
export type NicheId = (typeof nicheIds)[number]
export const nicheBox = (d: Doors, i: number) => ({ x: d.niches.x, y: d.niches.y + i * d.niches.pitch, w: d.niches.w, h: d.niches.h })
