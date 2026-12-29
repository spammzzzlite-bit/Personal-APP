import { Said } from '../health/Said'
import { DateToken } from '../calendar/MonthGrid'
import { TimetableLines } from '../calendar/CalendarPanel'
import { aboutLesson, breakDates, dayName, monthDay } from '../calendar/say'
import type { Calendar } from '../calendar/useCalendar'
import { clockText, durationText } from '../health/workouts'

/** When a class begins and how long it is, what it is called, and where. */
export const ClassLine = ({ start, minutes, name, note }: { start: string; minutes: number; name: string; note?: string }) => <><time><b>{clockText(start)}</b>{durationText(minutes)}</time><b>{name}</b><small>{note}</small></>

const WEEK = [1, 2, 3, 4, 5, 6, 0]
/** The classes of a week as a list, a weekday after the other. Pasting many at once, breaks and a new semester work as on a large page. */
export function SmallTimetable({ cal }: { cal: Calendar }) {
  const { timetable: tt, today, todos } = cal
  const { list, ghosts, picked, turning, current } = tt
  // What is being written or pasted stands among the others before it is there.
  const all = [
    ...list.filter((l) => !(picked && ghosts.length && l.id === picked.id)).map((l) => ({ key: l.id, slot: l, lesson: l })),
    ...ghosts.map((slot, i) => ({ key: `ghost-${i}`, slot, lesson: null })),
  ]
  const days = WEEK.filter((d) => all.some((x) => x.slot.days.includes(d)))
  return (
    <div className="s-school">
      <div className="calendar-words s-crest on-field"><TimetableLines cal={cal} title={null} line={(note, buttons) => <><Said store={todos.store} said={null} undoable={0} undo={todos.undo} /><p>{note}{buttons}</p></>} /></div>
      {days.map((d) => (
        <section key={d} aria-label={dayName(d, 'long')}>
          <h2 className="s-h2">{dayName(d, 'long')}</h2>
          {all.filter((x) => x.slot.days.includes(d)).sort((a, b) => a.slot.start.localeCompare(b.slot.start)).map(({ key, slot, lesson }) => {
            const inside = <ClassLine start={slot.start} minutes={slot.minutes} name={slot.name} note={slot.place} />
            if (!lesson) return <div key={key} className="s-class ghost">{inside}</div>
            return <button key={key} type="button" className="s-class" aria-pressed={turning ? turning.keep.includes(lesson.id) : undefined} aria-label={`${lesson.name}, ${aboutLesson(lesson)}`} onClick={() => (turning ? tt.toggle(lesson) : tt.pick(lesson))}>{inside}</button>
          })}
        </section>
      ))}
      <div className="s-terms">
        {current && (
          <p>
            {current.from > today ? 'Next semester, from' : 'Semester from'}{' '}
            <DateToken value={current.from} text={monthDay(current.from, today)} label="First day of the semester" today={today} max={current.until ?? undefined} onSet={(v) => tt.setSpan(current, { from: v })} /> to{' '}
            <DateToken value={current.until} text={current.until ? monthDay(current.until, today) : 'no end yet'} label="Last day of the semester" today={today} min={current.from} onSet={(v) => tt.setSpan(current, { until: v })} />
          </p>
        )}
        {tt.free.length > 0 && <p>No classes: {tt.free.map((b) => <button key={b.id} type="button" className="quiet" onClick={() => tt.pickBreak(b)}>{b.text}, {breakDates(b, today)}</button>)}</p>}
        <p>
          {tt.all.map((s) => s.id !== current?.id && <button key={s.id} type="button" className="quiet" onClick={() => { tt.cancel(); tt.choose(s.id) }}>Semester from {monthDay(s.from, today)}</button>)}
          {current && current.from > today && <button type="button" className="quiet" onClick={tt.scrap}>Delete this one</button>}
          {current && !turning && tt.all.at(-1)!.id === current.id && list.length > 0 && current.from <= today && <button type="button" className="quiet" onClick={tt.turn}>New semester</button>}
        </p>
      </div>
    </div>
  )
}
