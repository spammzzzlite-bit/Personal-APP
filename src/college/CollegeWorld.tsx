import { useMemo, useState } from 'react'
import { Empty } from '../desk/kit'
import type { Links } from '../desk/module'
import { Bars } from '../health/Bars'
import { deskPlaces } from '../health/places'
import { DAYS } from '../health/useDays'
import { MARGIN, type Stage } from '../layout'
import { beamPlaces } from './beam'
import { Beams, type Near } from './Beams'
import { CollegeBoxes } from './CollegeBoxes'
import { Semesters } from './Semesters'
import { minutesIn, studyWords, type Session } from './study'
import type { College } from './useCollege'

/** Everything of College but its words: the beams, or all semesters in one line, and the hours you studied along the bottom. */
export function CollegeWorld({ stage, it, links }: { stage: Stage; it: College; hour: number; links: Links }) {
  const { courses, view, shown, studied, today, day, pinned, back, store } = it
  const [near, setNear] = useState<Near | null>(null)
  const { free } = deskPlaces(stage)
  /** The bars are about the subject that is open or pointed at. */
  const about = shown?.key ?? (view === 'now' ? near?.key : null) ?? null
  const byDate = useMemo(() => {
    const out = new Map<string, Session[]>()
    for (const s of studied) if (!about || s.course?.key === about) out.set(s.date, [...(out.get(s.date) ?? []), s])
    return out
  }, [studied, about])
  const inSight = studied.filter((s) => it.dayIn(s.date) && (!about || s.course?.key === about))
  const name = about && courses.find((c) => c.key === about)?.name
  if (store.problem) return null
  const places = beamPlaces(stage, courses.length, -1)
  const last = places.rows.at(-1)
  const foot = Math.min(places.foot, last ? last.y + last.h + 6 : places.foot)
  return (
    <div className="college-world fill">
      {view === 'all' ? <Semesters stage={stage} it={it} /> : courses.length ? (
        <>
          <Beams stage={stage} it={it} near={near} setNear={setNear} />
          {!shown && (
            <div className="beams-foot" style={{ left: free.left, width: free.right - free.left, top: foot }}>
              {it.guess && courses.some((c) => !c.own) && <span>Cut-offs are a guess until you set them: pull a letter.</span>}
              <button type="button" className="quiet add-subject" onClick={() => it.setPicked({ is: 'new' })}>Add a subject</button>
            </div>
          )}
        </>
      ) : (
        <div className="college-empty" style={{ left: free.left + 40, top: free.top + (free.bottom - free.top) * 0.2 }}>
          <Outline />
          <Empty title="Every subject is a beam here">
            Its marks fill it up, you can pull what you don’t know yet, and it says what a grade takes. The subjects are the names of the classes in your timetable.
          </Empty>
          <div className="empty-acts">
            <button type="button" className="solid" onClick={links.timetable}>Open the timetable</button>
            <button type="button" className="act add-subject" onClick={() => it.setPicked({ is: 'new' })}>Or add a subject here</button>
          </div>
        </div>
      )}
      <Bars
        stage={stage} today={today} back={back} day={day} pinned={pinned} floor={150} label={`How long you studied in the last ${DAYS} days`}
        bar={(date) => {
          const list = byDate.get(date) ?? []
          return { value: minutesIn(list) || (list.length ? 10 : 0), tone: 'c0', words: studyWords(list, !about) }
        }}
        onHover={it.setHovered} onRun={(date) => it.setPinned(date === today ? null : date)} onChoose={(date) => it.setPinned(pinned === date || date === today ? null : date)}
        onBack={(to) => it.setBack((b) => Math.min(to(b), Math.max(b, it.first)))}
      />
      {/* The day you point at has words of its own there. */}
      <p className="bars-say" data-away={(day !== today || !!pinned) || undefined} style={{ left: MARGIN, top: deskPlaces(stage).top - 27 }}>
        {!studied.length ? 'How long you study shows here, once a study to-do is done.' : `${inSight.length ? `${studyWords(inSight, false)} studied` : 'Nothing studied'}${name ? ` for ${name}` : ''} in ${back ? 'these' : 'the last'} 4 weeks`}
      </p>
      <CollegeBoxes stage={stage} it={it} />
    </div>
  )
}

/** A beam without anything in it, so that you see what will be there. */
const Outline = () => (
  <svg className="beam-outline" width="520" height="54" viewBox="0 0 520 54" aria-hidden="true">
    {[120, 220, 320, 410].map((x) => <path key={x} className="hair" d={`M${x} 0V54`} />)}
    <rect x="1" y="10" width="190" height="34" rx="7" /><rect x="195" y="10" width="86" height="34" rx="7" /><rect x="285" y="10" width="234" height="34" rx="7" />
  </svg>
)
