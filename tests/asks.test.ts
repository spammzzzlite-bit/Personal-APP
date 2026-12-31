/** What Daily asks, one thing at a time, and what it says about a day once it asks nothing. */
import { describe, expect, it } from 'vitest'
import { inWords, openNow, PARTS, questionOf, usualIn, usualText, type Ask } from '../src/daily/asks'

const set = (...all: Ask[]) => new Set(all)
const all = set(...PARTS)
describe('what is open', () => {
  it.each<[string, number, Ask[], Ask[], Ask[], Ask[]]>([
    ['a morning asks for the night and the scale', 8, [], [...PARTS], [], ['sleep', 'weight']],
    ['one after the other', 8, ['sleep'], [...PARTS], [], ['weight']],
    ['the afternoon leaves the rest for tonight', 15, ['sleep', 'weight'], [...PARTS], [], []],
    ['the evening asks for what a day adds up to', 21, ['sleep', 'weight'], [...PARTS], [], ['water', 'steps', 'supplements']],
    ['after midnight it is still that day', 1.5, ['sleep'], [...PARTS], [], ['weight', 'water', 'steps', 'supplements']],
    ['what you never write down is never asked', 22, [], ['sleep', 'steps'], [], ['sleep', 'steps']],
    ['nor what there was none of', 22, ['sleep'], [...PARTS], ['weight', 'water'], ['steps', 'supplements']],
    ['nothing at first use', 22, [], [], [], []],
  ])('%s', (_, hour, has, uses, not, is) => expect(openNow({ hour, has: set(...has), uses: set(...uses), not: set(...not) })).toEqual(is))
  it('asks nothing once all is there', () => expect(openNow({ hour: 23, has: all, uses: all, not: set() })).toEqual([]))
  it('names what you take, as long as it is short', () => {
    expect([questionOf('supplements', ['Creatine', 'Vitamin D3']), questionOf('supplements', ['Creatine']), questionOf('supplements', ['Creatine', 'Vitamin D3', 'Magnesium glycinate']), questionOf('sleep')])
      .toEqual(['Creatine and Vitamin D3?', 'Did you take Creatine?', 'What did you take?', 'How did you sleep?'])
  })
})
describe('what is usual', () => {
  it('needs four days, and one odd day hardly moves it', () => {
    expect(usualIn([7000, 7000, 8000], 100)).toBeNull()
    expect(usualIn([7000, 7100, 6900, 7000, 40000], 100)).toEqual({ middle: 7000, give: 100, days: 5 })
    expect(usualIn([72.1, 72.3, 72.2, 72.5], 0.1)).toMatchObject({ middle: 72.3, give: 0.1 })
  })
  it('says it the same way for all', () => {
    const u = { middle: 7000, give: 2000, days: 20 }
    expect([usualText(u, (n) => n.toLocaleString('en')), usualText(u, String, true), usualText(null, String)]).toEqual(['Usually 7,000, give or take 2,000', 'Usually 7000 ± 2000', null])
  })
})
describe('a day in a few words', () => {
  const usual = (middle: number) => ({ middle, give: 1, days: 20 })
  const day = (sleep?: number, steps?: number, water?: number) => inWords({ ...(sleep ? { sleep: { is: sleep, usual: usual(450) } } : {}), ...(steps ? { steps: { is: steps, usual: usual(7000) } } : {}), ...(water ? { water: { is: water, usual: usual(2000) } } : {}) })
  it.each([
    [450, 7000, 2000, 'Much like most days'], [450, undefined, undefined, 'A night like most'], [undefined, 7000, undefined, 'A day like most'], [330, 7000, 2000, 'A short night'], [330, 12000, 2000, 'A short night, a long walk'],
    [540, 3000, 2000, 'A long night, a quiet day'], [450, 3000, 3500, 'A quiet day, a lot of water'], [450, 7000, 500, 'Much like most days'], [330, 20000, 6000, 'A lot of water, a long walk'], [undefined, undefined, undefined, null],
  ])('%s min, %s steps, %s ml: %s', (sleep, steps, water, is) => expect(day(sleep, steps, water)).toBe(is))
  it('says nothing about days it can’t compare', () => expect(inWords({ steps: { is: 9000, usual: null } })).toBeNull())
})
