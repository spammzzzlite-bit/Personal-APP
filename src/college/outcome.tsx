import { num, own } from './read'
import type { Part, Sum } from './sums'

/** "A-", or "C to A" while it is open. */
export const gradeWords = (sum: Sum, names: string[]) => (sum.settled ? names[sum.from] : `${names[sum.from]} to ${names[sum.to]}`)
/** In the hand: what it is, and what it comes to like that. `each`: several are pulled together. */
export function HandWords({ part: p, sum, names, guess, each }: { part: Part; sum: Sum; names: string[]; guess: boolean; each?: boolean }) {
  return <><b>{own(p.sup ?? 0)} of {own(p.most)}{each && ' each'}</b><span>{p.mark || p.group ? '' : 'not said yet '}gives {sum.settled ? '' : 'at least '}{guess && '~'}{names[sum.from]}, {num(sum.low)} in all</span></>
}
/** The grades a subject can still have, and what that is of 100. */
export function Outcome({ sum, names, bare }: { sum: Sum; names: string[]; /** Only the grades. */ bare?: boolean }) {
  if (!sum.settled && !sum.weight && !sum.supposed) return <span className="cl-outcome" data-none>No marks yet</span>
  if (!sum.supposed && sum.sure === 0 && sum.high > 99) return bare ? null : <span className="cl-outcome" data-none>Every grade is open</span>
  return (
    <span className="cl-outcome" data-if={sum.supposed || undefined}>
      {!bare && <small>{sum.low === sum.high ? `${num(sum.low)} of ${own(Math.max(100, sum.weight))}` : `${num(sum.low)} to ${num(sum.high)}`}</small>}
      <b>{sum.supposed && <small>if </small>}<span key={sum.from}>{names[sum.from]}</span>{!sum.settled && <><small> to </small><span key={`to${sum.to}`}>{names[sum.to]}</span></>}</b>
    </span>
  )
}
