import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, useReducedMotion, type MotionValue } from 'motion/react'
import type { Stage } from '../layout'
import { clamp, useFrame } from '../motion'
import { daysBetween } from '../data/dates'
import { DayRow } from '../health/Days'
import { flagUp } from '../health/notes'
import { cheer } from '../health/party'
import { CLOUD, stepsPlaces, walkAt, walkFor } from './path'
import { View } from './Postcard'
import { OFFER, type StepsState } from './useSteps'
import { kmText } from './walks'

/** Walk yourself up to the flag. The scenery is behind you, in StepsScene. */
export function StepsWorld({ stage, steps, walk, active }: { stage: Stage; steps: StepsState; walk: MotionValue<number>; active: boolean }) {
  const { draft, value, log, day, today, pinned, back, goal, target, burst, trip, items } = steps
  const p = useMemo(() => stepsPlaces(stage), [stage])
  const reduced = useReducedMotion() ?? false
  const [held, setHeld] = useState(false)
  const writing = draft && !draft.aim ? value : null
  const count = writing ?? (draft && !draft.aim ? items.find((s) => s.date === draft.date)?.count ?? 0 : log?.count ?? 0)
  // While you set the target the path stretches with it.
  const flagAt = draft?.aim && value ? value : goal
  const to = walkFor(count, flagAt)

  const settled = useRef(false)
  useLayoutEffect(() => {
    if (reduced || !settled.current) walk.jump(to)
    else if (!held) animate(walk, to, { duration: clamp(0.5 + Math.abs(to - walk.get()) * 1.5, 0.5, 1.9), ease: [0.35, 0.05, 0.3, 1] })
    settled.current = true
  }, [to, reduced, walk, held])

  const you = useRef<SVGGElement>(null)
  const tag = useRef<HTMLDivElement>(null)
  const flag = useRef<HTMLButtonElement>(null)
  const last = useRef('')
  useFrame(() => {
    const now = walk.get()
    const key = `${now.toFixed(5)},${stage.w},${stage.h}`
    if (key === last.current) return
    last.current = key
    const { x, y, scale } = walkAt(p, now)
    you.current?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(scale * 8).toFixed(3)})`)
    if (tag.current) tag.current.style.transform = `translate(${x.toFixed(1)}px, ${(y - scale * 830).toFixed(1)}px)`
    if (flag.current) flag.current.dataset.up = String(!!target && !draft?.aim && now > 0.985)
  })
  useLayoutEffect(() => {
    last.current = ''
  })

  const seen = useRef(burst?.key)
  useEffect(() => {
    if (!burst || burst.key === seen.current) return
    seen.current = burst.key
    // Once you have arrived.
    const wait = reduced ? 0 : clamp(0.5 + Math.abs(to - walk.get()) * 1.5, 0.5, 1.9) * 780
    const timer = setTimeout(() => {
      const at = walkAt(p, to)
      if (burst.big) cheer({ x: p.flag.x + 30, y: p.flag.y - 80, size: 'big' })
      else cheer({ x: at.x, y: at.y - 4, size: 'puff', colors: ['paper', 'food-straw', 'paper', 'c1'] })
    }, wait)
    return () => clearTimeout(timer)
  }, [burst])

  /** How far along the path a point is. Near where you are, unless you jump to another bend. */
  const along = (x: number, y: number, from: number | null) => {
    if (x > p.cx + 90 && y < p.top + 40) {
      const i = p.clouds.reduce((best, c, n) => (Math.abs(c.x - x) < Math.abs(p.clouds[best].x - x) ? n : best), 0)
      return 1 + (i + 1) * CLOUD
    }
    let [best, near] = [0, Infinity]
    for (let s = 0; s <= 1; s += 0.004) {
      if (from !== null && Math.abs(s - Math.min(1, from)) > 0.17) continue
      const at = p.point(s)
      const d = Math.hypot(at.x - x, (at.y - y) * 1.3)
      if (d < near) [best, near] = [s, d]
    }
    return best > 0.985 ? 1 : best
  }
  const countAt = (w: number) => (w > 1 ? goal + Math.round((w - 1) / CLOUD) * 1000 : Math.round((w * goal) / 50) * 50)
  const set = (w: number) => {
    const n = countAt(w)
    walk.jump(w > 1 ? w : n / goal)
    steps.begin(String(n), draft && !draft.aim ? {} : { aim: false })
  }
  const drag = (e: React.PointerEvent, jump: boolean) => {
    if (e.button || steps.store.problem) return
    e.preventDefault()
    const box = (e.currentTarget as Element).closest('.stage')!.getBoundingClientRect()
    const at = (ev: { clientX: number; clientY: number }) => [(ev.clientX - box.left) / stage.k, (ev.clientY - box.top) / stage.k] as const
    const [sx, sy] = at(e)
    const feet = walkAt(p, walk.get())
    // You hold yourself anywhere, but it is your feet that follow the path.
    const off = jump ? [0, 0] : [feet.x - sx, feet.y - sy]
    let moved = false
    let now: number | null = jump ? null : walk.get()
    const move = (ev: PointerEvent) => {
      const [x, y] = at(ev)
      if (!moved && Math.hypot(x - sx, y - sy) < 4) return
      if (!moved) {
        moved = true
        setHeld(true)
        document.documentElement.classList.add('grabbing')
      }
      now = along(x + off[0], y + off[1], now)
      set(now)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('grabbing')
      setHeld(false)
      // A click on the path walks there by itself.
      if (!moved && jump) steps.begin(String(countAt(along(sx, sy, null))), draft && !draft.aim ? {} : { aim: false })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const logged = useMemo(() => new Map(items.map((s) => [s.date, s])), [items])
  const strip = useMemo(() => p.ribbon(1, 13), [p])
  const { now: trail, km } = trip
  return (
    <>
      {/* Behind you, so you can always be picked up. */}
      <button
        ref={flag} type="button" className="flag" data-planned={!target || undefined} style={{ left: p.flag.x + 2, top: p.flag.y - 116 }}
        aria-label={target ? `Target: ${goal.toLocaleString()} steps. Change it.` : `Set a target of ${OFFER.toLocaleString()} steps`}
        onClick={() => steps.aim(String(flagAt))}
      >
        <svg width="112" height="52" viewBox="0 0 112 52" aria-hidden="true"><path d="M2 4C30 -4 52 14 104 6C98 16 96 24 104 40C60 52 34 32 2 42Z" /></svg>
        <b>{flagAt.toLocaleString()}</b>
      </button>
      <svg className="fill" width={stage.w} height={stage.h}>
        <path className="walk-area" d={strip} onPointerDown={(e) => drag(e, true)} />
        <g ref={you} className="you" role="slider" tabIndex={active ? 0 : -1} data-arrows aria-label="Steps. Walk up the path." aria-valuemin={0} aria-valuemax={goal} aria-valuenow={count}
          onPointerDown={(e) => drag(e, false)}
          onKeyDown={(e) => {
            const by = { ArrowUp: 100, ArrowRight: 100, ArrowDown: -100, ArrowLeft: -100 }[e.key]
            if (!by) return
            e.preventDefault()
            steps.begin(String(Math.max(0, count + by)), draft && !draft.aim ? {} : { aim: false })
          }}
        >
          <rect x={-26} y={-104} width={52} height={108} rx={20} />
        </g>
        <path className="pole" d={`M${p.flag.x} ${p.flag.y + 4}V${p.flag.y - 122}`} />
        <circle className="knop" cx={p.flag.x} cy={p.flag.y - 124} r={6} />
      </svg>
      {(writing !== null || held) && <div ref={tag} className="lift-tag"><b>{count.toLocaleString()}</b></div>}
      {trail && (
        <div className="trip" style={{ left: p.card.x, top: p.card.y, width: p.card.w }}>
          <View id={trail.id} share={km / trail.km} />
          <p><b>{trail.name}</b>{kmText(km)} of about {kmText(trail.km)} km</p>
        </div>
      )}
      <DayRow
        stage={stage} today={today} back={back} here={draft && !draft.aim ? draft.date : pinned ?? today} pinned={pinned} burst={burst}
        setHovered={(date) => (!draft || !date) && steps.setHovered(date)} setBack={steps.setBack} choose={steps.choose}
        board={(date) => {
          const s = logged.get(date)
          return { tone: s && flagUp(s, steps.store.targets) ? 'flagged' : 'walked', done: !!s, later: daysBetween(date, day) < 0, names: s ? `${s.count.toLocaleString()} steps` : '' }
        }}
      />
    </>
  )
}
