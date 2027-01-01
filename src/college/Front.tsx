import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { still } from '../calendar/Answers'
import { usualMinutes } from '../calendar/days'
import type { Calendar } from '../calendar/useCalendar'
import { addDays, dayText, minutesNow } from '../data/dates'
import type { Links } from '../desk/module'
import { clockText, durationText } from '../health/workouts'
import { Dial } from './CollegeBoxes'
import { headOf, shortOf, spotsFor, usualHour, whenOf, type Dated } from './ahead'
import { isDrive } from './material'
import { own } from './read'
import { aheadName, noteOf } from './now'
import type { Todo } from '../data/format'
import { Out } from './Under'
import { isRest, stepOf, type Course } from './sums'
import type { College } from './useCollege'

interface Props { it: College; cal: Calendar; links: Links }
/** What it is called among its marks. */
const partName = (e: Dated) => (e.part && !isRest(e.part) && e.part.name) || null
/** "on Tuesday, Mar 9, in 12 days": behind what it is. */
const whenIn = (e: Dated, today: string) => whenOf(e, today).replace(/^(It was|Today|Tomorrow)/, (w) => (w === 'It was' ? 'was' : w.toLowerCase())).replace(/^(?=[A-Z])/, 'on ')
const dayName = (date: string, today: string) => (date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : dayText(date, today).replace(/,.*/, ''))
const near = (date: string, today: string) => { const t = dayName(date, today); return /^To/.test(t) ? t.toLowerCase() : t }

