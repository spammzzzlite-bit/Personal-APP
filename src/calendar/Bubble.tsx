import { useEffect, useRef, type ReactNode } from 'react'
import type { Stage } from '../layout'
import { clamp, useFrame } from '../motion'

export interface Box { x: number; y: number; w: number; h: number }
const over = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
/** Where the pointer was pressed last. The same thing can stand in two places, and then the one you clicked counts. */
const press = { x: 0, y: 0 }
window.addEventListener('pointerdown', (e) => Object.assign(press, { x: e.clientX, y: e.clientY }), true)

/** The thing on the stage that is meant, nearest to where you clicked. */
export function nearest(selector: string, k: number): Box | null {
  let [best, far] = [null as Box | null, Infinity]
  for (const el of document.querySelectorAll(selector)) {
    if (el.closest('.wall-day[data-off], .ghost:not([data-sure]):not(.dot-task)')) continue
    const r = el.getBoundingClientRect()
    if (!r.width) continue
    const d = Math.hypot(r.x + r.width / 2 - press.x, r.y + r.height / 2 - press.y)
    if (d < far) [best, far] = [{ x: r.x / k, y: r.y / k, w: r.width / k, h: r.height / k }, d]
  }
  return best
}

const [TOP, GAP] = [62, 24]
interface Props {
  stage: Stage
  /** What it is about. Something else gets a new place. */
  subject: string
  selector: string
  /** Where it stands as long as the thing itself is on another day. */
  otherwise?: string
  label: string
  /** You clicked somewhere else. */
  onAway: (at: Element) => void
  children: ReactNode
}
/** The one small box beside what you clicked. It stays where it is, unless what it is about would be under it. */
export function Bubble({ stage, subject, selector, otherwise, label, onAway, children }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const at = useRef<{ subject: string; x: number; y: number; foot: number | null; last: string; still: number } | null>(null)
  const place = () => {
    const box = el.current
    const held = document.documentElement.classList
    if (!box || held.contains('grabbing') || held.contains('winding')) return
    const [w, h] = [box.offsetWidth, box.offsetHeight]
    const t = nearest(selector, stage.k) ?? (otherwise ? nearest(otherwise, stage.k) : null)
    const was = at.current?.subject === subject ? at.current : null
    const last = t ? [t.x, t.y, t.w, t.h].map(Math.round).join() : ''
    const still = was?.last === last ? was.still + 1 : 0
    const y = was && (was.foot === null ? clamp(was.y, TOP, Math.max(TOP, stage.h - h - 12)) : Math.max(TOP, was.foot - h))
    let next = was && { ...was, y: y!, last, still }
    // It goes along until its thing has come to rest, and then only moves out of the way.
    if (!next || (t && still < 4 && was!.still < 4) || (t && still === 4 && over({ x: next.x, y: next.y, w, h }, t))) {
      const x = clamp((t ? t.x + t.w / 2 : stage.w / 2) - w / 2, 20, stage.w - w - 20)
      const base = { subject, last, still }
      if (!t) next = { ...base, x, y: 250, foot: null }
      else if (t.y - GAP - h >= TOP) next = { ...base, x, y: t.y - GAP - h, foot: t.y - GAP }
      else if (t.y + t.h + GAP + h <= stage.h - 12) next = { ...base, x, y: t.y + t.h + 14, foot: null }
      else next = { ...base, x: t.x + t.w + 18 + w < stage.w - 20 ? t.x + t.w + 18 : Math.max(20, t.x - w - 18), y: clamp(t.y, TOP, Math.max(TOP, stage.h - h - 12)), foot: null }
    }
    at.current = next
    box.style.transform = `translate(${next.x.toFixed(1)}px, ${next.y.toFixed(1)}px)`
    box.style.opacity = ''
  }
  useFrame(place)
  const away = useRef(onAway)
  away.current = onAway
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!e.button && !el.current?.contains(e.target as Node)) away.current(e.target as Element)
    }
    window.addEventListener('pointerdown', down, true)
    return () => window.removeEventListener('pointerdown', down, true)
  }, [])
  return <div ref={el} className="bubble" role="group" aria-label={label} style={{ opacity: 0 }}>{children}</div>
}
