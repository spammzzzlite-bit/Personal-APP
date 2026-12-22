import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motionValue, useReducedMotion, useTransform } from 'motion/react'
import { AreaLayer } from './areas/AreaLayer'
import { HealthWorld, healthPlaces } from './areas/HealthWorld'
import { CollegeWorld, collegePlaces } from './areas/CollegeWorld'
import { MoneyWorld, moneyPlaces } from './areas/MoneyWorld'
import { Figure } from './art/Figure'
import { Books, booksWidth, spines } from './art/Books'
import { Coins, coinsWidth, PITCH } from './art/Coins'
import type { Group } from './art/figureShapes'
import { derive } from './data/derive'
import { aboutCourse, aboutMuscle, aboutSpending, describe, effects, headline, status } from './data/copy'
import type { AreaId, CourseId } from './data/sample'
import { Ground } from './day/Ground'
import { touches } from './day/Row'
import { Sky } from './day/Sky'
import { useDay } from './day/useDay'
import { Header, type Page } from './Header'
import { axis, DAY, dropAt, ground, hill, hourX, stageFor, type Pose, type Stage } from './layout'
import { depth, modules, nameOf } from './modules'
import { clamp } from './motion'

const SPRING = { type: 'spring', stiffness: 95, damping: 19.5, mass: 1, restDelta: 0.0005 } as const
const fromHash = (): Page => modules.find((m) => `#${m.id}` === window.location.hash)?.id ?? 'home'
const HILLS = modules.filter((m) => m.hill).map((m) => m.id)

function posesFor(area: AreaId, s: Stage): { home: Pose; world: Pose; drops: number[]; summit: number } {
  const { cx, peak } = hill(s, area)
  if (area === 'health') {
    return { home: { x: cx, y: peak + 5, scale: (peak - 214) / 800 }, world: healthPlaces(s).figure, drops: [], summit: cx - 66 }
  }
  if (area === 'college') {
    const scale = (peak - 226) / 396
    const x = cx - (booksWidth * scale) / 2
    const drops = spines.map((b) => dropAt(s, area, x + (b.x + b.t / 2) * scale) / scale)
    return { home: { x, y: peak + 1, scale }, world: collegePlaces(s).books, drops, summit: x - 20 }
  }
  const scale = 0.42
  const x = cx - (coinsWidth * scale) / 2
  const drops = Array.from({ length: 7 }, (_, i) => dropAt(s, area, x + (46 + i * PITCH) * scale) / scale)
  return { home: { x, y: peak - 3, scale }, world: moneyPlaces(s).coins, drops, summit: x }
}

