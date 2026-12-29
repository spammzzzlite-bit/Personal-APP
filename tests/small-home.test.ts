import { describe, expect, it } from 'vitest'
import { weightsFor, type Boxes } from '../src/front/plan'
import { mix, mosaic, smallWeights, tileAt, tileIds } from '../src/small/mosaic'

const calm = { hour: 14, soon: false, about: null, due: null, letters: 0, bill: null, hungry: false, blanks: [], trained: false, empty: false }
const weights = smallWeights(weightsFor(calm))
const late = smallWeights(weightsFor({ ...calm, hour: 22, soon: true, about: 'college', due: 1, letters: 9, blanks: ['food', 'daily'] }))
/** What is left of the windows above the row of pages. */
const windows = [[390, 786], [360, 582], [320, 582], [600, 842], [700, 442], [900, 1042]]
const whole = (b: Boxes, w: number, h: number) => {
  for (let x = 2; x < w; x += 23) for (let y = 2; y < h; y += 19) expect(tileIds.filter((id) => x >= b[id].x && x < b[id].x + b[id].w && y >= b[id].y && y < b[id].y + b[id].h)).toHaveLength(1)
}

describe('a small window, divided', () => {
  it('fills every size without a gap, at rest, swollen, full and between them', () => {
    for (const [w, h] of windows) for (const of of [weights, late]) {
      const rest = mosaic(w, h, of)
      whole(rest, w, h)
      for (const id of tileIds) {
        const swollen = mosaic(w, h, of, { id, as: 'swollen' })
        whole(swollen, w, h)
        whole(mix([{ boxes: rest, by: 0.3 }, { boxes: swollen, by: 0.5 }, { boxes: mosaic(w, h, of, { id: 'money', as: 'swollen' }), by: 0.4 }]), w, h)
        expect(mosaic(w, h, of, { id, as: 'full' })[id]).toEqual({ x: 0, y: 0, w, h })
      }
    }
  })
  it('leaves every field its name and a finger’s height, and gives the swollen one room to do things', () => {
    for (const [w, h] of windows) for (const of of [weights, late]) for (const id of tileIds) {
      const b = mosaic(w, h, of, { id, as: 'swollen' })
      for (const f of tileIds) { expect(b[f].w).toBeGreaterThan(61); expect(b[f].h).toBeGreaterThan(45) }
      expect(b[id].w).toBeGreaterThan(141)
      expect(b[id].h).toBeGreaterThan(195)
    }
  })
  it('keeps the field you slid onto under your finger', () => {
    for (const [w, h] of windows) for (const from of tileIds) {
      const b = mosaic(w, h, weights, { id: from, as: 'swollen' })
      let gone = 0
      let all = 0
      for (let x = 5; x < w; x += 17) for (let y = 5; y < h; y += 17) {
        const id = tileAt(b, x, y)!
        all++
        if (tileAt(mosaic(w, h, weights, { id, as: 'swollen' }), x, y) !== id) gone++
      }
      expect([w, from, gone / all < 0.05]).toEqual([w, from, true])
    }
  })
})
