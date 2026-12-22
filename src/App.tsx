import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motionValue, useReducedMotion, useTransform } from 'motion/react'
import { AreaLayer } from './areas/AreaLayer'
import { CollegeWorld, collegePlaces } from './areas/CollegeWorld'
import { MoneyWorld, moneyPlaces } from './areas/MoneyWorld'
import { Figure, FigureCuts } from './art/Figure'
import { Books, booksWidth, spines } from './art/Books'
import { Coins, coinsWidth, PITCH } from './art/Coins'
import { derive } from './data/derive'
import { aboutCourse, aboutSpending, describe, effects, headline, status } from './data/copy'
import type { AreaId, CourseId } from './data/sample'
import { Ground } from './day/Ground'
import { touches } from './day/Row'
import { Sky } from './day/Sky'
import { useDay } from './day/useDay'
import { Header, type Page } from './Header'
import { BackupPanel } from './BackupPanel'
import { addDays, daysBetween, dayText } from './data/dates'
import { isMoment, type Live } from './data/derive'
import { FoodPanel } from './food/FoodPanel'
import { FoodWorld } from './food/FoodWorld'
import { HillJars } from './food/HillJars'
import { MealDot } from './food/MealDot'
import { useFood } from './food/useFood'
import { DraftBlock } from './health/DraftBlock'
import { GymPanel, Said } from './health/GymPanel'
import { HealthScene } from './health/HealthScene'
import { HomeHealth, SkyLine } from './health/HomeHealth'
import { GymWorld } from './health/GymWorld'
import { Party } from './health/party'
import { Sides } from './health/SideBySide'
import { placeIds, standsFor, type At, type Moving, type Place } from './health/sides'
import { gymPlaces } from './health/places'
import { useGym } from './health/useGym'
import { useLean } from './health/useLean'
import { on, tones as tonesOf, toneOf, trained } from './health/workouts'
import { axis, DAY, dropAt, ground, hill, hourX, stageFor, type Pose, type Stage } from './layout'
import { depth, modules, nameOf } from './modules'
import { clamp } from './motion'
import { StepsPanel } from './steps/StepsPanel'
import { StepsScene } from './steps/StepsScene'
import { StepsWorld } from './steps/StepsWorld'
import { useSteps } from './steps/useSteps'
import { SupplementsPanel } from './supplements/SupplementsPanel'
import { Rays, SupplementsWorld } from './supplements/SupplementsWorld'
import { useSupplements } from './supplements/useSupplements'
import { useWall } from './wall/useWall'
import { WallPanel } from './wall/WallPanel'
import { Room, Shade, WallWorld } from './wall/WallWorld'
import { useWeight } from './weight/useWeight'
import { WeightPanel } from './weight/WeightPanel'
import { WeightWorld } from './weight/WeightWorld'

const SPRING = { type: 'spring', stiffness: 95, damping: 19.5, mass: 1, restDelta: 0.0005 } as const
/** "#college", or "#health" for the gym and "#health/food" and so on for the other places. */
const fromHash = (): { page: Page; place: Place | null } => {
  const [id, side] = window.location.hash.slice(1).split('/')
  const page = modules.find((m) => m.id === id)?.id ?? 'home'
  return { page, place: page !== 'health' ? null : placeIds.find((p) => p === side) ?? 'gym' }
}
const hashOf = (page: Page, place: Place) => (page === 'health' && place !== 'gym' ? `#health/${place}` : `#${page}`)
const HILLS = modules.filter((m) => m.hill).map((m) => m.id)

