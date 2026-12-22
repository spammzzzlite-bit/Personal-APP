import { useEffect, useState } from 'react'
import { motion, useTransform, type MotionValue } from 'motion/react'
import { APP_NAME } from './panels'
import { HEADER } from './layout'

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
  const y = useTransform(opened, (o) => -HEADER * Math.max(0, o) - (o > 0.99 ? 1 : 0))

  return (
    <motion.header className="header" style={{ y, height: HEADER }} inert={hidden}>
      <h1>{APP_NAME}</h1>
      <time className="date" dateTime={now.toISOString().slice(0, 10)}>
        {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      </time>
      <time className="time">
        {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
      </time>
    </motion.header>
  )
}
