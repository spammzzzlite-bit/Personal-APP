import { useMemo, useRef, useState, type Ref } from 'react'
import { dayText, daysBetween, minutesNow } from '../data/dates'
import type { Lift, Workout } from '../data/format'
import type { Stage } from '../layout'
import { Figure } from '../art/Figure'
import { Choice, Exact, Fact, long, still } from '../calendar/Answers'
import { MonthGrid } from '../calendar/MonthGrid'
import { partOf, parts, possible, roughly } from '../day/parts'
import { Drop } from './Drop'
import { Duration } from './Duration'
import { LiftEditor, LiftList } from './BestLifts'
import type { Muscle } from './muscles'
import { Said, Unreadable } from './Said'
import { deskPlaces } from './places'
import type { Bit } from './bits'
import { useSomewhere } from './useDays'
import { savable, type Gym } from './useGym'
import { aboutTime, agoText, clockText, durationText, inWeeks, lastOf, minutesOf, musclesOf, nameFor, on, picksInPlace, timeOf } from './workouts'

const lower = (t: string) => t[0].toLowerCase() + t.slice(1)
const whenText = (w: Workout) => `${aboutTime(w.start, w.rough)} for ${durationText(w.minutes)}`
const sized = (name: string) => (name.length > 22 ? 'long' : undefined)
/** As many of the muscles as fit on one line. */
const named = (list: Muscle[]) => [3, 2].map((room) => nameFor(list, room)).find((name, i) => i || name.length <= 28)!
/** The lengths to click. Any other can be typed, or pulled out of the day's bar. */
const LENGTHS = [30, 45, 60, 75, 90, 120]

