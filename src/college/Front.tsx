import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { still } from '../calendar/Answers'
import { usualMinutes } from '../calendar/days'
import type { Calendar } from '../calendar/useCalendar'
import { addDays, dayText, minutesNow } from '../data/dates'
import type { Links } from '../desk/module'
import { clockText, durationText } from '../health/workouts'
import { Dial } from './CollegeBoxes'
import { headOf, shortOf, spotsFor, usualHour, whenOf, type Dated } from './ahead'
import { own } from './read'
import { minutesIn, studyWords } from './study'
import { stepOf, type Course } from './sums'
import type { College } from './useCollege'

interface Props { it: College; cal: Calendar; links: Links }
const dayName = (date: string, today: string) => (date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : dayText(date, today).replace(/,.*/, ''))
const near = (date: string, today: string) => { const t = dayName(date, today); return /^To/.test(t) ? t.toLowerCase() : t }

/** What comes next, as large as it goes: its name, when it is, and what was done and is planned for it. */
export function FrontHead({ it, links, title }: Omit<Props, 'cal'> & { title: Ref<HTMLHeadingElement> }) {
  const { today, over } = it
  const { course, event: e, then } = it.line.front
  if (!course && !e) return <><h1 ref={title} tabIndex={-1}>College</h1><p>No subjects yet. They come with your timetable.</p></>
  const from = over ? new Date(`${over.from}T12:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : ''
  return (
    <>
      <h1 ref={title} tabIndex={-1} title={e?.todo.text}>{e ? headOf(e.todo) : course!.name}</h1>
      <p className="front-when">
        {e ? <button type="button" title="Open that day" onClick={() => links.day(e.todo.date < today ? today : e.todo.date)}>{whenOf(e, today)}</button> : over ? <>From your semester from {from}</> : it.dated.length ? 'No exam or deadline ahead here' : 'No exam or deadline ahead'}
        {over ? <button type="button" className="quiet" onClick={() => it.into(null)}>Back to this one</button> : it.open && it.dated[0] && it.dated[0] !== e && <button type="button" className="quiet to-next" onClick={() => it.openOne(null)}>Back to what is next</button>}
      </p>
      {(e || studiedFor(it, course).length > 0) && <p className="front-known">
        <Known it={it} event={e} course={course} links={links} />
        {then.slice(0, 2).map((x) => x.waits ? <button key={x.todo.id} type="button" className="quiet" {...still} onClick={() => it.setPicked(x.part!.mark ? { is: 'mark', id: x.part!.id } : { is: 'rest', key: course!.key, name: shortOf(x, course!) })}>{shortOf(x, course!)} was {dayText(x.todo.date, today)}, put in the mark</button>
          : <button key={x.todo.id} type="button" className="quiet" onClick={() => links.day(x.todo.date)}>{course ? shortOf(x, course) : headOf(x.todo)} {dayText(x.todo.date, today)}</button>)}
      </p>}
    </>
  )
}
const studiedFor = (it: College, course: Course | null) => { const since = addDays(it.today, -27); return course ? it.studied.filter((s) => s.course?.key === course.key && s.date >= since) : [] }
/** The sessions for it, and how long you studied for its subject. */
function Known({ it, event: e, course, links }: { it: College; event: Dated | null; course: Course | null; links: Links }) {
  const { today } = it
  if (e?.waits) return <span>When its marks are out, they go in here.</span>
  const studied = studiedFor(it, course)
  const n = e?.sessions.length ?? 0
  const next = e?.next
  return (
    <>
      {e && !it.over && <span>{!n ? 'No time for it yet' : e.done ? `${e.done === 1 ? 'One session' : `${e.done} sessions`} done${next ? '' : ', none planned'}` : `${n === 1 ? 'One session' : `${n} sessions`} planned`}{next && <>, {n - e.done > 1 ? 'the next ' : ''}<button type="button" className="quiet" title="Open that day" onClick={() => links.day(next.date)}>{near(next.date, today)}{next.time ? ` at ${clockText(next.time)}` : ''}</button></>}</span>}
      {studied.length > 0 && <span>{minutesIn(studied) ? `${durationText(minutesIn(studied))} studied in 4 weeks` : `${studyWords(studied, false)} in 4 weeks`}</span>}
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
  return (
    <div className="front-acts">
      {!e ? !it.over && course && <button type="button" className="act" {...still} onClick={() => write(`${course.name} exam `)}>Say when its exam is</button>
        : e.waits ? <button type="button" className="solid" onClick={() => it.setDoing('mark')}>Put in the mark</button> : (
          <>
            {e.todo.date >= it.today && <button type="button" className="solid" onClick={() => it.setDoing('time')}>Find time for it</button>}
            {e.role === 'due' && <button type="button" className="act" {...still} onClick={() => cal.todos.finish(e.todo)}>Handed in</button>}
            {unsaid && <button type="button" className="act" onClick={() => it.setPicked({ is: 'rest', key: course.key, name: shortOf(e, course) })}>Say what it counts</button>}
          </>
        )}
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
  const save = () => {
    if (!fine) return
    if (part.mark) it.changeMark(part.mark, { got, most, weight })
    else it.putMark(course, { name: shortOf(e, course), got, most, weight, date: e.todo.date }, null)
    // It stays in front, where the mark has landed.
    it.openOne(course.key)
  }
  return (
    <form className="front-acts front-mark on-desk" onSubmit={(ev) => { ev.preventDefault(); save() }}>
      <span>Got <Dial live focus value={got} label={`What you got in ${part.name || headOf(e.todo)}`} least={-10_000} most={10_000} step={stepOf(part.most)} onSet={(n) => { setGot(n); suppose(part.id, n === null || !most ? null : Math.max(0, Math.min(1, n / most)) * part.most) }} />
      of <Dial live value={most} label="Out of" least={0.5} most={10_000} step={5} onSet={setMost} /></span>
      <span>Counts <Dial live value={weight} label="How much it counts, of 100" least={0} most={100} step={1} onSet={setWeight} /> of 100</span>
      <button type="submit" className="solid" disabled={!fine}>Put it in</button>
      <Back it={it} />
      {got !== null && most !== null && got > most * 2 && <p>{own(got)} of {own(most)}? That can’t be right.</p>}
    </form>
  )
}
