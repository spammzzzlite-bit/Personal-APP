import { useMemo } from 'react'
import { clock } from '../data/derive'
import type { Stage } from '../layout'
import { minutesOf } from '../health/workouts'
import { without } from './days'
import { aboutLesson, breakDates, dayName, monthDay } from './say'
import { as, LEFT, pane } from './shapes'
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
  const [x0, x1] = [230, stage.w - LEFT]
  const X = (h: number) => x0 + ((h - from) / (to - from)) * (x1 - x0)
  const top = 246
  const pitch = Math.min(118, (stage.h - 26 - top) / days.length)
  const h = pitch - 16
  const every = to - from > 11 ? 2 : 1
  const hours = Array.from({ length: Math.floor(to) - Math.ceil(from) + 1 }, (_, i) => Math.ceil(from) + i).filter((t) => t % every === 0)
  return (
    <>
      <div className="hours-of-day" aria-hidden="true" style={{ top: top - 30 }}>{hours.map((t) => <span key={t} style={{ left: X(t) }}>{clock(t, true).replace(/:00/, '')}</span>)}</div>
      {days.map((d, i) => {
        const mine = all.filter((x) => x.slot.days.includes(d)).sort((a, b) => a.slot.start.localeCompare(b.slot.start))
        const spans = mine.map((x) => ({ ...x, a: minutesOf(x.slot.start) / 60, b: (minutesOf(x.slot.start) + x.slot.minutes) / 60 }))
        const open = without([from, to], spans.map((s) => [s.a, s.b] as const), 0.08)
        return (
          <section key={d} className="school-day" aria-label={dayName(d, 'long')} style={{ transform: `translateY(${top + i * pitch}px)` }}>
            <b className="school-name" style={{ left: LEFT, top: h / 2 - 14 }}>{dayName(d, 'long')}</b>
            <svg className="fill" width={stage.w} height={h} aria-hidden="true">
              {open.map(([a, b]) => <path key={a} style={as(pane(X(a), X(b), 0, h, 22))} fill="var(--calendar-soft)" stroke="var(--ink)" strokeWidth={3} />)}
            </svg>
            {spans.map(({ key, slot, lesson, a, b }) => {
              const w = X(b) - X(a)
              const size = Math.min(23, Math.max(13, ((w - 14) / slot.name.length) * 1.92))
              const inside = <><b style={{ fontSize: size }}>{slot.name}</b><span>{clock(a)} to {clock(b)}</span>{slot.place && h > 62 && <span>{slot.place}</span>}</>
              const style = { left: X(a) + 3, width: w - 6, height: h }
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

      <div className="terms" data-away={tt.text !== null || undefined} inert={tt.text !== null}>
        {current && (
          <p>
            {current.from > today ? 'Next semester, from' : 'Semester from'}{' '}
            <DateToken value={current.from} text={monthDay(current.from, today)} label="First day of the semester" max={current.until ?? undefined} onSet={(v) => tt.setSpan(current, { from: v })} /> to{' '}
            <DateToken value={current.until ?? ''} text={current.until ? monthDay(current.until, today) : 'no end yet'} label="Last day of the semester" min={current.from} onSet={(v) => tt.setSpan(current, { until: v })} />
          </p>
        )}
        <p>
          {tt.free.length > 0 && <>No classes: {tt.free.map((b) => <button key={b.id} type="button" className="quiet" onClick={() => tt.pickBreak(b)}>{b.text}, {breakDates(b, today)}</button>)}</>}
        </p>
        <p>
          {tt.all.map((s, i) => s.id !== current?.id && <button key={s.id} type="button" className="quiet" onClick={() => { tt.cancel(); tt.choose(s.id) }}>{tt.all.indexOf(current!) > i ? '‹ ' : ''}The one from {monthDay(s.from, today)}{tt.all.indexOf(current!) < i ? ' ›' : ''}</button>)}
          {current && current.from > today && <button type="button" className="quiet" onClick={tt.scrap}>Delete this one</button>}
          {current && !turning && !(tt.all.at(-1)!.id !== current.id) && list.length > 0 && current.from <= today && <button type="button" className="quiet" onClick={tt.turn}>New semester</button>}
        </p>
      </div>
    </>
  )
}

/** A date in a sentence. Clicking it opens the browser's own calendar. */
export function DateToken({ value, text, label, min, max, onSet }: { value: string; text: string; label: string; min?: string; max?: string; onSet: (date: string) => void }) {
  return (
    <span className="date">
      <button type="button" className="token" aria-label={`${label}, ${text}`} onClick={(e) => (e.currentTarget.nextElementSibling as HTMLInputElement).showPicker()}>{text}</button>
      <input type="date" tabIndex={-1} aria-hidden="true" min={min} max={max} value={value} onChange={(e) => e.target.value && onSet(e.target.value)} />
    </span>
  )
}
