import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { addDays, dayText, daysBetween } from '../data/dates'
import { dailyAt } from '../day/theme'
import { isSmall } from '../small/narrow'
import type { Stage } from '../layout'
import { clamp, reducedMotion } from '../motion'
import { kmOf, kmText, readSteps } from '../steps/walks'
import { Thumb } from '../Thumb'
import { readWeight, trendAt, weightText } from '../weight/trend'
import { Figure, readMl, Target } from './Figure'
import { dailyPlaces, HEADING, LITRES, loopFor, roomFor, STEPS } from './places'
import { follow, glass as glassHook, type Hand } from './pull'
import { atText, longText, readNight, shortAt, spanText, steadyText, type Night } from './sleep'
import { coilWide, SAMPLES, Thread, type Drawn, type Hang } from './thread'
import { mlText, spans, type Habits } from './useHabits'

const POURS = [250, 500, 1000]
const QUARTER = 15
type Held = 'night' | 'trend' | 'pool' | 'coil'

/** The day as one line: it hangs as your night, runs along your weight, is the surface of what you drank and winds up into your steps. */
export function OneLine({ stage, habits, hour }: { stage: Stage; habits: Habits; hour: number }) {
  const { day, on, today, unit, spots, nights, usual, offer, stepsBy, dosesBy } = habits
  const places = useMemo(() => dailyPlaces(stage), [stage])
  const { sleep, weight, glass, steps, free, peg, gutter } = places
  const live = day === on
  const colours = useMemo(() => dailyAt(hour, isSmall(window.innerWidth, window.innerHeight)), [hour])
  const canvas = useRef<HTMLCanvasElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const thread = useRef<Thread>(null)
  const [held, setHeld] = useState<Held | null>(null)
  /** What it says beside the hand, in the units of the stage. */
  const [says, setSays] = useState<{ x: number; y: number; text: string; side?: boolean } | null>(null)
  const last = useRef<Hand | null>(null)

  // The night, on a scale of hours.
  const night = habits.slept(day)
  const [first, end] = useMemo(() => {
    const all = [...nights, ...(night ? [night] : []), ...(offer ? [offer] : [])]
    return [Math.min(-240, ...all.map((n) => Math.floor((n.from - 20) / 60) * 60)), Math.max(14 * 60, ...all.map((n) => Math.ceil((n.to + 20) / 60) * 60))]
    // The scale stands still while a night is in your hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nights, offer, held === 'night'])
  const inset = 14
  const minute = (sleep.width - 2 * inset) / (end - first)
  const xOf = (m: number) => sleep.left + inset + (m - first) * minute
  const mOf = (x: number) => clamp(Math.round((first + (x - sleep.left - inset) / minute) / QUARTER) * QUARTER, first, end)
  const room = sleep.top + sleep.height - peg - 30
  const hangOf = (n: Night): Hang => ({ from: xOf(n.from), to: xOf(n.to), deep: Math.min(room, ((n.to - n.from) / 60) * Math.min(18, room / 11)) })

  // The weight, with the line on the same scale as the bead.
  const heavy = habits.heavy(day)
  const right = weight.left + weight.width - 74
  /** Never further back than you have weighed yourself, but always four weeks. */
  const span = Math.max(28, Math.min(habits.span, spots.length ? daysBetween(spots[0].date, day) + 1 : 0))
  const oldest = addDays(day, 1 - span)
  const chart = useMemo(() => {
    const before = spots.filter((s) => s.date <= day)
    if (!before.length) return null
    const zero = daysBetween(spots[0].date, day) - span + 1
    const at = (i: number) => clamp(zero + (i / (SAMPLES - 1)) * (span - 1), 0, before.at(-1)!.day)
    return { before: Math.max(0, Math.ceil((-zero / (span - 1)) * (SAMPLES - 1))), trend: Array.from({ length: SAMPLES }, (_, i) => trendAt(spots, at(i))), dots: before.filter((s) => s.date >= oldest && s.date < day) }
  }, [spots, day, span, oldest])
  const aim = habits.aimOn('weight', day)
  const value = heavy ?? chart?.trend.at(-1) ?? null
  const [frozen, setFrozen] = useState<[number, number] | null>(null)
  const [low, high] = useMemo(() => {
    if (frozen) return frozen
    const all = chart ? [...chart.trend, ...chart.dots.map((d) => d.value), value!] : [value ?? 70]
    let [a, b] = [Math.min(...all), Math.max(...all)]
    if (aim !== null && aim > a - (b - a) * 1.2 - 1.5 && aim < b + (b - a) * 1.2 + 1.5) [a, b] = [Math.min(a, aim), Math.max(b, aim)]
    const least = unit === 'kg' ? 2.2 : 4.8
    const more = Math.max((b - a) * 0.12, (least - (b - a)) / 2)
    return [Math.floor((a - more) * 5) / 5, Math.ceil((b + more) * 5) / 5]
  }, [chart, value, aim, unit, frozen])
  const [top, bottom] = [weight.top + HEADING + 14, weight.top + weight.height - 34]
  const yOf = (v: number) => bottom - ((v - low) / (high - low)) * (bottom - top)
  const vOf = (y: number) => clamp(Math.round((low + ((bottom - y) / (bottom - top)) * (high - low)) * 10) / 10, low, high)
  const [hand, setHand] = useState<number | null>(null)

  // The glass and the coil.
  const ml = habits.amount('water', day)
  const thirst = habits.aimOn('water', day)
  const [sip, setSip] = useState<number | null>(null)
  const holds = sip ?? roomFor(Math.max(ml, (thirst ?? 0) * 1.02), LITRES)
  const rim = glass.top + HEADING + 16
  const floor = glass.top + glass.height - 6
  const walked = habits.amount('steps', day)
  const goal = habits.aimOn('steps', day)
  const [stride, setStride] = useState<number | null>(null)
  /** The same for all days around this one, so that a loop is always as long. */
  const reach = useMemo(() => {
    let most = goal ?? 0
    for (let i = 0; i < 28; i++) most = Math.max(most, stepsBy.get(addDays(day, -i))?.count ?? 0)
    return most
  }, [stepsBy, day, goal])
  const far = stride ?? roomFor(Math.max(walked, reach), STEPS)
  const loop = loopFor(far)
  const wide = steps.width - 16
  const round = Math.min(80, (steps.height - HEADING - 70) / 2)
  const middle = steps.top + HEADING + 12 + round
  /** Where its end stands: it goes round with the steps. */
  const phase = (Math.min(walked, far) / loop - 0.25) * 2 * Math.PI
  const tip = { x: steps.left + 8 + (Math.min(walked, far) / far) * wide + Math.cos(phase) * coilWide(round) * 0.5, y: middle - Math.sin(phase) * round }
  const taken = dosesBy.get(day)

  useLayoutEffect(() => {
    const t = (thread.current = new Thread(canvas.current!))
    return () => { t.stop(); glassHook.throwIn = glassHook.over = null }
  }, [])
  useLayoutEffect(() => {
    glassHook.throwIn = (id, x, y, vx, vy) => thread.current?.pool.throwIn(id, x, y, vx, vy)
    glassHook.over = (x, y) => x > glass.left - 30 && x < glass.left + glass.width + 30 && y > glass.top && y < floor + 20
  }, [glass, floor])
  useLayoutEffect(() => {
    const t = thread.current!
    t.still = reducedMotion()
    t.held = held === 'pool' ? null : held
    t.pool.held = held === 'pool'
    t.resize(stage.w, free.bottom + 30, Math.min(2.5, stage.k * window.devicePixelRatio))
    const by = holds > 10_000 ? 2000 : 1000
    const marks = Array.from({ length: Math.floor(holds / 500) }, (_, i) => (i + 1) * 500).filter((m) => m % by === 0 || by === 1000).map((m) => ({ share: m / holds, name: m % by ? '' : mlText(m) }))
    const drawn: Drawn = {
      peg, gutter, night: night && hangOf(night), others: nights.filter((n) => n.date !== day).map(hangOf), offer: !night && offer ? hangOf(offer) : null,
      trend: {
        left: weight.left, right, used: !!chart, before: chart?.before ?? 0, real: heavy !== null, bead: value === null ? peg : yOf(value), target: aim !== null && aim >= low && aim <= high ? yOf(aim) : null,
        ys: chart ? chart.trend.map(yOf) : Array(SAMPLES).fill(peg), dots: chart ? chart.dots.map((d) => ({ x: right - (daysBetween(d.date, day) / (span - 1)) * (right - weight.left), y: yOf(d.value) })) : [],
      },
      scale: chart ? { left: right + 22, top, bottom, high, low, hand } : null,
      pool: {
        left: glass.left, right: glass.left + glass.width, top: rim, bottom: floor, taper: 16, share: Math.min(1, ml / holds), target: thirst === null ? null : thirst / holds, marks, day,
        pills: [...(taken?.entries() ?? [])].map(([id, d]) => ({ id, drawing: d[0].drawing, tint: colours.tints[`food-${d[0].tint}`] ?? colours.tints['food-gold'] })),
        light: colours.light, deep: colours.deep, ink: colours.ink, mute: colours.mute, edge: colours.edge, pale: colours.pale,
      },
      coil: { left: steps.left + 8, y: middle, high: round, turns: walked / loop, pitch: (wide * loop) / far, target: goal === null || goal > far ? null : steps.left + 8 + (wide * goal) / far },
      ink: colours.ink, mute: colours.mute, edge: colours.edge, full: colours.full, water: colours.line, pale: colours.pale, desk: colours.desk, dark: colours.dark,
    }
    if (habits.blank) Object.assign(drawn, {
      sample: true, night: hangOf({ from: 60, to: 540 }), offer: null, pool: { ...drawn.pool, share: 0.5, marks: [] }, coil: { ...drawn.coil, turns: (far * 0.62) / loop },
      trend: { ...drawn.trend, used: true, before: 0, ys: Array.from({ length: SAMPLES }, (_, i) => bottom - (bottom - top) * (0.3 + 0.22 * Math.sin(i / 11) + i / 160)), bead: top + 20 },
    } satisfies Partial<Drawn>)
    t.set(drawn)
  })
  // Another day: a wave runs through all of it.
  const seen = useRef(day)
  useLayoutEffect(() => {
    if (seen.current === day) return
    const way = seen.current < day ? 1 : -1
    seen.current = day
    thread.current!.pluck('trend', 260 * way)
    thread.current!.pluck('night', 170)
    thread.current!.pluck('coil', -260 * way)
  }, [day])

  const touch = (e: React.PointerEvent) => {
    const r = field.current!.getBoundingClientRect()
    const at = { x: (e.clientX - r.left) / stage.k + free.left - 24, y: (e.clientY - r.top) / stage.k + free.top }
    if (last.current && !held) thread.current?.touch(at.x, at.y, at.x - last.current.x, at.y - last.current.y)
    last.current = at
    return at
  }
  /** From the stage to the field, which everything you can take hold of stands in. */
  const fx = (x: number) => x - free.left + 24
  const fy = (y: number) => y - free.top
  const toStage = (h: Hand): Hand => ({ x: h.x + free.left - 24, y: h.y + free.top })

  const pullNight = (e: React.PointerEvent, part: 'from' | 'to' | 'all') => {
    if (e.button || !live || !night) return
    e.stopPropagation()
    setHeld('night')
    let now = night
    const limit = habits.latestOn(on)
    follow(e, stage.k, field.current!, {
      move: (at, by) => {
        const s = toStage(at)
        if (part === 'all') {
          const d = Math.round(by.x / minute / QUARTER) * QUARTER
          const shift = clamp(d, first - night.from, Math.min(end, limit) - night.to)
          now = { from: night.from + shift, to: night.to + shift }
          if (now.to < 240) now = { from: 240 - (night.to - night.from), to: 240 }
        } else if (part === 'from') now = { from: clamp(mOf(s.x), Math.max(first, night.to - 20 * 60), night.to - 60), to: night.to }
        else now = { from: night.from, to: clamp(mOf(s.x), Math.max(240, night.from + 60), Math.min(end, limit, night.from + 20 * 60)) }
        habits.rest(now, { done: false })
        const text = part === 'all' ? `${shortAt(now.from)} to ${shortAt(now.to)}` : `${atText(part === 'from' ? now.from : now.to)}, ${longText(now.to - now.from)}`
        setSays({ x: part === 'all' ? s.x : xOf(part === 'from' ? now.from : now.to), y: part === 'all' ? s.y : peg, text })
      },
      end: (moved) => {
        setHeld(null)
        setSays(null)
        if (moved) habits.rest(now)
        else thread.current?.pluck('night', 420)
      },
    }, part === 'all' ? 'grabbing' : 'widening')
  }
  /** An empty night is drawn: from where you press to where you let go. */
  const drawNight = (e: React.PointerEvent) => {
    if (e.button || !live || night) return
    const limit = habits.latestOn(on)
    let made: Night | null = null
    let start = 0
    setHeld('night')
    const from = toStage(follow(e, stage.k, field.current!, {
      move: (at) => {
        const s = toStage(at)
        const [a, b] = [Math.min(start, mOf(s.x)), Math.max(start, mOf(s.x))]
        if (b - a < 60) return
        const to = clamp(b, 240, Math.min(end, limit))
        if (to - a < 60) return
        made = { from: a, to }
        habits.rest(made, { done: false })
        setSays({ x: s.x, y: peg, text: `${shortAt(a)} to ${shortAt(to)}, ${longText(to - a)}` })
      },
      end: () => { setHeld(null); setSays(null); if (made) habits.rest(made) },
    }, 'widening'))
    start = mOf(from.x)
  }
  const nudge = (e: React.KeyboardEvent, part: 'from' | 'to') => {
    const by = { ArrowLeft: -QUARTER, ArrowRight: QUARTER, ArrowDown: -60, ArrowUp: 60 }[e.key]
    if (!by || !night) return
    e.preventDefault()
    const now = { from: night.from, to: night.to, [part]: night[part] + by }
    if (now.to - now.from >= 60 && now.to - now.from <= 1200 && now.to >= 240 && now.to <= habits.latestOn(on)) habits.rest(now)
  }

  const pullWeight = (e: React.PointerEvent) => {
    if (e.button || !live) return
    e.stopPropagation()
    setFrozen([low, high])
    setHeld('trend')
    let now = value!
    const show = (at: Hand) => {
      now = vOf(toStage(at).y)
      habits.weigh(now, { done: false })
      setHand(yOf(now))
      setSays({ x: right + 58, y: yOf(now), text: `${weightText(now)}`, side: true })
    }
    follow(e, stage.k, field.current!, {
      move: show,
      end: (moved) => {
        setHeld(null)
        setFrozen(null)
        setSays(null)
        setHand(null)
        if (moved) habits.weigh(now)
        else thread.current?.pluck('trend', 420)
      },
    }, 'stretching')
  }
  const readDay = (at: Hand) => addDays(oldest, Math.round(((at.x - weight.left) / (right - weight.left)) * (span - 1)))

  const pullWater = (e: React.PointerEvent) => {
    if (e.button || !live) return
    e.stopPropagation()
    setSip(holds)
    setHeld('pool')
    let now = ml
    const share = (y: number) => clamp(Math.round((((floor - y) / (0.9 * (floor - rim))) * holds) / 50) * 50, 0, holds)
    const show = (h: Hand) => {
      const s = toStage(h)
      now = share(s.y)
      habits.put('water', now, { done: false })
      setSays({ x: s.x, y: s.y, text: mlText(now) })
    }
    const from = follow(e, stage.k, field.current!, { move: show, end: () => { setSip(null); setHeld(null); setSays(null); habits.put('water', now) } }, 'stretching')
    show(from)
  }
  const pullSteps = (e: React.PointerEvent) => {
    if (e.button || !live) return
    e.stopPropagation()
    setStride(far)
    setHeld('coil')
    let now = walked
    const show = (h: Hand) => {
      const s = toStage(h)
      now = clamp(Math.round((((s.x - steps.left - 8) / wide) * far) / 50) * 50, 0, far)
      habits.put('steps', now, { done: false })
      setSays({ x: steps.left + 8 + (now / far) * wide, y: middle - round, text: now.toLocaleString() })
    }
    const from = follow(e, stage.k, field.current!, { move: show, end: () => { setStride(null); setHeld(null); setSays(null); habits.put('steps', now) } }, 'widening')
    show(from)
  }

  const hours = Array.from({ length: Math.floor((end - first) / 120) + 1 }, (_, i) => Math.ceil(first / 120) * 120 + i * 120).filter((m) => m <= end)
  const change = chart && chart.trend.at(-1)! - chart.trend[0]
  const far_ = spots.length ? daysBetween(spots[0].date, today) + 1 : 0
  const old = spots.length > 0 && spots[0].date <= oldest
  const { now: trip, km, done } = habits.trip
  const n = night
  return (
    <>
      <canvas ref={canvas} className="line-canvas" style={{ width: stage.w, height: free.bottom + 30 }} aria-hidden="true" />
      <div
        ref={field} className="line-field" data-held={held ?? undefined} style={{ left: free.left - 24, top: free.top, width: free.right - free.left + 24, height: free.bottom - free.top }}
        onPointerMove={touch} onPointerLeave={() => (last.current = null)}
      >
        <section aria-label="Sleep" style={{ left: fx(sleep.left), top: 0, width: sleep.width }}>
          <Figure
            name="Sleep" value={n ? n.to - n.from : null} text={(v) => longText(Math.round(v))} held={held === 'night'} live={live} typed={n ? `${shortAt(n.from)} to ${shortAt(n.to)}` : ''} hint="1 to 9"
            read={(t) => { const r = readNight(t, { usual, latest: habits.latestOn(on), bare: true }); return r && ('night' in r ? { is: r.night } : r) }}
            onSet={(to) => habits.rest(to)} onDrop={n ? () => habits.rest(null) : undefined}
          >
            {n ? <span className="times">{spanText(n)}</span> : live && offer && <button type="button" className="pour" {...still} onClick={() => habits.rest(offer)}>As usual, ~{shortAt(offer.from)} to {shortAt(offer.to)}</button>}
          </Figure>
          <div className="hours" style={{ top: fy(peg) - 26 }}>
            {hours.map((m) => <i key={m} style={{ left: xOf(m) - sleep.left }}>{atText(m).replace(':00', '')}</i>)}
            {usual && usual.nights >= 4 && [usual.from, usual.to].map((m, i) => <b key={i} style={{ left: xOf(m - usual.give) - sleep.left, width: usual.give * 2 * minute }} />)}
          </div>
          <div className="night-draw" data-off={!live || !!n || undefined} style={{ top: fy(peg) - 14, height: room + 14 }} onPointerDown={drawNight} />
          <p className="line-note" style={{ top: sleep.height - 20 }}>{steadyText(usual) ?? (!n && live ? 'Pull along the hours for a night, or type 1 to 9.' : '')}</p>
        </section>
        {n && live && (
          <>
            <svg className="night-belly" style={{ left: fx(xOf(n.from)), top: fy(peg) }} width={xOf(n.to) - xOf(n.from)} height={hangOf(n).deep + 20} aria-hidden="true">
              <path d={`M8 0Q${(xOf(n.to) - xOf(n.from)) / 2} ${hangOf(n).deep * 2} ${xOf(n.to) - xOf(n.from) - 8} 0`} onPointerDown={(e) => pullNight(e, 'all')} />
            </svg>
            {(['from', 'to'] as const).map((p) => (
              <span
                key={p} className="grip across" role="slider" tabIndex={0} data-arrows aria-label={p === 'from' ? 'To bed' : 'Up'} aria-valuemin={first} aria-valuemax={end} aria-valuenow={n[p]} aria-valuetext={atText(n[p])}
                style={{ left: fx(xOf(n[p])), top: fy(peg) }} onPointerDown={(e) => pullNight(e, p)} onKeyDown={(e) => nudge(e, p)}
              />
            ))}
          </>
        )}

        <section aria-label="Weight" style={{ left: fx(weight.left), top: 0, width: weight.width }}>
          <Figure
            name="Weight" value={heavy} text={(v) => `${weightText(v)} ${unit}`} held={held === 'trend'} live={live} typed={heavy === null ? '' : weightText(heavy)} hint={value === null ? '72.4' : weightText(value)}
            read={(t) => { const v = readWeight(t, unit); return v === null ? null : { is: v } }} onSet={(v) => habits.weigh(v)} onDrop={habits.weighed.has(on) && heavy !== null ? () => habits.weigh(null) : undefined}
            beside={<button type="button" className="quiet" {...still} onClick={() => habits.setUnit(unit === 'kg' ? 'lb' : 'kg')}>{unit === 'kg' ? 'in lb' : 'in kg'}</button>}
            corner={<Target habits={habits} what="weight" />}
          >
            {far_ > 28 && (
              <span className="switch small" role="group" aria-label="How far back">
                <Thumb at={String(habits.span)} />
                {spans.filter((_, i) => !i || far_ > spans[i - 1].days).map((s) => <button key={s.days} type="button" aria-pressed={habits.span === s.days} {...still} onClick={() => habits.setSpan(s.days)}>{s.name}</button>)}
              </span>
            )}
          </Figure>
          <p className="line-note" style={{ top: weight.height - 20 }}>
            {chart && old && change !== null ? (Math.abs(change) < 0.05 ? `The line is where it was ${agoText(span)}` : `${weightText(Math.abs(change))} ${unit} ${change < 0 ? 'less' : 'more'} than ${agoText(span)}`) : !chart && live ? 'Type what you weighed. A line comes from the second time on.' : ''}
          </p>
        </section>
        {chart && (
          <>
            <div
              className="trend-look" style={{ left: fx(weight.left), top: fy(top) - 8, width: right - weight.left - 14, height: bottom - top + 16 }}
              onPointerMove={(e) => {
                if (held) return
                const r = field.current!.getBoundingClientRect()
                const at = toStage({ x: (e.clientX - r.left) / stage.k, y: (e.clientY - r.top) / stage.k })
                const date = readDay(at)
                const v = habits.trendOn(date)
                setSays(v === null ? null : { x: at.x, y: yOf(v), text: `${dayText(date, today)}, ${weightText(v)}` })
              }}
              onPointerLeave={() => !held && setSays(null)}
              onClick={(e) => { const r = field.current!.getBoundingClientRect(); setSays(null); habits.look(readDay(toStage({ x: (e.clientX - r.left) / stage.k, y: 0 }))) }}
            />
            {live && (
              <>
                <div className="scale-grip" style={{ left: fx(right) + 14, top: fy(top) - 10, width: 60, height: bottom - top + 20 }} onPointerDown={pullWeight}
                  onPointerMove={(e) => { if (held) return; const r = field.current!.getBoundingClientRect(); setHand((e.clientY - r.top) / stage.k + free.top) }} onPointerLeave={() => !held && setHand(null)} />
                <span
                  className="grip up" role="slider" tabIndex={0} data-arrows aria-label="Weight" aria-valuemin={low} aria-valuemax={high} aria-valuenow={value!} aria-valuetext={`${weightText(value!)} ${unit}`}
                  style={{ left: fx(right), top: fy(yOf(value!)) }} onPointerDown={pullWeight}
                  onKeyDown={(e) => {
                    const by = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key]
                    if (!by) return
                    e.preventDefault()
                    habits.weigh(value! + by)
                  }}
                />
              </>
            )}
          </>
        )}

        <section aria-label="Water" style={{ left: fx(glass.left), top: fy(glass.top), width: glass.width }}>
          <Figure
            name="Water" value={ml || null} text={(v) => mlText(held === 'pool' ? v : Math.round(v / 10) * 10)} held={held === 'pool'} live={live} typed={ml ? mlText(ml) : ''} hint="2 l"
            read={(t) => { const v = readMl(t, ml); return v === null ? null : { is: v } }} onSet={(v) => habits.put('water', v)} corner={<Target habits={habits} what="water" />}
          >
            {live && <span className="pours">{POURS.map((p) => <button key={p} type="button" className="pour" aria-label={`Add ${mlText(p)}`} {...still} onClick={() => habits.put('water', ml + p)}>+{p < 1000 ? p : '1 l'}</button>)}</span>}
          </Figure>
        </section>
        <div
          className="glass" data-off={!live || undefined} style={{ left: fx(glass.left), top: fy(rim), width: glass.width, height: floor - rim }}
          role="slider" tabIndex={live ? 0 : -1} data-arrows aria-label="Water" aria-valuemin={0} aria-valuemax={holds} aria-valuenow={ml} aria-valuetext={mlText(ml)}
          onKeyDown={(e) => {
            const by = { ArrowUp: 250, ArrowRight: 50, ArrowDown: -250, ArrowLeft: -50 }[e.key]
            if (!by || !live) return
            e.preventDefault()
            habits.put('water', ml + by)
          }}
          onPointerDown={pullWater}
        />

        <section aria-label="Steps" style={{ left: fx(steps.left), top: fy(steps.top), width: steps.width }}>
          <Figure
            name="Steps" value={walked || null} text={(v) => Math.round(v).toLocaleString()} held={held === 'coil'} live={live} typed={walked ? String(walked) : ''} hint="6,000"
            read={(t) => { const v = readSteps(t, walked); return v === null ? null : { is: v } }} onSet={(v) => habits.put('steps', v)} corner={<Target habits={habits} what="steps" />}
          />
          <div className="miles" style={{ top: HEADING + 12 + round * 2 + 12 }}>{[1, 2, 3, 4, 5].map((i) => <i key={i} style={{ left: 8 + (wide * i) / 5 }}>{((far * i) / 5000).toLocaleString()}k</i>)}</div>
          <p className="line-note trip" style={{ top: steps.height - 20 }}>
            {walked > 0 && <span>About {kmText(kmOf(walked))} km</span>}
            {trip && km > 0 && <><span>{trip.name}: {kmText(km)} of {kmText(trip.km)} km</span><i><i style={{ width: `${Math.min(100, (km / trip.km) * 100)}%` }} /></i></>}
            {habits.blank && <span>Type how many, or pull the coil.</span>}
            {!trip && done.length > 0 && <span>Every long walk, end to end</span>}
          </p>
        </section>
        <div className="coil-grip" data-off={!live || undefined} style={{ left: fx(steps.left) - 8, top: fy(middle - round) - 14, width: steps.width + 8, height: round * 2 + 26 }} onPointerDown={pullSteps} />
        {live && (
          <span
            className="grip across" role="slider" tabIndex={0} data-arrows aria-label="Steps" aria-valuemin={0} aria-valuemax={far} aria-valuenow={walked} aria-valuetext={`${walked.toLocaleString()} steps`}
            style={{ left: fx(tip.x), top: fy(tip.y) }} onPointerDown={pullSteps}
            onKeyDown={(e) => {
              const by = { ArrowRight: 100, ArrowUp: 1000, ArrowLeft: -100, ArrowDown: -1000 }[e.key]
              if (!by) return
              e.preventDefault()
              habits.put('steps', walked + by)
            }}
          />
        )}
        {says && <b className="at-hand" data-side={says.side || undefined} style={{ left: clamp(fx(says.x), 60, free.right - free.left - 30), top: fy(says.y) }}>{says.text}</b>}
      </div>
    </>
  )
}
const agoText = (days: number) => (days === 28 ? '4 weeks ago' : days === 91 ? '3 months ago' : days === 365 ? 'a year ago' : 'at your first weigh-in')
