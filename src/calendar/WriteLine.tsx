import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Thumb } from '../Thumb'
import { ItemBox } from './Boxes'
import { inkOf } from './DayRow'
import { Icon } from './Icon'
import { pieceOf, pieces, type Piece } from './pieces'
import { skies, SkyIcon } from './skies'
import type { Stage } from '../layout'
import type { Calendar } from './useCalendar'

/** A button pressed with the mouse gives the keyboard back, so that the next Enter is about what stands in front and not about the button. */
export const letGo = (e: React.MouseEvent) => { const on = document.activeElement; if (e.detail && on instanceof HTMLButtonElement && e.currentTarget.contains(on)) on.blur() }

interface Props {
  stage: Stage
  cal: Calendar
  /** The day it is for. */
  date: string
  top: number
  onGrab: (e: React.PointerEvent, piece: Piece) => void
  onTake: (piece: Piece) => void
}
/** The one line of the Calendar, always in the same place: what you write lies on the day before Enter. What it was read as stands beside it, and the pieces behind its plus. */
export function WriteLine({ stage, cal, date, top, onGrab, onTake }: Props) {
  const { todos, mode, both, view, planning, beside, taken } = cal
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  const writing = todos.text !== null && !todos.picked && !beside
  const away = cal.offering || !!cal.hold
  const { note } = cal.days.on(date)
  // At once, so that nothing typed quickly is lost. The name a piece comes with goes as soon as you type.
  useLayoutEffect(() => {
    const el = input.current!
    if (!writing) return void (document.activeElement === el && el.blur())
    setMore(false)
    el.focus({ preventScroll: true })
    if (taken && el.value === pieceOf(taken).text) el.select()
    else el.setSelectionRange(el.value.length, el.value.length)
  }, [writing, todos.aim, taken])
  // A click elsewhere puts away what says nothing yet. Words stay.
  const { cancel } = todos
  const bare = writing && (!todos.text!.trim() || (!!taken && todos.text === pieceOf(taken).text))
  useEffect(() => {
    if (!bare && !more) return
    const down = (e: PointerEvent) => {
      const at = e.target as Element
      if (box.current!.contains(at) || at.closest('.air, header, .month-drop')) return
      setMore(false)
      if (bare) cancel()
    }
    window.addEventListener('pointerdown', down, true)
    return () => window.removeEventListener('pointerdown', down, true)
  }, [bare, more, cancel])
  const did = !planning && mode === 'did'
  const list = pieces.filter((p) => (p.in as readonly string[]).includes(planning ? 'plan' : mode))
  return (
    <div ref={box} className="cal-line" style={{ top }} data-away={away || undefined} inert={away} onClick={letGo}>
      <div className="cal-field" data-on={writing || undefined}>
        <button type="button" className="line-plus" aria-expanded={more} aria-label="What you can add" onClick={() => { if (writing) todos.cancel(); setMore(!more) }}><Icon id="other" kind="" size={17} /></button>
        <input
          ref={input} data-todo value={writing ? todos.text! : ''} maxLength={400} spellCheck={false} autoComplete="off" aria-label={did ? 'What you did' : planning ? 'Something for tomorrow' : 'Something to do'}
          placeholder={planning ? 'gym 8am, study physics 2h afternoon' : did ? 'studied physics 2h, gym 45 min, called home' : 'pay rent, call mom 8pm, physics report friday'}
          onChange={(e) => { if (todos.picked || beside) cal.drop(); if (e.target.value) { if (!writing) todos.begin('') ; todos.setText(e.target.value) } else if (taken) todos.setText(''); else todos.cancel() }}
        />
      </div>
      {writing ? <ItemBox stage={stage} cal={cal} line /> : more ? (
        <div className="line-pieces" role="group" aria-label="What you can add">
          {list.map((p) => <button key={p.id} type="button" className="offer-piece" data-piece={p.id} style={inkOf(p.kind)} onPointerDown={(e) => onGrab(e, p)} onClick={() => { setMore(false); onTake(p) }}><Icon id={p.id} kind={p.kind} /><span>{p.name}</span></button>)}
        </div>
      ) : (
        <div className="line-end">
          {did && view === 'day' && (
            <span className="skies" role="group" aria-label="How the day was" onPointerLeave={() => cal.point(null)}>
              <span>{note ? 'It was' : 'How was it?'}</span>
              {skies.map((s) => (
                <button key={s.id} type="button" aria-pressed={note?.sky === s.id} aria-label={s.name} title={s.name} onPointerEnter={() => cal.point(`${s.name}.`)} onFocus={() => cal.point(`${s.name}.`)} onBlur={() => cal.point(null)} onClick={() => cal.setSky(date, s.id)}><SkyIcon sky={s.id} /></button>
              ))}
            </span>
          )}
          {!planning && both && (
            <div className="places" role="group" aria-label="What you put up">
              <Thumb at={mode} />
              <button type="button" aria-pressed={mode === 'plan'} onClick={() => cal.setMode('plan')}>Plan</button>
              <button type="button" aria-pressed={mode === 'did'} onClick={() => cal.setMode('did')}>I did</button>
            </div>
          )}
          {(both || planning) && <button type="button" className={planning ? 'solid plan-next' : 'act plan-next'} onClick={(e) => {
            // The keys go on to the one that comes first, or the next Enter would shut it again.
            e.currentTarget.blur()
            cal.plan(!planning)
          }}>{planning ? 'Done planning' : 'Plan tomorrow'}</button>}
        </div>
      )}
    </div>
  )
}
