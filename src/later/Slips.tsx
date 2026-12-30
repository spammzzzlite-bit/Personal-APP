import type { Slip } from '../data/format'
import { signOf, type Sign } from './say'

const drawn: Record<Sign, string> = {
  video: 'M2 3.500H14V12.500H2ZM6.700 6L10 8L6.700 10Z', sheet: 'M3.500 1.800H12.500V14.200H3.500ZM6 5.500H10M6 8H10M6 10.500H8.500', post: 'M2 3H14V11H7.500L4.500 13.800V11H2Z',
  page: 'M2 3H14V13H2ZM2 6H14', code: 'M5.500 4L2 8L5.500 12M10.500 4L14 8L10.500 12', sound: 'M3 6.500V9.500M6.300 4V12M9.700 5.500V10.500M13 3V13', words: 'M2.500 4.500H13.500M2.500 8H13.500M2.500 11.500H8.500', list: 'M2.500 4H3.500M6 4H13.500M2.500 8H3.500M6 8H13.500M2.500 12H3.500M6 12H13.500',
}
/** What sort of thing it is. */
export const SignOf = ({ slip }: { slip: Slip }) => <svg className="lt-sign" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={drawn[signOf(slip)]} /></svg>
/** Its parts in short: a small square each, filled once you are through with it. */
export function Parts({ slip, most = 12 }: { slip: Slip; most?: number }) {
  const { parts } = slip
  if (!parts || parts.length < 2) return null
  return <span className="lt-dots" aria-label={`${parts.length} parts`}>{parts.slice(0, most).map((p, i) => <i key={i} data-done={!!p.done || undefined} />)}</span>
}
