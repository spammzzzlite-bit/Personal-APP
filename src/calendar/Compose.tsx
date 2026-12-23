import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { Workout } from '../data/format'
import { addDays, fromKey } from '../data/dates'
import { clock } from '../data/derive'
import { TimeField } from '../health/TimeField'
import { durationText, minutesOf, musclesOf, nameFor, timeOf } from '../health/workouts'
import { listed, whenText } from '../todos/useTodos'
import { standing } from '../todos/when'
import { areaOf } from '../todos/words'
import { weekOf } from './days'
import { partOf, parts, possible } from '../day/parts'
import { called, calls, lengths, pieceFor, pieceOf, pieces, whatsFor, type PieceId } from './pieces'
import { daysText, examNote, examWhen, monthDay } from './say'
import { DateToken } from './TimetableWorld'
import { Glass } from './Tray'
import type { Calendar, Change } from './useCalendar'
import type { Aid, Timetable } from './useTimetable'

const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
const names = { health: 'Health', college: 'College', calendar: 'Calendar', money: 'Money' }
const roles: Record<string, string> = { exam: 'an exam', due: 'a deadline' }
/** Clicking an answer leaves you where you are typing. */
const still = { onPointerDown: (e: React.PointerEvent) => e.preventDefault() }

/** One question, and everything that can be answered with a click. */
function Ask({ label, children }: { label: string; children: ReactNode }) {
  return <div className="ask" role="group" aria-label={label}><b>{label}</b>{children}</div>
}
function Choice({ on, off, onClick, children }: { on: boolean; off?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="choice" aria-pressed={on} disabled={off} {...still} onClick={onClick}>{children}</button>
}

/** What the questions are about: something being written, or something that is there. */
interface About {
  id: PieceId
  date: string
  time: string | null
  minutes?: number
  rough: boolean
  did: boolean
  every?: number[]
}
function Asks({ cal, about, apply, what, repeat, day, hint }: { cal: Calendar; about: About; apply: (c: Change) => void; what: ReactNode; repeat: boolean; day: boolean; hint?: string | false }) {
  const { today, view, base } = cal
  const { id, date, time, minutes, rough, did } = about
  const big = id === 'exam' || id === 'due'
  const from = time ? minutesOf(time) / 60 : null
  const within = cal.limits(date, did)
  // The days you are looking at, or else the next ones.
  const week = weekOf(base)
  const some = did ? week.filter((d) => d <= today) : view === 'week' && week[0] > today ? week : Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const dayOf = (d: string) => (d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : fromKey(d).toLocaleDateString(undefined, { weekday: 'short' }))
  const exact = from !== null && !rough ? (minutes && !big ? `${clock(from)} to ${clock(from + minutes / 60)}` : clock(from, true)) : null
  const hours = id === 'exam' ? [9, 10, 11, 14, 15] : [12, 17, 23 + 59 / 60]
  return (
    <div className="asks">
      {what}
      {repeat && (
        <Ask label="Repeat">
          <Choice on={!about.every} onClick={() => apply({ every: null })}>Just once</Choice>
          <Choice on={about.every?.length === 7} onClick={() => apply({ every: [0, 1, 2, 3, 4, 5, 6] })}>Every day</Choice>
          <Choice on={about.every?.length === 5 && !about.every.includes(0) && !about.every.includes(6)} onClick={() => apply({ every: [1, 2, 3, 4, 5] })}>Weekdays</Choice>
          {about.every && about.every.length !== 7 && (about.every.length !== 5 || about.every.includes(0) || about.every.includes(6)) && <Choice on onClick={() => {}}>{upper(daysText(about.every))}</Choice>}
        </Ask>
      )}
      {day && !about.every && (
        <Ask label="Day">
          {some.map((d) => <Choice key={d} on={d === date} onClick={() => apply({ date: d })}>{dayOf(d)}</Choice>)}
          <DateToken value={date} text={some.includes(date) ? 'Pick a date' : monthDay(date, today)} label="Pick a date" max={did ? today : undefined} onSet={(d) => apply({ date: d })} />
        </Ask>
      )}
      {big ? (
        <Ask label="At">
          {hours.map((h) => <Choice key={h} on={from !== null && Math.abs(from - h) < 0.01} onClick={() => apply({ hour: h })}>{clock(h, true).replace(/:00/, '')}</Choice>)}
          {from !== null && !hours.some((h) => Math.abs(from - h) < 0.01) && <Choice on onClick={() => {}}>{exact}</Choice>}
          <Choice on={from === null} onClick={() => apply({ part: 'any' })}>{id === 'exam' ? 'Don’t know yet' : 'Any time'}</Choice>
        </Ask>
      ) : (
        <Ask label="When">
          {did && date === today && !rough && from === null && <Choice on={false} onClick={() => apply({ part: 'now' })}>Just now</Choice>}
          {parts.map((p) => <Choice key={p.id} on={rough && from !== null && partOf(from) === p.id} off={!possible(p.id, within)} onClick={() => apply({ part: p.id })}>{p.name}</Choice>)}
          {exact ? <Choice on onClick={() => {}}>{exact}</Choice> : did && date === today && <Choice on={false} onClick={() => apply({ part: 'now' })}>Just now</Choice>}
          {(!did || id === 'todo') && <Choice on={from === null} onClick={() => apply({ part: 'any' })}>Any time</Choice>}
        </Ask>
      )}
      {hint && <div className="ask"><b>Study for it</b><span>{hint}</span></div>}
      {!big && (
        <Ask label="How long">
          {lengths.map((m) => <Choice key={m} on={minutes === m} onClick={() => apply({ minutes: m })}>{m === 90 ? '1½ h' : durationText(m)}</Choice>)}
          {minutes !== undefined && !lengths.includes(minutes) && <Choice on onClick={() => {}}>{durationText(minutes)}</Choice>}
        </Ask>
      )}
    </div>
  )
}

/** Writing something new, or changing what is there: its name on the left, and beside it the questions. Every answer shows in the windows at once. */
export function Compose({ cal, clash }: { cal: Calendar; clash?: string }) {
  const { todos, today, planning, view, taken, days, finding } = cal
  const { text, draft, aim, picked, store } = todos
  const input = useRef<HTMLInputElement>(null)
  // At once, so that nothing typed quickly is lost. The name a piece comes with goes as soon as you type.
  useLayoutEffect(() => {
    const el = input.current!
    el.focus({ preventScroll: true })
    if (taken && el.value === pieceOf(taken).text) el.select()
    else el.setSelectionRange(el.value.length, el.value.length)
  }, [picked?.id, aim, taken])

  const r = picked && todos.routineOf(picked)
  const held = picked && standing(picked, today)
  const renamed = !!picked && text?.trim() !== picked.text
  const id = picked ? pieceFor(picked.kind, finding ? finding.role : undefined) : taken ?? (draft ? pieceFor(draft.kind, draft.role) : null)
  const did = picked ? !!picked.done : draft ? !!draft.past : !!(aim ?? todos.facing)?.done
  const now = draft ?? aim ?? todos.facing ?? { date: today }
  const about: About | null = !id ? null : picked
    ? { id, date: held!.date, time: held!.did?.start ?? held!.time, minutes: held!.did?.minutes ?? held!.minutes, rough: !!held!.rough, did }
    : { id: id === 'other' ? 'todo' : id, date: now.date, time: now.time ?? null, minutes: now.minutes, rough: !!now.rough, did, every: draft?.every ?? aim?.every }

  const what = () => {
    if (picked || !id) return null
    if (!taken && !(id === 'gym' && did)) return null
    const list = whatsFor(id, store, today)
    if (id === 'todo' || id === 'other' || id === 'class' || id === 'meal') return null
    if (id === 'exam' || id === 'due') {
      const is = called(id, text ?? '')
      const say = (of: string, as: string) => (of ? `${of} ${as}` : upper(as))
      return (
        <>
          {list.length > 0 && <Ask label="Subject">{fitting(list.map((w) => ({ key: w.name, name: w.name, on: is.of.toLowerCase() === w.name.toLowerCase(), pick: () => cal.refine({ what: { name: w.name, text: say(w.name, is.as) } }) })))}</Ask>}
          <Ask label="What">{calls[id]!.map((c) => <Choice key={c} on={!!text && is.as === c} onClick={() => cal.refine({ what: { name: c, text: say(is.of, c) } })}>{upper(c)}</Choice>)}</Ask>
        </>
      )
    }
    if (!list.length) return null
    const same = (w: (typeof list)[number]) => (w.muscles && cal.muscles ? w.muscles.length === cal.muscles.length && w.muscles.every((m) => cal.muscles!.includes(m)) : text?.trim().toLowerCase() === w.text.toLowerCase())
    return <Ask label={id === 'gym' && did ? 'Trained' : 'What'}>{fitting(list.map((w) => ({ key: w.name, name: w.name, on: same(w), pick: () => cal.refine({ what: w }) })))}</Ask>
  }

  const when = draft && (draft.every ? `${daysText(draft.every)}${draft.time ? whenText({ ...draft, date: today }, today).replace(/^(?:today|tonight)/, '') : ''}` : draft.dates ? listed(draft.dates, draft, today) : whenText(draft, today))
  const said = () => {
    if (picked && held && !renamed) {
      if (finding) return `${examWhen(picked, today)}. ${upper(examNote(finding))}.`
      return r ? `${upper(daysText(r.days))}. What you change here is only for this day.` : `${upper(whenText(held.did ? { date: held.date, time: held.did.start, minutes: held.did.minutes } : held, today))}${picked.done ? ', done' : ''}.`
    }
    if (!draft) return aim && !taken ? `${upper(whenText({ date: aim.date, time: aim.time ?? null, minutes: aim.minutes }, today))}. What is it?` : id === 'exam' || id === 'due' ? 'Which one, and when?' : 'Type what it is.'
    return `${upper(when!)}${draft.past ? ', done' : ''}`
  }
  const typed = !picked && !taken && draft
  const spots = pieces.filter((p) => (p.in as readonly string[]).includes(aim?.done ? 'did' : 'plan') && p.id !== 'class' && p.id !== 'meal')
  return (
    <form className="compose" data-piece={id ?? undefined} onSubmit={(e) => { e.preventDefault(); cal.putUp() }}>
      <div className="compose-name">
        <div className="compose-line">
          {id && <Glass piece={{ id, kind: picked?.kind ?? draft?.kind ?? todos.kind ?? 'plain' } as never} w={40} h={52} />}
          <input ref={input} data-todo value={text ?? ''} maxLength={160} spellCheck={false} autoComplete="off" aria-label={picked ? 'Change it' : 'What it is'} placeholder={id === 'exam' ? 'Which exam?' : id === 'due' ? 'Which one?' : 'What is it?'} onChange={(e) => todos.setText(e.target.value)} />
        </div>
        <p>
          <span>{said()}{typed ? ', in ' : draft && (!picked || renamed) ? '.' : ''}</span>
          {typed && (
            <>
              <button type="button" className="quiet" {...still} onClick={todos.another} title="Click for another">{names[areaOf(draft.kind)]}</button>
              {draft.role && roles[draft.role] && <button type="button" className="quiet" {...still} onClick={todos.turnInto} title="Click if it is something else">{roles[draft.role]}</button>}
              {!roles[draft.role ?? ''] && draft.kind === 'study' && !draft.every && !draft.minutes && !draft.past && <button type="button" className="quiet" {...still} onClick={todos.turnInto}>exam or deadline?</button>}
            </>
          )}
          {(!picked || renamed) && clash && <span className="clash"> {clash}</span>}
        </p>
        <div className="acts">
          {picked ? (
            <>
              {renamed ? <button type="submit" className="solid" {...still}>Save</button>
                : (!finding || finding.role === 'due') && <button type="button" className="solid" onClick={() => { cal.tick(picked); if (picked.kind !== 'gym' || picked.done) todos.cancel() }}>{picked.done ? 'Not done after all' : 'Done'}</button>}
              <button type="button" className="quiet" onClick={() => todos.remove(picked)}>{r ? 'Not this day' : 'Delete'}</button>
              {r && <button type="button" className="quiet" onClick={() => todos.stop(r)}>Stop for good</button>}
              <button type="button" className="quiet" onClick={todos.cancel}>Close</button>
            </>
          ) : (
            <>
              <button type="submit" className="solid" {...still} disabled={!draft}>Put it up</button>
              <button type="button" className="quiet" onClick={todos.cancel}>Cancel</button>
            </>
          )}
        </div>
      </div>
      {about && !renamed && !draft?.dates && !(draft?.every && !aim?.every && !picked) ? (
        <Asks cal={cal} about={about} apply={picked ? cal.change : cal.refine} what={what()} repeat={!picked && !did && (id === 'todo') && !!taken} day={!planning && (did ? view === 'week' : true)} hint={!!finding && (days.on(cal.date).gaps.length || view === 'week' ? 'Click a bright gap, and a session goes there.' : 'Go to a day before it, and click a bright gap.')} />
      ) : !about && (
        <div className="asks"><Ask label="What">{spots.map((p) => <Choice key={p.id} on={false} onClick={() => cal.start(p.id)}>{p.name}</Choice>)}</Ask></div>
      )}
    </form>
  )
}
/** As many as there is room for in one line, the chosen one always among them. */
function fitting(list: { key: string; name: string; on: boolean; pick: () => void }[]) {
  let left = 760
  const shown = [...list].filter((x) => {
    left -= x.name.length * 9 + 34
    return left > 0 || x.on
  })
  return shown.map((x) => <Choice key={x.key} on={x.on} onClick={x.pick}>{x.name}</Choice>)
}

/** A workout that is there: what was trained, roughly when, and how long. The rest is in Gym. */
export function ComposeGym({ cal, workout: w, onGym, onRemove }: { cal: Calendar; workout: Workout; onGym: () => void; onRemove: () => void }) {
  const list = whatsFor('gym', cal.todos.store, cal.today)
  const own = musclesOf(w)
  return (
    <div className="compose" data-piece="gym">
      <div className="compose-name">
        <div className="compose-line"><Glass piece={{ id: 'gym', kind: 'gym' }} w={40} h={52} /><h1 tabIndex={-1}>{nameFor(own, 2)}</h1></div>
        <p>{upper(whenText({ ...w, time: w.start }, cal.today))}, done.</p>
        <div className="acts">
          <button type="button" className="solid" onClick={onGym}>Change in Gym</button>
          <button type="button" className="quiet" onClick={onRemove}>Delete</button>
          <button type="button" className="quiet" onClick={cal.drop}>Close</button>
        </div>
      </div>
      <Asks
        cal={cal} about={{ id: 'gym', date: w.date, time: w.start, minutes: w.minutes, rough: !!w.rough, did: true }} apply={cal.change} repeat={false} day={cal.view === 'week'}
        what={<Ask label="What">{fitting(list.map((x) => ({ key: x.name, name: x.name, on: x.muscles!.length === own.length && x.muscles!.every((m) => own.includes(m)), pick: () => cal.change({ what: x }) })))}</Ask>}
      />
    </div>
  )
}
const WEEK = [1, 2, 3, 4, 5, 6, 0]
/** A class: its days, when it starts, how long it is and where. */
export function ClassAsks({ tt, about }: { tt: Timetable; about: Aid }) {
  const from = about.start ? minutesOf(about.start) / 60 : null
  const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17]
  const long = [60, 90, 120, 180]
  return (
    <div className="asks">
      <Ask label="Days">{WEEK.map((d) => <Choice key={d} on={about.days.includes(d)} onClick={() => tt.fill({ days: about.days.includes(d) ? about.days.filter((x) => x !== d) : [...about.days, d].sort() })}>{fromKey(addDays('2026-03-01', d)).toLocaleDateString(undefined, { weekday: 'short' })}</Choice>)}</Ask>
      <Ask label="Starts">
        {hours.map((h) => <Choice key={h} on={from === h} onClick={() => tt.fill({ start: timeOf(h * 60) })}>{clock(h).replace(/:00/, '')}</Choice>)}
        <span className="own-time" data-on={(from !== null && !hours.includes(from)) || undefined}><TimeField value={about.start ?? '09:00'} label="Another start" onSet={(start) => tt.fill({ start })} /></span>
      </Ask>
      <Ask label="How long">
        {long.map((m) => <Choice key={m} on={about.minutes === m} onClick={() => tt.fill({ minutes: m })}>{m === 90 ? '1½ h' : durationText(m)}</Choice>)}
        {!long.includes(about.minutes) && <Choice on onClick={() => {}}>{durationText(about.minutes)}</Choice>}
        <b className="room-label">Room</b>
        <input className="room-field" data-lesson value={about.place} maxLength={40} spellCheck={false} autoComplete="off" aria-label="Room" onChange={(e) => tt.fill({ place: e.target.value })} />
      </Ask>
    </div>
  )
}
/** Days without classes: the first and the last. */
export function BreakAsks({ tt, off, today }: { tt: Timetable; off: { from: string; until: string }; today: string }) {
  return (
    <div className="asks">
      <Ask label="From"><DateToken value={off.from} text={monthDay(off.from, today)} label="First day off" onSet={(from) => tt.fill({ off: { from, until: off.until < from ? from : off.until } })} /></Ask>
      <Ask label="To"><DateToken value={off.until} text={monthDay(off.until, today)} label="Last day off" min={off.from} onSet={(until) => tt.fill({ off: { from: off.from, until: until < off.from ? off.from : until } })} /></Ask>
    </div>
  )
}
/** The line about a day, once you said how it was. */
export function ComposeLine({ cal, date }: { cal: Calendar; date: string }) {
  const { note } = cal.days.on(date)
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => input.current?.focus({ preventScroll: true }), [date])
  return (
    <form className="compose" onSubmit={(e) => { e.preventDefault(); cal.setLine(date, input.current!.value) }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cal.setNoting(null) } }}>
      <div className="compose-name wide">
        <div className="compose-line"><input ref={input} defaultValue={note?.text ?? ''} maxLength={400} spellCheck={false} autoComplete="off" aria-label="A line about the day" placeholder="One line about it, if you like" /></div>
        <p>It stays with {date === cal.today ? 'today' : 'that day'}.</p>
        <div className="acts">
          <button type="submit" className="solid">Keep it</button>
          <button type="button" className="quiet" onClick={() => cal.setNoting(null)}>No line</button>
          {note && <button type="button" className="quiet" onClick={() => cal.clearSky(date)}>Take the sky away</button>}
        </div>
      </div>
    </form>
  )
}
