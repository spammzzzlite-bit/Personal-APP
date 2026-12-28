import { useEffect, useRef, type RefObject } from 'react'
import { reducedMotion } from '../motion'

/** The page is as wide as the window, and no wider than is good to read. */
export const WIDEST = 680
export const pageWidth = () => Math.min(WIDEST, window.innerWidth)
/** Fingers, not a mouse: then nothing brings up the keyboard before you ask for it. */
export const byFinger = () => window.matchMedia('(pointer: coarse)').matches

/** What this press ends in, a click, does nothing: what was under your finger is gone by then, and something else would get it. */
export function swallow() {
  const stop = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
  }
  window.addEventListener('click', stop, { capture: true, once: true })
  window.addEventListener('pointerup', () => setTimeout(() => window.removeEventListener('click', stop, true), 80), { once: true })
}
/** The same once you have let go already. Most of the time no click comes then, and the next one is a new press. */
export function swallowNow() {
  const stop = (e: Event) => e.stopPropagation()
  window.addEventListener('click', stop, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', stop, true), 60)
}

export interface Move { x: number; y: number; dx: number; dy: number }
/** Follows one press until it is let go, in pixels of the window. A press that never moves is a tap, and `end` hears so. */
export function follow(e: React.PointerEvent, does: { move: (m: Move) => void; end: (m: Move, moved: boolean, off: boolean) => void }, least = 4) {
  const from = { x: e.clientX, y: e.clientY }
  let moved = false
  const at = (ev: PointerEvent): Move => ({ x: ev.clientX, y: ev.clientY, dx: ev.clientX - from.x, dy: ev.clientY - from.y })
  const move = (ev: PointerEvent) => {
    const m = at(ev)
    if (!moved && Math.hypot(m.dx, m.dy) < least) return
    moved = true
    does.move(m)
  }
  const stop = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
    does.end(at(ev), moved, ev.type === 'pointercancel')
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
}

/** What has a sideways movement of its own, so that a swipe over it isn't one to another day. */
const OWN = '[data-own], input, [role="slider"], [role="dialog"]'
const FAR = 56
/**
 * A swipe to the side is the next day or the one before, with a finger or on a trackpad. The page comes along under the
 * finger, so you see that it will. Up and down stays scrolling.
 */
export function useSideways(root: RefObject<HTMLElement | null>, step: ((by: number) => void) | null) {
  const latest = useRef(step)
  latest.current = step
  useEffect(() => {
    const el = root.current
    if (!el) return
    const page = () => el.firstElementChild as HTMLElement | null
    const go = (by: number) => {
      latest.current?.(by)
      if (!reducedMotion()) page()?.animate([{ opacity: 0.2, transform: `translateX(${by * 36}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.3, 0.9, 0.25, 1)' })
    }
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || !latest.current || (e.target as Element).closest(OWN)) return
      const from = { x: e.clientX, y: e.clientY }
      let way: 'along' | 'down' | null = null
      let dx = 0
      const move = (ev: PointerEvent) => {
        dx = ev.clientX - from.x
        const dy = ev.clientY - from.y
        if (!way && Math.hypot(dx, dy) > 10) way = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'along' : 'down'
        if (way === 'along' && page() && !reducedMotion()) page()!.style.transform = `translateX(${(dx * 0.45).toFixed(1)}px)`
      }
      const end = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
        if (page()) page()!.style.transform = ''
        if (way !== 'along' || ev.type === 'pointercancel') return
        swallowNow()
        if (Math.abs(dx) > FAR) go(dx < 0 ? 1 : -1)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
    }
    let [sum, held, idle] = [0, false, 0]
    const wheel = (e: WheelEvent) => {
      if (!latest.current || e.ctrlKey || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.5 || (e.target as Element).closest('[data-own], [role="dialog"]')) return
      // Otherwise the browser takes it as "back".
      e.preventDefault()
      clearTimeout(idle)
      idle = window.setTimeout(() => ([sum, held] = [0, false]), 180)
      sum += e.deltaX
      if (held || Math.abs(sum) < FAR) return
      held = true
      go(Math.sign(sum))
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('wheel', wheel)
    }
  }, [root])
}

/** How much of the window the keyboard on the screen covers, for what stands at the bottom. */
export function useKeyboardRoom() {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const tell = () => document.documentElement.style.setProperty('--keys', `${Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))}px`)
    view.addEventListener('resize', tell)
    view.addEventListener('scroll', tell)
    return () => {
      view.removeEventListener('resize', tell)
      view.removeEventListener('scroll', tell)
      document.documentElement.style.removeProperty('--keys')
    }
  }, [])
}
