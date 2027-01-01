import { still } from '../calendar/Answers'
import { layersOf } from './pills'
import type { Habits } from './useHabits'

export const Pill = ({ drawing, tint }: { drawing: string; tint: string }) => (
  <svg width="38" height="30" viewBox="-19 -15 38 30" aria-hidden="true" style={{ '--tint': `var(--food-${tint}, var(--food-gold))` } as React.CSSProperties}>
    {layersOf(drawing).map((l, i) => <path key={i} className={`pill-${l.ink}`} d={l.d} opacity={l.alpha} {...(l.line ? { fill: 'none', strokeWidth: l.line } : {})} data-stroke={l.line ? '' : undefined} />)}
  </svg>
)

/** What you take and how much of it, to add to your list or to change. */
export function Editor({ habits }: { habits: Habits }) {
  const { editing } = habits
  if (!editing) return null
  const { of } = editing
  return (
    <div className="row-editor" role="group" aria-label={of ? `Change ${of.name}` : 'Add to your list'}>
      <input className="room-field wide" data-supplement value={editing.name} maxLength={80} autoComplete="off" spellCheck={false} placeholder={of ? 'Name' : 'Creatine 3 g'} aria-label={of ? 'Name' : 'What you take, and how much'} onChange={(e) => habits.adjust({ name: e.target.value })} />
      {of && <>
        <input className="room-field" value={editing.amount} inputMode="decimal" autoComplete="off" placeholder="3" aria-label="How much" onChange={(e) => habits.adjust({ amount: e.target.value })} />
        <input className="room-field" value={editing.unit} maxLength={20} autoComplete="off" placeholder="g" aria-label="Unit" onChange={(e) => habits.adjust({ unit: e.target.value })} />
      </>}
      <div className="acts">
        <button type="button" className="solid" {...still} onClick={habits.keep}>{of ? 'Save' : 'Add'}</button>
        {of && <button type="button" className="act" {...still} onClick={() => habits.drop(of)}>Take off the list</button>}
        <button type="button" className="act" {...still} onClick={() => habits.setEditing(null)}>Cancel</button>
      </div>
    </div>
  )
}
