import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { addDays } from '../data/dates'
import { Said } from '../health/Said'
import { useKeyDid } from '../words/letters'
import type { Stage } from '../layout'
import { weekOf } from './days'
import { Arrow } from './Icon'
import { DateToken, MonthDrop } from './MonthGrid'
import { dayLine, dayText, didLine, examNote, examWhen, longDay, monthDay, weekLine, weekName } from './say'
import { wide } from './shapes'
import { SkyIcon, skyOf } from './skies'
import { type Calendar } from './useCalendar'
import { letGo } from './WriteLine'

/** Between words and buttons: wide, but nothing at the start of a new line. */
const gap = ' \u2003'

interface Props {
  stage: Stage
  cal: Calendar
  hour: number
  title: Ref<HTMLHeadingElement>
  /** Something was just done, and says so. */
  fresh: boolean
}
/** The top of the Calendar: which days you see and the way to others, and one line about them. */
export function CalendarPanel({ stage, cal, hour, title, fresh }: Props) {
  const { todos, today, tomorrow, view, date, days, exams, planning, finding, pointed, mode } = cal
  const { store } = todos
  const [picking, setPicking] = useState(false)
  const room = stage.w - (view === 'timetable' ? 720 : 72)
  /** What a key did before the word you are typing. */
  const did = useKeyDid()
  const said = !!did || (fresh && !!(todos.said || store.waiting > 0))
  /** What was just done and Undo come first; the buttons stay. */
  const line = (note: ReactNode, buttons: ReactNode) => (said ? <div className="said-line"><Said store={store} said={did?.words ?? todos.said} undoable={did ? 1 : todos.undoable} undo={did?.undo ?? todos.undo} />{buttons}</div> : <p style={typeof note === 'string' && view !== 'timetable' ? { fontSize: Math.max(17, Math.min(27, Math.floor((27 * (room - (buttons ? 240 : 0))) / wide(note, 27, 650)))) } : undefined}>{note}{buttons}</p>)
  const week = weekOf(date)
  const seesToday = view === 'week' ? week.includes(today) : date === today
  const [prev, next] = view === 'week' ? [addDays(date, -7), addDays(date, 7)] : [addDays(date, -1), addDays(date, 1)]
  const words = view === 'week' ? weekName(week, today) : longDay(date, today)
  /** Its place among the days, when it is a near one. */
  const near = view === 'week'
    ? week.includes(today) ? 'This week' : week.includes(addDays(today, 7)) ? 'Next week' : week.includes(addDays(today, -7)) ? 'Last week' : ''
    : date === today ? 'Today' : date === tomorrow ? 'Tomorrow' : date === addDays(today, -1) ? 'Yesterday' : ''
  const day = days.on(date)
  const heading = (
    <div className="when-row">
      <button type="button" className="round-button big" data-day={view === 'day' ? prev : undefined} aria-label={view === 'week' ? 'The week before' : 'The day before'} onClick={() => cal.by(-1)}><Arrow to="left" /></button>
      <button type="button" className="round-button big" data-day={view === 'day' ? next : undefined} aria-label={view === 'week' ? 'The next week' : 'The next day'} onClick={() => cal.by(1)}><Arrow to="right" /></button>
      <div className="when-date">
        <h1 ref={title} tabIndex={-1}><button key={words} type="button" className="date-word" aria-label={`${words}. Pick another day`} aria-expanded={picking} onClick={() => setPicking(!picking)}>{words}</button></h1>
        {picking && <MonthDrop value={date} today={today} busy={cal.busyOn} onPick={(d) => cal.look(d)} onClose={() => setPicking(false)} />}
      </div>
      {near && <span className="near">{near}</span>}
      {!seesToday && <button type="button" className="act to-today" onClick={() => cal.look(today)}>Today</button>}
      {view === 'day' && day.note && <span className="note-sky" title={skyOf(day.note.sky).name}><SkyIcon sky={day.note.sky} size={22} /></span>}
      <Ahead cal={cal} />
    </div>
  )
  const body = () => {
    if (view === 'timetable') return <TimetableLines cal={cal} title={title} line={line} />
    // On its way: the next click says where to.
    if (cal.hold) {
      return (
        <>
          {heading}
          <p>
            <b>{finding ? `Study for ${finding.todo.text}: ` : 'Where does it go? '}</b>{finding ? 'click a free stretch, and a session goes there.' : 'Click a time, or go to another day first.'}
            {gap}<button type="button" className="quiet" onClick={cal.drop}>{finding ? 'Finished' : 'Cancel'}</button>
          </p>
        </>
      )
    }
    if (cal.offering) {
      return (
        <>
          {heading}
          {line(pointed ?? (cal.offers.length ? 'What you did last week. Click the ones you want again.' : 'All of last week is planned again.'), (
            <>
              {cal.offers.length > 1 && <>{gap}<button type="button" className="quiet" onClick={() => cal.keep(cal.offers)}>Keep all {cal.offers.length}</button></>}
              {gap}<button type="button" className="quiet" onClick={() => cal.offer(false)}>Close</button>
            </>
          ))}
        </>
      )
    }
    if (planning) {
      const there = days.on(tomorrow)
      return (
        <>
          <div className="when-row"><h1 ref={title} tabIndex={-1}>Plan {longDay(tomorrow, today)}</h1></div>
          {line(pointed ?? `${dayLine(there, days.on(addDays(tomorrow, 1)), hour)}${there.blocks.length || there.tasks.length || !cal.ideas.length ? '' : ' Say what comes along.'}`, null)}
        </>
      )
    }
    /** Nothing was ever put here. */
    const blank = !store.todos.length && !store.routines.length && !store.classes.length
    const note = blank && !(date === today && mode === 'did') && day.off >= 0 && view === 'day' ? 'Nothing is planned yet. Begin with your classes: typed once, they come back every week.' : view === 'week' ? weekLine(week.map((d) => days.on(d)), exams, today) : date === today && mode === 'did' ? didLine(day, hour) : dayLine(day, days.on(addDays(date, 1)), hour)
    return (
      <>
        {heading}
        {line(pointed ?? note, (said || !pointed) && (
          blank ? <>{gap}<button type="button" className="quiet" onClick={() => cal.start('class')}>Add your classes</button></> : view === 'week' && cal.offers.length > 0 && <>{gap}<button type="button" className="quiet" onClick={() => cal.offer(true)}>Same as last week</button></>
        ))}
      </>
    )
  }
  return <div className="calendar-words" data-view={view} onClick={letGo} style={{ '--words': `${Math.max(420, Math.round(room))}px` } as React.CSSProperties}>{body()}</div>
}

