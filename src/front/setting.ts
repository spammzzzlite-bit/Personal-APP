import { clamp, lerp, progress } from '../motion'
import { fit, LEAD, lengthOf, roomFor, type Box, type FieldId } from './plan'
import type { Said } from './facts'

/*
 * How the words stand in a field. The name is always at the top left. The words begin right under it, or stand on the lower
 * edge, so that they line up from field to field. Only numbers, no React.
 */

/** The space around the words. */
export const PAD = 22
/** How tall the name is, with the space above it. What hangs from the top hangs below that. */
export const HEAD = 46
/** From one row of the small line, and of what you can do, to the next. */
export const [LINE, ROW] = [21, 42]
/**
 * Numbers and words come in two sizes, and a third for the field under your hand. Only what matters now is set as large as it goes.
 */
export const SIZES = [44, 66, 96] as const
const HUGE = 160

/** Which fields have their words at the foot, how much of the height the big ones may take, and in how many rows. */
const SET: Record<FieldId, { foot?: true; big: number; rows: number; side?: true }> = {
  calendar: { big: 0.4, rows: 3 }, gym: { foot: true, big: 0.36, rows: 2 }, food: { foot: true, big: 0.4, rows: 2 }, daily: { foot: true, big: 0.4, rows: 2 }, wall: { foot: true, big: 0.62, rows: 5 },
  college: { big: 0.44, rows: 2 }, money: { big: 0.42, rows: 2 }, outreach: { big: 0.42, rows: 2 }, patterns: { big: 0.5, rows: 2, side: true },
}
export const atFoot = (id: FieldId) => !!SET[id].foot
/** How wide the words may be. In Patterns the days are beside them once there is room. */
export const wideIn = (id: FieldId, w: number) => Math.max(60, (SET[id].side ? lerp(w, daysAt(w) + 10, besideIn(w)) : w) - PAD * 2)
export const besideIn = (w: number) => progress(w, 340, 362)
/** Where the days in Patterns begin then. */
export const daysAt = (w: number) => Math.min(w * 0.45, 276)
const rowsOf = (id: FieldId, text: string, wide: number) => (lengthOf(text) * SIZES[0] <= wide ? 1 : SET[id].rows)
/** The largest of the sizes that fits. Under your hand it may be the third. */
export function tierOf(id: FieldId, text: string, { w, h }: Box, near: boolean): number {
  const wide = wideIn(id, w)
  const most = near && w > 380 && h > 300 ? 2 : w >= 236 && h >= 184 ? 1 : 0
  for (let t = most; t > 0; t--) if (fit(text, wide, h * SET[id].big, 999, rowsOf(id, text, wide)).size >= SIZES[t]) return t
  return 0
}
export interface Setting {
  size: number
  rows: string[]
  /** The top of the big words, of the line and of what you can do, and how tall each is. */
  big: { top: number; tall: number }
  line: { top: number; tall: number; wide: number }
  tools: { top: number; tall: number }
  /** From where to where the drawing goes. */
  y0: number
  y1: number
  /** What the words leave over. */
  spare: number
}
/** How a field shows its parts, each from 0 to 1. They are on their way, so nothing jumps while the field grows. */
export interface Room { line: number; tools: number; tier: number; rows: number }
/** `narrow` is how much of the width the line leaves free. */
export function settingOf(id: FieldId, { w, h }: { w: number; h: number }, said: Said, room: Room, loud: boolean, narrow = 0): Setting {
  const wide = wideIn(id, w)
  const [low, high] = [SIZES[Math.floor(room.tier)], SIZES[Math.ceil(room.tier)]]
  const tall = Math.max(40, h * SET[id].big)
  const set = fit(said.big, wide, tall, loud ? HUGE : lerp(low, high, room.tier % 1), loud ? 3 : rowsOf(id, said.big, wide))
  const across = Math.max(120, Math.min(wide - narrow, 560))
  const many = said.line ? Math.min(3, Math.ceil((lengthOf(said.line) * 17) / across)) : 0
  const bigTall = set.lines.length * set.size * LEAD
  const lineTall = (many ? many * LINE + 10 : 0) * room.line
  const tools = room.tools * (room.rows > 0 ? room.rows * ROW + 10 : 0)
  const foot = SET[id].foot
  const top = foot ? h - PAD - tools - lineTall - bigTall : HEAD - 4
  const end = top + bigTall + lineTall + tools
  return {
    size: set.size, rows: set.lines, big: { top, tall: bigTall }, line: { top: top + bigTall + 10, tall: lineTall, wide: across }, tools: { top: top + bigTall + lineTall + 10, tall: tools },
    y0: foot ? HEAD : Math.min(h, end + 18), y1: foot ? Math.max(HEAD, top - 14) : h, spare: h - HEAD - PAD - bigTall - lineTall,
  }
}
/** What a field will show once it is as large as this. `rows` says how many rows of tools it has for the height that is left. */
export function roomAim(id: FieldId, box: Box, said: Said, near: boolean, loud: boolean, rows: (spare: number) => number): Room {
  const r = roomFor(id, box)
  const room = { line: r.line ? 1 : 0, tools: 0, tier: tierOf(id, said.big, box, near), rows: 0 }
  if (r.tools) room.rows = rows(settingOf(id, box, said, room, loud).spare)
  return { ...room, tools: room.rows > 0 ? 1 : 0 }
}
export const named = (w: number, h: number) => progress(h, 30, 46) * progress(w, 80, 104)
/** The words fade once a field is squeezed to the edge. */
export const legible = (w: number, h: number) => clamp(progress(h, 66, 110)) * progress(w, 100, 150)
