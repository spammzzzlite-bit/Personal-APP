import type { Ref } from 'react'
import { still } from '../calendar/Answers'
import { join } from '../calendar/say'
import type { Calendar } from '../calendar/useCalendar'
import { Line } from '../desk/kit'
import type { Links, PanelProps } from '../desk/module'
import { dayText } from '../data/dates'
import { Unreadable } from '../health/Said'
import { useSomewhere } from '../health/useDays'
import { Roll } from '../Roll'
import { Acts, FrontHead } from './Front'
import { SIDE } from './beam'
import { aheadName } from './now'
import { own } from './read'
import type { Course } from './sums'
import type { College } from './useCollege'

const two = (n: number) => n.toFixed(2)
const names = (list: Course[]) => (list.length > 3 ? `${list.length} others` : join(list.map((c) => c.name)))

/** The words of College: what comes next, with what can be done about it, or all semesters, and the one line to write in. */
export function CollegePanel({ it, cal, stage, title, links, onBackups }: PanelProps & { it: College; cal: Calendar }) {
  const { store, view, text } = it
  useSomewhere('.front-acts button', '.college h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  if (view === 'now') {
    return (
      <div className="front-words" style={{ width: stage.w - 2 * SIDE }}>
        {it.edited ? <EditHead it={it} course={it.edited} title={title} /> : (
          <>
            <FrontHead it={it} links={links} title={title} />
            <Acts it={it} cal={cal} links={links} />
            <div className="front-line"><Write it={it} />{!text.trim() && <Ahead it={it} links={links} />}</div>
          </>
        )}
      </div>
    )
  }
  return (
    <div className="desk-column college-column" style={{ height: stage.h - 82 }}>
      <div className="desk-head">
        <Overall it={it} title={title} />
        {(Object.keys(it.ifs).length > 0 || it.wish !== null) && <button type="button" className="act clear-ifs" {...still} onClick={it.clearIfs}>Clear what ifs</button>}
      </div>
      <Write it={it} />
      {!text.trim() && <Older it={it} />}
      <span className="column-room" />
      {it.all.steps.length > 0 && !text.trim() && <p className="rule">Weighed by credits.{it.all.here && it.average.all > 0 && ' Pull this semester, or the end of the line, to see what it takes.'}</p>}
    </div>
  )
}

/** While a subject is changed: its name, and the way back. */
export function EditHead({ it, course: c, title }: { it: College; course: Course; title: Ref<HTMLHeadingElement> }) {
  return (
    <div className="ce-top">
      <h1 ref={title} tabIndex={-1}>{c.name}</h1>
      <p>Change anything. It counts at once, and Ctrl+Z takes it back.</p>
      <button type="button" className="solid" onClick={() => { it.setEditing(null); it.openOne(c.key) }}>Done</button>
    </div>
  )
}
/** What comes next in all subjects, the nearest first. A click brings its subject to the front. */
export function Ahead({ it, links }: { it: College; links: Links }) {
  const { ahead, today, line } = it
  const loose = line.loose.filter((e) => e.todo.date >= today).map((e) => ({ id: e.todo.id, date: e.todo.date, name: '', what: e.todo.text, when: dayText(e.todo.date, today), go: () => links.day(e.todo.date) }))
  const all = [...ahead.map((a) => ({ id: a.todo.id, date: a.todo.date, name: a.course.subject?.short ?? a.course.name, ...aheadName(a, today), go: () => { it.openOne(a.course.key); if (a.todo.mark) it.setPart({ key: a.course.key, id: a.todo.mark }) } })), ...loose].sort((a, b) => a.date.localeCompare(b.date))
  if (!all.length) return null
  return (
    <section className="cl-ahead" aria-label="What’s next">
      <h3>What’s next</h3>
      <ul data-scroll>{all.map((a) => <li key={a.id}><button type="button" onClick={a.go}><span>{a.name && <b>{a.name}</b>} {a.what}</span><small>{a.when}</small></button></li>)}</ul>
    </section>
  )
}

/** The one line, and what is asked back when a mark doesn't say what it counts. */
export function Write({ it }: { it: College }) {
  const { view, courses, understood, text, stuck } = it
  const read = understood?.read
  const ask = read?.is === 'weigh' ? read : null
  const some = it.shown ?? it.line.front.course ?? courses[0]
  const hint = view === 'all' ? `sem ${it.all.before.length + 1} 8.2 22 credits` : some ? hintOf(some, some === it.line.front.course) : 'Physics 4 credits'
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

/** A line that would be right as it stands: about what isn't known yet in the one in front. */
function hintOf(c: Course, front: boolean): string {
  const g = c.subject?.groups?.[0]
  const open = c.marks.find((m) => m.got === null)
  const name = front ? '' : `${(c.subject?.short ?? c.name.split(' ')[0]).toLowerCase()} `
  return g ? `${name}${g.one.toLowerCase()} 1 8/${own(g.most ?? 10)} avg 6, or paste a link` : open ? `${name}${open.name.toLowerCase()} ${own(Math.round(open.most * 0.7))}/${own(open.most)}` : `${name}quiz 1 8/10 5%`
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
