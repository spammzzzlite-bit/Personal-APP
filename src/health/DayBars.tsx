import { useMemo, useRef } from 'react'
import type { MotionValue } from 'motion/react'
import { useDailyBars } from '../daily/dailyBars'
import type { Habits } from '../daily/useHabits'
import type { FoodState } from '../food/useFood'
import { useFoodBars } from '../food/foodBars'
import type { Stage } from '../layout'
import { progress, smooth, useFrame } from '../motion'
import { Bars } from './Bars'
import { veil } from './Desk'
import { useGymBars } from './GymWorld'
import type { At, Place } from './sides'
import type { Gym } from './useGym'

/** The bars along the bottom stay when you go from one place to another, and grow into what they stand for there. The Wall has none. */
export function DayBars({ stage, place, open, at, gym, food, habits }: { stage: Stage; place: Place; open: MotionValue<number>; at: At; gym: Gym; food: FoodState; habits: Habits }) {
  const el = useRef<HTMLDivElement>(null)
  const all = { gym: useGymBars(stage, gym), food: useFoodBars(stage, food), daily: useDailyBars(stage, habits) }
  /** On the way to a place without them they stay what they were. */
  const last = useRef<keyof typeof all>('gym')
  if (place in all) last.current = place as keyof typeof all
  /** What you point at or type in Food isn't in them, so they needn't be drawn again for that. */
  const { near: _near, tryout: _tryout, words: _words, trouble: _trouble, key: _key, ...eaten } = food
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bars = useMemo(() => <Bars {...all[last.current]} />, [stage, last.current, gym, habits, ...Object.values(eaten)])
  useFrame(() => {
    const v = String(veil(open) * (1 - smooth(progress(at.wall.get(), 0, 0.6))))
    if (el.current && el.current.style.opacity !== v) el.current.style.opacity = v
  })
  // Without data there are no days either.
  if (gym.store.problem) return null
  return <div ref={el} className="fill on-desk" inert={!(place in all)}>{bars}</div>
}
