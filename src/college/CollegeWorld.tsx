import type { ReactNode } from 'react'
import { Empty } from '../desk/kit'
import type { Links } from '../desk/module'
import type { Stage } from '../layout'
import { bandOf, FOOT, SIDE } from './beam'
import { Beams } from './Beams'
import { CollegeBoxes } from './CollegeBoxes'
import { SemesterLine } from './Semester'
import { Semesters } from './Semesters'
import type { College } from './useCollege'

/** Everything of College but its words: the beams with where the semester can end under them, or all semesters in one line. */
export function CollegeWorld({ stage, it, links }: { stage: Stage; it: College; hour: number; links: Links }) {
  const { courses, view, store } = it
  if (store.problem) return null
  return (
    <div className="college-world fill">
      {view === 'all' ? <Semesters stage={stage} it={it} /> : courses.length ? (
        <>
          <Beams stage={stage} it={it} onDay={links.day} />
          <div className="beams-foot" style={{ left: SIDE, width: stage.w - 2 * SIDE, top: stage.h - FOOT }}>
            <SemesterLine it={it} />
            <button type="button" className="quiet add-subject" onClick={() => it.setPicked({ is: 'new' })}>Add a subject</button>
          </div>
        </>
      ) : (
        <Soon free={{ left: SIDE, right: stage.w - SIDE, top: bandOf(stage, false), bottom: stage.h - 20 }}>
          <Empty title="Every subject is a beam here">
            Its marks fill it up, you can pull what you don’t know yet, and it says what a grade takes. The subjects are the names of the classes in your timetable.
          </Empty>
          <div className="empty-acts">
            <button type="button" className="solid" onClick={links.timetable}>Open the timetable</button>
            <button type="button" className="act add-subject" onClick={() => it.setPicked({ is: 'new' })}>Or add a subject here</button>
          </div>
        </Soon>
      )}
      <CollegeBoxes stage={stage} it={it} />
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
