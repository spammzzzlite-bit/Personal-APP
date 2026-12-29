import type { Ref } from 'react'
import { still } from '../calendar/Answers'
import { join } from '../calendar/say'
import { dayText } from '../data/dates'
import { Line } from '../desk/kit'
import type { Links, PanelProps } from '../desk/module'
import { deskPlaces } from '../health/places'
import { Said, Unreadable } from '../health/Said'
import { useSomewhere } from '../health/useDays'
import { clockText, durationText } from '../health/workouts'
import { Roll } from '../Roll'
import { own } from './read'
import { minutesIn } from './study'
import { averageText, type Course } from './sums'
import type { College } from './useCollege'

const two = (n: number) => n.toFixed(2)
const names = (list: Course[]) => (list.length > 3 ? `${list.length} others` : join(list.map((c) => c.name)))

/** The left of College: what it comes to and what that is made of, one line to write in, and what is next. */
export function CollegePanel({ it, stage, title, links, onBackups }: PanelProps & { it: College }) {
  const { store, view, courses, text } = it
  useSomewhere('.college-column h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const supposing = Object.keys(it.ifs).length > 0 || it.wish !== null
  return (
    <div className="desk-column college-column" style={{ height: deskPlaces(stage).free.bottom - 82 }}>
      <div className="desk-head">
        {view === 'all' ? <Overall it={it} title={title} /> : courses.length ? <About it={it} title={title} /> : <><h1 ref={title} tabIndex={-1}>College</h1><p>No subjects yet. They come with your timetable.</p></>}
        <Said store={store} said={it.said} undoable={it.undoable} undo={it.undo} />
        {supposing && <button type="button" className="act clear-ifs" {...still} onClick={it.clearIfs}>Clear what ifs</button>}
      </div>
      <Write it={it} />
      {!text.trim() && (view === 'all' ? <Older it={it} /> : it.pinned || (it.hovered && it.hovered !== it.today) ? <Studied it={it} links={links} /> : <Next it={it} links={links} />)}
      <span className="column-room" />
      {view === 'now' && courses.length > 0 && !text.trim() && <p className="rule">A subject counts once its grade can’t change any more, or once you suppose what is left.</p>}
      {view === 'all' && it.all.steps.length > 0 && !text.trim() && <p className="rule">Weighed by credits.{it.all.here && it.average.all > 0 && ' Pull this semester, or the end of the line, to see what it takes.'}</p>}
    </div>
  )
}

/** The one line, and what is asked back when a mark doesn't say what it counts. */
export function Write({ it }: { it: College }) {
  const { view, courses, understood, text, stuck } = it
  const read = understood?.read
  const ask = read?.is === 'weigh' ? read : null
  const some = it.shown ?? courses.find((c) => c.marks.length < 2) ?? courses[0]
  const hint = view === 'all' ? `sem ${it.all.before.length + 1} 8.2 22 credits` : it.shown ? 'quiz 3 8/10 5%' : some ? `${some.name.split(' ')[0].toLowerCase()} quiz 1 8/10 5%` : 'Physics 4 credits'
  return (
    <>
      <Line
        value={text} onChange={it.write} onEnter={it.enter} label="A mark, credits, a grade or a semester, in one line" hint={hint} button={read?.is === 'open' ? 'Open' : read?.is === 'if' || read?.is === 'takes' ? 'Suppose' : 'Log'}
        reads={understood?.lines.length ? understood.lines.map((l) => <p key={l} className="reads">{l}</p>) : undefined}
        puzzled={read?.is === 'puzzle' ? read.why : ask ? (stuck ? 'How much of 100 does it count? Say it or pick it.' : 'How much of 100 does it count?') : null}
      />
      {read?.is === 'puzzle' && read.offer && text.trim() && <div className="offers">{read.offer.map((o) => <button key={o.name} type="button" className="offer" {...still} onClick={() => it.write(o.line)}>{o.name}</button>)}</div>}
      {ask && text.trim() && ask.left > 0 && (
        <div className="offers">{[...new Set([5, 10, 20, 30].filter((n) => n < ask.left))].map((n) => <button key={n} type="button" className="offer" {...still} onClick={() => it.write(`${text.trim()} counts ${n}`)}>{n}</button>)}<button type="button" className="offer" {...still} onClick={() => it.write(`${text.trim()} counts ${own(ask.left)}`)}>{own(ask.left)}, all that is left</button></div>
      )}
    </>
  )
}

/** The average as it stands, and what it is made of. Nothing in it is guessed. */
export function About({ it, title }: { it: College; title: Ref<HTMLHeadingElement> }) {
  const { average: a, courses, over } = it
  const n = courses.length
  const from = over ? new Date(`${over.from}T12:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : ''
  const none = courses.every((c) => !c.marks.length)
  const bare = a.bare.length > 0 && a.bare.length < n && `${names(a.bare)} ${a.bare.length > 1 ? 'have' : 'has'} no credits yet.`
  const from1 = a.counts.length === n ? `all ${n} subjects` : a.counts.length > 1 ? `${a.counts.length} of ${n} subjects` : names(a.counts)
  const said = none ? null : averageText(a)
  const span = !!said?.includes(' ')
  const supposing = Object.keys(it.ifs).length > 0
  return (
    <>
      <h1 ref={title} tabIndex={-1} data-if={supposing || undefined}>
        {!said ? `${n} subject${n > 1 ? 's' : ''}` : <>{supposing && <small>if </small>}SGPA {span ? <><Roll value={a.low!} text={two} /> to <Roll value={a.high!} text={two} /></> : <Roll value={a.points ?? a.low!} text={two} />}</>}
      </h1>
      <p>
        {a.points !== null && !a.open.length ? `${a.supposed ? 'With what you suppose, from' : 'From'} ${from1}.`
          : said ? `That is where it can still end. ${a.points !== null ? `So far ${two(a.points)}${a.supposed ? ' with what you suppose' : ''}, from ${from1}.` : 'Pull a beam to see what it takes.'}`
            : none ? 'No marks yet. Write one down, or pull a beam to see what it would come to.' : 'Say how many credits they have, and there is an average.'}
      </p>
      {bare && a.low !== null && <p className="also">{bare}</p>}
      {over && <p className="also">Your semester from {from}. <button type="button" className="quiet" onClick={() => it.into(null)}>Back to this one</button></p>}
    </>
  )
}

export function Overall({ it, title }: { it: College; title: Ref<HTMLHeadingElement> }) {
  const { all, average: a } = it
  const { before, now } = all
  const terms = `${before.length === 1 ? before[0].name : `${before.length} semesters`}`
  return (
    <>
      <h1 ref={title} tabIndex={-1} data-if={all.supposed || undefined}>{all.points === null ? 'All semesters' : <>{all.supposed && <small>if </small>}CGPA <Roll value={all.points} text={two} /></>}</h1>
      <p>
        {!before.length && !now ? 'Write down the ones that are over, one line each.'
          : `${before.length ? `From ${terms}` : 'From this semester'}${now && before.length ? ` and this one, ${it.wish !== null ? `if it comes to ${two(now.points)}` : `which has ${two(now.points)} ${a.supposed ? 'with what you suppose' : a.open.length ? 'so far' : ''}`.trim()}` : ''}.${!now && before.length && all.here && it.courses.length ? ` This one isn’t in it, because ${a.all ? 'its grades are still open' : 'its subjects have no credits yet'}.` : ''}`}
      </p>
      {now && now.credits < a.all && <p className="also">This one with {own(now.credits)} of its {own(a.all)} credits: {names(a.open)} {a.open.length > 1 ? 'are' : 'is'} open.</p>}
    </>
  )
}

/** The exams and deadlines ahead, of all subjects or of the one that is open. */
function Next({ it, links }: { it: College; links: Links }) {
  const { shown, coming, today, over } = it
  if (over) return null
  const list = coming.filter((c) => !shown || c.course?.key === shown.key)
  if (!list.length) return coming.length || it.courses.length ? <p className="none-ahead">No exam or deadline ahead{shown ? ` in ${shown.name}` : ''}. Those you put in the Calendar show here.</p> : null
  return (
    <ul className="coming" aria-label="What comes next">
      {list.slice(0, 5).map(({ todo: t, days }) => (
        <li key={t.id}>
          <button type="button" {...still} onClick={() => links.day(t.date < today ? today : t.date)} aria-label={`${t.text}, ${dayText(t.date, today)}. Open that day`}>
            <span className="days" data-word={!days || undefined}><b>{days || (t.date < today ? 'Open' : 'Today')}</b>{days > 0 && <small>{days === 1 ? 'day' : 'days'}</small>}</span>
            <span className="what"><b>{t.text}</b><small>{dayText(t.date, today)}{t.time ? `, ${clockText(t.time)}` : ''}</small></span>
          </button>
        </li>
      ))}
      {list.length > 5 && <li className="more">and {list.length - 5} more, later</li>}
    </ul>
  )
}

/** What you studied on the day you point at in the bars. */
export function Studied({ it, links }: { it: College; links: Links }) {
  const { day, today, studied, shown } = it
  const list = studied.filter((s) => s.date === day && (!shown || s.course?.key === shown.key))
  const minutes = minutesIn(list)
  return (
    <div className="studied">
      <h2>{day === today ? 'Today' : dayText(day, today)}{minutes > 0 && <span>{durationText(minutes)}</span>}</h2>
      {list.length ? <ul>{list.slice(0, 6).map((s) => <li key={s.todo.id}><b>{s.todo.text}</b><span>{s.minutes === null ? 'no length' : durationText(s.minutes)}</span></li>)}</ul> : <p>Nothing studied{shown ? ` for ${shown.name}` : ''} that is written down.</p>}
      <button type="button" className="quiet" onClick={() => links.day(day)}>Open in the Calendar</button>
    </div>
  )
}

/** Semesters whose marks stand here, to put into the line. */
export function Older({ it }: { it: College }) {
  return (
    <ul className="older">
      {it.older.map(({ semester: s, average: a, of }) => {
        const name = `Sem ${it.all.before.length + 1}`
        const when = [s.from, s.until ?? it.today].map((d) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })).join(' to ')
        return (
          <li key={s.id}>
            <p><b>{when}</b> comes to {two(a.points!)} here, from {a.counts.length === of ? `${of} subjects` : `${a.counts.length} of ${of} subjects`}.</p>
            <button type="button" className="act" {...still} onClick={() => it.putTerm({ name, credits: a.credits, points: Math.round(a.points! * 100) / 100 }, null, s.id)}>Put it in</button>
            <button type="button" className="act" {...still} onClick={() => it.into(s.id)}>Open it</button>
          </li>
        )
      })}
    </ul>
  )
}
