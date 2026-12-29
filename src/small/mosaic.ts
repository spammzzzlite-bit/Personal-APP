import { share, type Box, type Boxes, type FieldId, type Weights } from '../front/plan'

/*
 * How a small window is divided: the Calendar on top and the other eight as an uneven mosaic under it. As on a large one it
 * is a tree of cuts, so nothing can overlap and there is never a gap. Only numbers, no React.
 */

type Cut = { across: Part[] } | { down: Part[] }
type Part = FieldId | Cut
const TALL: Part = { down: [
  'calendar',
  { across: ['gym', { down: ['college', { across: ['food', 'daily'] }] }] },
  { across: [{ down: ['outreach', { across: ['wall', 'patterns'] }] }, 'money'] },
] }
const WIDE: Part = { across: [
  { down: ['calendar', { across: ['money', 'outreach'] }] },
  'gym',
  { down: ['college', { across: ['food', 'daily'] }, { across: ['wall', 'patterns'] }] },
] }
/** In the order you read them, which is the order Tab takes. */
export const tileIds: readonly FieldId[] = ['calendar', 'gym', 'college', 'food', 'daily', 'outreach', 'wall', 'patterns', 'money']

/** What a field keeps while another one is swollen: its name, whole, and as high as a finger needs. */
const NAMED: Record<FieldId, number> = { calendar: 200, gym: 62, food: 66, daily: 66, wall: 62, college: 88, money: 80, outreach: 100, patterns: 98 }
const FINGER = 46
/** And while none is: room for its number too. */
const [ROOM_W, ROOM_H] = [96, 78]
const leastOf = (id: FieldId, wide: boolean, rest: boolean) => (wide ? Math.max(NAMED[id], rest ? ROOM_W : 0) : id === 'calendar' ? (rest ? 190 : 128) : rest ? ROOM_H : FINGER)

const parts = (p: Cut) => ('across' in p ? p.across : p.down)
const has = (p: Part, id: FieldId): boolean => (typeof p === 'string' ? p === id : parts(p).some((c) => has(c, id)))
const weigh = (p: Part, w: Weights): number => (typeof p === 'string' ? w[p] : parts(p).reduce((sum, c) => sum + weigh(c, w), 0))
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
function least(p: Part, wide: boolean, rest: boolean): number {
  if (typeof p === 'string') return leastOf(p, wide, rest)
  const all = parts(p).map((c) => least(c, wide, rest))
  return 'across' in p === wide ? sum(all) : Math.max(...all)
}
/** What a part needs along one side so that any field in it gets `want`. */
const need = (p: Part, wide: boolean, want: number): number =>
  typeof p === 'string' ? want : Math.max(...parts(p).map((c) => need(c, wide, want) + ('across' in p === wide ? sum(parts(p).filter((o) => o !== c).map((o) => least(o, wide, false))) : 0)))
/** What the others share out the rest by. Always the same, so that no field slips away from under a sliding finger. */
const BESIDE = Object.fromEntries(['calendar', 'gym', 'college', 'food', 'daily', 'outreach', 'wall', 'patterns', 'money'].map((id) => [id, id === 'calendar' ? 6 : 1])) as Weights

/** How large a field gets under your thumb: large enough for what you can do there. */
export const swollenSize = (w: number, h: number) => ({ w: Math.min(Math.max(w * 0.72, 200), 460), h: Math.min(Math.max(h * 0.47, 236), 420) })

/** The window at rest, with one field swollen, or with one that fills it and has pushed the others over the edges. */
export function mosaic(w: number, h: number, weights: Weights, big: { id: FieldId; as: 'swollen' | 'full' } | null = null): Boxes {
  const out = {} as Boxes
  const want = swollenSize(w, h)
  const lay = (p: Part, box: Box) => {
    if (typeof p === 'string') return void (out[p] = box)
    const wide = 'across' in p
    const all = parts(p)
    const long = wide ? box.w : box.h
    let sizes = share(long, all.map((c) => weigh(c, weights)), all.map((c) => least(c, wide, true)))
    const at = big ? all.findIndex((c) => has(c, big.id)) : -1
    if (big && at >= 0) {
      if (big.as === 'full') sizes = all.map((_, i) => (i === at ? long : 0))
      else {
        const others = all.filter((_, i) => i !== at)
        const mins = others.map((c) => least(c, wide, false))
        const own = Math.min(Math.max(sizes[at], need(all[at], wide, wide ? want.w : want.h)), long - sum(mins))
        const rest = share(long - own, others.map((c) => weigh(c, BESIDE)), mins)
        sizes = all.map((_, i) => (i === at ? own : rest[i < at ? i : i - 1]))
      }
    }
    let from = 0
    all.forEach((c, i) => {
      lay(c, wide ? { x: box.x + from, y: box.y, w: sizes[i], h: box.h } : { x: box.x, y: box.y + from, w: box.w, h: sizes[i] })
      from += sizes[i]
    })
  }
  lay(isWide(w, h) ? WIDE : TALL, { x: 0, y: 0, w, h })
  return out
}

/** Between several of them. Any mixture of the same cuts is again without gaps, so a finger can slide from one to the next. */
export function mix(all: { boxes: Boxes; by: number }[]): Boxes {
  const whole = sum(all.map((a) => a.by))
  return Object.fromEntries(tileIds.map((id) => {
    const of = (k: keyof Box) => sum(all.map((a) => (a.boxes[id][k] * a.by) / whole))
    return [id, { x: of('x'), y: of('y'), w: of('w'), h: of('h') }]
  })) as Boxes
}

export const tileAt = (boxes: Boxes, x: number, y: number): FieldId | null =>
  tileIds.find((id) => { const b = boxes[id]; return x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h }) ?? null

/** Wider than tall, like a phone on its side. */
export const isWide = (w: number, h: number) => w > h * 1.05
/** What the weights of a large window become here: the Calendar goes from edge to edge, and what stands upright needs some width. In a low window its words need more of the height. */
export const smallWeights = (w: Weights, wide = false, low = false): Weights =>
  wide ? { ...w, calendar: w.calendar * 1.1, gym: w.gym * 1.55, college: w.college * 1.5, food: w.food * 1.4, daily: w.daily * 1.4 }
    : { ...w, calendar: Math.max(w.calendar, (low ? 0.69 : 0.6) * sum(tileIds.map((id) => (id === 'calendar' ? 0 : w[id])))), gym: w.gym * 1.15, money: w.money * 1.2 }
