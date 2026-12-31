import { useEffect, useRef } from 'react'

/** Sideways or down, this far is one day or one week. */
const SWIPE = 60
/** One swipe on the trackpad, or one click of a wheel, is one step. What the trackpad adds after your fingers left doesn't count. */
export function useSwipe(on: boolean, step: (n: number) => void) {
  const latest = useRef(step)
  latest.current = step
  useEffect(() => {
    if (!on) return
    let [sum, last, low, held] = [0, 0, 0, false]
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || (e.target as Element).closest?.('[role="dialog"], [data-scroll]')) return
      // Otherwise the browser takes a sideways swipe as "back".
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 32 : 1
      const [dx, dy] = [e.deltaX * unit, e.deltaY * unit]
      const d = Math.abs(dx) > Math.abs(dy) * 1.2 ? dx : Math.abs(dy) > Math.abs(dx) * 1.2 ? dy : 0
      const at = e.timeStamp
      const wheel = e.deltaMode === 1 || (Math.abs(dy) >= 90 && !dx)
      // A strong swipe that is only getting weaker is still the same one after a short stall, such as while the new day is drawn.
      const same = held && low > 12 && Math.abs(d) <= low
      if (at - last > (wheel ? 70 : same ? 450 : 190)) [sum, held] = [0, false]
      last = at
      if (held) {
        // It only fades. When it grows again, that is a new swipe.
        if (Math.abs(d) > low * 2 && Math.abs(d) > 26) [sum, held] = [0, false]
        else return void (low = Math.min(low, Math.max(4, Math.abs(d))))
      }
      sum += d
      if (Math.abs(sum) < SWIPE) return
      latest.current(Math.sign(sum))
      ;[sum, held, low] = [0, true, Math.max(4, Math.abs(d))]
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [on])
}
