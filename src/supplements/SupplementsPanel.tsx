import type { Ref } from 'react'
import { dayText } from '../data/dates'
import { Said, Unreadable } from '../health/GymPanel'
import { clockText } from '../health/workouts'
import { amountText, drawingNames, drawings, Pill, tints } from './kinds'
import type { SupplementState } from './useSupplements'

const Icon = ({ drawing, tint, size, line }: { drawing: string; tint: string; size: number; line?: number }) => (
  <svg width={size} height={size} viewBox="-54 -54 108 108" aria-hidden="true"><Pill drawing={drawing} tint={tint} line={line} /></svg>
)

/** The top left of Supplements: what you took on this day, or the one you are changing. */
export function SupplementsPanel({ supplements, title, onBackups }: { supplements: SupplementState; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const { store, open, list, taken, day, today, dayName, pinned, hovered, text } = supplements
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const steady = !hovered || hovered === (pinned ?? today)

  if (open?.kind === 'dose') {
    return (
      <>
        <h1 ref={title} tabIndex={-1}>{open.of.name}</h1>
        <div className="when">
          <input className="token amount" inputMode="decimal" aria-label="Amount this time" value={open.amount} placeholder="0" autoFocus onFocus={(e) => e.target.select()} onChange={(e) => supplements.adjust({ amount: e.target.value })} />
          {open.of.unit} {open.date === today ? 'today' : dayText(open.date, today)} at
          <input className="token" type="time" aria-label="Time" value={open.time} onChange={(e) => e.target.value && supplements.adjust({ time: e.target.value })} />
        </div>
        <div className="acts">
          <button type="button" className="solid" disabled={!supplements.fine} onClick={supplements.save}>Save</button>
          <button type="button" className="quiet" onClick={() => supplements.remove(open.of)}>Delete</button>
          <button type="button" className="quiet" onClick={supplements.cancel}>Cancel</button>
        </div>
      </>
    )
  }
  if (open) {
    return (
      <>
        <h1 ref={title} tabIndex={-1} className="long">{open.name || 'What is it?'}</h1>
        <div className="kit">
          <label>Name<input value={open.name} maxLength={60} onChange={(e) => supplements.adjust({ name: e.target.value })} /></label>
          <label>You usually take<span><input className="short" inputMode="decimal" autoFocus value={open.amount} onFocus={(e) => e.target.select()} onChange={(e) => supplements.adjust({ amount: e.target.value })} /><input className="short" aria-label="Unit" value={open.unit} maxLength={20} placeholder="g" onChange={(e) => supplements.adjust({ unit: e.target.value })} /></span></label>
          <div className="looks" role="group" aria-label="Drawing">
            {drawings.map((d) => (
              <button key={d} type="button" title={drawingNames[d]} aria-label={drawingNames[d]} aria-pressed={open.drawing === d} onClick={() => supplements.adjust({ drawing: d, own: true })}><Icon drawing={d} tint={open.tint} size={36} line={6} /></button>
            ))}
          </div>
          <div className="looks tints" role="group" aria-label="Colour">
            {tints.map((t) => (
              <button key={t} type="button" aria-label={t} aria-pressed={open.tint === t} onClick={() => supplements.adjust({ tint: t, own: true })}><i style={{ background: `var(--food-${t})` }} /></button>
            ))}
          </div>
        </div>
        <div className="acts">
          <button type="button" className="solid" disabled={!supplements.fine} onClick={supplements.save}>Save</button>
          {open.of && <button type="button" className="quiet" onClick={() => supplements.drop(open.of!)}>Take off the list</button>}
          <button type="button" className="quiet" onClick={supplements.cancel}>Cancel</button>
        </div>
      </>
    )
  }

  const kinds = new Set(taken.map((d) => d.name)).size
  const heading = !list.length && !taken.length ? 'What do you take?' : day !== today && !taken.length ? dayName : taken.length ? (kinds === 1 ? taken[0].name : `${kinds} taken`) : 'What did you take?'
  const note = !list.length && !taken.length
    ? 'Type a name and how much, like “Creatine 3 g”. It joins you here, and one tap logs it.'
    : taken.length ? (day === today ? null : dayName) : day === today ? 'Tap one when you take it.' : pinned === day ? 'Tap what you took on this day.' : 'Nothing logged.'
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{heading}</h1>
      {note && <p>{note}</p>}
      {taken.length > 0 && (
        <ul className="took" data-many={taken.length > 6 || undefined}>
          {taken.map((d) => (
            <li key={d.id}>
              <Icon drawing={d.drawing} tint={d.tint} size={26} line={7} />
              <span><b>{d.name}</b> {amountText(d)}{steady && <small>{clockText(d.time)}</small>}</span>
              {steady && (
                <>
                  <button type="button" className="quiet" aria-label={`Edit ${d.name}`} onClick={() => supplements.editDose(d)}>Edit</button>
                  <button type="button" className="quiet" aria-label={`Delete ${d.name}`} onClick={() => supplements.remove(d)}>Delete</button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {steady && (
        <form className="box-line add-one" onSubmit={(e) => { e.preventDefault(); supplements.add() }}>
          <input data-new-supplement value={text} maxLength={80} autoComplete="off" spellCheck={false} aria-label="Add to your list" placeholder={list.length ? 'Add another to your list' : 'Creatine 3 g'} onChange={(e) => supplements.setText(e.target.value)} />
          <button type="button" className="tool" aria-label="Add" disabled={!text.trim()} onClick={supplements.add}><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 3V19M3 11H19" /></svg></button>
        </form>
      )}
      {steady && <Said store={store} said={supplements.said} undoable={supplements.undoable} undo={supplements.undo} />}
    </>
  )
}
