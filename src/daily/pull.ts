import type { PointerEvent as Press } from 'react'

export interface Hand { x: number; y: number }
/** Follows the pointer from a press until it lets go, in the units of the stage. */
export function follow(e: Press, k: number, area: Element, on: { move: (at: Hand, by: Hand, moved: boolean) => void; end: (moved: boolean) => void }, look = 'grabbing') {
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
  const end = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    document.documentElement.classList.remove(look)
    on.end(moved)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
  return from
}
/** How something is thrown into the glass from elsewhere on the page. The glass puts itself here. */
export const glass: { throwIn: ((id: string, x: number, y: number, vx?: number, vy?: number) => void) | null; over: ((x: number, y: number) => boolean) | null } = { throwIn: null, over: null }
