import { useEffect, useRef, type RefObject } from 'react'
import { clamp } from '../motion'

/** What is pulled down for a reason of its own. */
const OWN = 'input, textarea, [role="slider"], [role="dialog"], [data-arrows]'
const BEGIN = 10

/**
 * A page at its top, pulled down with a finger, goes back into the field it came from. `on` hears how far, from 0 to 1, and in the
 * end whether it goes. Only a finger does this; for a mouse and the keyboard there are Home, Back and Escape.
 */
export function usePullBack(root: RefObject<HTMLElement | null>, on: { move: (part: number) => void; end: (goes: boolean) => void } | null) {
  const latest = useRef(on)
  latest.current = on
  const can = !!on
  useEffect(() => {
    const el = root.current
    if (!el || !can) return
    let from: { x: number; y: number; at: number } | null = null
    let pulling = false
    let part = 0
    const down = (e: TouchEvent) => {
      from = null
      if (e.touches.length !== 1 || (e.target as Element).closest(OWN)) return
      // Nothing under the finger may still have something above it to scroll to, or be dragged itself.
      for (let x = e.target as Element | null; x && x !== el.parentElement; x = x.parentElement) if (x.scrollTop > 0 || getComputedStyle(x).touchAction === 'none') return
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY, at: performance.now() }
      pulling = false
      part = 0
    }
    const move = (e: TouchEvent) => {
      if (!from) return
      const [dx, dy] = [e.touches[0].clientX - from.x, e.touches[0].clientY - from.y]
      if (!pulling) {
        if (Math.hypot(dx, dy) < 6) return
        if (dy < Math.abs(dx) * 1.4 || !e.cancelable) return void (from = null)
        pulling = true
      }
      e.preventDefault()
      part = clamp((dy - BEGIN) / (window.innerHeight * 0.55))
      latest.current?.move(part)
    }
    const up = (e: TouchEvent) => {
      if (from && pulling) latest.current?.end(e.type === 'touchend' && (part > 0.3 || (part > 0.07 && part / (performance.now() - from.at) > 0.0011)))
      from = null
      pulling = false
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    return () => {
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', up)
      el.removeEventListener('touchcancel', up)
    }
  }, [root, can])
}
