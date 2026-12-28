import type { ReactNode, Ref } from 'react'
import { Thumb } from '../Thumb'

/*
 * What every page on the quiet ground is made of. A new page takes these before it makes its own:
 * the words at the top left (`desk-head`), one line to write in (`Line`), a switch (`Switch`), one word with other answers
 * (`Fact` and `Drop`), a small box beside what you click (`Bubble`), 28 bars along the bottom (`Bars`), what was just done
 * with its undo (`Said`), and what stands there before there is anything (`Empty`).
 */

/** A row of answers of which one is chosen. The chosen part slides. */
export function Switch<T extends string>({ label, at, all, onPick }: { label: string; at: T; all: readonly { id: T; name: string }[]; onPick: (id: T) => void }) {
  return (
    <div className="switch" role="group" aria-label={label}>
      <Thumb at={at} />
      {all.map((x) => <button key={x.id} type="button" aria-pressed={at === x.id} onClick={() => onPick(x.id)}>{x.name}</button>)}
    </div>
  )
}

interface Write {
  value: string
  onChange: (text: string) => void
  /** Enter, or the button that comes once something is typed. */
  onEnter: () => void
  label: string
  /** What you could type, as an example. */
  hint: string
  /** What it understood, said before it is saved. */
  reads?: ReactNode
  /** What it couldn't read. Said, never guessed. */
  puzzled?: string | null
  button?: string
  field?: Ref<HTMLInputElement>
  children?: ReactNode
}
/** The one line of a page. It says what it understood under it, and nothing is saved before Enter. */
export function Line({ value, onChange, onEnter, label, hint, reads, puzzled, button = 'Log', field, children }: Write) {
  return (
    <form className="write" data-puzzled={!!puzzled || undefined} onSubmit={(e) => { e.preventDefault(); if (value.trim()) onEnter() }}>
      <div className="write-line">
        <input ref={field} data-line value={value} maxLength={300} autoComplete="off" spellCheck={false} aria-label={label} placeholder={hint} onChange={(e) => onChange(e.target.value)} />
        {value.trim() ? <button type="submit" className="write-go">{button}</button> : children}
      </div>
      {(reads || puzzled) && value.trim() && <div className="write-reads" role="status">{reads}{puzzled && <p className="write-puzzled">{puzzled}</p>}</div>}
    </form>
  )
}

/** Before there is anything: what this page will show, and lines you can start with. A click writes one, and nothing is saved yet. */
export function Empty({ title, children, tries, onTry }: { title: string; children: ReactNode; tries?: string[]; onTry?: (line: string) => void }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{children}</p>
      {tries && tries.length > 0 && <div className="empty-tries">{tries.map((t) => <button key={t} type="button" onClick={() => onTry?.(t)}>{t}</button>)}</div>}
    </div>
  )
}

export interface Pull {
  /** How far it has gone since it was pressed, in units of the stage. */
  dx: number
  dy: number
  /** Where the pointer is now. */
  x: number
  y: number
  shift: boolean
}
/**
 * Takes hold of something: `start` gives what to do while it moves and when it is let go. A press that never moves more
 * than a few pixels is a click and calls nothing. Escape lets go without a change.
 */
export function hold(e: React.PointerEvent, k: number, does: { move: (p: Pull) => void; end: (p: Pull) => void; cancel?: () => void; cursor?: 'ns' | 'ew' | 'grab' }) {
  if (e.button) return
  e.preventDefault()
  const from = { x: e.clientX, y: e.clientY }
  const name = { ns: 'stretching', ew: 'winding', grab: 'grabbing' }[does.cursor ?? 'grab']
  let last: Pull | null = null
  const at = (ev: PointerEvent): Pull => ({ dx: (ev.clientX - from.x) / k, dy: (ev.clientY - from.y) / k, x: ev.clientX / k, y: ev.clientY / k, shift: ev.shiftKey })
  const move = (ev: PointerEvent) => {
    if (!last && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 4) return
    if (!last) document.documentElement.classList.add(name)
    does.move((last = at(ev)))
  }
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', drop)
    window.removeEventListener('keydown', key, true)
    document.documentElement.classList.remove(name)
  }
  const up = () => {
    stop()
    if (!last) return
    // Letting go is a click too, which must not do anything else.
    const click = (ev: MouseEvent) => ev.stopPropagation()
    window.addEventListener('click', click, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', click, true))
    does.end(last)
  }
  const drop = () => {
    stop()
    if (last) does.cancel?.()
  }
  const key = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || !last) return
    ev.stopImmediatePropagation()
    ev.preventDefault()
    drop()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', drop)
  window.addEventListener('keydown', key, true)
}

/** A small cross, a plus and an arrow, for buttons without words. */
export const Cross = () => <svg className="sign" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg>
export const Plus = () => <svg className="sign" width="13" height="13" viewBox="0 0 13 13" aria-hidden="true"><path d="M6.500 1.500V11.500M1.500 6.500H11.500" /></svg>
export const Way = ({ back }: { back?: boolean }) => <svg className="sign" width="9" height="13" viewBox="0 0 9 13" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}><path d="M2 1.500L7 6.500L2 11.500" /></svg>
