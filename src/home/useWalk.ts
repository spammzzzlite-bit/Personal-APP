import { useEffect, useRef, useState } from 'react'
import { animate, motionValue, type MotionValue } from 'motion/react'
import type { AreaId } from '../modules'
import type { Page } from '../Header'
import type { Gone } from './doors'

export type Open = Record<AreaId | 'inside', MotionValue<number>>
/** Small steps towards a door, on top of where you are: when you point at it, and while you scroll. */
export interface Walk {
  toward: Record<AreaId, MotionValue<number>>
  /** The walls shift a little with the pointer, the near ones more. */
  lean: { x: MotionValue<number>; y: MotionValue<number> }
}
export const goneOf = (open: Open, { toward }: Walk): Gone => ({
  health: open.health.get(),
  college: open.college.get() + toward.college.get(),
  calendar: open.calendar.get(),
  money: open.money.get() + toward.money.get(),
  outreach: open.outreach.get() + toward.outreach.get(),
  patterns: open.patterns.get() + toward.patterns.get(),
})

/** The rooms you walk through in a straight line. */
const LINE: Page[] = ['home', 'college', 'money', 'patterns']
/** The step towards a door you point at, and the most you lean while scrolling. The further door needs less of its way for the same step. */
const STEP = { health: 1, calendar: 0, college: 0.018, money: 0.008, outreach: 0.02, patterns: 0.006 }
const PUSH = { college: 0.085, money: 0.05, patterns: 0.03 }
type OnLine = keyof typeof PUSH
const doors = Object.keys(PUSH) as OnLine[]
/** How far to scroll before you go through the door. */
const FAR = 200
const SOFT = { type: 'spring', stiffness: 170, damping: 24 } as const

/** Leaning towards the door you point at, and walking through the doors by scrolling. */
export function useWalk({ page, area, reduced, go }: { page: Page; area: AreaId | null; reduced: boolean; go: (to: Page) => void }): Walk {
  const [walk] = useState<Walk>(() => ({
    toward: { health: motionValue(0), college: motionValue(0), calendar: motionValue(0), money: motionValue(0), outreach: motionValue(0), patterns: motionValue(0) },
    lean: { x: motionValue(0), y: motionValue(0) },
  }))
  const latest = useRef({ page, area, go })
  latest.current = { page, area, go }

  useEffect(() => {
    for (const id of Object.keys(STEP) as AreaId[]) {
      const to = page === 'home' && area === id && !reduced ? STEP[id] : 0
      if (walk.toward[id].get() !== to || walk.toward[id].isAnimating()) animate(walk.toward[id], to, SOFT)
    }
  }, [page, area, reduced, walk])

  useEffect(() => {
    let sum = 0
    let quiet = 0
    let rest = 0
    /** After a door, the rest of the same swipe does nothing. */
    let through = false
    const push = (id: OnLine, to: number) => (reduced ? undefined : animate(walk.toward[id], to, { type: 'spring', stiffness: 420, damping: 42 }))
    const onWheel = (e: WheelEvent) => {
      const { page, go } = latest.current
      const at = LINE.indexOf(page)
      // What scrolls by itself, like the row of days, keeps its wheel.
      if (at < 0 || e.ctrlKey || (e.target as Element).closest?.('[role="dialog"], .bars, .bubble, [data-scroll]')) return
      clearTimeout(quiet)
      clearTimeout(rest)
      rest = window.setTimeout(() => (through = false), 190)
      // A wheel can be turned slowly, so what is already scrolled counts for a while.
      quiet = window.setTimeout(() => {
        if (!sum) return
        sum = 0
        const { page, area } = latest.current
        for (const id of doors) push(id, page === 'home' && area === id ? STEP[id] : 0)
      }, 700)
      if (through) return
      const by = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1)
      if (by * sum < 0) sum = 0
      sum += by
      const to = LINE[at + Math.sign(sum)]
      if (!to) return void (sum = 0)
      if (Math.abs(sum) >= FAR) {
        through = true
        sum = 0
        for (const id of doors) push(id, 0)
        return go(to)
      }
      const some = Math.min(1, Math.abs(sum) / FAR)
      for (const id of doors) push(id, to === id ? some * PUSH[id] : page === id ? -some * PUSH[id] : 0)
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      window.removeEventListener('wheel', onWheel)
      clearTimeout(quiet)
      clearTimeout(rest)
    }
  }, [walk, reduced])
  return walk
}
