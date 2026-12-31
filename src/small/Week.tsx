import { useMemo } from 'react'
import { inks } from '../calendar/DayRow'
import { examSpan, weekOf, type Day } from '../calendar/days'
import { nameOf } from '../calendar/say'
import { SkyIcon, skyOf } from '../calendar/skies'
import type { Calendar } from '../calendar/useCalendar'
import { fromKey, LAST, TURN, type Span } from '../data/dates'
import { clock } from '../data/derive'

const X = (h: number) => Math.max(0, ((h - TURN) / (LAST - TURN)) * 100)
const place = ([a, b]: Span) => ({ left: `${X(a)}%`, width: `${Math.max(1.6, X(b) - X(a))}%` })

/** A week as seven rows: what is on each day in words, and under it where in the day that is. A tap opens the day. */
export function Week({ cal, hour }: { cal: Calendar; hour: number }) {
  const { date, today, days, offers, offering } = cal
  const week = useMemo(() => weekOf(date), [date])
  return (
    <div className="s-week">
      <BarHours />
      {week.map((d) => <WeekDay key={d} day={days.on(d)} today={today} hour={hour} onOpen={() => cal.look(d, 'day')} />)}
      {offers.length > 0 && (
        <div className="s-offers">
          {offering ? (
            <>
              <div className="s-row-head"><h2>As last week</h2>{offers.length > 1 && <button type="button" className="pour" onClick={() => cal.keep(offers)}>Keep all {offers.length}</button>}<button type="button" className="pour" onClick={() => cal.offer(false)}>Close</button></div>
              {offers.map((o) => <button key={o.id} type="button" className="s-again" onClick={() => cal.keep([o])}><b>{o.text}</b><span>{fromKey(o.date).toLocaleDateString(undefined, { weekday: 'short' })}, {clock(Number(o.time.slice(0, 2)) + Number(o.time.slice(3)) / 60, true)}</span><i aria-hidden="true">+</i></button>)}
            </>
          ) : <button type="button" className="act" onClick={() => cal.offer(true)}>Same as last week</button>}
        </div>
      )}
    </div>
  )
}

/** The four hours that are named over it. */
export const BarHours = () => <div className="s-week-hours" aria-hidden="true">{[6, 12, 18, 24].map((h) => <span key={h} style={{ left: `${X(h)}%` }}>{clock(h % 24, true).replace(/:00/, '')}</span>)}</div>
/** Where in the day everything is, from 6 to 6. */
export function DayBar({ day, hour }: { day: Day; hour: number }) {
  return (
    <span className="s-week-bar">
      {day.slots.filter((s) => !s.off).map((s) => <i key={s.lesson.id} style={place([s.from, s.to])} />)}
      {day.blocks.map((b) => <i key={b.id} data-as="block" data-done={!!b.did || undefined} style={{ ...inks(b.area), ...place(b.did ?? b.plan!) }} />)}
      {day.exams.map((t) => { const at = examSpan(t); return at && <i key={t.id} data-as="exam" style={place(at)} /> })}
      {day.off === 0 && <i data-as="now" style={{ left: `${X(hour)}%` }} />}
    </span>
  )
}

function WeekDay({ day, today, hour, onOpen }: { day: Day; today: string; hour: number; onOpen: () => void }) {
  const on = fromKey(day.date)
  const slots = day.slots.filter((s) => !s.off)
  const exams = day.exams.map((t) => t.text)
  const names = [...exams, ...day.blocks.map((b) => b.title), ...day.tasks.filter((t) => !t.routine).map((t) => t.text)]
  const words = [...names, slots.length ? `${slots.length} class${slots.length > 1 ? 'es' : ''}` : ''].filter(Boolean)
  return (
    <button type="button" className="s-week-day" data-today={day.off === 0 || undefined} data-past={day.off < 0 || undefined} aria-label={`${nameOf(day.date, today)}, ${on.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}. ${words.join(', ') || 'Nothing yet'}`} onClick={onOpen}>
      <span className="s-week-name"><b>{on.toLocaleDateString(undefined, { weekday: 'short' })}</b>{on.getDate()}</span>
      <span className="s-week-what">
        <span className="s-week-words">{exams.length > 0 && <b>{exams.join(', ')}{names.length > exams.length && ', '}</b>}{names.slice(exams.length).join(', ') || (exams.length ? '' : day.holiday?.text ?? (slots.length ? `${slots.length} class${slots.length > 1 ? 'es' : ''}` : day.off < 0 ? 'Nothing written down' : 'Free so far'))}</span>
        <DayBar day={day} hour={hour} />
      </span>
      {day.note && <span className="s-week-sky" title={skyOf(day.note.sky).name}><SkyIcon sky={day.note.sky} size={22} /></span>}
    </button>
  )
}
