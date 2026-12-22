import type { Ref } from 'react'
import { Said, Unreadable } from '../health/GymPanel'
import { NumberBox, When } from '../health/NumberBox'
import { OFFER, type StepsState } from './useSteps'
import { kmOf, kmText } from './walks'

/** The top left of Steps: the count you are typing, or what the day came to. */
export function StepsPanel({ steps, title, onBackups }: { steps: StepsState; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const { store, draft, value, log, day, today, dayName, pinned, hovered, items, target } = steps
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const steady = !hovered || hovered === (pinned ?? today)
  const hint = '6,200'

  if (draft?.aim) {
    return (
      <>
        <h1 ref={title} tabIndex={-1}>Where does the flag stand?</h1>
        <NumberBox daily={steps} label="Step target" act="Set target" hint={OFFER.toLocaleString()} unit={<span className="unit">steps</span>} />
        <div className="acts">
          {target && <button type="button" className="quiet" onClick={steps.dropTarget}>No target</button>}
          <button type="button" className="quiet" onClick={steps.cancel}>Cancel</button>
        </div>
      </>
    )
  }
  if (draft || (!log && steady)) {
    // "+1500" says what it comes to before you log it.
    const sum = draft?.text.trim().startsWith('+') && value !== null ? `That makes ${value.toLocaleString()}.` : null
    return (
      <>
        <h1 ref={title} tabIndex={-1}>{day === today ? 'How far did you walk?' : draft ? 'How far did you walk?' : dayName}</h1>
        <NumberBox daily={steps} label="Steps" act={draft?.of ? 'Save' : 'Log'} hint={hint} unit={<span className="unit">steps</span>} />
        <When daily={steps} />
        {sum && <p>{sum}</p>}
        {draft ? (
          <div className="acts">
            {draft.of && <button type="button" className="quiet" onClick={() => steps.remove(items.find((s) => s.id === draft.of)!)}>Delete</button>}
            <button type="button" className="quiet" onClick={steps.cancel}>Cancel</button>
          </div>
        ) : (
          <p>Type the count, or walk yourself up the path.</p>
        )}
        {!draft && <Said store={store} said={steps.said} undoable={steps.undoable} undo={steps.undo} />}
      </>
    )
  }
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{log ? `${log.count.toLocaleString()} steps` : dayName}</h1>
      <p>{log ? `${dayName}, about ${kmText(kmOf(log.count))} km.${day === today ? ' Type a newer count any time, or +500 to add.' : ''}` : 'Nothing logged.'}</p>
      {log && steady && (
        <div className="acts">
          <button type="button" className="quiet" onClick={() => steps.edit(log)}>Edit</button>
          <button type="button" className="quiet" onClick={() => steps.remove(log)}>Delete</button>
        </div>
      )}
      {steady && <Said store={store} said={steps.said} undoable={steps.undoable} undo={steps.undo} />}
    </>
  )
}
