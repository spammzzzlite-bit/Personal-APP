import { useRef, type ReactNode } from 'react'
import type { World } from '../anything/world'
import { musclesIn } from '../calendar/pieces'
import type { Todo } from '../data/format'
import { clamp } from '../motion'

/** It happened. What you did in the gym becomes the workout itself, as in the Calendar, if its name says what you trained. */
export function finish({ todos, calendar, gym, today }: World, t: Todo) {
  if (t.kind === 'gym' && !musclesIn(t.text, gym.store, today)) todos.finish(t)
  else calendar.tick(t)
}

/** Follows the hand until it lets go. `move` gets how far it has come, in the units of the stage. */
function follow(e: React.PointerEvent, k: number, move: (dx: number, dy: number) => void, end: (moved: boolean) => void) {
  const [x, y] = [e.clientX, e.clientY]
  let moved = false
  const on = (ev: PointerEvent) => {
    if (!moved && Math.hypot(ev.clientX - x, ev.clientY - y) < 4) return
    moved = true
    move((ev.clientX - x) / k, (ev.clientY - y) / k)
  }
  const off = (ev: Event) => {
    window.removeEventListener('pointermove', on)
    window.removeEventListener('pointerup', off)
    window.removeEventListener('pointercancel', off)
    end(moved && ev.type === 'pointerup')
  }
  window.addEventListener('pointermove', on)
  window.addEventListener('pointerup', off)
  window.addEventListener('pointercancel', off)
}

/** From how much of its name on a stroke counts. */
const THROUGH = 0.6
/**
 * A name you can draw a stroke through, and it is done. The stroke is as long as your hand has gone. Let go early and it
 * runs back. A plain click opens it, and Space on the keyboard does what the stroke does.
 */
export function Stroke({ rows, k, label, onDone, onOpen }: { rows: ReactNode[]; k: number; label: string; onDone: () => void; onOpen: () => void }) {
  const el = useRef<HTMLButtonElement>(null)
  const pulled = useRef(false)
  const set = (v: number | null) => {
    if (!el.current) return
    if (v === null) { el.current.style.removeProperty('--drawn'); delete el.current.dataset.drawing }
    else { el.current.style.setProperty('--drawn', `${(v * 100).toFixed(1)}%`); el.current.dataset.drawing = v >= THROUGH ? 'through' : 'on' }
  }
  const through = () => { set(1); window.setTimeout(() => { onDone(); window.setTimeout(() => set(null), 60) }, 220) }
  return (
    <button
      ref={el} type="button" className="dl-stroke" aria-label={label} title="Draw a stroke through it when it’s done"
      onPointerDown={(e) => {
        if (e.button) return
        e.preventDefault()
        pulled.current = false
        const wide = (el.current!.getBoundingClientRect().width || 1) / k
        let v = 0
        follow(e, k, (dx) => { pulled.current = true; set((v = clamp(dx / (wide * 0.92)))) }, () => { if (pulled.current) (v >= THROUGH ? through() : set(null)) })
      }}
      onClick={() => { if (!pulled.current) onOpen(); pulled.current = false }}
      onKeyDown={(e) => { if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); through() } }}
    >
      {rows.map((r, i) => <span key={i} className="dl-stroke-row"><span>{r}<i /></span></span>)}
    </button>
  )
}
