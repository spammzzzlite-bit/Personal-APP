import type { PointerEvent as Press } from 'react'

export interface Hand { x: number; y: number }
/** Follows the pointer from a press until it lets go, in the units of the stage. */
export function follow(e: Press, k: number, area: Element, on: { move: (at: Hand, by: Hand, moved: boolean) => void; /** `off` when the browser took it over, to scroll: then nothing of it counts. */ end: (moved: boolean, off: boolean) => void }, look = 'grabbing') {
  e.preventDefault()
  const r = area.getBoundingClientRect()
  const at = (ev: { clientX: number; clientY: number }): Hand => ({ x: (ev.clientX - r.left) / k, y: (ev.clientY - r.top) / k })
  const from = at(e)
  let moved = false
  document.documentElement.classList.add(look)
  const move = (ev: PointerEvent) => {
    const to = at(ev)
    const by = { x: to.x - from.x, y: to.y - from.y }
    if (!moved && Math.hypot(by.x, by.y) < 4) return
    moved = true
    on.move(to, by, true)
  }
  const end = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    document.documentElement.classList.remove(look)
    on.end(moved, ev.type === 'pointercancel')
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
  return from
}
