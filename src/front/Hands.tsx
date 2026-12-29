import { useRef, type ReactNode } from 'react'
import type { World } from '../anything/world'
import { musclesIn } from '../calendar/pieces'
import type { Todo } from '../data/format'
import { clock } from '../data/derive'
import { clamp } from '../motion'
import { blocksOf, blockTall, FOOT, glassOf, glassTall, hourAcross, HOURS, levelOf, type Held } from './pictures'
import type { Facts } from './facts'

/* What is done by hand in the fields: a stroke through what is done, a block along the hours, the water in the glass. */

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
export function Stroke({ rows, className, k, label, onDone, onOpen, children }: { rows: ReactNode[]; className: string; k: number; label: string; onDone: () => void; onOpen: () => void; children?: ReactNode }) {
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
      ref={el} type="button" className={`stroke ${className}`} aria-label={label} title="Draw a stroke through it when it’s done"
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
      {rows.map((r, i) => <span key={i} className="stroke-row"><span>{r}<i /></span></span>)}{children}
    </button>
  )
}

/** Every to-do with an hour can be pulled along the hours, in quarters. */
export function Blocks({ it, world, w, h, k, held, setHeld, onDone }: { it: Facts; world: World; w: number; h: number; k: number; held: Held | null; setHeld: (held: Held | null) => void; onDone: () => void }) {
  const tall = blockTall(h)
  const move = (t: Todo, to: number) => { world.todos.move(t, { date: world.today, time: `${String(Math.floor(to)).padStart(2, '0')}:${String(Math.round((to % 1) * 60)).padStart(2, '0')}` }); onDone() }
  return blocksOf(it, world).filter((b) => b.as === 'open' && b.todo).map((b) => {
    const mine = held?.what === 'block' && held.id === b.id ? held.value : null
    const [from, long] = [mine ?? b.at[0], b.at[1] - b.at[0]]
    const [l, r] = [hourAcross(from, w), Math.max(hourAcross(from + long, w), hourAcross(from, w) + 8)]
    const at = (v: number) => clamp(Math.round(v * 4) / 4, HOURS[0], HOURS[1] - 0.25)
    return (
      <div
        key={b.id} className="block-hand" role="slider" tabIndex={0} data-arrows data-held={mine !== null || undefined} aria-label={`When: ${b.title}`} aria-valuemin={HOURS[0]} aria-valuemax={HOURS[1]} aria-valuenow={from} aria-valuetext={clock(from, true)}
        title={`${b.title}, ${clock(b.at[0], true)}. Pull it along the hours`}
        style={{ left: Math.min(l - 6, (l + r) / 2 - 14), width: Math.max(r - l + 10, 28), top: h - FOOT - tall - 4, height: tall + 8 }}
        onPointerDown={(e) => {
          if (e.button) return
          e.preventDefault()
          let to = b.at[0]
          follow(e, k, (dx) => { to = at(b.at[0] + (dx / w) * (HOURS[1] - HOURS[0])); setHeld({ what: 'block', id: b.id, value: to }) }, (moved) => {
            setHeld(null)
            if (!moved) world.todos.pick(b.todo!)
            else if (to !== b.at[0]) move(b.todo!, to)
          })
        }}
        onKeyDown={(e) => {
          const by = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key]
          if (by) { e.preventDefault(); move(b.todo!, at(b.at[0] + by)) }
          if (e.key === 'Enter') { e.stopPropagation(); world.todos.pick(b.todo!) }
          if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); finish(world, b.todo!); onDone() }
        }}
      >
        {mine !== null && <b>{clock(from, true)}</b>}
      </div>
    )
  })
}

/** The surface of the water in Daily. Pull it up as far as you drank. */
export function Surface({ it, world, w, h, k, held, setHeld, onDone }: { it: Facts; world: World; w: number; h: number; k: number; held: Held | null; setHeld: (held: Held | null) => void; onDone: () => void }) {
  const ml = held?.what === 'water' ? held.value : it.water
  const tall = glassTall(h)
  const at = (v: number) => clamp(Math.round(v / 50) * 50, 0, Math.max(it.glass, it.water))
  const y = h - levelOf(ml, it.glass, tall)
  return (
    <div
      className="surface" role="slider" tabIndex={0} data-arrows data-held={held?.what === 'water' || undefined} aria-label="Water today" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={it.glass} aria-valuenow={ml} aria-valuetext={`${ml} ml`}
      title="Pull the water up as far as you drank" style={{ left: w - glassOf(w), width: glassOf(w), top: Math.min(y, h - 12) - 16, height: 32 }}
      onPointerDown={(e) => {
        if (e.button) return
        e.preventDefault()
        let to = it.water
        follow(e, k, (_dx, dy) => { to = at(it.water - (dy / tall) * it.glass); setHeld({ what: 'water', value: to }) }, (moved) => { setHeld(null); if (moved && to !== it.water) { world.daily.put('water', to, { date: world.today }); onDone() } })
      }}
      onKeyDown={(e) => {
        const by = { ArrowUp: 250, ArrowRight: 250, ArrowDown: -250, ArrowLeft: -250 }[e.key]
        if (!by) return
        e.preventDefault()
        world.daily.put('water', at(it.water + by), { date: world.today })
        onDone()
      }}
    ><i /></div>
  )
}
