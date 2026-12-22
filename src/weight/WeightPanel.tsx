import type { Ref } from 'react'
import { Said, Unreadable } from '../health/GymPanel'
import { NumberBox, When } from '../health/NumberBox'
import { clockText } from '../health/workouts'
import { daysBetween } from '../data/dates'
import { trendAt, valueIn, weightText } from './trend'
import type { WeightState } from './useWeight'

/** The top left of Weight: the number you are typing, or what the day holds. */
export function WeightPanel({ weight, title, onBackups }: { weight: WeightState; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const { store, draft, log, day, today, dayName, pinned, hovered, unit, items, target } = weight
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const steady = !hovered || hovered === (pinned ?? today)
  const box = (label: string, act: string, hint: string) => (
    <NumberBox
      daily={weight} label={label} act={act} hint={hint}
      unit={<button type="button" className="unit" aria-label={`Change to ${unit === 'kg' ? 'pounds' : 'kilograms'}`} onClick={() => weight.setUnit(unit === 'kg' ? 'lb' : 'kg')}>{unit}</button>}
    />
  )
  // With a few weigh-ins the line says more than one morning does.
  const { spots } = weight
  const trend = log && spots.length > 3 ? trendAt(spots, daysBetween(spots[0].date, day)) : null
  const hint = weight.last ? weightText(valueIn(weight.last, unit)) : unit === 'kg' ? '70.0' : '155.0'

  if (draft?.aim) {
    return (
      <>
        <h1 ref={title} tabIndex={-1}>Where are you flying to?</h1>
        {box('Target weight', 'Set target', hint)}
        <div className="acts">
          {target && <button type="button" className="quiet" onClick={weight.dropTarget}>No target</button>}
          <button type="button" className="quiet" onClick={weight.cancel}>Cancel</button>
        </div>
      </>
    )
  }
  if (draft || (!log && steady)) {
    return (
      <>
        <h1 ref={title} tabIndex={-1}>{day === today ? 'What do you weigh?' : draft ? 'What did you weigh?' : dayName}</h1>
        {box('Weight', draft?.of ? 'Save' : 'Log', hint)}
        <When daily={weight} timed />
        {draft ? (
          <div className="acts">
            {draft.of && <button type="button" className="quiet" onClick={() => weight.remove(items.find((w) => w.id === draft.of)!)}>Delete</button>}
            <button type="button" className="quiet" onClick={weight.cancel}>Cancel</button>
          </div>
        ) : (
          <p>{items.length ? 'Type it, or pull the balloon up or down.' : 'Type it and press Enter. The balloon flies as high as the number.'}</p>
        )}
        {!draft && <Said store={store} said={weight.said} undoable={weight.undoable} undo={weight.undo} />}
      </>
    )
  }
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{log ? `${weightText(valueIn(log, unit))} ${unit}` : dayName}</h1>
      <p>{log ? `${dayName} at ${clockText(log.time)}.${trend === null ? '' : ` Your trend is ${weightText(trend)}.`}` : 'No weigh-in.'}</p>
      {log && steady && (
        <div className="acts">
          <button type="button" className="quiet" onClick={() => weight.edit(log)}>Edit</button>
          <button type="button" className="quiet" onClick={() => weight.remove(log)}>Delete</button>
          {!target && <button type="button" className="quiet" onClick={() => weight.aim('')}>Set a target</button>}
        </div>
      )}
      {steady && <Said store={store} said={weight.said} undoable={weight.undoable} undo={weight.undo} />}
    </>
  )
}
