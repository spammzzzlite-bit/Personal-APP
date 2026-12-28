import type { World } from '../anything/world'
import { ClassLine } from './SmallTimetable'
import { examNote, examWhen } from '../calendar/say'

/*
 * FIRST VERSION. College was built at the same time as this layout. It shows what the Calendar knows about it: today's
 * classes, and the exams and deadlines ahead. The real page for a narrow window goes here.
 */
export function SmallCollege({ world: { college, calendar: cal, today, links } }: { world: World }) {
  const slots = cal.days.on(today).slots
  return (
    <div className="s-page headline desk-words s-later">
      <h1 tabIndex={-1}>College</h1>
      <p>{college.status}.</p>
      {slots.length > 0 && (
        <section aria-label="Classes today">
          <h2 className="s-h2">Classes today</h2>
          {slots.map((s) => <button key={s.lesson.id} type="button" className="s-class" onClick={() => links.day(today)}><ClassLine start={s.lesson.start} minutes={s.lesson.minutes} name={s.lesson.name} note={s.off ? 'Not this time' : s.lesson.place} /></button>)}
        </section>
      )}
      {cal.exams.length > 0 && (
        <section aria-label="Ahead">
          <h2 className="s-h2">Ahead</h2>
          {cal.exams.map((e) => (
            <button key={e.todo.id} type="button" className="s-ahead" data-role={e.role} onClick={() => { links.day(e.todo.date); cal.pickUp(e.todo) }}>
              <span><b>{e.days}</b><small>{e.days === 1 ? 'day' : 'days'}</small></span><span><b>{e.todo.text}</b><small>{examWhen(e.todo, today)}. {examNote(e)}</small></span>
            </button>
          ))}
        </section>
      )}
      <p className="s-note">Subjects, marks and topics need a wider window for now.</p>
    </div>
  )
}