/** The left of the gym: what you are writing down, or what the day holds; the usual workouts; and your best lifts. */
export function GymPanel({ stage, gym, title, onBackups }: { stage: Stage; gym: Gym; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  useSomewhere('.desk-column [data-lift]', '.desk-column h1')
  if (gym.store.problem) return <Unreadable store={gym.store} title={title} onBackups={onBackups} />
  return (
    // It ends above the bars, and the list of lifts takes what is left.
    <div className="desk-column" style={{ height: deskPlaces(stage).free.bottom - 82 }}>
      <div className="desk-head" data-lined={(!gym.draft && (!!gym.line || !on(gym.workouts, gym.day).length)) || undefined}>{gym.draft ? <Composer gym={gym} title={title} /> : <About gym={gym} title={title} />}</div>
      {!gym.draft && (gym.line || !on(gym.workouts, gym.day).length) && <Typing gym={gym} />}
      <Picks gym={gym} />
      {gym.draft ? <LiftEditor gym={gym} /> : <LiftList gym={gym} />}
    </div>
  )
}

function marked(line: string, bits: Bit[]) {
  let at = 0
  return [...bits.flatMap((b) => { const was = at; at = b.to; return [line.slice(was, b.from), <u key={b.from}>{line.slice(b.from, b.to)}</u>] }), line.slice(at)]
}
/** A whole workout in one line. What it means stands in the headline, and lights up on the body. */
function Typing({ gym }: { gym: Gym }) {
  const { line, typed } = gym
  // A word you are in the middle of isn't a riddle yet.
  const [stuck, setStuck] = useState(false)
  const under = useRef<HTMLSpanElement>(null)
  const offer = typed?.offer ?? typed?.bits.find((b) => b.offer)?.offer
  return (
    <form className="gym-line" onSubmit={(e) => { e.preventDefault(); gym.enterLine() }}>
      <div className="lift-line" data-puzzled={(stuck && !!typed?.why) || undefined}>
        {/* The same words behind the field, for the stroke under what isn't clear. */}
        <span className="gym-under" aria-hidden="true"><span ref={under}>{marked(line, typed?.bits.filter((b) => b.to && (stuck || b.offer || b.to < line.trimEnd().length)) ?? [])}</span></span>
        <input data-line onScroll={(e) => { if (under.current) under.current.style.transform = `translateX(${-e.currentTarget.scrollLeft}px)` }} value={line} maxLength={200} autoComplete="off" spellCheck={false} placeholder="push day 1h evening" aria-label="A workout in one line" onFocus={() => gym.setHovered(null)} onChange={(e) => { gym.write(e.target.value); setStuck(false) }} onKeyDown={(e) => e.key === 'Enter' && setStuck(true)} />
        {offer && <button type="button" className="gym-offer" {...still} onClick={() => { gym.write(offer.line); setStuck(false) }}>{offer.name}</button>}
        {line.trim() && <button type="submit" className="lift-add" onPointerDown={(e) => e.preventDefault()} onClick={() => setStuck(true)}>Log</button>}
      </div>
    </form>
  )
}

/** To a finger nothing is clicked. */
export const click = () => (window.matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click')
export function About({ gym, title }: { gym: Gym; title: Ref<HTMLHeadingElement> }) {
  const { day, today, pinned, hovered, workouts, store, seen } = gym
  const done = on(workouts, day)
  const dayName = day === today ? 'Today' : dayText(day, today)
  // Buttons only for a day that stays put when the pointer moves to them.
  const steady = !hovered || hovered === (pinned ?? today)
  const last = lastOf(workouts, today)
  const weeks = seen === 'weeks' ? inWeeks(workouts, day) : []
  const { planned, typed } = gym
  const wants = planned && !done.length ? planned : null
  /** Its time has come, so it may have happened. */
  const over = !!wants && (day !== today || !wants.time || minutesOf(wants.time) <= minutesNow())
  const meant = typed?.part && !typed.why && !typed.to ? gym.meant(typed.part) : null
  const lifted = (list: Lift[]) => list.map((l) => `${l.name} ${l.weight ?? ''}${l.reps ? `×${l.reps}` : ''}`).join(', ')
  const [heading, note] = meant ? [named(meant.muscles), `${meant.date === today ? 'Today' : dayText(meant.date, today)}, ${aboutTime(meant.start, meant.rough)} for ${durationText(meant.minutes)}${meant.lifts.length ? `, ${lifted(meant.lifts)}` : ''}. Enter logs it.`]
    : typed?.to ? [lifted(typed.part!.lifts), `Goes to ${lower(nameFor(musclesOf(typed.to)))}, ${typed.to.date === today ? 'today' : dayText(typed.to.date, today)}. Enter adds it.`]
    : typed?.why ? [(typed.offer ?? typed.bits.find((b) => b.offer)?.offer)?.name ?? 'What did you train?', typed.why]
    : done.length === 1
      ? [named(musclesOf(done[0])), `${dayName}, ${whenText(done[0])}.`]
      : done.length
        ? [`${done.length} workouts`, dayName]
        : day !== today
          ? [dayName, pinned === day ? `${click()} the muscles to add a workout here.` : 'Nothing logged.']
          : [
              'What did you train?',
              wants ? `${wants.todo.text} is planned${wants.time ? ` for ${aboutTime(wants.time, wants.rough)}` : ''}${wants.minutes ? `, ${durationText(wants.minutes)}` : ''}.`
                : last ? `${click()} the muscles. Last time was ${lower(nameFor(musclesOf(last)))}, ${agoText(daysBetween(last.date, today), last.date, today)}.`
                  : `${click()} the muscles, or one of these.`,
            ]
  const odd = typed?.bits.find((b) => b.offer || b.sure) ?? typed?.bits[0]
  if (odd && meant) return (
    <>
      <h1 ref={title} tabIndex={-1} className={sized(heading)}>{heading}</h1>
      <p className="gym-meant">{note}</p>
      <p className="gym-odd"><span>“{odd.words}” waits. {odd.why}</span>{odd.sure && <button type="button" className="quiet" {...still} onClick={() => gym.itIs(odd.sure!)}>It’s right</button>}</p>
    </>
  )
  return (
    <>
      <h1 ref={title} tabIndex={-1} className={sized(heading)}>{heading}</h1>
      {weeks.length > 0 && !done.length && !typed ? <p>{weeks.length === 1 ? 'One workout' : `${weeks.length} workouts`} in these four weeks, {durationText(weeks.reduce((sum, w) => sum + w.minutes, 0))} in all.</p> : <p>{note}{odd?.sure && <> <button type="button" className="quiet" {...still} onClick={() => gym.itIs(odd.sure!)}>It’s right</button></>}{!typed && wants?.muscles && over && steady && <> <button type="button" className="quiet" onClick={() => gym.pick(wants.muscles!)}>It was like that</button></>}</p>}
      {typed ? null : done.length > 1 ? (
        <ul className="several">
          {done.map((w) => (
            <li key={w.id}>
              <span><b>{nameFor(musclesOf(w), 2)}</b> {aboutTime(w.start, w.rough)}, {durationText(w.minutes)}</span>
              {steady && <Acts gym={gym} workout={w} />}
            </li>
          ))}
        </ul>
      ) : (
        done.length === 1 && steady && <div className="acts"><Acts gym={gym} workout={done[0]} big /></div>
      )}
      {steady && <Said store={store} said={gym.said} undoable={gym.undoable} undo={gym.undo} />}
    </>
  )
}

const Acts = ({ gym, workout, big }: { gym: Gym; workout: Workout; big?: boolean }) => (
  <>
    <button type="button" className={big ? 'act' : 'quiet'} onClick={() => gym.edit(workout)}>Edit</button>
    <button type="button" className={big ? 'act' : 'quiet'} onClick={() => gym.remove(workout)}>Delete</button>
  </>
)

/** A new workout, or one being changed: the day, when and how long, each as one word with its usual answer in it. */
export function Composer({ gym, title }: { gym: Gym; title: Ref<HTMLHeadingElement> }) {
  const draft = gym.draft!
  const { today, workouts } = gym
  const [open, setOpen] = useState<string | null>(null)
  const close = () => setOpen(null)
  const hour = minutesOf(draft.start) / 60
  const within = draft.date === today ? { before: minutesNow() / 60 } : {}
  const day = draft.date === today ? 'Today' : dayText(draft.date, today)
  const when = draft.rough ? parts.find((p) => p.id === partOf(hour))!.name : clockText(draft.start)
  const f = { open, setOpen }
  const busy = useMemo(() => new Set(workouts.map((w) => w.date)), [workouts])
  const others = workouts.filter((w) => w.date === draft.date && w.id !== draft.of?.id).map((w) => [minutesOf(w.start) / 60, (minutesOf(w.start) + w.minutes) / 60] as [number, number])
  const name = savable(draft) ? named(draft.muscles) : 'Pick a muscle'
  return (
    <>
      <h1 ref={title} tabIndex={-1} className={sized(name)}>{name}</h1>
      <div className="facts">
        <span className="answer">
          <Fact {...f} id="day" label={`Day: ${day}`}>{day}</Fact>
          {open === 'day' && <Drop label="Which day" onClose={close}><MonthGrid value={draft.date} today={today} max={today} busy={(d) => busy.has(d)} focus onPick={(date) => { gym.adjust({ date }); close() }} /></Drop>}
        </span>
        <span className="answer">
          <Fact {...f} id="time" label={`Time: ${when}`}>{draft.rough ? '~ ' : ''}{when}</Fact>
          {open === 'time' && (
            <Drop label="When" onClose={close}>
              <div className="choices">
                {parts.map((p) => <Choice key={p.id} on={draft.rough && partOf(hour) === p.id} off={!possible(p.id, within)} onClick={() => { gym.adjust({ start: timeOf(roughly(p.id, draft.minutes, others, within) * 60), rough: true }); close() }}>{p.name}</Choice>)}
                <Exact value={draft.start} label="Exact time" onSet={(start) => { gym.adjust({ start }); close() }} />
              </div>
            </Drop>
          )}
        </span>
        <span className="answer">
          <Fact {...f} id="length" label={`How long: ${durationText(draft.minutes)}`}>{long(draft.minutes)}</Fact>
          {open === 'length' && (
            <Drop label="How long" onClose={close}>
              <div className="choices">
                {LENGTHS.map((m) => <Choice key={m} on={draft.minutes === m} onClick={() => { gym.adjust({ minutes: m }); close() }}>{long(m)}</Choice>)}
                <Duration minutes={draft.minutes} onChange={(minutes) => gym.adjust({ minutes })} />
              </div>
            </Drop>
          )}
        </span>
      </div>
      <div className="acts">
        <button type="button" className="solid" data-save disabled={!savable(draft)} onClick={gym.save}>
          {draft.of ? 'Save changes' : 'Log workout'}
        </button>
        {draft.of && <button type="button" className="act" onClick={() => gym.remove(draft.of!)}>Delete</button>}
        <button type="button" className="act" onClick={gym.cancel}>Cancel</button>
      </div>
    </>
  )
}

/** The side a set of muscles is best seen from. */
const behind: Muscle[] = ['traps', 'upper-back', 'lower-back', 'triceps', 'glutes', 'hamstrings']
const ahead: Muscle[] = ['chest', 'biceps', 'abs', 'obliques', 'quads']
const viewOf = (list: Muscle[]) => (list.filter((m) => behind.includes(m)).length > list.filter((m) => ahead.includes(m)).length ? 'back' : 'front')

/** The workouts you do most. One click picks all of their muscles. */
export function Picks({ gym }: { gym: Gym }) {
  const { draft, workouts, today } = gym
  const picks = useMemo(() => picksInPlace(workouts, today), [workouts, today])
  return (
    <div className="picks" role="group" aria-label="Usual workouts">
      {picks.map((p) => <Pick key={p.muscles.join()} {...p} planned={!!gym.planned?.muscles && p.muscles.length === gym.planned.muscles.length && p.muscles.every((m) => gym.planned!.muscles!.includes(m))} on={!!draft && p.muscles.length === draft.muscles.length && p.muscles.every((m) => draft.muscles.includes(m))} onPick={gym.pick} />)}
    </div>
  )
}
function Pick({ name, muscles, on, planned, onPick }: { name: string; muscles: Muscle[]; on: boolean; planned: boolean; onPick: (m: Muscle[]) => void }) {
  const tones = useMemo(() => Object.fromEntries(muscles.map((m) => [m, 'hot'])), [muscles])
  return (
    // Clicking with the mouse leaves the keyboard where it was, so Enter still logs.
    <button type="button" className="pick" data-planned={planned || undefined} title={planned ? `${name}, planned for this day` : undefined} aria-pressed={on} onPointerDown={(e) => e.preventDefault()} onClick={() => onPick(muscles)}>
      <svg width="42" height="78" viewBox="-216 -8 432 816" aria-hidden="true"><Figure view={viewOf(muscles)} tones={tones} plain /></svg>
      <span>{name.replace(' and ', ' & ')}</span>
    </button>
  )
}