/** The next exam or deadline, and the way to the others. */
function Ahead({ cal }: { cal: Calendar }) {
  const { exams, today, todos, picked } = cal
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false) } }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key, true)
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('keydown', key, true) }
  }, [open])
  if (!exams.length) return null
  const one = (e: (typeof exams)[number], full: boolean) => {
    const { id, text, date } = e.todo
    return (
      <button key={id} type="button" className="exam" data-id={id} data-role={e.role} data-picked={(!picked && todos.picked?.id === id) || undefined} aria-label={`${text}, ${examWhen(e.todo, today)}, ${examNote(e)}. Click it to change it, or to find time for it.`} onClick={() => { setOpen(false); cal.pickUp(e.todo) }}>
        <span className="exam-in">{date < today ? 'Open' : !e.days ? 'Today' : <><b>{e.days}</b> {e.days === 1 ? 'day' : 'days'}</>}</span><b className="exam-name">{text}</b>
        {full && <small>{date < today ? dayText(date, today) : examWhen(e.todo, today)}{e.sessions.length ? `, ${examNote(e)}` : ''}</small>}
      </button>
    )
  }
  return (
    <div ref={box} className="exams">
      {one(exams[0], false)}
      {exams.length > 1 && <button type="button" className="exam-more" aria-expanded={open} onClick={() => setOpen(!open)}>{exams.length - 1} more</button>}
      {open && <div className="exams-all on-desk">{exams.slice(1).map((e) => one(e, true))}</div>}
    </div>
  )
}

export function TimetableLines({ cal, title, line }: { cal: Calendar; title: Ref<HTMLHeadingElement>; line: (note: ReactNode, buttons: ReactNode) => ReactNode }) {
  const { timetable: tt, today } = cal
  const { text, reads, turning, current } = tt
  if (turning) {
    const early = !!current && turning.from <= current.from
    return (
      <>
        <h1 ref={title} tabIndex={-1}>Which ones go on?</h1>
        <div className="note">
          <span>{early ? `Pick a day after ${monthDay(current!.from, today)}.` : turning.keep.length ? `${turning.keep.length} go${turning.keep.length === 1 ? 'es' : ''} on.` : 'Click the classes you keep.'} It starts</span>{' '}
          <DateToken value={turning.from} text={monthDay(turning.from, today)} label="First day of the new semester" today={today} min={current ? addDays(current.from, 1) : undefined} onSet={(from) => tt.setTurning({ ...turning, from })} />
          {gap}<button type="button" className="quiet" disabled={early} onClick={tt.start}>Start it</button>
          {gap}<button type="button" className="quiet" onClick={tt.cancel}>Cancel</button>
        </div>
      </>
    )
  }
  if (text?.includes('\n')) {
    const known = reads.filter((r) => r.read)
    const unknown = reads.filter((r) => !r.read)
    return (
      <>
        <h1 ref={title} tabIndex={-1}>{known.length} of {reads.length} lines read</h1>
        <p>
          {unknown.length ? `Not understood: “${unknown[0].line.slice(0, 40)}”${unknown.length > 1 ? ` and ${unknown.length - 1} more` : ''}.` : 'They are shown below.'}
          {known.length > 0 && <>{gap}<button type="button" className="quiet" onClick={tt.add}>Add {known.length === 1 ? 'it' : known.length === reads.length ? 'them all' : `these ${known.length}`}</button></>}
          {gap}<button type="button" className="quiet" onClick={tt.cancel}>Cancel</button>
        </p>
      </>
    )
  }
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{tt.list.length ? 'Timetable' : 'Add your classes'}</h1>
      {line(tt.list.length ? 'Click one to change it.' : 'Once, and they come back every week.', (
        <>
          {gap}<button type="button" className="quiet" onClick={() => tt.begin()}>Add a class</button>
          {gap}<button type="button" className="quiet" onClick={() => tt.begin('', true)}>Add days off</button>
          {!tt.list.length && <span className="hint">You can also paste them all, one on a line, like “Physics mon wed 10-11:30 room 204”.</span>}
        </>
      ))}
    </>
  )
}
