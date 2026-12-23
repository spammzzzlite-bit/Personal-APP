import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animate, motionValue, type AnimationPlaybackControls } from 'motion/react'
import { minutesNow } from '../data/dates'
import { themeAt } from './theme'

/** After midnight the day goes on: 1:30 is 25.5. */
const real = () => minutesNow() / 60
/** Content only needs five-minute steps while time is being wound forwards or back. */
const step = (h: number) => Math.round(h * 12) / 12

/**
 * The hour the whole app is showing: the real one. While you drag the sun it is another, and
 * colour, sun and content all follow; let go and it glides back.
 */
export function useDay(reduced: boolean) {
  const [value] = useState(() => motionValue(real()))
  const [hour, setHour] = useState(() => real())
  const [peeking, setPeeking] = useState(false)
  const running = useRef<AnimationPlaybackControls | null>(null)

  useLayoutEffect(() => {
    let before: Record<string, string> = {}
    const paint = (h: number) => {
      const root = document.documentElement.style
      const theme = themeAt(h)
      for (const name in theme) if (theme[name] !== before[name]) root.setProperty(`--${name}`, theme[name])
      before = theme
    }
    paint(value.get())
    // While the light changes, colours follow it directly instead of easing after it.
    let settled = 0
    const { classList } = document.documentElement
    const off = value.on('change', (h) => {
      classList.add('shifting')
      clearTimeout(settled)
      settled = window.setTimeout(() => classList.remove('shifting'), 120)
      paint(h)
      setHour(step(h))
    })
    return () => {
      off()
      clearTimeout(settled)
      classList.remove('shifting')
    }
  }, [value])

  const go = useCallback(
    (to: number) => {
      running.current?.stop()
      if (reduced) {
        value.jump(to)
        setHour(to)
        return
      }
      running.current = animate(value, to, {
        duration: 1.3,
        ease: [0.45, 0, 0.2, 1],
        onComplete: () => setHour(to),
      })
    },
    [reduced, value],
  )

  useEffect(() => {
    if (peeking) return
    let timer = 0
    const tick = () => {
      const now = real()
      // In the morning a new day begins, without winding back through the old one.
      if (value.get() - now > 20) {
        value.jump(now)
        setHour(now)
      } else if (Math.abs(now - value.get()) > 0.1) go(now)
      else {
        value.set(now)
        setHour(now)
      }
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20)
    }
    tick()
    return () => clearTimeout(timer)
  }, [peeking, go, value])

  /** Follows the hand directly while the time marker is dragged. */
  const scrub = useCallback(
    (to: number) => {
      running.current?.stop()
      setPeeking(true)
      value.set(to)
      setHour(step(to))
    },
    [value],
  )

  const release = useCallback(() => setPeeking(false), [])

  return { value, hour, scrub, release }
}
export type Day = ReturnType<typeof useDay>
