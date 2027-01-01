import './course.css'
import type { ReactNode } from 'react'
import { Empty, hold } from '../desk/kit'
import type { Links } from '../desk/module'
import type { Stage } from '../layout'
import { bandOf, FOOT, LINE, rowOf, SIDE, UNDER } from './beam'
import { CollegeBoxes } from './CollegeBoxes'
import { CourseEdit } from './CourseEdit'
import { CourseLine, MiniLine, seenBlocks } from './CourseLine'
import { HandoutBox } from './HandoutBox'
import { MailBox, MailButton } from './MailBox'
import { Outcome } from './outcome'
import { Out, soFar, Under } from './Under'
import { SemesterLine } from './Semester'
import { Semesters } from './Semesters'
import type { Course } from './sums'
import type { College } from './useCollege'

/** Everything of College but its words: the line of one subject with what belongs to it, the others under it, or all semesters in one line. */
export function CollegeWorld({ stage, it, links }: { stage: Stage; it: College; hour: number; links: Links }) {
  const { courses, view, store } = it
  if (store.problem) return null
  return (
    <div className="college-world fill">
      {view === 'all' ? <Semesters stage={stage} it={it} /> : it.edited ? (
        <div className="ce" style={{ left: SIDE, width: stage.w - 2 * SIDE, top: bandOf(stage, 'edit') + 18, height: stage.h - bandOf(stage, 'edit') - 34 }}><CourseEdit key={it.edited.key} it={it} course={it.edited} /></div>
      ) : courses.length ? (
        <>
          <Front stage={stage} it={it} />
          <Others stage={stage} it={it} />
          <div className="beams-foot" style={{ left: SIDE, width: stage.w - 2 * SIDE, top: stage.h - FOOT }}>
            <SemesterLine it={it} />
            <MailButton it={it} />
            <button type="button" className="quiet add-subject" onClick={() => it.setPicked({ is: 'new' })}>Add a subject</button>
            {it.seven.length > 0 && <button type="button" className="act" onClick={it.addSeven}>{sevenText(it)}</button>}
          </div>
        </>
      ) : (
        <Soon free={{ left: SIDE, right: stage.w - SIDE, top: bandOf(stage, 'words'), bottom: stage.h - 20 }}>
          <Empty title="Every subject is one line here">
            Its marks fill it up, you can pull what you don’t know yet, and it says what a grade takes. {it.seven.length ? 'Your subjects of 3-2 come with their tests and topics from last year, and their Drive folders. All of it can be changed.' : 'The subjects are the names of the classes in your timetable.'}
          </Empty>
          <div className="empty-acts">
            {it.seven.length > 0 && <button type="button" className="solid" onClick={it.addSeven}>{sevenText(it)}</button>}
            <button type="button" className={it.seven.length ? 'act' : 'solid'} onClick={links.timetable}>Open the timetable</button>
            <button type="button" className="act add-subject" onClick={() => it.setPicked({ is: 'new' })}>Or add a subject here</button>
          </div>
        </Soon>
      )}
      <CollegeBoxes stage={stage} it={it} />
    </div>
  )
}

/** As long as there is nothing to say about a subject: which one it is, or what is missing. */
export const bareNote = (c: Course) => (c.credits === null ? 'Its credits aren’t said yet' : !c.subject?.groups && !c.marks.length ? 'Say what counts in it' : [c.subject?.code, `${c.credits} credit${c.credits === 1 ? '' : 's'}`].filter(Boolean).join(', '))
export const sevenText = (it: College) => (it.seven.length === 7 ? 'Add your 7 subjects of 3-2' : `Add ${it.seven.length === 1 ? it.seven[0].name : `${it.seven.length} more of 3-2`}`)

