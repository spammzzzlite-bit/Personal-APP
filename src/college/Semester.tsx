import { still } from '../calendar/Answers'
import { join } from '../calendar/say'
import { Roll } from '../Roll'
import { gradeWords } from './outcome'
import { own } from './read'
import type { College } from './useCollege'

const two = (n: number) => n.toFixed(2)
/** Where the semester can still end, in one quiet sentence. A click says what it is made of. */
export function SemesterLine({ it }: { it: College }) {
  const { average: a, courses } = it
  const supposing = Object.keys(it.ifs).length > 0
  const none = courses.every((c) => !c.marks.length) && !supposing
  const [low, high] = [a.low, a.high]
  return (
    <p className="semester-line" data-if={supposing || undefined}>
      <button type="button" className="semester-say" aria-expanded={it.picked?.is === 'semester'} onClick={() => it.setPicked(it.picked?.is === 'semester' ? null : { is: 'semester' })}>
        {none ? 'The semester is still open' : low === null ? 'Say how many credits they have, and there is an SGPA'
          : two(low) === two(high!) ? <>{supposing ? 'Like that the semester ends at' : 'The semester ends at'} <b>SGPA <Roll value={low} text={two} /></b></>
            : <>{supposing ? 'Like that the semester can end at' : 'The semester can still end at'} <b>SGPA <Roll value={low} text={two} /> to <Roll value={high!} text={two} /></b></>}
      </button>
      {supposing && <button type="button" className="act clear-ifs" {...still} onClick={it.clearIfs}>Clear what ifs</button>}
    </p>
  )
}

/** What the semester is made of: what is settled, what is still open, and what is missing for it. */
export function SemesterWords({ it }: { it: College }) {
  const { average: a, sums, scale, courses } = it
  const names = scale.map((g) => g.name)
  return (
    <>
      <ul className="semester-of">
        {courses.map((c) => (
          <li key={c.key}>
            <span>{c.name}</span>
            <button type="button" className="quiet" data-bare={c.credits === null || undefined} onClick={() => { it.setPicked(null); it.setEditing(c.key) }}>{c.credits === null ? 'Credits?' : `${own(c.credits)} credit${c.credits === 1 ? '' : 's'}`}</button>
            <b>{c.marks.length || sums.get(c.key)!.supposed ? gradeWords(sums.get(c.key)!, names) : 'open'}</b>
          </li>
        ))}
      </ul>
      <p>
        {a.points !== null && a.open.length > 0 && `Settled so far: ${two(a.points)}, from ${join(a.counts.map((c) => c.name))}. `}
        {a.bare.length > 0 && a.bare.length < courses.length && `${join(a.bare.map((c) => c.name))} ${a.bare.length > 1 ? 'have' : 'has'} no credits yet and ${a.bare.length > 1 ? 'aren’t' : 'isn’t'} in it. `}
        A subject counts once its grade can’t change any more, or once you suppose what is left. Pull a line to see what if.
      </p>
    </>
  )
}
