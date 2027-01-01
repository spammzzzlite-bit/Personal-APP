import './college-small.css'
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { dayText } from '../data/dates'
import { MailBox, MailButton } from '../college/MailBox'
import { HandoutBox } from '../college/HandoutBox'
import { Outcome } from '../college/outcome'
import { CourseEdit } from '../college/CourseEdit'
import { CourseLine, MiniLine, seenBlocks } from '../college/CourseLine'
import { bareNote, sevenText } from '../college/CollegeWorld'
import { Out, soFar, Under } from '../college/Under'
import { CollegeBox } from '../college/CollegeBoxes'
import { Ahead, EditHead, Older, Overall, Write } from '../college/CollegePanel'
import { Acts, FrontHead } from '../college/Front'
import { SemesterLine } from '../college/Semester'
import { inDays } from '../college/study'
import type { Course } from '../college/sums'
import type { College } from '../college/useCollege'
import { Empty, Way } from '../desk/kit'
import { along } from './along'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { Sheet } from './Sheet'
import { SmallSemesters } from './SmallSemesters'
import { ClassLine } from './SmallTimetable'


/**
 * College in a narrow window. The subject in front is its line, one stretch under the other; what isn't known yet is pulled right
 * there, and a tap opens what belongs to a stretch under it. The others are a row each, and a tap opens one.
 */
export function SmallCollege({ world }: { world: World }) {
  const { college: it } = world
  const { view, shown } = it
  const page = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  // A subject begins at its top, and coming back you are where you were.
  const list = useRef(0)
  const was = useRef(it.open)
  useEffect(() => {
    const main = page.current!.closest<HTMLElement>('.s-main')
    const keep = () => { if (!was.current) list.current = main!.scrollTop }
    main?.addEventListener('scroll', keep, { passive: true })
    return () => main?.removeEventListener('scroll', keep)
  }, [])
  useLayoutEffect(() => {
    const before = was.current
    if (before === it.open) return
    was.current = it.open
    const main = page.current!.closest('.s-main')
    if (main) main.scrollTop = it.open ? 0 : list.current
    // Whoever is writing goes on writing.
    if (document.activeElement && document.activeElement !== document.body) return
    ;(it.open ? title.current : page.current!.querySelector<HTMLElement>(`[data-course="${CSS.escape(before!)}"] .beam-name`))?.focus({ preventScroll: true })
  }, [it.open])
  const all = view === 'all'
  return (
    <div ref={page} className="s-page headline desk-words s-college">
      <Crest>
        {!all && shown && !it.edited && <button type="button" className="s-back" onClick={() => it.openOne(null)}><Way back />All subjects</button>}
        <div className="s-top">{all ? <Overall it={it} title={title} /> : it.edited ? <EditHead it={it} course={it.edited} title={title} /> : <FrontHead it={it} links={world.links} title={title} />}</div>
        {!all && !it.edited && <Acts it={it} cal={world.calendar} links={world.links} />}
        {!it.edited && <Write it={it} />}
      </Crest>
      {all ? <><SmallSemesters it={it} /><Older it={it} /></> : it.edited ? <div className="ce"><CourseEdit key={it.edited.key} it={it} course={it.edited} /></div> : <Every world={world} />}
      {(Object.keys(it.ifs).length > 0 || it.wish !== null) && <Dock><Supposing it={it} /></Dock>}
      <Picked it={it} />
    </div>
  )
}

/** As long as something is supposed: what it comes to with that, always in sight, and the way out of it. */
function Supposing({ it }: { it: College }) {
  const { average: a, all, view } = it
  const range = a.low !== null && a.open.length ? `${a.low.toFixed(2)} to ${a.high!.toFixed(2)}` : null
  // Until what you suppose settles something, only the range moves with your hand.
  const words = view === 'all' ? (all.points === null ? null : `CGPA ${all.points.toFixed(2)}`) : a.supposed && a.points !== null && !range ? `SGPA ${a.points.toFixed(2)}` : range && `SGPA ${range}`
  return (
    <div className="of-college s-supposing">
      <p role="status">{words ? <><small>if</small> <b>{words}</b></> : <b>Only supposed</b>}</p>
      <button type="button" className="act" {...still} onClick={it.clearIfs}>Clear what ifs</button>
    </div>
  )
}

/* ---------- all subjects ---------- */