/** The subject in front: its one line, and under it what belongs to the stretch you look at. */
function Front({ stage, it }: { stage: Stage; it: College }) {
  const c = it.seen.courses.find((x) => x.key === it.line.front.course?.key)
  if (!c) return null
  const blocks = seenBlocks(it, c)
  // What you are typing is what you look at.
  const block = blocks.find((b) => b.parts.some((p) => p.id === it.seen.trying)) ?? blocks.find((b) => b.id === it.partIn(c)?.id) ?? blocks[0]
  const so = soFar(it, c)
  const sum = it.seen.sums.get(c.key)!
  const at = blocks.indexOf(block)
  return (
    <div className="cl-front on-field" style={{ left: SIDE, width: stage.w - 2 * SIDE, height: bandOf(stage, 'line') }}>
      <div className="cl-sofar" style={{ top: LINE - 27 }}>
        <p>{so ? <><b>{so.got}</b> of the {so.of}% so far</> : 'Nothing is marked yet'}{sum.weight > 100 && <span>Its marks count {sum.weight}% together</span>}</p>
        <Outcome sum={sum} names={it.seen.scale.map((g) => g.name)} />
      </div>
      <div style={{ position: 'absolute', top: LINE, right: 0, left: 0 }}><CourseLine it={it} course={c} at={block} grab={(e, does) => hold(e, stage.k, { cursor: 'ew', move: ({ dx, shift }) => does.move(dx, shift), end: does.end, cancel: does.cancel })} /></div>
      {block && <div key={`${c.key}${block.id}`} className="cl-under" data-at={at} style={{ top: UNDER, height: bandOf(stage, 'line') - UNDER }}>{it.mail.open ? <MailBox it={it} /> : it.handoutOf(c) ? <HandoutBox it={it} course={c} /> : <Under it={it} course={c} block={block} all={blocks} />}</div>}
    </div>
  )
}

/** Everyone else, three beside each other: the name, what is so, and how its line stands. A click brings one to the front. */
function Others({ stage, it }: { stage: Stage; it: College }) {
  const front = it.seen.courses.find((x) => x.key === it.line.front.course?.key)
  const rows = it.line.rows.flatMap((r) => it.seen.courses.find((c) => c.key === r.course.key) ?? [])
  const names = it.seen.scale.map((g) => g.name)
  const top = bandOf(stage, front ? 'line' : 'words') + 8
  return (
    <div className="cl-others" data-scroll style={{ left: SIDE - 10, width: stage.w - 2 * SIDE + 20, top, height: stage.h - FOOT - top, gridAutoRows: rowOf(stage) }}>
      {rows.map((c) => (
        <section key={c.key} className="cl-other" data-course={c.key} aria-label={c.name}>
          <button type="button" className="beam-name" onClick={() => it.openOne(c.key)}><b>{c.name}</b><MiniLine it={it} course={c} /><small>{it.notes.get(c.key) ?? bareNote(c)}</small></button>
          <Outcome sum={it.seen.sums.get(c.key)!} names={names} bare />
          {c.subject?.link && <a className="cl-link" href={c.subject.link} target="_blank" rel="noopener noreferrer" aria-label={`Open the folder of ${c.name}`}><span>Drive</span><Out /></a>}
        </section>
      ))}
    </div>
  )
}

/** A semester as it will stand here, in dashes: what is had, what can still come, what is gone, and what grades it can be. */
const SOON: { sure: [name: string, w: number][]; open: [name: string, w: number]; gone: number; says: string }[] = [
  { sure: [['Midsem', 25], ['Lab', 17]], open: ['Endsem', 40], gone: 18, says: 'C to A' },
  { sure: [['Quiz', 12], ['Midsem', 22], ['Endsem', 41]], open: ['', 0], gone: 25, says: 'A-' },
  { sure: [['Project', 20]], open: ['not said yet', 72], gone: 8, says: 'E to A' },
]
const GRADES: [string, number][] = [['C', 40], ['B-', 50], ['B', 60], ['A-', 70], ['A', 80]]
function Soon({ free, children }: { free: { left: number; right: number; top: number; bottom: number }; children: ReactNode }) {
  const width = free.right - free.left - 110
  const per = width / 100
  const [row, thick] = [Math.min(84, (free.bottom - free.top - 250) / 3), 38]
  return (
    <div className="college-empty" style={{ left: free.left, top: free.top + 22 }}>
      <svg className="beam-outline" width={width + 110} height={row * 3 + 24} aria-hidden="true">
        {GRADES.map(([g, at]) => <g key={g}><path className="hair" d={`M${at * per} 24V${row * 3 + 18}`} /><text x={at * per} y={14} textAnchor="middle">{g}</text></g>)}
        {SOON.map(({ sure, open, gone, says }, r) => {
          let at = 0
          const lay = (name: string, w: number, kind: string) => {
            const x = at * per
            at += w
            return w > 0 && <g key={`${kind}${x}`} className={kind}><rect x={x + 1} y={0} width={w * per - 4} height={thick} rx={6} />{name && <text x={x + 12} y={thick / 2 + 5}>{name}</text>}</g>
          }
          return <g key={says} transform={`translate(0 ${34 + r * row})`}>{sure.map(([name, w]) => lay(name, w, 'had'))}{lay(...open, 'may')}{lay('', gone, 'gone')}<text className="says" x={width + 16} y={thick / 2 + 6}>{says}</text></g>
        })}
      </svg>
      {children}
    </div>
  )
}
