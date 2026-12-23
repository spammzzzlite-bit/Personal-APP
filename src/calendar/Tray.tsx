import { signOf } from '../todos/signs'
import { areaOf } from '../todos/words'
import { pieces, type Piece } from './pieces'
import { arch } from './shapes'
import { skies, SkyWindow } from './skies'
import type { Calendar } from './useCalendar'

const [W, H] = [37, 47]
/** One piece of glass: a window for what takes time, a round one for exams and deadlines, a bit of wall for a class. */
export function Glass({ piece, w = W, h = H }: { piece: Pick<Piece, 'id' | 'kind'>; w?: number; h?: number }) {
  const area = areaOf(piece.kind)
  const [base, soft, deep, on] = area === 'calendar' ? ['var(--paper)', 'var(--calendar-soft)', 'var(--paper)', 'var(--on-paper)'] : [`var(--${area})`, `var(--${area}-soft)`, `var(--${area}-deep)`, `var(--on-${area})`]
  const clip = `piece-${piece.id}-${w}`
  const box = { width: w + 6, height: h + 6, viewBox: `-3 ${-h - 3} ${w + 6} ${h + 6}`, 'aria-hidden': true } as const
  if (piece.id === 'exam' || piece.id === 'due') {
    const r = h / 2 - 1
    return (
      <svg className="piece-glass" {...box} width={2 * r + 8} viewBox={`${-r - 4} ${-r - 4} ${2 * r + 8} ${2 * r + 8}`}>
        {Array.from({ length: 6 }, (_, i) => {
          const [a, b] = [(i / 6) * 2 * Math.PI, ((i + 1) / 6) * 2 * Math.PI]
          return <path key={i} d={`M0 0L${Math.sin(a) * r} ${-Math.cos(a) * r}A${r} ${r} 0 0 1 ${Math.sin(b) * r} ${-Math.cos(b) * r}Z`} fill={i % 2 ? soft : base} stroke="var(--ink)" strokeWidth={2} />
        })}
        <circle r={r} fill="none" stroke="var(--ink)" strokeWidth={3.4} />
        <circle r={r * 0.5} fill="var(--paper)" stroke="var(--ink)" strokeWidth={2.6} />
        {piece.id === 'exam' ? <path d={`M0 ${-r * 0.3}V0H${r * 0.24}`} fill="none" stroke="var(--on-paper)" strokeWidth={2.8} strokeLinecap="round" /> : <path d={`M${-r * 0.22} 0L${-r * 0.04} ${r * 0.18}L${r * 0.24} ${-r * 0.18}`} fill="none" stroke="var(--on-paper)" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
    )
  }
  const shape = piece.id === 'class' ? `M0 0V${-h}H${w}V0Z` : arch(w, h)
  return (
    <svg className="piece-glass" {...box}>
      <clipPath id={clip}><path d={shape} /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d={shape} fill={piece.id === 'class' ? 'var(--calendar-deep)' : base} />
        {piece.id !== 'class' && <path d={`M0 0V${-h * 0.38}L${w / 2} 0Z`} fill={deep} />}
        {piece.id !== 'class' && <path d={`M${w} ${-h}V${-h * 0.44}L${w / 2} ${-h}Z`} fill={soft} />}
      </g>
      <path d={shape} fill="none" stroke="var(--ink)" strokeWidth={3.4} strokeLinejoin="round" />
      <path transform={`translate(${w / 2} ${-h * 0.43}) scale(${(w / 84).toFixed(3)})`} d={signOf(piece.kind)} fillRule="evenodd" fill={piece.id === 'class' ? 'var(--on-calendar-deep)' : on} />
    </svg>
  )
}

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
      {both ? (
        <div className="places" role="group" aria-label="What you put up">
          <button type="button" aria-pressed={mode === 'did'} onClick={() => cal.setMode('did')}>I did</button>
          <button type="button" aria-pressed={mode === 'plan' && !planning} onClick={() => cal.setMode('plan')}>Plan</button>
          {view === 'day' && <button type="button" aria-pressed={planning} onClick={() => cal.plan(!planning)}>Plan tomorrow</button>}
        </div>
      ) : <b className="tray-says">{mode === 'did' ? 'I did' : 'Plan'}</b>}
      {list.map((p) => (
        <button key={p.id} type="button" className="offer-piece" data-piece={p.id} onPointerDown={(e) => onGrab(e, p)} onClick={() => onTake(p)}>
          <Glass piece={p} /><span>{p.name}</span>
        </button>
      ))}
      {mode === 'did' && view === 'day' && (
        <div className="skies" role="group" aria-label="How the day was" onPointerLeave={() => cal.point(null)}>
          <span>{note ? 'It was' : 'How was it?'}</span>
          {skies.map((s) => (
            <button key={s.id} type="button" aria-pressed={note?.sky === s.id} aria-label={s.name} onPointerEnter={() => cal.point(`${s.name}.`)} onFocus={() => cal.point(`${s.name}.`)} onBlur={() => cal.point(null)} onClick={() => cal.setSky(date, s.id)}>
              <SkyWindow sky={s.id} r={17} on={note?.sky === s.id} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
