import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animate, motionValue, type AnimationPlaybackControls } from 'motion/react'
import { PERIODS, themeAt, type Period } from './theme'

const real = () => {
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60
}
/** Content only needs five-minute steps while time is being wound forwards or back. */
const step = (h: number) => Math.round(h * 12) / 12

export type Mode = 'live' | 'custom' | Period

/**
 * The hour the whole app is showing. Normally the real one; a preview winds it to another time
 * of day, and colour, sun and content all follow.
 */
export function useDay(reduced: boolean) {
  const [value] = useState(() => motionValue(real()))
  const [hour, setHour] = useState(() => real())
  const [mode, setMode] = useState<Mode>('live')
  const running = useRef<AnimationPlaybackControls | null>(null)

  useLayoutEffect(() => {
    const paint = (h: number) => {
      const root = document.documentElement.style
      const theme = themeAt(h)
      for (const name in theme) root.setProperty(`--${name}`, theme[name])
    }
    paint(value.get())
    return value.on('change', (h) => {
      paint(h)
      setHour(step(h))
    })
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
    if (mode !== 'live') return
    let timer = 0
    const tick = () => {
      const now = real()
      if (Math.abs(now - value.get()) > 0.1) go(now)
      else {
        value.set(now)
        setHour(now)
      }
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20)
    }
    tick()
    return () => clearTimeout(timer)
  }, [mode, go, value])

  const preview = useCallback(
    (to: Period | 'live') => {
      setMode(to)
      if (to !== 'live') go(PERIODS.find((p) => p.id === to)!.hour)
    },
    [go],
  )
  /** Follows the hand directly while the time marker is dragged. */
  const scrub = useCallback(
    (to: number) => {
      running.current?.stop()
      setMode('custom')
      value.set(to)
      setHour(step(to))
    },
    [value],
  )

  return { value, hour, mode, preview, scrub }
}
export type Day = ReturnType<typeof useDay>
