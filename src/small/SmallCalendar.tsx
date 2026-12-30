import { useState } from 'react'
import type { World } from '../anything/world'
import { Boxes } from '../calendar/Boxes'
import { inkOf } from '../calendar/DayRow'
import { isBig, weekOf } from '../calendar/days'
import { Arrow, Check, Icon } from '../calendar/Icon'
import { MonthGrid } from '../calendar/MonthGrid'
import { dayLine, dayText, didLine, examWhen, longDay, weekLine, weekName } from '../calendar/say'
import { skies, SkyIcon, skyOf } from '../calendar/skies'
import { Tray } from '../calendar/Tray'
import type { Calendar } from '../calendar/useCalendar'
import { addDays } from '../data/dates'
import { plainStage, Dock } from './Dock'
import { Sheet } from './Sheet'
import { SmallTimetable } from './SmallTimetable'
import { Timeline } from './Timeline'
import { putAway } from './SmallToday'
import { Week } from './Week'

/** The Calendar in a narrow window: one day from morning to morning down the page, a week as seven rows, and the classes as a list. */
export function SmallCalendar({ world }: { world: World }) {
  const { calendar: cal, links } = world
  return (
    <div className="s-page headline desk-words calendar-world s-calendar" data-view={cal.view}>
      {cal.view === 'timetable' ? <SmallTimetable cal={cal} /> : <><Top cal={cal} hour={world.hour} />{cal.view === 'week' ? <Week cal={cal} hour={world.hour} /> : <DayView world={world} />}</>}
      <Open world={world} />
      {cal.view !== 'timetable' && <Dock><div className="s-tray" data-own><Tray cal={cal} date={cal.planning ? cal.tomorrow : cal.date} top={0} away={false} onGrab={() => undefined} onTake={(p) => (p.id === 'meal' ? links.health('food', cal.view === 'week' ? cal.today : cal.date) : cal.start(p.id))} /></div></Dock>}
    </div>
  )
}
/** Whatever is open, in its one small box, from below. */
function Open({ world }: { world: World }) {
  const { calendar: cal, links, gym } = world
  const { todos, timetable: tt, picked, noting, hold, view } = cal
  const words = todos.text !== null
  const about = todos.picked ?? picked
  const on = view === 'timetable' ? tt.text !== null && !tt.text.includes('\n') : !hold && (noting !== null || words || !!picked)
  if (!on) return null
  const quiet = view === 'timetable' ? !!(tt.picked || tt.rest) : !!about || !!noting || (!!cal.taken && cal.taken !== 'todo' && cal.taken !== 'other')
  const key = view === 'timetable' ? tt.picked?.id ?? tt.rest?.id ?? 'class' : todos.picked?.id ?? noting ?? (words ? 'new' : 'other')
  return (
    <Sheet key={key} label="What it is, when, and what you can do" quiet={quiet} onClose={() => { if (view === 'timetable') tt.cancel(); else if (noting) cal.setNoting(null); else putAway(world) }}>
      <Boxes stage={plainStage()} cal={cal} onGym={(id) => { const w = gym.workouts.find((x) => x.id === id); if (w) links.health('gym', w.date) }} />
    </Sheet>
  )
}

/** Which day or week it is, the way to the others, and one line about it. */
function Top({ cal, hour }: { cal: Calendar; hour: number }) {
  const { today, tomorrow, view, days, exams, planning, finding, mode, hold } = cal
  const [month, setMonth] = useState(false)
  const date = planning ? tomorrow : cal.date
  const week = weekOf(date)
  const big = view === 'week'
  const words = big ? weekName(week, today) : dayText(date, today)
  const near = big
    ? week.includes(today) ? 'This week' : week.includes(addDays(today, 7)) ? 'Next week' : week.includes(addDays(today, -7)) ? 'Last week' : ''
    : date === today ? 'Today' : date === tomorrow ? 'Tomorrow' : date === addDays(today, -1) ? 'Yesterday' : ''
  const day = days.on(date)
  const sees = big ? week.includes(today) : date === today
  const note = big ? weekLine(week.map((d) => days.on(d)), exams, today) : date === today && mode === 'did' ? didLine(day, hour) : dayLine(day, days.on(addDays(date, 1)), hour)
  return (
    <div className="s-date s-crest on-field">
      <div className="s-date-row">
        {planning ? <h1 tabIndex={-1}>Plan tomorrow</h1> : (
          <>
            <button type="button" className="s-way" aria-label={big ? 'The week before' : 'The day before'} onClick={() => cal.by(-1)}><Arrow to="left" /></button>
            <h1 tabIndex={-1}><button type="button" aria-label={`${big ? words : longDay(date, today)}. Pick another day`} onClick={() => setMonth(true)}>{words}</button></h1>
            <button type="button" className="s-way" aria-label={big ? 'The next week' : 'The next day'} onClick={() => cal.by(1)}><Arrow to="right" /></button>
          </>
        )}
        {planning && <button type="button" className="solid" onClick={() => cal.plan(false)}>Done</button>}
        {near && !planning && <span className="near">{near}</span>}
        {!sees && !planning && <button type="button" className="act" onClick={() => cal.look(today)}>Today</button>}
        {view === 'day' && day.note && !planning && <span className="note-sky" title={skyOf(day.note.sky).name}><SkyIcon sky={day.note.sky} size={24} /></span>}
      </div>
      {hold ? (
        <p className="s-asks"><b>{finding ? `Study for ${finding.todo.text}: ` : 'Where does it go? '}</b>{finding ? 'tap a free stretch, and a session goes there.' : 'Tap a time, or go to another day first.'} <button type="button" className="quiet" onClick={cal.drop}>{finding ? 'Finished' : 'Cancel'}</button></p>
      ) : <p>{note}</p>}
      {month && <Sheet label="Pick a day" onClose={() => setMonth(false)}><MonthGrid value={date} today={today} busy={cal.busyOn} focus onPick={(d) => { setMonth(false); cal.look(d) }} /></Sheet>}
    </div>
  )
}

