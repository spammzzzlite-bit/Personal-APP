import { describe, expect, it } from 'vitest'
import { pageAt as metalAt, smallAt, themeAt, type PageId } from '../src/day/theme'
import { foldOf, folding } from '../src/desk/fold'
import { HEADS, sizeOf } from '../src/desk/headline'
import { stageFor } from '../src/layout'

const light = (css: string) => {
  const [r, g, b] = css.match(/\d+/g)!.map((v) => { const c = +v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const apart = (a: string, b: string) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const ids: PageId[] = ['calendar', 'gym', 'food', 'daily', 'wall', 'college', 'money', 'outreach', 'patterns']

describe('a page', () => {
  for (const [look, pageAt] of [['on the metal of the dial', metalAt], ['in the pigment of its field, in a small window', smallAt]] as const) for (const hour of [9, 14, 18, 22.5]) for (const id of ids) {
    it(`${look}: ${id} can be read at ${hour}`, () => {
      const c = pageAt(id, hour)
      const pairs = ['', 'field-'].flatMap((p) => [
        ['on-desk', 'desk'], ['on-desk', 'panel'], ['on-desk', 'slot'], ['mute', 'desk'], ['mute', 'panel'], ['area', 'desk'], ['on-area', 'area'],
      ].map(([a, b]) => [p + a, p + b]))
      const low = pairs.filter(([a, b]) => apart(c[a], c[b]) < 4.5).map(([a, b]) => `${a} on ${b}: ${apart(c[a], c[b]).toFixed(2)}`)
      expect(low).toEqual([])
    })
  }
  it('stands on what the dial stands on, and what is on that can be read', () => {
    for (const hour of [14, 22.5]) {
      const t = themeAt(hour)
      for (const id of ids) { expect(metalAt(id, hour)['field-desk']).toBe(t['dial-ground']); expect(apart(t[`at-${id}`], t['dial-disc'])).toBeGreaterThan(4); expect(apart(t[`on-at-${id}`], t[`at-${id}`])).toBeGreaterThan(4.5) }
      for (const metal of ['ground', 'disc', 'well']) for (const word of ['ink', 'mid']) expect(apart(t[`dial-${word}`], t[`dial-${metal}`]), `${word} on ${metal} at ${hour}`).toBeGreaterThan(4.5)
    }
  })
  it('says what is now so that it can be read', () => {
    for (const hour of [14, 22.5]) { const t = themeAt(hour); expect(apart(t['on-now'], t.now)).toBeGreaterThan(4.5) }
  })
  it('keeps the five steps of a drawing apart', () => {
    for (const hour of [14, 22.5]) for (const id of ids) {
      const c = metalAt(id, hour)
      const steps = ['m0', 'm1', 'm2', 'm3', 'm4'].map((m) => apart(c[m], c.desk))
      for (let i = 1; i < 5; i++) expect(steps[i - 1] / steps[i], `${id} ${hour} m${i}`).toBeGreaterThan(1.09)
    }
  })
  it('folds up from the whole window to the corner of its words', () => {
    const s = stageFor(1440, 820)
    for (const id of ids) {
      const fold = foldOf(id, s)
      expect(folding(fold, s.w, s.h, 0)).toEqual({ band: s.h, wide: s.w, tall: s.h })
      expect(folding(fold, s.w, s.h, 1)).toEqual(fold)
    }
  })
})

describe('headlines', () => {
  it.each([
    ['food', '611 kcal', ['Today, 1 meal, 25 g protein.'], false, 60, 66],
    ['gym', 'What did you train?', ['Click the muscles. Last time was pull day, 2 days ago.'], false, 50, 66],
    ['gym', 'Pull day', [], true, 60, 66],
    ['money', '₹11,329 in December', ['₹12,000 came in. 76% of your ₹15,000 limit. ₹145 more than by the 17th last month.'], false, 0, 48],
    ['daily', 'Thu, Nov 26', ['7 h of sleep.'], false, 35, 50],
    // Too long for any size there is: it keeps its own.
    ['food', 'Paneer butter masala with two rotis and a glass of cold lassi', [], false, 0, 0],
  ])('%s: %s', (page, text, under, facts, least, most) => {
    const size = sizeOf(text, under, facts, HEADS[page])
    expect(size).toBeGreaterThanOrEqual(least)
    expect(size).toBeLessThanOrEqual(most)
  })
})