/** What comes next, as large as it goes: its name, when it is, and what was done and is planned for it. */
export function FrontHead({ it, links, title }: Omit<Props, 'cal'> & { title: Ref<HTMLHeadingElement> }) {
  const { today, over } = it
  const { course, event: e, then } = it.line.front
  if (!course && !e) return <><h1 ref={title} tabIndex={-1}>College</h1><p>No subjects yet. They come with your timetable.</p></>
  // Without an exam or a deadline, a tutorial or a lab is what comes next.
  const small = (!e && course && it.ahead.find((a) => a.course.key === course.key)) || null
  const note = course && !over ? frontNote(it, course, e ?? small) : null
  const from = over ? new Date(`${over.from}T12:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : ''
  return (
    <>
      <h1 ref={title} tabIndex={-1} title={e?.todo.text}>{course ? course.name : headOf(e!.todo)}</h1>
      <p className="front-when">
        {e ? <button type="button" title="Open that day" onClick={() => links.day(e.todo.date < today ? today : e.todo.date)}>{course && `${partName(e) ?? shortOf(e, course)} `}{course ? whenIn(e, today) : whenOf(e, today)}</button> : over ? <>From your semester from {from}</> : small ? <button type="button" title="Open that day" onClick={() => links.day(small.todo.date)}>{aheadName(small, today).what} {aheadName(small, today).when.replace(/^To/, 'to').replace(/^(?=[A-Z])/, 'on ')}</button> : it.dated.length ? 'Nothing has a day here yet' : 'No exam has a day yet'}
        {over ? <button type="button" className="quiet" onClick={() => it.into(null)}>Back to this one</button> : it.open && it.dated[0] && it.dated[0] !== e && <button type="button" className="quiet to-next" onClick={() => it.openOne(null)}>Back to what is next</button>}
        {note && <span className="front-note">{note}</span>}
        {then.filter((x) => x.waits).slice(0, 1).map((x) => <button key={x.todo.id} type="button" className="quiet" {...still} onClick={() => it.setPicked(x.part!.mark ? { is: 'mark', id: x.part!.id } : { is: 'rest', key: course!.key, name: shortOf(x, course!), part: x.part!.id })}>{shortOf(x, course!)} was {dayText(x.todo.date, today)}, put in the mark</button>)}
      </p>
    </>
  )
}
/** What is so about a subject, beside what its headline says already: what comes before that, when you studied last, and how far you are. */
function frontNote(it: College, course: Course, e: { todo: Todo } | null): string | null {
  const next = it.ahead.find((a) => a.course.key === course.key && a.todo.id !== e?.todo.id && (!e || a.todo.date <= e.todo.date)) ?? null
  return noteOf(course, next, it.studied, it.blocks.get(course.key) ?? [], it.today)
}
/** The sessions for it. */
function Known({ it, event: e, links }: { it: College; event: Dated; links: Links }) {
  const { today } = it
  if (e.waits) return <span>When its marks are out, they go in here.</span>
  const n = e.sessions.length
  const next = e.next
  return (
    <>
      {!it.over && <span>{!n ? 'No time for it yet' : e.done ? `${e.done === 1 ? 'One session' : `${e.done} sessions`} done${next ? '' : ', none planned'}` : `${n === 1 ? 'One session' : `${n} sessions`} planned`}{next && <>, {n - e.done > 1 ? 'the next ' : ''}<button type="button" className="quiet" title="Open that day" onClick={() => links.day(next.date)}>{near(next.date, today)}{next.time ? ` at ${clockText(next.time)}` : ''}</button></>}</span>}
    </>
  )
}

/** What can be done about it. Finding time and putting in the mark happen right here, in the same row. */
export function Acts({ it, cal, links }: Props) {
  const { course, event: e } = it.line.front
  if (!course && !e) return null
  if (e && it.doing === 'time') return <FindTime it={it} cal={cal} links={links} event={e} />
  if (e?.waits && course && it.doing === 'mark') return <PutMark key={e.todo.id} it={it} course={course} event={e} />
  const unsaid = e && course && e.part && !e.part.mark
  const write = (t: string) => {
    it.write(t)
    setTimeout(() => { const f = document.querySelector<HTMLInputElement>('.headline input[data-line]'); f?.focus(); f?.setSelectionRange(t.length, t.length) })
  }
  const link = course?.subject?.link
  const drive = link ? <a className="solid cl-drive" href={link} target="_blank" rel="noopener noreferrer">Open its {isDrive(link) ? 'Drive' : 'folder'} <Out /></a> : null
  const edit = course && <button type="button" className="act" onClick={() => it.setEditing(course.key)}>Edit</button>
  return (
    <div className="front-acts">
      {drive}
      {!e ? !it.over && course && <button type="button" className="act" {...still} onClick={() => write(`${course.subject?.short ?? course.name} exam `)}>Say when its exam is</button>
        : e.waits ? <button type="button" className="solid" onClick={() => it.setDoing('mark')}>Put in the mark</button> : (
          <>
            {e.todo.date >= it.today && <button type="button" className={drive ? 'act' : 'solid'} onClick={() => it.setDoing('time')}>Find time for it</button>}
            {e.role === 'due' && <button type="button" className="act" {...still} onClick={() => cal.todos.finish(e.todo)}>Handed in</button>}
            {unsaid && !e.part!.group && <button type="button" className="act" onClick={() => it.setPicked({ is: 'rest', key: course.key, name: shortOf(e, course) })}>Say what it counts</button>}
          </>
        )}
      {edit}
      {e && <p><Known it={it} event={e} links={links} /></p>}
      {course?.subject?.draft && <span className="cl-draft" title="Change anything in Edit, or say there that it is right">Last year’s split ({course.subject.draft})</span>}
    </div>
  )
}
const Back = ({ it, children = 'Close' }: { it: College; children?: ReactNode }) => <button type="button" className="quiet" {...still} onClick={() => it.setDoing(null)}>{children}</button>

/** A free hour on each day until then, where you mostly study. A click plans it, and another on the same day opens that day. */
function FindTime({ it, cal, links, event: e }: Props & { event: Dated }) {
  const { today } = it
  const minutes = usualMinutes(it.store, 'study')
  const spots = spotsFor(cal.days, e, today, minutesNow() / 60, minutes, usualHour(it.studied.map((s) => s.todo)))
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }) }, [])
  return (
    <div ref={box} className="front-acts front-time" role="group" aria-label={`Time for ${headOf(e.todo)}`}>
      {!spots.length && <p>Nothing is free until then.</p>}
      {spots.map(({ date, from, session }) => session ? (
        <button key={date} type="button" className="spot" data-done={!!session.done || undefined} data-has title="Open that day" onClick={() => links.day(date)}><b>{dayName(date, today)}</b><span>{session.done ? 'done' : session.time ? clockText(session.time) : 'any time'}</span></button>
      ) : (
        <button key={date} type="button" className="spot" {...still} aria-label={`Study ${dayName(date, today)} at ${clockText(hourText(from!))}, ${durationText(minutes)}`} onClick={() => cal.session(e.todo, date, from!, minutes / 60)}><b>{dayName(date, today)}</b><span>{clockText(hourText(from!))}</span></button>
      ))}
      <p>{durationText(minutes)} each</p>
      <Back it={it} />
    </div>
  )
}
const hourText = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

/** What you got, with the cursor in it. The beam fills while you type, and Enter keeps it. */
function PutMark({ it, course, event: e }: { it: College; course: Course; event: Dated }) {
  const part = e.part!
  const [got, setGot] = useState<number | null>(null)
  const [most, setMost] = useState<number | null>(part.most)
  const [weight, setWeight] = useState<number | null>(part.weight)
  const { suppose } = it
  // What was only tried goes with it.
  useEffect(() => () => suppose(part.id, null), [suppose, part.id])
  const fine = got !== null && !!most && !!weight && got <= most * 2
  const group = part.group
  const save = () => {
    if (!fine) return
    if (part.mark) it.changeMark(part.mark, { got, most, weight })
    else it.putMark(course, { name: group ? part.name : shortOf(e, course), got, most, weight: group ? 0 : weight, date: e.todo.date, ...(group ? { group } : {}) }, null)
    // It stays in front, where the mark has landed.
    it.openOne(course.key)
  }
  return (
    <form className="front-acts front-mark on-desk" onSubmit={(ev) => { ev.preventDefault(); save() }}>
      <span>Got <Dial live focus value={got} label={`What you got in ${part.name || headOf(e.todo)}`} least={-10_000} most={10_000} step={stepOf(part.most)} onSet={(n) => { setGot(n); suppose(part.id, n === null || !most ? null : Math.max(0, Math.min(1, n / most)) * part.most) }} />
      of <Dial live value={most} label="Out of" least={0.5} most={10_000} step={5} onSet={setMost} /></span>
      {!group && <span>Counts <Dial live value={weight} label="How much it counts, of 100" least={0} most={100} step={1} onSet={setWeight} />%</span>}
      <button type="submit" className="solid" disabled={!fine}>Put it in</button>
      <Back it={it} />
      {got !== null && most !== null && got > most * 2 && <p>{own(got)} of {own(most)}? That can’t be right.</p>}
    </form>
  )
}