function DayView({ world }: { world: World }) {
  const { calendar: cal, hour, today } = world
  const { planning, tomorrow, days, exams, ideas, mode, todos } = cal
  const date = planning ? tomorrow : cal.date
  const day = days.on(date)
  const dues = day.exams.filter((t) => !t.time)
  const said = date <= today && mode === 'did' && !planning
  /** What of the line that is being written has no hour. */
  const loose = cal.laid?.loose.filter((x) => x.date === date) ?? []
  const chip = (e: (typeof exams)[number]) => (
    <button key={e.todo.id} type="button" className="s-exam" data-role={e.role} aria-label={`${e.todo.text}, ${e.todo.date < today ? examWhen(e.todo, today) : e.days ? `in ${e.days} day${e.days > 1 ? 's' : ''}` : 'today'}`} onClick={() => cal.pickUp(e.todo)}>
      {e.todo.date >= today && <b>{e.days}</b>}<span><b>{e.todo.text}</b><small>{e.todo.date < today ? examWhen(e.todo, today) : e.days === 0 ? 'today' : e.days === 1 ? 'day left' : 'days left'}</small></span>
    </button>
  )
  return (
    <>
      <div className="s-loose" data-own>
        {(day.tasks.length > 0 || dues.length > 0 || loose.length > 0) && (
          <div className="s-slide" role="group" aria-label="Without an hour">
            {loose.map((x) => <span key={x.key} className="s-task s-task-new" style={inkOf(x.kind)}><b>{x.text}</b></span>)}
            {[...dues, ...day.tasks].map((t) => (
              <span key={t.id} className="s-task" data-done={!!t.done || undefined} data-big={isBig(t) || undefined} data-id={t.id} style={inkOf(t.kind)}>
                {date <= today && <button type="button" className="s-tick" aria-pressed={!!t.done} aria-label={t.done ? `${t.text} is not done after all` : `${t.text} is done`} onClick={() => cal.tick(t)}><Check on={!!t.done} size={20} /></button>}
                <button type="button" onClick={() => cal.pickUp(todos.todos.find((x) => x.id === t.id) ?? t)}>{t.text}{t.routine && <small> daily</small>}</button>
              </span>
            ))}
          </div>
        )}
        {planning ? ideas.length > 0 && (
          <div className="s-slide" role="group" aria-label="What tomorrow could have">
            {ideas.map((x) => <button key={x.id} type="button" className="s-idea" style={inkOf(x.kind)} onClick={() => cal.bring([x])}><Icon id="other" kind="" size={14} /><b>{x.title}</b><small>{x.note}</small></button>)}
            {ideas.length > 1 && <button type="button" className="act" onClick={() => cal.bring(ideas)}>Add all {ideas.length}</button>}
          </div>
        ) : exams.length > 0 && <div className="s-slide" role="group" aria-label="Exams and deadlines">{exams.map(chip)}</div>}
        {said && (
          <div className="skies s-sky-row" role="group" aria-label="How the day was"><span>{day.note ? 'It was' : 'How was it?'}</span>{skies.map((s) => <button key={s.id} type="button" aria-pressed={day.note?.sky === s.id} aria-label={s.name} onClick={() => cal.setSky(date, s.id)}><SkyIcon sky={s.id} size={26} /></button>)}</div>
        )}
      </div>
      <Timeline world={world} date={date} hour={hour} />
    </>
  )
}