function Every({ world }: { world: World }) {
  const { college: it, links } = world
  const { courses, sums } = it.seen
  if (!courses.length) {
    return (
      <div className="s-first">
        <Outline />
        <Empty title="Every subject is one line here" tries={['Physics 4 credits', 'Maths III 3 credits']} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('.s-college [data-line]')?.focus() }}>
          Its marks fill it up, you can pull what you don’t know yet, and it says what a grade takes. {it.seven.length ? 'Your subjects of 3-2 come with their tests and topics from last year, and their Drive folders.' : 'The subjects are the names of the classes in your timetable.'}
        </Empty>
        {it.seven.length > 0 && <button type="button" className="solid" onClick={it.addSeven}>{sevenText(it)}</button>}
        <button type="button" className={it.seven.length ? 'act' : 'solid'} onClick={links.timetable}>Add your timetable</button>
      </div>
    )
  }
  const { line, shown } = it
  const front = courses.find((c) => c.key === line.front.course?.key)
  const names = it.seen.scale.map((g) => g.name)
  return (
    <>
      {front && <InFront key={front.key} it={it} course={front} />}
      {!shown && (
        <>
          <Ahead it={it} links={links} />
          <section className="college-world s-courses" aria-label="Your other subjects">
            {line.rows.flatMap((r) => courses.find((c) => c.key === r.course.key) ?? []).map((c) => (
              <section key={c.key} className="cl-other" data-course={c.key} aria-label={c.name}>
                <button type="button" className="beam-name" onClick={() => it.openOne(c.key)}><b>{c.name}</b><MiniLine it={it} course={c} /><small>{it.notes.get(c.key) ?? bareNote(c)}</small></button>
                <Outcome sum={sums.get(c.key)!} names={names} bare />
                {c.subject?.link && <a className="cl-link" href={c.subject.link} target="_blank" rel="noopener noreferrer" aria-label={`Open the folder of ${c.name}`}><span>Drive</span><Out /></a>}
              </section>
            ))}
            {line.loose.map((e) => <button key={e.todo.id} type="button" className="s-loose" onClick={() => links.day(e.todo.date)}><b>{e.todo.text}</b><span>{dayText(e.todo.date, it.today)}{e.days > 0 && `, ${inDays(e.days)}`}</span></button>)}
          </section>
          <MailBox it={it} />
          <div className="s-courses-foot">
            <SemesterLine it={it} />
            <MailButton it={it} className="act" />
            <button type="button" className="act" onClick={() => it.setPicked({ is: 'new' })}>Add a subject</button>
            {it.seven.length > 0 && <button type="button" className="act" onClick={it.addSeven}>{sevenText(it)}</button>}
          </div>
          <Today world={world} />
        </>
      )}
    </>
  )
}

/** The one in front: what it is made of, one stretch under the other. What belongs to one opens right under it. */
function InFront({ it, course: c }: { it: College; course: Course }) {
  const sum = it.seen.sums.get(c.key)!
  const blocks = seenBlocks(it, c)
  const asked = it.shown || it.part?.key === c.key
  const at = blocks.find((b) => b.parts.some((p) => p.id === it.seen.trying)) ?? (asked ? blocks.find((b) => b.id === it.partIn(c)?.id) ?? null : null)
  const so = soFar(it, c)
  return (
    <section className="college-world s-next-one" aria-label={c.name}>
      <HandoutBox it={it} course={c} />
      <div className="cl-sofar"><p>{so ? <><b>{so.got}</b> of the {so.of}% so far</> : 'Nothing is marked yet'}{sum.weight > 100 && <span>Its marks count {sum.weight}% together</span>}</p><Outcome sum={sum} names={it.seen.scale.map((g) => g.name)} bare /></div>
      <CourseLine tall it={it} course={c} at={at} under={at && <div className="cl-under"><Under it={it} course={c} block={at} all={blocks} /></div>} grab={(e, does) => along(e, { move: ({ dx }, shift) => does.move(dx, shift), end: does.end, cancel: does.cancel })} />
    </section>
  )
}

/* ---------- from the Calendar ---------- */

function Today({ world: { calendar: cal, today, links } }: { world: World }) {
  const { slots } = cal.days.on(today)
  if (!slots.length) return null
  return (
    <section className="s-school-part" aria-label="Classes today">
      <h2 className="s-h2">Classes today</h2>
      {slots.map((s) => <button key={s.lesson.id} type="button" className="s-class" onClick={() => links.day(today)}><ClassLine start={s.lesson.start} minutes={s.lesson.minutes} name={s.lesson.name} note={s.off ? 'Not this time' : s.lesson.place} /></button>)}
    </section>
  )
}
/* ---------- what opens ---------- */

function Picked({ it }: { it: College }) {
  const { picked, scale } = it
  if (!picked) return null
  const label = { mark: 'A mark', rest: 'A new mark', day: 'When it is', grade: 'Where the grades begin', term: 'A semester', new: 'A new subject', semester: 'What the semester is made of' }[picked.is]
  return (
    <Sheet label={label} quiet={picked.is !== 'rest' && picked.is !== 'new'} onClose={() => it.setPicked(null)}>
      <div className="on-desk of-college college-boxes s-college-sheet">
        {picked.is === 'grade' && (
          <div className="s-grades" role="group" aria-label="Which grade">{scale.map((g, i) => <button key={g.name} type="button" className="choice" aria-pressed={picked.at === i} {...still} onClick={() => it.setPicked({ ...picked, at: i })}>{g.name}</button>)}</div>
        )}
        <CollegeBox key={JSON.stringify(picked)} stage={plainStage()} it={it} picked={picked} />
      </div>
    </Sheet>
  )
}

/** A beam without anything in it, so that you see what will be there. */
const Outline = () => <div className="s-outline" aria-hidden="true"><i style={{ flexGrow: 36 }} /><i style={{ flexGrow: 17 }} /><i style={{ flexGrow: 47 }} data-open /></div>
