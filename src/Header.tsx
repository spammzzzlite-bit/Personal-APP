import { useEffect, useState } from 'react'
import { motion, useTransform, type MotionValue } from 'motion/react'
import { APP_NAME } from './panels'
import { HEADER } from './layout'

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })

/** Splits the time so seconds and AM/PM can sit smaller beside the hours and minutes. */
function parts(now: Date) {
  const all = clock.formatToParts(now)
  const at = all.findIndex((p) => p.type === 'second')
  const join = (list: typeof all) => list.map((p) => p.value).join('')
  return {
    main: join(all.slice(0, Math.max(0, at - 1))).trim(),
    seconds: all[at]?.value ?? '',
    period: all.find((p) => p.type === 'dayPeriod')?.value ?? '',
  }
}

export function Header({ opened, hidden }: { opened: MotionValue<number>; hidden: boolean }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer = 0
    // Re-aim at the next whole second each time, so the clock never drifts or skips.
    const tick = () => {
      setNow(new Date())
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 4)
    }
    tick()
    return () => clearTimeout(timer)
  }, [])
  const y = useTransform(opened, (o) => -HEADER * Math.max(0, o) - (o > 0.99 ? 2 : 0))
  const time = parts(now)

  return (
    <motion.header className="header" style={{ y, height: HEADER }} inert={hidden}>
      <h1>{APP_NAME}</h1>
      <p className="date">
        <span>{now.toLocaleDateString(undefined, { weekday: 'long' })}</span>
        <span>{now.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
      </p>
      <p className="time" aria-label={now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}>
        <span className="hours">{time.main}</span>
        <span className="small-time">
          <span>{time.period}</span>
          <span>{time.seconds}</span>
        </span>
      </p>
    </motion.header>
  )
}
