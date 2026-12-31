import { useState } from 'react'
import type { World } from '../anything/world'
import { Boxes } from '../calendar/Boxes'
import { inkOf } from '../calendar/DayRow'
import { weekOf } from '../calendar/days'
import { Arrow, Check, Icon } from '../calendar/Icon'
import { MonthGrid } from '../calendar/MonthGrid'
import { dayLine, dayText, didLine, examWhen, longDay, weekLine, weekName } from '../calendar/say'
import { answersFor, FirstStep, JustNow, Learn, linkNow, Marks, OldOnes, Opens } from '../calendar/Queue'
import type { Queued } from '../calendar/queued'
import { skies, SkyIcon, skyOf } from '../calendar/skies'
import { FROM, type Calendar } from '../calendar/useCalendar'
import { addDays } from '../data/dates'
import { plainStage, Dock } from './Dock'
import { Sheet } from './Sheet'
import { SmallTimetable } from './SmallTimetable'
import { Timeline } from './Timeline'
import { putAway } from './SmallToday'
import { BarHours, DayBar, Week } from './Week'
import { fit } from '../front/plan'
import { allDone, stepOf } from '../todos/steps'
import { wantsStep } from '../todos/when'
import { pageWidth } from './touch'

/** The Calendar in a narrow window: what is open with one in front, and its hours a tap away, a week as seven rows, and the classes as a list. */
export function SmallCalendar({ world }: { world: World }) {
  const { calendar: cal } = world
  return (
    <div className="s-page headline desk-words calendar-world s-calendar" data-view={cal.view}>
      {cal.view === 'timetable' ? <SmallTimetable cal={cal} /> : <><Top cal={cal} hour={world.hour} />{cal.view === 'week' ? <Week cal={cal} hour={world.hour} /> : <DayView world={world} />}</>}
      <Open world={world} />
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
      <Boxes sheet stage={plainStage()} cal={cal} onGym={(id) => { const w = gym.workouts.find((x) => x.id === id); if (w) links.health('gym', w.date) }} />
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

/** The Calendar in a day: what stands in front and what is behind it, and the hours a tap away. */
function DayView({ world }: { world: World }) {
  const { calendar: cal, hour, today } = world
  const { planning, tomorrow, days, exams, mode, both, todos, hold, queue } = cal
  const date = planning ? tomorrow : cal.date
  const day = days.on(date)
  const [hours, setHours] = useState(false)
  const [ahead, setAhead] = useState(false)
  const [all, setAll] = useState(false)
  const [done, setDone] = useState(false)
  const words = todos.draft ?? todos.aim
  // What is being written with an hour is seen where it will lie.
  const lies = todos.text !== null && !todos.picked && (cal.laid ? cal.laid.strokes.some((s) => s.date === date) : !!words?.time && words.date === date)
  const open = hours || !!hold || lies
  const past = day.off < 0
  const front = past ? undefined : queue[0]
  const others = past ? queue : queue.slice(1)
  const list = all ? others : others.slice(0, 5)
  const finished = day.tasks.filter((t) => t.done)
  const chip = (e: (typeof exams)[number]) => (
    <button key={e.todo.id} type="button" className="s-exam" data-role={e.role} aria-label={`${e.todo.text}, ${examWhen(e.todo, today)}`} onClick={() => cal.pickUp(e.todo)}>
      <span>{e.todo.date < today ? 'Open' : !e.days ? 'Today' : <><b>{e.days}</b> {e.days === 1 ? 'day' : 'days'}</>}</span><b>{e.todo.text}</b>
    </button>
  )
  return (
    <>
      <button type="button" className="s-day-strip" aria-expanded={open} aria-label={open ? 'Back to the list' : 'The hours of the day'} onClick={() => setHours(!hours)}>
        <span><BarHours /><DayBar day={day} hour={hour} /></span><b>{open ? 'List' : 'Hours'}</b>
      </button>
      {open ? <Timeline world={world} date={date} hour={hour} /> : (
        <div className="s-list" data-scroll>
          {front ? <Front cal={cal} it={front} off={day.off} /> : !others.length && <None cal={cal} past={past} now={day.off === 0 && !planning} />}
          {list.length > 0 && <ul>{list.map((x) => <RowOf key={x.id} cal={cal} it={x} tick={day.off <= 0 || !!x.idea} />)}</ul>}
          <div className="s-list-foot">
            {others.length > 5 && <button type="button" className="queue-more" onClick={() => setAll(!all)}>{all ? 'Only the first ones' : <>and {others.length - 5} more: <span>{others.slice(5).map((x) => x.title).join(', ')}</span></>}</button>}
            {cal.begin.looking ? <button type="button" onClick={() => cal.begin.lookAt(false)}>Back to all of tomorrow</button> : <>
              {cal.ideas.length > 1 && <button type="button" onClick={() => cal.bring(cal.ideas)}>Take all {cal.ideas.length} along</button>}
              {planning && <OldOnes cal={cal} />}
            </>}
            {finished.length > 0 && <button type="button" aria-expanded={done || past} onClick={() => setDone(!done)}>{finished.length} done</button>}
          </div>
          {(done || past) && <ul>{finished.map((t) => <RowOf key={t.id} cal={cal} it={{ id: t.id, title: t.text, kind: t.kind, todo: t, why: '' }} tick />)}</ul>}
          {date <= today && mode === 'did' && !planning && (
            <div className="skies s-sky-row" role="group" aria-label="How the day was"><span>{day.note ? 'It was' : 'How was it?'}</span>{skies.map((s) => <button key={s.id} type="button" aria-pressed={day.note?.sky === s.id} aria-label={s.name} onClick={() => cal.setSky(date, s.id)}><SkyIcon sky={s.id} size={26} /></button>)}</div>
          )}
          {!planning && exams.length > 0 && <section className="s-ahead-list" aria-label="Exams and deadlines">{chip(exams[0])}{ahead ? exams.slice(1).map(chip) : exams.length > 1 && <button type="button" className="s-exam-more" onClick={() => setAhead(true)}>{exams.length - 1} more</button>}</section>}
          {both && !planning && <button type="button" className="act s-plan-next" onClick={() => cal.plan(true)}>Plan tomorrow</button>}
        </div>
      )}
      <Dock>
        <div className="s-add s-cal-add">
          <button type="button" onClick={() => todos.begin()}><Icon id="other" kind="" size={18} /><span>{mode === 'did' && !planning ? 'studied 2h, gym 45 min' : 'pay rent, call mom 8pm'}</span></button>
          {both && !planning && <button type="button" className="s-mode" aria-pressed={mode === 'did'} onClick={() => cal.setMode(mode === 'did' ? 'plan' : 'did')}>I did</button>}
        </div>
      </Dock>
    </>
  )
}

/** The one in front, as large as it fits, and what can be said about it. */
function Front({ cal, it: x, off }: { cal: Calendar; it: Queued; off: number }) {
  const { todos } = cal
  const { todo } = x
  const step = todo && !x.idea && !x.old ? stepOf(todo) : null
  const name = step ? step.step.text : x.title
  const ends = !!todo && allDone(todo)
  const mine = !!todo && !x.idea && !x.exam && !x.old && cal.given?.id !== x.id
  const asks = mine && !cal.planning && (ends || wantsStep(todo, cal.today))
  const wide = Math.min(pageWidth(), 680) - 40 - 58
  const { size, lines } = fit(name, wide, 132, 46, 3)
  const [main, ...rest] = answersFor(cal, x, off)
  const open = () => (todo ? cal.pickUp(todos.list.find((t) => t.id === x.id) ?? todo) : cal.finish(x))
  return (
    <section className="s-nextup" data-row={x.id} style={inkOf(x.kind)}>
      {step && <button type="button" className="s-whole" onClick={open}>{x.title}</button>}
      <div className="s-nextup-top">{(off <= 0 || x.idea) && <button type="button" className="s-tick" aria-label={main?.label ?? x.title} onClick={() => cal.finish(x)}>{x.idea ? <Icon id="other" kind="" size={28} /> : <Check on={false} size={42} />}</button>}
      <div>
        <h2 style={{ fontSize: Math.max(24, size * 0.88) }}><button type="button" onClick={open}>{lines.map((l) => <span key={l}>{l} </span>)}</button></h2>
        <div className="s-why">
          {ends ? <b>That was the last step. Is all of it done?</b> : x.why && <span>{x.why}</span>}
          {todo && !x.idea && <Marks t={todo} />}
          {todo && <Opens link={linkNow(todo)} />}
          {step && !x.timed && !cal.planning && <JustNow cal={cal} todo={todo!} />}
          {mine && <FirstStep key={`${x.id} ${asks}`} cal={cal} todo={todo} open={asks} />}
        </div>
      </div></div>
      <div className="s-answers">{[main, ...rest].filter(Boolean).map((a) => <button key={a.name} type="button" className={a.main ? 'solid' : 'act'} aria-label={a.label} onClick={a.does}>{a.name}</button>)}</div>
    </section>
  )
}
function RowOf({ cal, it: x, tick }: { cal: Calendar; it: Queued; tick: boolean }) {
  const done = !!x.todo?.done
  const why = x.why === FROM ? '' : x.why
  return (
    <li className="s-row" data-row={x.id} data-done={done || undefined} data-exam={x.exam || undefined} style={inkOf(x.kind)}>
      {x.exam ? <span className="s-tick"><Icon id="exam" kind="study" size={20} /></span> : tick ? <button type="button" className="s-tick" aria-pressed={done} aria-label={x.idea ? `Add ${x.title} to tomorrow` : done ? `${x.title} is not done after all` : `${x.title} is done`} onClick={() => (done ? cal.tick(x.todo!) : cal.finish(x))}>{x.idea ? <Icon id="other" kind="" size={18} /> : <Check on={done} size={24} />}</button> : <span className="s-tick"><Check on={false} size={24} /></span>}
      <button type="button" className="s-row-name" onClick={() => (x.todo ? cal.pickUp(cal.todos.list.find((t) => t.id === x.id) ?? x.todo) : cal.finish(x))}>{x.title}{(why || x.todo?.steps) && <small>{why}{x.todo && !done && <Marks t={x.todo} />}</small>}</button>{x.todo && !done && <Opens link={linkNow(x.todo)} />}
    </li>
  )
}
function None({ cal, past, now }: { cal: Calendar; past: boolean; now: boolean }) {
  const { todos, planning } = cal
  if (past) return <p className="s-none-yet">Nothing without an hour is written down for that day.</p>
  const none = <><h2>{planning ? 'Tomorrow is planned' : 'Nothing is open'}</h2><p>Write what comes to mind. It stands here until it is done.</p></>
  if (todos.store.todos.length || todos.store.routines.length) return <div className="s-none-yet">{now ? <Learn cal={cal} wide={Math.min(pageWidth(), 680) - 40} most={40}>{none}</Learn> : none}</div>
  return (
    <div className="s-none-yet">
      <h2>What do you have to do?</h2><p>Write it as you think it. With an hour it lies on the day, without one it stands here.</p>
      {['pay rent, call mom 8pm, physics report friday', 'revise every day'].map((t) => <button key={t} type="button" className="act" onClick={() => { todos.begin(''); todos.setText(t) }}>{t}</button>)}
      {!todos.store.classes.length && <button type="button" className="act" onClick={() => cal.start('class')}>Add your classes</button>}
    </div>
  )
}
