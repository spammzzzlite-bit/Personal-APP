import { useEffect, useRef, useState, type Ref } from 'react'
import { dayText } from '../data/dates'
import type { Workout } from '../data/format'
import type { Store } from '../data/store'
import type { Gym } from './useGym'
import { parts } from '../day/parts'
import { Roughly } from './Roughly'
import { TimeField } from './TimeField'
import { aboutTime, agoText, durationText, lastOf, musclesOf, nameFor, on, parseDuration } from './workouts'
import { daysBetween } from '../data/dates'

const lower = (t: string) => t[0].toLowerCase() + t.slice(1)
const whenText = (w: Workout) => `${aboutTime(w.start, w.rough)} for ${durationText(w.minutes)}`

/** The top left of the gym: what you are writing down, or what the day holds. */
export function GymPanel({ gym, title, onBackups }: { gym: Gym; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const { draft, day, today, pinned, hovered, workouts, store } = gym
  const done = on(workouts, day)
  const dayName = day === today ? 'Today' : dayText(day, today)
  // Buttons only for a day that stays put when the pointer moves to them.
  const steady = !hovered || hovered === (pinned ?? today)

  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  if (draft) return <Composer gym={gym} title={title} />

  const last = lastOf(workouts, today)
  const [heading, note] =
    done.length === 1
      ? [nameFor(musclesOf(done[0])), `${dayName} at ${whenText(done[0])}`]
      : done.length
        ? [`${done.length} workouts`, dayName]
        : day !== today
          ? [dayName, pinned === day ? 'Click the muscles to add a workout here.' : 'Nothing logged.']
          : [
              'What did you train?',
              last
                ? `Click the muscles. Last time was ${lower(nameFor(musclesOf(last)))}, ${agoText(daysBetween(last.date, today), last.date, today)}.`
                : 'Click the muscles, then log it.',
            ]
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{heading}</h1>
      <p>{note}</p>
      {done.length > 1 ? (
        <ul className="several">
          {done.map((w) => (
            <li key={w.id}>
              <span><b>{nameFor(musclesOf(w), 2)}</b> {whenText(w)}</span>
              {steady && <Acts gym={gym} workout={w} />}
            </li>
          ))}
        </ul>
      ) : (
        done.length === 1 && steady && <div className="acts"><Acts gym={gym} workout={done[0]} /></div>
      )}
      {steady && <Said store={store} said={gym.said} undoable={gym.undoable} undo={gym.undo} />}
    </>
  )
}

const Acts = ({ gym, workout }: { gym: Gym; workout: Workout }) => (
  <>
    <button type="button" className="quiet" onClick={() => gym.edit(workout)}>Edit</button>
    <button type="button" className="quiet" onClick={() => gym.remove(workout)}>Delete</button>
  </>
)

export const Unreadable = ({ store, title, onBackups }: { store: Store; title: Ref<HTMLHeadingElement>; onBackups: () => void }) => (
  <>
    <h1 ref={title} tabIndex={-1}>Your data can’t be read</h1>
    <p>{store.problem} Nothing has been changed or overwritten.</p>
    <div className="acts">
      <button type="button" className="solid" onClick={onBackups}>Restore a backup</button>
    </div>
  </>
)

/** What just happened, and the way back. */
export function Said({ store, said, undoable, undo }: { store: Store; said: string | null; undoable: number; undo: () => void }) {
  const text = store.waiting
    ? 'Not saved yet: the app was closed. Open start.bat and it saves by itself.'
    : store.refused ?? said
  return (
    <p className="said" role="status">
      {text && <span key={text}>{text}</span>}
      {!store.waiting && text && undoable > 0 && <button type="button" className="quiet" onClick={undo}>Undo</button>}
    </p>
  )
}

function Composer({ gym, title }: { gym: Gym; title: Ref<HTMLHeadingElement> }) {
  const draft = gym.draft!
  const picker = useRef<HTMLInputElement>(null)
  const { today } = gym
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{draft.muscles.length ? nameFor(draft.muscles) : 'Pick a muscle'}</h1>
      <div className="when">
        <span className="date">
          <button type="button" className="token" onClick={() => picker.current?.showPicker()}>
            {draft.date === today ? 'Today' : dayText(draft.date, today)}
          </button>
          <input
            ref={picker} type="date" tabIndex={-1} aria-hidden="true" max={today} value={draft.date}
            onChange={(e) => e.target.value && e.target.value <= today && gym.adjust({ date: e.target.value })}
          />
        </span>
        {draft.rough ? 'around' : 'at'}
        <TimeField value={draft.start} label="Start time" onSet={(start) => gym.adjust({ start })} />
        for
        <Duration minutes={draft.minutes} onChange={(minutes) => gym.adjust({ minutes })} />
      </div>
      <Roughly choices={parts} time={draft.start} rough={draft.rough} minutes={draft.minutes} isToday={draft.date === today} onSet={(start) => gym.adjust({ start, rough: true })} />
      <div className="acts">
        <button type="button" className="solid" data-save disabled={!draft.muscles.length} onClick={gym.save}>
          {draft.of ? 'Save changes' : 'Log workout'}
        </button>
        {draft.of && <button type="button" className="quiet" onClick={() => gym.remove(draft.of!)}>Delete</button>}
        <button type="button" className="quiet" onClick={gym.cancel}>Cancel</button>
      </div>
    </>
  )
}

/** Type "70", "1h 10" or "1:10"; the up and down keys step by five minutes. */
function Duration({ minutes, onChange }: { minutes: number; onChange: (minutes: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => setText(null), [minutes])
  const settle = () => {
    const read = text === null ? null : parseDuration(text)
    if (read) onChange(read)
    setText(null)
  }
  return (
    <input
      className="token length" aria-label="Duration" value={text ?? durationText(minutes)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={settle}
      onKeyDown={(e) => {
        const by = { ArrowUp: 5, ArrowDown: -5 }[e.key]
        if (!by) return
        e.preventDefault()
        onChange(Math.max(5, Math.min(1440, ((text === null ? null : parseDuration(text)) ?? minutes) + by)))
      }}
    />
  )
}