export function App() {
  const reduced = useReducedMotion() ?? false
  const day = useDay(reduced)
  const [ready, setReady] = useState(false)
  const [stage, setStage] = useState(() => stageFor(window.innerWidth, window.innerHeight))
  const [page, setPage] = useState<Page>(fromHash)
  /** What the pointer or keyboard is on. */
  const [area, setArea] = useState<AreaId | null>(null)
  const [entry, setEntry] = useState<string | null>(null)
  const [muscle, setMuscle] = useState<Group | null>(null)
  const [course, setCourse] = useState<CourseId | null>(null)
  const [coins, setCoins] = useState<number | null>(null)
  /** Set briefly while one page turns into another. */
  const [turning, setTurning] = useState<'in' | 'out' | null>(null)
  const pushed = useRef(false)
  const title = useRef<HTMLHeadingElement>(null)

  const [open] = useState(() => {
    const start = (id: AreaId) => motionValue(page === id ? 1 : 0)
    return {
      health: start('health'), college: start('college'), calendar: start('calendar'), money: start('money'),
      inside: motionValue(page === 'home' ? 0 : 1),
    }
  })
  const none = useTransform(() => 0)
  // A hill steps out of the way when one behind it opens.
  const behindHealth = useTransform(() => open.college.get())
  const behindMoney = useTransform(() => Math.max(open.college.get(), open.health.get()))
  const sinks: Record<AreaId, typeof none> = { college: none, health: behindHealth, money: behindMoney, calendar: none }

  useEffect(() => {
    let live = true
    Promise.all([
      document.fonts.load('700 50px "Bricolage Grotesque Variable"'),
      document.fonts.load('500 16px "Instrument Sans Variable"'),
    ]).finally(() => live && setReady(true))
    const onResize = () => setStage(stageFor(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', onResize)
    return () => {
      live = false
      window.removeEventListener('resize', onResize)
    }
  }, [])

  useLayoutEffect(() => {
    const move = (value: typeof none, to: number) => {
      if (reduced) value.jump(to)
      else if (value.get() !== to || value.isAnimating()) animate(value, to, SPRING)
    }
    for (const m of modules) move(open[m.id], page === m.id ? 1 : 0)
    move(open.inside, page === 'home' ? 0 : 1)
  }, [page, reduced, open])

  const clear = () => {
    setArea(null)
    setEntry(null)
    setMuscle(null)
    setCourse(null)
    setCoins(null)
  }
  const visit = useCallback((to: Page) => {
    setPage(to)
    setTurning(to === 'home' ? 'out' : 'in')
  }, [])
  useEffect(() => {
    if (!turning) return
    const timer = setTimeout(() => setTurning(null), 700)
    return () => clearTimeout(timer)
  }, [turning, page])
  const go = useCallback((to: Page) => {
    const now = fromHash()
    if (now === to) return
    clear()
    if (to === 'home' && pushed.current) {
      window.history.back()
      return
    }
    // One step deep at most, so Back always returns to the main page.
    if (now === 'home') {
      window.history.pushState(null, '', `#${to}`)
      pushed.current = true
    } else window.history.replaceState(null, '', to === 'home' ? window.location.pathname : `#${to}`)
    visit(to)
  }, [visit])
  useEffect(() => {
    const onPop = () => {
      const to = fromHash()
      pushed.current = to !== 'home'
      clear()
      visit(to)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [visit])

  // Focus goes to the new page's headline, and back to the hill it came from.
  const from = useRef<Page>(page)
  useEffect(() => {
    if (from.current === page) return
    if (page !== 'home') title.current?.focus({ preventScroll: true })
    else {
      const el = document.querySelector<HTMLElement>(from.current === 'calendar' ? '.ground-label' : `[data-area="${from.current}"] .hill-label`)
      el?.focus({ preventScroll: true })
      if (!keys.current) el?.blur()
    }
    from.current = page
  }, [page])

  const keys = useRef(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      keys.current = true
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') {
        if (page === 'home') (document.activeElement as HTMLElement | null)?.blur()
        else go('home')
        return
      }
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!by) return
      e.preventDefault()
      const all: Page[] = page === 'home' ? modules.map((m) => m.id) : ['home', ...modules.map((m) => m.id)]
      if (page === 'home') {
        const at = area ? all.indexOf(area) : by > 0 ? -1 : all.length
        const next = all[clamp(at + by, 0, all.length - 1)]
        document.querySelector<HTMLElement>(next === 'calendar' ? '.ground-label' : `[data-area="${next}"] .hill-label`)?.focus()
      } else go(all[clamp(all.indexOf(page) + by, 1, all.length - 1)])
    }
    const onPointer = () => (keys.current = false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [page, area, go])

  /** Dragging the sun, the moon or the marker on the day winds the time. */
  const { scrub } = day
  const grab = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault()
      const { x0, x1 } = axis(stage)
      const to = (px: number) => scrub(clamp(DAY.from + ((px / stage.k - x0) / (x1 - x0)) * (DAY.to - DAY.from), DAY.from, DAY.to - 0.02))
      const move = (ev: PointerEvent) => to(ev.clientX)
      const end = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
        document.documentElement.classList.remove('winding')
      }
      document.documentElement.classList.add('winding')
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
    },
    [stage, scrub],
  )

  const data = useMemo(() => derive(day.hour), [day.hour])
  const heat = useMemo(
    () => Object.fromEntries([...data.lastTrained].map(([g, { days }]) => [g, 1 - days / 6])) as Partial<Record<Group, number>>,
    [data.workouts],
  )
  const poses = useMemo(() => Object.fromEntries(HILLS.map((id) => [id, posesFor(id, stage)])) as Record<AreaId, ReturnType<typeof posesFor>>, [stage])

  if (!ready) return null

  const picked = entry ? data.live.find((x) => x.id === entry) ?? null : null
  const linked = page === 'home' && picked ? effects(picked) : []
  const words = headline(page, data)
  const detail = picked
    ? describe(picked)
    : muscle
      ? aboutMuscle(muscle, data)
      : course
        ? aboutCourse(course, data)
        : coins !== null
          ? aboutSpending(coins, data)
          : null
  const surface = page === 'home' ? 'sky' : page
  // Inside a module the day strip points out that module's entries.
  const emphasis = page === 'home' ? area : page === 'calendar' ? null : page

  // On the main page, a line runs from an entry to every area it counts in.
  const links =
    page !== 'home'
      ? []
      : data.today
          .filter((x) => (picked ? x.id === picked.id : area && area !== 'calendar' && touches(x, area)))
          .flatMap((x) =>
            (picked ? linked.map((l) => l.area) : [area!]).map((to) => {
              const span = (x.done ?? x.plan ?? x.did)!
              const x1 = hourX(stage, (span[0] + span[1]) / 2)
              const { cx, peak } = hill(stage, to)
              const y1 = ground(stage).lineHome - 22
              const y2 = peak + 94
              const mid = (y1 + y2) / 2 + 12
              return { key: `${x.id}-${to}`, d: `M${x1} ${y1}C${x1} ${mid} ${cx} ${mid} ${cx} ${y2}` }
            }),
          )

  const landmark: Record<AreaId, React.ReactNode> = {
    health: (
      <g transform="translate(0 -800)">
        <Figure view="front" heat={heat} picked={muscle} onPick={page === 'health' ? setMuscle : undefined} />
      </g>
    ),
    college: (
      <Books
        picked={page === 'college' ? course : (linked.some((l) => l.area === 'college') && picked?.course) || null}
        onPick={page === 'college' ? setCourse : undefined}
        lifted={page === 'home' && area === 'college'}
        drops={poses.college.drops}
      />
    ),
    money: (
      <Coins stacks={data.spending} picked={page === 'money' ? coins : null} onPick={page === 'money' ? setCoins : undefined} lifted={page === 'home' && area === 'money'} drops={poses.money.drops} />
    ),
    calendar: null,
  }
  const world: Record<AreaId, React.ReactNode> = {
    health: <HealthWorld stage={stage} data={data} heat={heat} picked={muscle} onPick={setMuscle} />,
    college: <CollegeWorld stage={stage} data={data} picked={course} onPick={setCourse} />,
    money: <MoneyWorld stage={stage} data={data} picked={coins} />,
    calendar: null,
  }

  return (
    <div className="stage" style={{ width: stage.w, height: stage.h, transform: `scale(${stage.k})` }}>
      <main>
        <Sky stage={stage} hour={day.value} onGrab={grab} />
        {depth.map((id) => {
          const link = linked.find((l) => l.area === id)
          return (
            <AreaLayer
              key={id}
              area={id}
              name={nameOf(id)}
              stage={stage}
              open={open[id]}
              sink={sinks[id]}
              inside={page === id}
              onMain={page === 'home'}
              climb={id === 'health' ? data.workoutShare : id === 'college' ? data.studyShare : undefined}
              summit={poses[id].summit}
              status={link ? link.text : status(id, data)}
              linked={!!link}
              focused={area === id || !!link}
              dimmed={area !== null && area !== id}
              onFocus={(on) => setArea((now) => (on ? id : now === id ? null : now))}
              onOpen={() => go(id)}
              landmark={landmark[id]}
              poses={poses[id]}
            >
              {world[id]}
            </AreaLayer>
          )
        })}
        <Ground
          stage={stage}
          data={data}
          hour={day.value}
          inside={open.inside}
          open={open.calendar}
          page={page}
          area={emphasis}
          picked={entry}
          linking={links.length > 0}
          onFocus={(on) => setArea((now) => (on ? 'calendar' : now === 'calendar' ? null : now))}
          onPick={setEntry}
          onOpen={go}
          onGrab={grab}
          onNudge={(by) => scrub(clamp(day.value.get() + by, DAY.from, DAY.to - 0.02))}
        />
        <svg className="fill links" width={stage.w} height={stage.h} aria-hidden="true">
          {links.map(({ key, d }) => (
            <g key={key}>
              <path pathLength={1} d={d} />
              <path pathLength={1} d={d} />
            </g>
          ))}
        </svg>
      </main>
      <div className="top" data-turning={turning ?? undefined} style={{ color: `var(--on-${surface})`, '--pill': `var(--on-${surface})`, '--pill-text': `var(--${surface})` } as React.CSSProperties}>
        <Header page={page} day={day} onGo={go} />
        <div className="headline" key={page}>
          <h1 ref={title} tabIndex={-1}>{words.title}</h1>
          <p>{detail ?? words.note}</p>
        </div>
      </div>
    </div>
  )
}
