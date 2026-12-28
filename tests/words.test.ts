import { describe, expect, it } from 'vitest'
import { alike } from '../src/calendar/days'

describe('the same subject', () => {
  it.each([['math', 'maths'], ['chem', 'chemistry'], ['physics', 'physics'], ['structure', 'structures'], ['econ', 'economics'], ['thermo', 'thermodynamics']])('%s and %s', (a, b) => expect([alike(a, b), alike(b, a)]).toEqual([true, true]))
  it.each([['data', 'databases'], ['data', 'database'], ['soft', 'software'], ['bio', 'biology'], ['maths', 'physics']])('not %s and %s', (a, b) => expect([alike(a, b), alike(b, a)]).toEqual([false, false]))
})