function posesFor(area: AreaId, s: Stage): { home: Pose; world: Pose; drops: number[]; summit: number } {
  const { cx, peak } = hill(s, area)
  if (area === 'health') {
    return { home: { x: cx, y: peak + 5, scale: (peak - 214) / 800 }, world: gymPlaces(s).figure, drops: [], summit: cx - 66 }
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
  const [page, setPage] = useState<Page>(() => fromHash().page)
  /** The place in Health you are in, or were last. */
  const [place, setPlace] = useState<Place>(() => fromHash().place ?? 'gym')
  /** What the pointer or keyboard is on. */
  const [area, setArea] = useState<AreaId | null>(null)
  const [entry, setEntry] = useState<string | null>(null)
  const [course, setCourse] = useState<CourseId | null>(null)
  const [coins, setCoins] = useState<number | null>(null)
  /** Set briefly while one page turns into another. */
  const [turning, setTurning] = useState<'in' | 'out' | null>(null)
  const [backups, setBackups] = useState(false)
  /** Where something logged from the main page went, and until when it says so. */
  const [logged, setLogged] = useState<{ place: Place; key: number; fresh: boolean } | null>(null)
  const gym = useGym()
  const food = useFood()
  const weight = useWeight()
  const steps = useSteps()
  const supplements = useSupplements()
  const wall = useWall()
  /** Every place in Health, by name. */
  const health = { gym, food, weight, steps, supplements, wall }
  const [at] = useState(() => Object.fromEntries(placeIds.map((id) => [id, motionValue(id === place ? 1 : 0)])) as At)
  const [moving] = useState<Moving>(() => ({ balloon: { x: motionValue(0), y: motionValue(0) }, walk: motionValue(0), lamp: motionValue(0) }))
  const stands = useMemo(() => standsFor(stage, moving), [stage, moving])
  const gaze = useLean(page === 'health', reduced, stage, at, stands)
  const inside = page === 'health' ? place : null
  const atTable = inside === 'food'
  const inGym = inside === 'gym'
  const pushed = useRef(false)
  const keys = useRef(false)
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
    if (page !== 'health') return
    for (const id of placeIds) {
      const to = id === place ? 1 : 0
      // Coming from another page, Health opens straight on that place.
      if (reduced || open.health.get() < 0.05) at[id].jump(to)
      else if (at[id].get() !== to || at[id].isAnimating()) animate(at[id], to, SPRING)
    }
  }, [page, place, reduced, open, at])
  useLayoutEffect(() => {
    const move = (value: typeof none, to: number) => {
      if (reduced) value.jump(to)
      else if (value.get() !== to || value.isAnimating()) animate(value, to, SPRING)
    }
    for (const m of modules) move(open[m.id], page === m.id ? 1 : 0)
    move(open.inside, page === 'home' ? 0 : 1)
  }, [page, reduced, open])

  const latest = useRef(health)
  latest.current = health
  const clear = useCallback(() => {
    setArea(null)
    setEntry(null)
    setCourse(null)
    setCoins(null)
    setBackups(false)
    setLogged(null)
    for (const id of placeIds) latest.current[id].leave()
  }, [])
  const visit = useCallback((to: Page, side: Place | null) => {
    if (side) setPlace(side)
    setPage(to)
    setTurning(to === 'home' ? 'out' : 'in')
  }, [])
  useEffect(() => {
    if (!turning) return
    const timer = setTimeout(() => setTurning(null), 700)
    return () => clearTimeout(timer)
  }, [turning, page])
  const go = useCallback((to: Page, side: Place = place) => {
    const { page: now, place: there } = fromHash()
    if (now === to && (to !== 'health' || there === side)) return
    clear()
    if (now === to) {
      window.history.replaceState(null, '', hashOf(to, side))
      return setPlace(side)
    }
    if (to === 'home' && pushed.current) {
      window.history.back()
      return
    }
    // One step deep at most, so Back always returns to the main page.
    if (now === 'home') {
      window.history.pushState(null, '', hashOf(to, side))
      pushed.current = true
    } else window.history.replaceState(null, '', to === 'home' ? window.location.pathname : hashOf(to, side))
    visit(to, to === 'health' ? side : null)
  }, [visit, clear, place])
  useEffect(() => {
    const onPop = () => {
      const { page: to, place: side } = fromHash()
      pushed.current = to !== 'home'
      clear()
      visit(to, side)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [visit, clear])

  // Focus goes to the new page's headline, and back to the hill it came from.
  const from = useRef<Page>(page)
  useEffect(() => {
    if (from.current === page) {
      if (keys.current) title.current?.focus({ preventScroll: true })
      return
    }
    if (page !== 'home') title.current?.focus({ preventScroll: true })
    else {
      const el = document.querySelector<HTMLElement>(from.current === 'calendar' ? '.ground-label' : `[data-area="${from.current}"] .hill-label`)
      el?.focus({ preventScroll: true })
      if (!keys.current) el?.blur()
    }
    from.current = page
  }, [page, place])

  const { problem } = gym.store
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      keys.current = true
      if (backups && e.key === 'Escape') return setBackups(false)
      // With a file that can't be read there is nothing to write to.
      if (page === 'health' && !problem && latest.current[place].key(e)) {
        if (e.key === 'Enter' || e.key === 'Escape' || e.ctrlKey || e.metaKey) e.preventDefault()
        return
      }
      if (page === 'home' && logged && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && (e.target as HTMLElement).tagName !== 'INPUT') {
        e.preventDefault()
        latest.current[logged.place].undo()
        return setLogged({ ...logged, key: Date.now(), fresh: true })
      }
      if ((e.target as HTMLElement).closest('[data-arrows]') || (e.target as HTMLElement).tagName === 'INPUT') return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') {
        if (page === 'home') (document.activeElement as HTMLElement | null)?.blur()
        else go('home')
        return
      }
      if (page === 'health' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault()
        return go('health', placeIds[(placeIds.indexOf(place) + (e.key === 'ArrowDown' ? 1 : -1) + placeIds.length) % placeIds.length])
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
  }, [page, place, area, go, backups, logged, problem])

  // The words make room again; undo stays.
  useEffect(() => {
    if (!logged?.fresh) return
    const timer = setTimeout(() => setLogged((now) => now && { ...now, fresh: false }), 9000)
    return () => clearTimeout(timer)
  }, [logged])
  const onLog = useCallback((to: Place) => setLogged({ place: to, key: Date.now(), fresh: true }), [])
  const toPlace = useCallback((to: Place) => go('health', to), [go])

  /** Dragging the sun, the moon or the marker on the day peeks at another time; letting go brings now back. */
  const { scrub, release } = day
  const letGo = useRef(0)
  const nudge = useCallback(
    (by: number) => {
      clearTimeout(letGo.current)
      scrub(clamp(day.value.get() + by, DAY.from, DAY.to - 0.02))
      letGo.current = window.setTimeout(release, 1600)
    },
    [day.value, scrub, release],
  )
  const closeBackups = useCallback(() => setBackups(false), [])
  const restored = useCallback(() => {
    for (const id of placeIds) latest.current[id].forget()
  }, [])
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
        release()
      }
      clearTimeout(letGo.current)
      document.documentElement.classList.add('winding')
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
    },
    [stage, scrub, release],
  )

  const { workouts, today, draft } = gym
  const { meals } = food
  const { weights, doses } = gym.store
  const data = useMemo(() => derive(day.hour, { workouts, meals, weights, doses }, today), [day.hour, workouts, meals, weights, doses, today])
  const tones = useMemo(() => {
    // On the hill the body is as it is today; in the gym it follows the day you look at.
    const cooled = tonesOf(inGym ? gym.last : trained(workouts, today))
    for (const m of (inGym && draft?.muscles) || []) cooled[m] = 'hot'
    return cooled
  }, [workouts, today, gym.last, draft?.muscles, inGym])
  const lately = useMemo(
    () => Array.from({ length: 7 }, (_, i) => {
      const tone = on(workouts, addDays(today, i - 6)).length ? toneOf(6 - i) : null
      return tone && (tone === 'rest' ? 'var(--flesh)' : `var(--${tone})`)
    }),
    [workouts, today],
  )
  const openEntry = useCallback(
    (to: AreaId, x?: Live) => {
      const { gym, food, weight, supplements } = latest.current
      if (!x || !(x.workout || isMoment(x))) return go(to)
      const side: Place = x.workout ? 'gym' : x.meal ? 'food' : x.weight ? 'weight' : 'supplements'
      // Where it belongs, a click changes it. From anywhere else it leads there.
      if (inside !== side) go('health', side)
      if (x.workout) return inside === side ? gym.edit(gym.workouts.find((w) => w.id === x.id)!) : gym.look(x.workout.date)
      if (x.meal) return inside === side ? food.edit(x.meal) : food.look(x.meal)
      if (x.weight) return inside === side ? weight.edit(x.weight) : weight.look(x.weight.date)
      if (inside === side && x.doses!.length === 1) return supplements.editDose(x.doses![0])
      supplements.look(x.doses![0].date)
    },
    [inside, go],
  )
  const poses = useMemo(() => Object.fromEntries(HILLS.map((id) => [id, posesFor(id, stage)])) as Record<AreaId, ReturnType<typeof posesFor>>, [stage])

  const standing = useMemo(() => placeIds.map((id) => ({ figure: stands[id].figure, at: at[id] })), [stands, at])
  const jars = useMemo(() => {
    const { x, scale } = poses.health.home
    return [0, 1, 2].map((i) => dropAt(stage, 'health', x + (302 + i * 132) * scale) / scale)
  }, [poses, stage])

  if (!ready || !gym.store.ready) return null

  const picked = entry ? data.live.find((x) => x.id === entry) ?? null : null
  const linked = page === 'home' && picked ? effects(picked) : []
  const words = page === 'health' ? null : headline(page, data)
  const detail = picked
    ? describe(picked)
    : course
        ? aboutCourse(course, data)
        : coins !== null
          ? aboutSpending(coins, data)
          : null
  const surface = page === 'home' ? 'sky' : inside === 'wall' ? 'health-soft' : page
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
      <>
        {/* In Food a click on you leads back to the gym. */}
        <g transform="translate(0 -800)" className={atTable ? 'to-gym' : undefined} onClick={page === 'home' ? (e) => { e.stopPropagation(); go('health', 'gym') } : atTable ? () => go('health', 'gym') : undefined}>
          <Figure view="front" tones={tones} near={gym.near} gaze={gaze} onNear={inGym ? gym.setNear : undefined} onPick={inGym ? gym.toggle : undefined} />
        </g>
        <HillJars meals={meals} today={today} drops={jars} onOpen={page === 'home' ? () => go('health', 'food') : undefined} />
      </>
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
    health: (
      <Sides
        place={place} at={at} className="world" from={0.6} to={0.97}
        of={{
          gym: <GymWorld stage={stage} gym={gym} tones={tones} />,
          food: <FoodWorld stage={stage} food={food} active={atTable} />,
          weight: <WeightWorld stage={stage} weight={weight} balloon={moving.balloon} active={inside === 'weight'} />,
          steps: <StepsWorld stage={stage} steps={steps} walk={moving.walk} active={inside === 'steps'} />,
          supplements: <SupplementsWorld stage={stage} supplements={supplements} />,
          wall: <WallWorld stage={stage} wall={wall} lamp={moving.lamp} active={inside === 'wall'} />,
        }}
      />
    ),
    college: <CollegeWorld stage={stage} data={data} picked={course} onPick={setCourse} />,
    money: <MoneyWorld stage={stage} data={data} picked={coins} />,
    calendar: null,
  }

  /** The day you are looking at in Health. */
  const looking = inside && inside !== 'wall' ? health[inside].day : today
  const panelProps = { title, onBackups: () => setBackups(true) }
  const panels: Record<Place, React.ReactNode> = {
    gym: <GymPanel gym={gym} {...panelProps} />,
    food: <FoodPanel food={food} {...panelProps} />,
    weight: <WeightPanel weight={weight} {...panelProps} />,
    steps: <StepsPanel steps={steps} {...panelProps} />,
    supplements: <SupplementsPanel supplements={supplements} {...panelProps} />,
    wall: <WallPanel wall={wall} {...panelProps} />,
  }

  return (
    <div className="stage" style={{ width: stage.w, height: stage.h, transform: `scale(${stage.k})` }}>
      <FigureCuts />
      <main>
        <Sky stage={stage} hour={day.value} onGrab={grab} />
        <SkyLine stage={stage} inside={open.inside} here={page === 'home'} go={toPlace} wall={wall} />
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
              climb={id === 'college' ? data.studyShare : undefined}
              steps={id === 'health' ? lately : undefined}
              backdrop={id === 'health' ? (
                <HealthScene
                  stage={stage} place={place} at={at} stands={stands} burst={gym.burst?.key}
                  under={{ wall: <Room stage={stage} lamp={moving.lamp} /> }}
                  onSun={{ supplements: <Rays stage={stage} supplements={supplements} /> }}
                  behind={{ steps: <StepsScene stage={stage} steps={steps} walk={moving.walk} />, wall: <Shade stage={stage} lamp={moving.lamp} /> }}
                />
              ) : undefined}
              summit={poses[id].summit}
              status={link ? link.text : status(id, data)}
              linked={!!link}
              focused={area === id || !!link}
              dimmed={area !== null && area !== id}
              onFocus={(on) => setArea((now) => (on ? id : now === id ? null : now))}
              onOpen={() => go(id)}
              landmark={landmark[id]}
              poses={poses[id]}
              stands={id === 'health' ? standing : undefined}
            >
              {world[id]}
            </AreaLayer>
          )
        })}
        <HomeHealth stage={stage} inside={open.inside} here={page === 'home'} go={toPlace} figure={poses.health.home} weight={weight} steps={steps} supplements={supplements} onLog={onLog} />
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
          onOpen={openEntry}
          place={inside ?? undefined}
          hide={atTable && food.draft?.kind === 'meal' ? food.draft.of?.id : undefined}
          offset={daysBetween(today, looking)}
          dayName={dayText(looking, today)}
          onGrab={grab}
          onNudge={nudge}
        >
          {inGym && draft && <DraftBlock stage={stage} gym={gym} />}
          {atTable && food.draft?.kind === 'meal' && <MealDot stage={stage} food={food} />}
        </Ground>
        <svg className="fill links" width={stage.w} height={stage.h} aria-hidden="true">
          {links.map(({ key, d }) => (
            <g key={key}>
              <path pathLength={1} d={d} />
              <path pathLength={1} d={d} />
            </g>
          ))}
        </svg>
        <Party stage={stage} />
      </main>
      <div className="top" data-turning={turning ?? undefined} style={{ color: `var(--on-${surface})`, '--pill': `var(--on-${surface})`, '--pill-text': `var(--${surface})` } as React.CSSProperties}>
        <Header page={page} place={place} day={day} onGo={go} backups={backups} onBackups={() => setBackups((b) => !b)} />
        <div className={words ? 'headline' : `headline ${place}`} key={page === 'health' ? place : page}>
          {words ? (
            <>
              <h1 ref={title} tabIndex={-1}>{words.title}</h1>
              {page === 'home' && !detail && logged?.fresh && health[logged.place].said ? (
                <Said store={gym.store} said={health[logged.place].said} undoable={health[logged.place].undoable} undo={() => { health[logged.place].undo(); onLog(logged.place) }} />
              ) : (
                <p>{detail ?? words.note}</p>
              )}
            </>
          ) : (
            panels[place]
          )}
        </div>
        {backups && <BackupPanel onClose={closeBackups} onRestored={restored} />}
      </div>
    </div>
  )
}
