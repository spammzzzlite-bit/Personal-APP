import { hourX, type Stage } from '../layout'
import { LAST, TURN } from '../data/dates'
import { CALENDAR } from '../desk/fold'
import { clamp } from '../motion'

export type Shows = 'day' | 'week'
/** Where the names on the left stand. */
export const LEFT = 36
/** The Calendar always shows the whole day, from the hour it begins to the hour the next one does. */
export const calendarStage = (s: Stage, view: Shows): Stage => ({ ...s, from: Math.min(TURN, s.from), to: LAST, x0: view === 'day' ? 112 : 404, x1: view === 'day' ? s.w - 48 : s.w - 150 })

/** The parts of each view under the ground. */
export const LINE_Y = CALENDAR + 12
export const RULER_Y = LINE_Y + 60
const TOP = RULER_Y + 30
/** On how many steps the names of classes stand at most, and how tall one is. */
export const NAMES = { day: { most: 5, tall: 18, top: 25 }, week: { most: 2, tall: 14, top: 13 } }
/** How tall the classes of a day are with their names. */
export const classesTall = (rows: number, big: boolean) => { const n = big ? NAMES.day : NAMES.week; return rows ? n.top + rows * n.tall + (big ? 9 : 2) : big ? 12 : 6 }
/** A lane of the day, and the space to the next. */
const LANE = 52
/** The hours of a day are only as tall as what lies in them, and never more than half of the page. Under them is the queue, down to what Health says. */
export function dayPlaces(s: Stage, lanes: number, classes: number) {
  const most = (s.h - TOP) * 0.5
  const foot = Math.round(TOP + Math.min(most, classesTall(classes, true) + Math.max(classes ? 1 : 2, lanes) * LANE + 8))
  return { top: TOP, foot, queue: foot + (s.h < 820 ? 14 : 22), last: s.h - 46 }
}
export function weekPlaces(s: Stage) {
  const pitch = (s.h - 10 - TOP) / 7
  return { top: TOP, pitch, h: pitch }
}

/** Where a stretch of hours is, wide enough to hit. */
export function stretch(s: Stage, from: number, to: number, least = 12) {
  const [a, b] = [hourX(s, from), hourX(s, to)]
  const w = Math.max(least, b - a)
  return { x: b - a < least ? clamp((a + b) / 2 - least / 2, hourX(s, s.from), hourX(s, s.to) - least) : a, w }
}

const canvas = document.createElement('canvas').getContext('2d')!
const known = new Map<string, number>()
/** How wide words are, in a size and weight of the text font. */
export function wide(text: string, size: number, weight = 500): number {
  const key = `${weight} ${size} ${text}`
  let w = known.get(key)
  if (w === undefined) {
    canvas.font = `${weight} ${size}px "Instrument Sans Variable", sans-serif`
    w = Math.ceil(canvas.measureText(text).width) + 1
    if (known.size > 2000) known.clear()
    known.set(key, w)
  }
  return w
}

export interface Item {
  key: string
  x: number
  w: number
  /** How wide its words are, with the space around them. */
  text: number
  /** What still belongs to it on its right, where no words can stand. */
  after?: number
}
export interface Placed {
  lane: number
  /** Its words stand in the bar, or beside it when they don't fit. */
  side: 'in' | 'right' | 'left'
  /** How much room the words have. */
  room: number
}
const GAP = 6
/**
 * Gives everything a lane so that nothing covers anything else, its words included. With more lanes than
 * there is room for, the words beside the bars get shorter first.
 */
export function pack(items: Item[], lo: number, hi: number, most: number, crowded = most): { at: Map<string, Placed>; lanes: number } {
  const sorted = [...items].sort((a, b) => a.x - b.x || b.w - a.w)
  let last = { at: new Map<string, Placed>(), lanes: 1 }
  // First everything in full, then a little shorter, then in thinner lanes, and only then as short as it takes.
  for (const [cap, enough] of [[Infinity, most], [200, most], [Infinity, crowded], [200, crowded], [150, crowded], [110, crowded], [76, crowded], [0, crowded]]) {
    const at = new Map<string, Placed>()
    const lanes: [number, number][][] = []
    for (const it of sorted) {
      const want = Math.min(it.text, cap)
      let [side, room, from, to]: [Placed['side'], number, number, number] = ['in', it.w, it.x, it.x + it.w + (it.after ?? 0)]
      if (want > it.w) {
        if (to + want <= hi) [side, room, to] = ['right', want, to + want]
        else if (from - want >= lo) [side, room, from] = ['left', want, from - want]
      }
      let lane = lanes.findIndex((l) => l.every(([a, b]) => to + GAP <= a || from >= b + GAP))
      if (lane < 0) lane = lanes.push([]) - 1
      lanes[lane].push([from, to])
      at.set(it.key, { lane, side, room })
    }
    last = { at, lanes: Math.max(1, lanes.length) }
    if (lanes.length <= enough) break
  }
  return last
}
/** The first lane in which nothing stands between two places. */
export function freeLane(items: Item[], placed: { at: Map<string, Placed>; lanes: number }, x: number, w: number): number {
  for (let lane = 0; lane <= placed.lanes; lane++) {
    if (items.every((it) => {
      const p = placed.at.get(it.key)!
      if (p.lane !== lane) return true
      const [a, b] = [it.x - (p.side === 'left' ? p.room : 0), it.x + it.w + (p.side === 'right' ? p.room : 0)]
      return x + w <= a || x >= b
    })) return lane
  }
  return placed.lanes
}
