import { swallow, swallowNow, type Move } from './touch'

/** How far a finger goes before it is clear whether it pulls or scrolls. */
const LOCK = 7
/**
 * Pulls something sideways on a page that scrolls. Nothing happens before it is clear that the hand goes along and not
 * down, so a scroll that begins here changes nothing. A press that never moves stays a click. Escape lets go without a change.
 */
export function along(e: React.PointerEvent, does: { move: (m: Move, shift: boolean) => void; end: () => void; cancel: () => void }) {
  const page = (e.currentTarget as Element).closest('.s-page')
  if (e.button) return
  const from = { x: e.clientX, y: e.clientY }
  const finger = e.pointerType !== 'mouse'
  // A mouse would mark words instead.
  if (!finger) e.preventDefault()
  let on = false
  let free = () => {}
  const move = (ev: PointerEvent) => {
    const [dx, dy] = [ev.clientX - from.x, ev.clientY - from.y]
    if (!on) {
      if (Math.hypot(dx, dy) < (finger ? LOCK : 4)) return
      if (finger && Math.abs(dy) > Math.abs(dx)) return stop()
      on = true
      free = heldStill(page?.querySelector('.s-top, .desk-head') ?? null)
    }
    does.move({ x: ev.clientX, y: ev.clientY, dx, dy }, ev.shiftKey)
  }
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', off)
    window.removeEventListener('keydown', key, true)
  }
  const up = () => {
    stop()
    free()
    if (!on) return
    swallowNow()
    does.end()
  }
  const off = () => {
    stop()
    free()
    if (on) does.cancel()
  }
  const key = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || !on) return
    ev.stopImmediatePropagation()
    ev.preventDefault()
    off()
    swallow()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', off)
  window.addEventListener('keydown', key, true)
}
/** The words at the top change with everything that is pulled. As long as it is in your hand they may not push the page away under it. */
function heldStill(el: Element | null): () => void {
  if (!(el instanceof HTMLElement)) return () => {}
  Object.assign(el.style, { height: `${el.offsetHeight}px`, overflow: 'hidden' })
  return () => Object.assign(el.style, { height: '', overflow: '' })
}
