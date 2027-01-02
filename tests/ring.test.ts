/** The one dial of Daily: what each stroke says, what a hand on it means, and where it stands. */
import { describe, expect, it } from 'vitest'
import { consolePlaces, slimConsole } from '../src/daily/places'
import { heightsOf, marksOf, N, pressedOn, ringOf, shareAt, shareOf, spotOn, strengths, turned, turnOf, type Said } from '../src/daily/ring'
import { stageFor } from '../src/layout'

const c = { x: 300, y: 300, r: 200 }
const count = (s: Said, turn: number) => { const all = strengths(s, turn); return [1, 0.4, 0, -1].map((v) => all.filter((x) => x === v).length) }
describe('where a number is on the ring', () => {
  it.each([[0, 300, 100], [0.25, 500, 300], [0.5, 300, 500], [0.75, 100, 300], [1, 300, 100], [-0.25, 100, 300]])('%f of a turn', (share, x, y) => expect(spotOn(c, share).map(Math.round)).toEqual([x, y]))
  it('reads back what it shows, all the way round', () => { for (let m = 0; m < 720; m += 5) { const [x, y] = spotOn(c, m / 720, 170); expect(Math.abs(turned(m / 720, shareAt(c, x, y)))).toBeLessThan(1e-9) } })
  it.each([[0.1, 0.2, 0.1], [0.98, 0.02, 0.04], [0.02, 0.98, -0.04]])('from %f to %f the shorter way', (a, b, by) => expect(turned(a, b)).toBeCloseTo(by))
  it('a night before midnight and a weight both have their place', () => { expect(shareOf(-60, 720)).toBeCloseTo(11 / 12); expect(shareOf(72.5, 5)).toBeCloseTo(0.5) })
})
describe('the strokes', () => {
  it('a night is as long as it was, also over the top', () => { for (const from of [60, -45, 700]) expect(count({ what: 'sleep', from, to: from + 480, is: true, offered: false }, 720)[0]).toBeGreaterThanOrEqual(120) })
  it.each([[0, 0, 0], [1500, 91, 0], [3000, N, 0], [4500, 91, 89], [6000, N, 0], [7500, 91, 89]])('%i ml', (value, now, full) => expect(count({ what: 'water', value, is: value > 0, offered: false }, 3000).slice(0, 2)).toEqual([now, full]))
  it('what is only offered never looks like what is there', () => { const all = strengths({ what: 'steps', value: 7000, is: false, offered: true }, 10_000); expect(Math.max(...all)).toBeLessThan(0.5); expect(all.slice(0, 120).filter((x) => !x).length).toBe(60) })
  it('nothing is nothing', () => expect(strengths({ what: 'steps', value: 0, is: false, offered: false }, 10_000).every((x) => x === 0)).toBe(true))
  it('weigh-ins stand where they were, and none that is half a turn away', () => { const all = strengths({ what: 'weight', value: 72, before: [71, 76], is: true, offered: false }, 5); expect(all.filter(Boolean).length).toBe(1); expect(all[36]).toBe(0.4) })
  it.each([1, 2, 3, 7, 12, 30])('%i things to take each have a part, and there are gaps', (n) => {
    const taken = Array.from({ length: n }, (_, i) => i === 0)
    const all = strengths({ what: 'supplements', taken }, 1)
    expect(all.filter((x) => x === 1).length).toBeGreaterThan(0)
    expect(all.filter((x) => x === -1).length).toBeGreaterThan(0)
    for (let i = 1; i < n; i++) expect(all[Math.floor(((i + 0.5) / n) * N)]).toBe(0)
  })
  it('an empty list is an empty ring', () => expect(strengths({ what: 'supplements', taken: [] }, 1).every((x) => x === 0)).toBe(true))
})
describe('round it', () => {
  const says = (v: number, unit: 'kg' | 'lb') => marksOf('weight', v, unit).map((m) => m.text).sort()
  it('the whole kilos nearest to you', () => { expect(says(72.4, 'kg')).toEqual(['70', '71', '72', '73', '74']); expect(says(75.1, 'kg')).toEqual(['73', '74', '75', '76', '77']) })
  it('every second pound', () => expect(says(160, 'lb')).toHaveLength(5))
  it('each stands where its number is', () => { for (const m of marksOf('weight', 72.4, 'kg')) expect(m.share).toBeCloseTo(shareOf(Number(m.text), 5)) })
  it('twelve is on top', () => expect(marksOf('sleep', 0, 'kg')[0]).toEqual({ share: 0, text: '12' }))
})
describe('a press on it', () => {
  it.each([[0.5, 0, 1500], [0.5, 4000, 4500], [0.99, 0, 3000], [0.5, 3000, 1500]])('at %f with %i there', (share, now, to) => expect(pressedOn(share, now, 3000, 250)).toBe(to))
  it('never takes everything away', () => expect(pressedOn(0.01, 750, 3000, 250)).toBe(null))
})
describe('four weeks', () => {
  it('from nothing to the most', () => expect(heightsOf([0, null, 500, 1000], 'water')).toEqual([0, 0, 0.5, 1]))
  it('a weight shows only the part that moves, and a day without one nothing', () => { const h = heightsOf([72, null, 73, 74], 'weight'); expect(h[1]).toBe(0); expect(h[0]).toBeGreaterThan(0.1); expect(h[3]).toBeLessThanOrEqual(1); expect(h[3]).toBeGreaterThan(h[2]) })
  it('of nothing, nothing', () => expect(heightsOf([null, null], 'steps')).toEqual([0, 0]))
})
describe('where it stands', () => {
  it.each([[1280, 593], [1366, 641], [1440, 820], [1920, 953], [1024, 768], [2560, 1300]])('%i x %i', (w, h) => {
    const s = stageFor(w, h)
    const p = consolePlaces(s)
    expect(p.ring.left + p.ring.size).toBeLessThan(p.rows.left)
    expect(p.rows.left + p.rows.width).toBeLessThanOrEqual(s.w - 30)
    expect(p.rows.width).toBeGreaterThan(330)
    expect(p.row).toBeGreaterThan(70)
    expect(p.foot.top).toBeGreaterThanOrEqual(p.rows.top + p.rows.height)
    expect(p.ring.top).toBeGreaterThan(66)
    expect(ringOf(p.ring.size).words).toBeGreaterThan(120)
  })
  it.each([288, 328, 358, 398, 648])('%i wide', (w) => { const p = slimConsole(w); expect(p.ring.left).toBeGreaterThanOrEqual(0); expect(p.ring.left + p.ring.size).toBeLessThanOrEqual(w); expect(p.foot.top).toBeGreaterThanOrEqual(p.ring.size) })
  it('a turn is something round', () => expect([turnOf('weight', 'kg'), turnOf('weight', 'lb'), turnOf('water', 'kg'), turnOf('steps', 'kg')]).toEqual([5, 10, 3000, 10_000]))
})
