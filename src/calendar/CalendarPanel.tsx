import { type ReactNode, type Ref } from 'react'
import { addDays } from '../data/dates'
import { Said } from '../health/GymPanel'
import type { Stage } from '../layout'
import { weekOf } from './days'
import { dayWords, didWords, monthDay, weekWords } from './say'
import { DateToken } from './TimetableWorld'
import { type Calendar } from './useCalendar'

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
/** The words at the top of the Calendar: what is going on, what you hold, or what you type. */
export function CalendarPanel({ stage, cal, hour, title, fresh }: Props) {
  const { todos, today, tomorrow, view, date, days, exams, planning, finding, pointed, mode } = cal
  const { store } = todos
  // The round windows stand on the right; the words end before them.
  const three = exams.slice(0, exams.length > 3 ? 2 : 3)
  const taken = view === 'timetable' ? 640 : three.reduce((sum, e) => sum + 2 * Math.min(53, Math.max(34, 53 - e.days * 0.85)) + 190, 0) + (exams.length > 3 ? Math.min(4, exams.length - 2) * 74 : 0)
  const room = stage.w - 96 - taken - (taken ? 20 : 0)
  const said = fresh && !!(todos.said || store.waiting > 0)
  /** What was just done and Undo come first; the buttons stay. */
  const line = (note: ReactNode, buttons: ReactNode) => (said ? <div className="said-line"><Said store={store} said={todos.said} undoable={todos.undoable} undo={todos.undo} />{buttons}</div> : <p>{note}{buttons}</p>)
  const body = () => {
    if (view === 'timetable') return <TimetableLines cal={cal} title={title} line={line} />
    // On its way: the next click says where to.
    if (cal.hold) {
      return (
        <>
          <h1 ref={title} tabIndex={-1}>{finding ? `Study for ${finding.todo.text}` : 'Where does it go?'}</h1>
          <p>
            {finding ? 'Click a bright gap, and a session goes there.' : 'Click a time, or go to another day first.'}
            {gap}<button type="button" className="quiet" onClick={cal.drop}>{finding ? 'Finished' : 'Cancel'}</button>
          </p>
        </>
      )
    }
    if (cal.offering) {
      return (
        <>
          <h1 ref={title} tabIndex={-1}>{cal.offers.length ? 'As last week' : 'All of it is planned'}</h1>
          {line(pointed ?? (cal.offers.length ? 'Click the ones you want again.' : ''), (
            <>
              {cal.offers.length > 1 && <>{gap}<button type="button" className="quiet" onClick={() => cal.keep(cal.offers)}>Keep all {cal.offers.length}</button></>}
              {gap}<button type="button" className="quiet" onClick={() => cal.offer(false)}>Close</button>
            </>
          ))}
        </>
      )
    }
    if (planning) {
      const next = days.on(tomorrow)
      const words = dayWords(next, days.on(addDays(tomorrow, 1)), hour, today)
      return (
        <>
          <h1 ref={title} tabIndex={-1}>{words.title}</h1>
          {line(pointed ?? `${next.blocks.length || next.tasks.length ? words.note : ''} Pull a piece into tomorrow, or click one.`.trim(), null)}
        </>
      )
    }
    const week = weekOf(date)
    const words = view === 'week' ? weekWords(week.map((d) => days.on(d)), exams, today) : date === today && mode === 'did' ? didWords(days.on(date), hour) : dayWords(days.on(date), days.on(addDays(date, 1)), hour, today)
    return (
      <>
        <h1 ref={title} tabIndex={-1}>{words.title}</h1>
        {line(pointed ?? words.note, (said || !pointed) && (
          view === 'week' && cal.offers.length > 0 && <>{gap}<button type="button" className="quiet" onClick={() => cal.offer(true)}>Same as last week</button></>
        ))}
      </>
    )
  }
  return <div className="calendar-words" style={{ '--words': `${Math.max(420, Math.round(room))}px` } as React.CSSProperties}>{body()}</div>
}

function TimetableLines({ cal, title, line }: { cal: Calendar; title: Ref<HTMLHeadingElement>; line: (note: ReactNode, buttons: ReactNode) => ReactNode }) {
  const { timetable: tt, today } = cal
  const { text, reads, turning, current } = tt
  if (turning) {
    const early = !!current && turning.from <= current.from
    return (
      <>
        <h1 ref={title} tabIndex={-1}>Which ones go on?</h1>
        <p>
          <span>{early ? `Pick a day after ${monthDay(current!.from, today)}.` : turning.keep.length ? `${turning.keep.length} go${turning.keep.length === 1 ? 'es' : ''} on.` : 'Click the classes you keep.'} It starts</span>{' '}
          <DateToken value={turning.from} text={monthDay(turning.from, today)} label="First day of the new semester" min={current ? addDays(current.from, 1) : undefined} onSet={(from) => tt.setTurning({ ...turning, from })} />
          {gap}<button type="button" className="quiet" disabled={early} onClick={tt.start}>Start it</button>
          {gap}<button type="button" className="quiet" onClick={tt.cancel}>Cancel</button>
        </p>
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
          {unknown.length ? `Not understood: “${unknown[0].line.slice(0, 40)}”${unknown.length > 1 ? ` and ${unknown.length - 1} more` : ''}.` : 'They stand below, dashed.'}
          {known.length > 0 && <>{gap}<button type="button" className="quiet" onClick={tt.add}>Add {known.length === 1 ? 'it' : known.length === reads.length ? 'them all' : `these ${known.length}`}</button></>}
          {gap}<button type="button" className="quiet" onClick={tt.cancel}>Cancel</button>
        </p>
      </>
    )
  }
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{tt.list.length ? 'Your classes' : 'Put up your classes'}</h1>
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
