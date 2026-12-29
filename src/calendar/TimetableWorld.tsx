import { useMemo } from 'react'
import { clock } from '../data/derive'
import type { Stage } from '../layout'
import { minutesOf } from '../health/workouts'
import { DateToken } from './MonthGrid'
import { aboutLesson, breakDates, dayName, monthDay, range } from './say'
import { LEFT, wide } from './shapes'
import type { Slot, Timetable } from './useTimetable'

/** The week of your classes, without anything else in it, large enough to read and to change. */
export function TimetableWorld({ stage, tt }: { stage: Stage; tt: Timetable }) {
  const { list, ghosts, picked, turning, current, today } = tt
  const all = useMemo(() => [
    ...list.filter((l) => !(picked && ghosts.length && l.id === picked.id)).map((l) => ({ key: l.id, slot: l as Slot, lesson: l })),
    ...ghosts.map((slot, i) => ({ key: `ghost-${i}`, slot, lesson: null })),
  ], [list, ghosts, picked])
  const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => (d > 0 && d < 6) || all.some((x) => x.slot.days.includes(d)))
  const starts = all.map((x) => minutesOf(x.slot.start) / 60)
  const ends = all.map((x) => (minutesOf(x.slot.start) + x.slot.minutes) / 60)
  // It shows the hours you have classes in, and a little around them.
  const from = Math.floor(Math.min(9, ...starts)) - 0.5
  const to = Math.min(24, Math.ceil(Math.max(17, ...ends)) + 0.5)
  const [x0, x1] = [172, stage.w - LEFT]
  const X = (h: number) => x0 + ((h - from) / (to - from)) * (x1 - x0)
  const top = 246
  const pitch = Math.min(104, (stage.h - 26 - top) / days.length)
  const every = to - from > 11 ? 2 : 1
  const hours = Array.from({ length: Math.floor(to) - Math.ceil(from) + 1 }, (_, i) => Math.ceil(from) + i).filter((t) => t % every === 0)
  return (
    <>
      <div className="ruler" aria-hidden="true">
        {hours.map((t) => <i key={`line-${t}`} style={{ left: X(t), top: top - 6, height: pitch * days.length + 6 }} />)}
        {hours.map((t) => <span key={t} style={{ left: X(t), top: top - 32 }}>{clock(t, true).replace(/:00/, '')}</span>)}
      </div>
      {days.map((d, i) => {
        const mine = all.filter((x) => x.slot.days.includes(d)).sort((a, b) => a.slot.start.localeCompare(b.slot.start))
        const spans = mine.map((x) => ({ ...x, a: minutesOf(x.slot.start) / 60, b: (minutesOf(x.slot.start) + x.slot.minutes) / 60 }))
        return (
          <section key={d} className="school-day" aria-label={dayName(d, 'long')} style={{ transform: `translateY(${top + i * pitch}px)` }}>
            <i className="row-line" />
            <b className="school-name" style={{ left: LEFT, top: pitch / 2 - 13 }}>{dayName(d, 'long')}</b>
            {spans.map(({ key, slot, lesson, a, b }) => {
              const w = X(b) - X(a)
              const time = range(a, b)
              const inside = <><b>{slot.name}</b><span>{w - 26 > wide(time, 14) ? time : time.replace(/\s?[ap]m/gi, '')}</span>{slot.place && pitch > 74 && <span>{slot.place}</span>}</>
              const style = { left: X(a) + 1, width: w - 2, top: 7, height: pitch - 14 }
              if (!lesson) return <div key={key} className="school-class ghost" style={style}>{inside}</div>
              const kept = turning?.keep.includes(lesson.id)
              return (
                <button key={key} type="button" className="school-class" aria-pressed={turning ? kept : undefined} data-picked={picked?.id === lesson.id || undefined} style={style} aria-label={`${lesson.name}, ${aboutLesson(lesson)}`} onClick={() => (turning ? tt.toggle(lesson) : tt.pick(lesson))}>
                  {inside}
                </button>
              )
            })}
          </section>
        )
      })}

      <div className="terms on-field">
        {current && (
          <div>
            {current.from > today ? 'Next semester, from' : 'Semester from'}{' '}
            <DateToken value={current.from} text={monthDay(current.from, today)} label="First day of the semester" today={today} side="right" max={current.until ?? undefined} onSet={(v) => tt.setSpan(current, { from: v })} /> to{' '}
            <DateToken value={current.until} text={current.until ? monthDay(current.until, today) : 'no end yet'} label="Last day of the semester" today={today} side="right" min={current.from} onSet={(v) => tt.setSpan(current, { until: v })} />
          </div>
        )}
        <p>
          {tt.free.length > 0 && <>No classes: {tt.free.map((b) => <button key={b.id} type="button" className="quiet" data-picked={tt.rest?.id === b.id || undefined} onClick={() => tt.pickBreak(b)}>{b.text}, {breakDates(b, today)}</button>)}</>}
        </p>
        <p>
          {tt.all.map((s) => s.id !== current?.id && <button key={s.id} type="button" className="quiet" onClick={() => { tt.cancel(); tt.choose(s.id) }}>Semester from {monthDay(s.from, today)}</button>)}
          {current && current.from > today && <button type="button" className="quiet" onClick={tt.scrap}>Delete this one</button>}
          {current && !turning && !(tt.all.at(-1)!.id !== current.id) && list.length > 0 && current.from <= today && <button type="button" className="quiet" onClick={tt.turn}>New semester</button>}
        </p>
      </div>
    </>
  )
}

