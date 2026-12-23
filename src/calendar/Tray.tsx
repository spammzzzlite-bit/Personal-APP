import { Thumb } from '../Thumb'
import { inkOf } from './DayRow'
import { Icon } from './Icon'
import { pieces, type Piece } from './pieces'
import { skies, SkyIcon } from './skies'
import type { Calendar } from './useCalendar'

interface Props {
  cal: Calendar
  /** The day pieces are for. */
  date: string
  top: number
  away: boolean
  onGrab: (e: React.PointerEvent, piece: Piece) => void
  onTake: (piece: Piece) => void
}
/** Everything you can put up, always in the same place. In front of it is whether you plan or write down what you did. */
export function Tray({ cal, date, top, away, onGrab, onTake }: Props) {
  const { mode, both, view, planning } = cal
  const note = cal.days.on(date).note
  const list = pieces.filter((p) => (p.in as readonly string[]).includes(mode))
  return (
    <div className="tray" style={{ top }} data-away={away || undefined} inert={away}>
      {planning ? <b className="tray-says">Add to tomorrow</b> : both ? (
        <div className="places" role="group" aria-label="What you put up">
          <Thumb at={mode} />
          <button type="button" aria-pressed={mode === 'plan'} onClick={() => cal.setMode('plan')}>Plan</button>
          <button type="button" aria-pressed={mode === 'did'} onClick={() => cal.setMode('did')}>I did</button>
        </div>
      ) : <b className="tray-says">{mode === 'did' ? 'I did' : 'Plan'}</b>}
      {list.map((p) => (
        <button key={p.id} type="button" className="offer-piece" data-piece={p.id} style={inkOf(p.kind)} onPointerDown={(e) => onGrab(e, p)} onClick={() => onTake(p)}>
          <Icon id={p.id} kind={p.kind} /><span>{p.name}</span>
        </button>
      ))}
      <span className="tray-end">
        {mode === 'did' && view === 'day' && !planning && (
          <span className="skies" role="group" aria-label="How the day was" onPointerLeave={() => cal.point(null)}>
            <span>{note ? 'It was' : 'How was it?'}</span>
            {skies.map((s) => (
              <button key={s.id} type="button" aria-pressed={note?.sky === s.id} aria-label={s.name} title={s.name} onPointerEnter={() => cal.point(`${s.name}.`)} onFocus={() => cal.point(`${s.name}.`)} onBlur={() => cal.point(null)} onClick={() => cal.setSky(date, s.id)}>
                <SkyIcon sky={s.id} />
              </button>
            ))}
          </span>
        )}
        {(both || planning) && <button type="button" className={planning ? 'solid plan-next' : 'act plan-next'} onClick={() => cal.plan(!planning)}>{planning ? 'Done planning' : 'Plan tomorrow'}</button>}
      </span>
    </div>
  )
}
