import { useMemo, type Ref } from 'react'
import { still } from '../calendar/Answers'
import { mealParts } from '../day/parts'
import { gramsOf, kcalText, mealsOn, sumGrams } from '../food/meals'
import { deskPlaces } from '../health/places'
import { Said, Unreadable } from '../health/Said'
import type { Place } from '../health/sides'
import { useSomewhere } from '../health/useDays'
import { aboutTime, clockText, durationText, musclesOf, nameFor, on as workoutsOn } from '../health/workouts'
import type { Stage } from '../layout'
import { amountText } from '../supplements/kinds'
import { partName, type Part } from './line'
import { mlText, type Habits } from './useHabits'

interface Props {
  stage: Stage
  habits: Habits
  title: Ref<HTMLHeadingElement>
  onBackups: () => void
  /** To what else the day holds, in its own place. */
  onOpen: (place: Place, date: string) => void
}

/** The left of Daily: one line for the whole day, what it was read as, and what the day holds in the other places. */
export function DailyPanel({ stage, habits, title, onBackups, onOpen }: Props) {
  const { store, day, today, pinned, hovered, text, parts, list, asking, open, trouble, stuck } = habits
  useSomewhere('.daily-column h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const steps = habits.amount('steps', day)
  const water = habits.amount('water', day)
  const taken = list.length - habits.missing(day).length
  const facts = [steps && `${steps.toLocaleString()} steps`, water && `${mlText(water)} of water`, taken && `${taken} of ${list.length} supplements`].filter(Boolean) as string[]
  const steady = !hovered || hovered === (pinned ?? today)
  const puzzled = parts.some((p) => p.is === 'puzzle')
  const button = asking ? 'Stop' : open.length ? `Estimate ${open.length > 1 ? `${open.length} meals` : 'the meal'}` : parts.length > 1 ? 'Log all of it' : 'Log it'
  return (
    <div className="desk-column daily-column" style={{ height: deskPlaces(stage).free.bottom - 82 }}>
      <div className="desk-head">
        <h1 ref={title} tabIndex={-1}>{habits.dayName}</h1>
        <p>{facts.length ? `${facts.length > 1 ? `${facts.slice(0, -1).join(', ')} and ${facts.at(-1)}` : facts[0]}.` : day === today ? 'What was today like? One line is enough.' : pinned === day ? 'What you write now goes to this day.' : 'Nothing written down.'}</p>
        {steady && <Said store={store} said={habits.said} undoable={habits.undoable} undo={habits.undo} />}
      </div>
      <div className="lift-line" data-puzzled={(stuck && puzzled) || undefined}>
        <input
          data-line value={text} maxLength={600} autoComplete="off" spellCheck={false} placeholder="push day 1h, dal rice, 8200 steps, 2 l water" aria-label="The whole day in one line"
          onChange={(e) => habits.write(e.target.value)} onFocus={() => habits.setHovered(null)}
        />
      </div>
      {parts.length > 0 ? (
        <>
          <ul className="parts" aria-label="What it was read as">{parts.map((p, i) => <PartRow key={`${p.is} ${p.words} ${i}`} part={p} habits={habits} />)}</ul>
          {trouble && <p className="parts-note" role="alert">{trouble} The rest can be logged without it: take the meal out with its cross.</p>}
          {stuck && puzzled && <p className="parts-note" role="alert">Put right what is marked, or take it out.</p>}
          <div className="acts">
            <button type="button" className="solid" {...still} onClick={asking ? habits.cancelAsk : habits.enter}>{button}</button>
            {!asking && <button type="button" className="act" {...still} onClick={() => habits.write('')}>Clear</button>}
          </div>
          {open.length > 0 && !asking && !trouble && <p className="parts-note">Only the words of {open.length > 1 ? 'these meals' : 'this meal'} go to Claude. Then you check, and log.</p>}
        </>
      ) : <Others habits={habits} onOpen={onOpen} />}
    </div>
  )
}

const NAMES: Record<Part['is'], string> = { gym: 'Workout', steps: 'Steps', water: 'Water', weight: 'Weight', dose: 'Supplement', meal: 'Meal', puzzle: '?' }
function PartRow({ part: p, habits }: { part: Part; habits: Habits }) {
  const guess = p.is === 'meal' ? habits.foodsOf(p) : null
  const thinking = p.is === 'meal' && habits.asking === p.name
  const [big, small] =
    p.is === 'gym' ? [nameFor(p.muscles), [p.time ? clockText(p.time) : p.part ? `~ ${partName(p.part)}` : '', p.minutes ? durationText(p.minutes) : '', ...p.lifts.map((l) => `${l.name} ${l.weight ?? ''}${l.reps ? `×${l.reps}` : ''}`)].filter(Boolean).join(', ') || 'at your usual time']
      : p.is === 'steps' ? [`${p.count.toLocaleString()} steps`, '']
        : p.is === 'water' ? [mlText(p.ml), '']
          : p.is === 'weight' ? [p.words.replace(/^\D+/, ''), '']
            : p.is === 'dose' ? [p.of.name, amountText({ amount: p.amount, unit: p.of.unit })]
              : p.is === 'meal' ? [guess?.name ?? p.name, `${p.slot ? `${mealParts.find((s) => s.id === p.slot)!.name}, ` : ''}${guess?.foods.length ? `${kcalText(guess.foods)}, ${sumGrams(gramsOf(guess.foods).protein)} g protein` : thinking ? 'Claude is thinking…' : 'not estimated yet'}`]
                : [p.words, p.why]
  return (
    <li data-is={p.is} data-thinking={thinking || undefined}>
      <i>{NAMES[p.is]}</i>
      <span><b>{big}</b>{small && <small>{small}</small>}</span>
      <button type="button" className="lift-drop" aria-label={`Take ${p.words} out of the line`} {...still} onClick={() => habits.without(p)}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button>
    </li>
  )
}

/** What the day holds in the other places. A click goes there. What isn't there isn't mentioned. */
function Others({ habits, onOpen }: { habits: Habits; onOpen: Props['onOpen'] }) {
  const { store, day } = habits
  const rows = useMemo(() => {
    const meals = mealsOn(store.meals, day)
    const weight = store.weights.find((w) => w.date === day)
    const foods = meals.flatMap((m) => m.foods)
    return [
      ...workoutsOn(store.workouts, day).map((w) => ({ key: w.id, place: 'gym' as Place, big: nameFor(musclesOf(w)), small: `${aboutTime(w.start, w.rough)}, ${durationText(w.minutes)}` })),
      ...(meals.length ? [{ key: 'food', place: 'food' as Place, big: kcalText(foods), small: `${meals.length} meal${meals.length > 1 ? 's' : ''}, ${sumGrams(gramsOf(foods).protein)} g protein` }] : []),
      ...(weight ? [{ key: 'weight', place: 'weight' as Place, big: `${weight.value} ${weight.unit}`, small: clockText(weight.time) }] : []),
    ]
  }, [store.meals, store.weights, store.workouts, day])
  if (!rows.length) return <p className="lift-hint">Steps, water, supplements, a workout, meals and your weight can all go in it, with commas between them.</p>
  return (
    <div className="others">
      <h2>Also on this day</h2>
      <ul>{rows.map((r) => <li key={r.key}><button type="button" className="lift-row" {...still} onClick={() => onOpen(r.place, day)}><b>{r.big}</b><span>{r.small}</span></button></li>)}</ul>
    </div>
  )
}
