import { describe, expect, it } from 'vitest'
import { beside, fieldIds, fit, layout, lengthOf, pullOf, settle, share, swell, weightsFor, type Boxes } from '../src/front/plan'

const [W, H] = [1536, 875]
const calm = { hour: 14, soon: false, about: null, due: null, letters: 0, bill: null, hungry: false, blanks: [], trained: false, empty: false }
const rest = weightsFor(calm)
const area = (b: Boxes) => fieldIds.reduce((sum, id) => sum + b[id].w * b[id].h, 0)
/** Every point of the window is in exactly one field. */
const covers = (b: Boxes) => {
  for (let x = 3; x < W; x += 41) for (let y = 3; y < H; y += 37) expect(fieldIds.filter((id) => x >= b[id].x && x < b[id].x + b[id].w && y >= b[id].y && y < b[id].y + b[id].h)).toHaveLength(1)
}

describe('the window, divided', () => {
  it('has no gap and nothing over anything, at rest, swollen and on the way to a page', () => {
    for (const id of fieldIds) {
      const b = layout(W, H, rest)
      const pull = pullOf(b, { x: b[id].x + b[id].w / 2, y: b[id].y + b[id].h / 2 })
      expect(pull[id]).toBe(1)
      for (const full of [null, { id, by: 0.4 }, { id, by: 1 }]) {
        const now = layout(W, H, swell(rest, pull), full)
        covers(now)
        expect(area(now)).toBeCloseTo(W * H, 3)
      }
      expect(layout(W, H, rest, { id, by: 1 })[id]).toEqual({ x: 0, y: 0, w: W, h: H })
    }
  })
  it('gives a swollen field more room and every other one still enough for its name', () => {
    const b = layout(W, H, rest)
    for (const id of fieldIds) {
      const now = layout(W, H, swell(rest, pullOf(b, { x: b[id].x + b[id].w / 2, y: b[id].y + b[id].h / 2 })))
      expect(now[id].w * now[id].h).toBeGreaterThan(b[id].w * b[id].h * 1.05)
      for (const f of fieldIds) { expect(now[f].w).toBeGreaterThan(160); expect(now[f].h).toBeGreaterThan(110) }
    }
  })
  it('keeps the field you are on under your hand, but for a hand right at its edge', () => {
    const b = layout(W, H, rest)
    let gone = 0
    let all = 0
    for (let x = 10; x < W; x += 23) for (let y = 10; y < H; y += 19) {
      const at = settle(b, b, x, y)
      const now = layout(W, H, swell(rest, pullOf(b, at)))[at.id]
      const out = Math.max(now.x - x, x - now.x - now.w, now.y - y, y - now.y - now.h)
      expect(out).toBeLessThan(22)
      all++
      if (out > 0) gone++
    }
    expect(gone / all).toBeLessThan(0.02)
  })
  it('makes room for what matters now', () => {
    const of = (s: Partial<typeof calm> & { blanks?: never[] | ['food'] }) => layout(W, H, weightsFor({ ...calm, ...s } as Parameters<typeof weightsFor>[0]))
    const plain = of({})
    expect(of({ due: 1 as never }).college.w * of({ due: 1 as never }).college.h).toBeGreaterThan(plain.college.w * plain.college.h * 1.3)
    expect(of({ hour: 22, blanks: ['food'] }).food.h).toBeGreaterThan(plain.food.h)
  })
  it('walks with the arrow keys to what lies beside', () => {
    const b = layout(W, H, rest)
    expect(beside(b, 'calendar', 'ArrowRight')).toBe('gym')
    expect(beside(b, 'calendar', 'ArrowDown')).toBe('money')
    expect(beside(b, 'calendar', 'ArrowUp')).toBe('calendar')
    expect(beside(b, 'patterns', 'ArrowLeft')).toBe('food')
  })
  it('shares out by weight, but nobody gets less than the least', () => {
    expect(share(100, [1, 1, 2], [0, 0, 0])).toEqual([25, 25, 50])
    expect(share(100, [0.1, 1, 1], [20, 10, 10])).toEqual([20, 40, 40])
  })
  it('sets big words as large as they go', () => {
    const one = fit('Study Physics until 11:00', 500, 200, 200)
    expect(one.lines.join(' ')).toBe('Study Physics until 11:00')
    expect(Math.max(...one.lines.map(lengthOf)) * one.size).toBeLessThanOrEqual(500.1)
  })
})
