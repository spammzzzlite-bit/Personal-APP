import { useLayoutEffect, useRef } from 'react'
import { reducedMotion } from './motion'

/** A number that runs to its new value instead of jumping there. `text` writes it, also on the way. */
export function Roll({ value, text }: { value: number; text: (value: number) => string }) {
  const el = useRef<HTMLSpanElement>(null)
  const at = useRef(value)
  const write = useRef(text)
  write.current = text
  useLayoutEffect(() => {
    const from = at.current
    const show = (v: number) => {
      at.current = v
      el.current!.textContent = write.current(v)
    }
    if (from === value || reducedMotion()) return show(value)
    const began = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / 480))
      show(t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 4))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    show(from)
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  // What it says may change without the number, like the ~ of a guess.
  useLayoutEffect(() => void (el.current!.textContent = write.current(at.current)))
  return <span ref={el} aria-label={text(value)} />
}
