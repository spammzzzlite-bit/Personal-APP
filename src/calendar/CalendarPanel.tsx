import { useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import { addDays } from '../data/dates'
import { Said } from '../health/GymPanel'
import { minutesOf, musclesOf, nameFor } from '../health/workouts'
import type { Stage } from '../layout'
import { step } from '../health/useUndo'
import { BreakAsks, ClassAsks, Compose, ComposeGym, ComposeLine } from './Compose'
import { weekOf } from './days'
import { aboutLesson, breakDates, dayWords, didWords, monthDay, onDay, weekWords } from './say'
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
  /** Goes to a workout in the gym. */
  onGym: (id: string) => void
}
/** "Gym is then too." */
function clash({ todos: { draft, picked }, days }: Calendar): string | undefined {
  if (!draft?.time || draft.every || draft.past) return
  const from = minutesOf(draft.time) / 60
  const to = from + Math.max(5, draft.minutes ?? 30) / 60
  const day = days.on(draft.dates?.[0] ?? draft.date)
  const hit = [
    ...day.slots.filter((s) => !s.off).map((s) => ({ title: s.lesson.name, at: [s.from, s.to] as const })),
    ...day.blocks.filter((b) => b.id !== picked?.id && !b.workout).map((b) => ({ title: b.title, at: b.did ?? b.plan! })),
  ].find((x) => x.at[0] < to - 0.02 && x.at[1] > from + 0.02)
  return hit && `${hit.title} is at that time too.`
}
/** The words at the top of the Calendar: what is going on, what you hold, or what you type. */
export function CalendarPanel({ stage, cal, hour, title, fresh, onGym }: Props) {
  const { todos, today, tomorrow, view, date, days, exams, planning, picked, pointed, mode } = cal
  const { store } = todos
  // The round windows stand on the right; the words end before them.
  const three = exams.slice(0, exams.length > 3 ? 2 : 3)
  const taken = view === 'timetable' ? 640 : three.reduce((sum, e) => sum + 2 * Math.min(53, Math.max(34, 53 - e.days * 0.85)) + 190, 0) + (exams.length > 3 ? Math.min(4, exams.length - 2) * 74 : 0)
  const room = stage.w - 96 - taken - (taken ? 20 : 0)
  const workout = picked?.what === 'workout' ? store.workouts.find((x) => x.id === picked.workout.id) ?? null : null
  const typing = todos.text !== null || !!workout || !!cal.noting
  const said = fresh && !!(todos.said || store.waiting > 0)
  /** What was just done and Undo come first; the buttons stay. */
  const line = (note: ReactNode, buttons: ReactNode) => (said ? <div className="said-line"><Said store={store} said={todos.said} undoable={todos.undoable} undo={todos.undo} />{buttons}</div> : <p>{note}{buttons}</p>)
  const body = () => {
    if (view === 'timetable') return <TimetableLines cal={cal} title={title} line={line} />
    if (cal.noting) return <ComposeLine cal={cal} date={cal.noting} />
    if (todos.text !== null) return <Compose cal={cal} clash={clash(cal)} />
    if (workout) return <ComposeGym cal={cal} workout={workout} onGym={() => onGym(workout.id)} onRemove={() => { cal.drop(); todos.act([step('workouts', workout, null)], `${nameFor(musclesOf(workout), 2)} deleted.`, `${nameFor(musclesOf(workout), 2)} is back.`) }} />
    if (picked?.what === 'lesson') {
      const { lesson, date: on } = picked
      const off = lesson.off.includes(on)
      return (
        <>
          <h1 ref={title} tabIndex={-1}>{lesson.name}</h1>
          <p>
            {aboutLesson(lesson)}.
            {gap}<button type="button" className="quiet" onClick={() => cal.cancelClass(lesson, on)}>{off ? `It’s on ${onDay(on, today)} after all` : `Not ${onDay(on, today)}`}</button>
            {gap}<button type="button" className="quiet" onClick={() => { cal.show('timetable'); cal.timetable.pick(lesson) }}>Change every week</button>
            {gap}<button type="button" className="quiet" onClick={cal.drop}>Close</button>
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
  return <div className="calendar-words" data-typing={typing || undefined} style={{ '--words': `${Math.max(420, Math.round(typing ? stage.w - 96 : room))}px` } as React.CSSProperties}>{body()}</div>
}

function TimetableLines({ cal, title, line }: { cal: Calendar; title: Ref<HTMLHeadingElement>; line: (note: ReactNode, buttons: ReactNode) => ReactNode }) {
  const { timetable: tt, today } = cal
  const { text, reads, turning, current, picked, rest } = tt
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
  if (text !== null) {
    const known = reads.filter((r) => r.read)
    const unknown = reads.filter((r) => !r.read)
    if (text.includes('\n')) {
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
    const read = reads[0]?.read
    const about = tt.about
    return (
      <form className="compose" onSubmit={(e) => { e.preventDefault(); tt.add() }}>
        <div className="compose-name">
          <div className="compose-line"><LessonInput tt={tt} /></div>
          <p>
            {read?.what === 'class' ? `${read.slots.map((s) => aboutLesson({ ...s, name: read.name } as never)).join('. ')}${read.place ? `, ${read.place}` : ''}.`
              : read ? `${breakDates({ ...read } as never, today)}, no classes.`
                : about?.off ? 'What is it called?' : text.trim() ? 'Now click its days and when it starts.' : 'Type its name, then click its days and hours.'}
          </p>
          <div className="acts">
            <button type="submit" className="solid" disabled={!read}>{picked || rest ? 'Save' : 'Put it up'}</button>
            {(picked || rest) && <button type="button" className="quiet" onClick={tt.drop}>Delete</button>}
            <button type="button" className="quiet" onClick={tt.cancel}>Cancel</button>
          </div>
        </div>
        {about && (about.off ? <BreakAsks tt={tt} off={about.off} today={today} /> : <ClassAsks tt={tt} about={about} />)}
      </form>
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

function LessonInput({ tt }: { tt: Calendar['timetable'] }) {
  const input = useRef<HTMLInputElement>(null)
  const key = tt.picked?.id ?? tt.rest?.id ?? 'new'
  useLayoutEffect(() => {
    const el = input.current!
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [key])
  return (
    <input
      ref={input} data-lesson value={tt.text ?? ''} maxLength={200} spellCheck={false} autoComplete="off" aria-label="A class or a break" placeholder={tt.about?.off ? 'Winter break' : 'Which class?'} onChange={(e) => tt.setText(e.target.value)}
      onPaste={(e) => {
        const pasted = e.clipboardData.getData('text').replace(/\r/g, '').trim()
        if (!pasted.includes('\n')) return
        e.preventDefault()
        tt.setText(pasted)
      }}
    />
  )
}
