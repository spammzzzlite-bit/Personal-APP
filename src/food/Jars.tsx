import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import type { Stage } from '../layout'
import { Beads, type Load } from './beads'
import { eaten, gramsOf, gramText, guessText, isGuess, macros, mealsOn } from './meals'
import { foodPlaces } from './places'
import type { FoodState } from './useFood'

/** The day in three jars. One bead is one gram; hollow ones are a meal you haven't logged. */
export function Jars({ stage, food }: { stage: Stage; food: FoodState }) {
  const { draft, meals, day, tryout, burst, near } = food
  const { jars } = useMemo(() => foodPlaces(stage), [stage])
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion() ?? false
  const [beads] = useState(() => ({ now: new Beads(jars) }))
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const frame = useRef(0)
  const colors = useRef<string[] | null>(null)
  const nearNow = useRef(near)
  nearNow.current = near

  const editing = draft?.of?.id
  const shown = useMemo(() => (draft?.kind === 'usual' ? [] : mealsOn(meals, day).filter((m) => m.id !== editing)), [meals, day, editing, draft?.kind])
  const trying = useMemo(() => (draft ? draft.items.map(eaten) : tryout?.foods ?? null), [draft, tryout])
  const loads = useMemo<Load[]>(
    () => [
      ...shown.map((m) => ({ key: m.id, grams: gramsOf(m.foods), hollow: false })),
      ...(trying ? [{ key: 'try', grams: gramsOf(trying), hollow: true }] : []),
    ],
    [shown, trying],
  )

  const wake = useCallback(() => {
    if (frame.current) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.026, (now - last) / 1000)
      last = now
      const pen = canvas.current?.getContext('2d')
      if (!pen) return void (frame.current = 0)
      const awake = beads.now.step(dt, pointer.current)
      if (!colors.current) {
        const css = getComputedStyle(document.documentElement)
        colors.current = macros.map((m) => css.getPropertyValue(`--${m.id}`))
      }
      pen.clearRect(0, 0, stage.w, stage.h)
      beads.now.draw(pen, colors.current, nearNow.current)
      frame.current = awake ? requestAnimationFrame(tick) : 0
    }
    frame.current = requestAnimationFrame(tick)
  }, [beads, stage])

  const poured = useRef(burst?.key)
  const began = useRef<Stage | null>(null)
  useEffect(() => {
    const fresh = began.current !== stage
    // When you come in the day pours into its jars. A new window size means new jars, simply full.
    const resized = fresh && began.current !== null
    if (fresh) {
      began.current = stage
      beads.now = new Beads(jars)
      const el = canvas.current!
      const sharp = stage.k * window.devicePixelRatio
      el.width = stage.w * sharp
      el.height = stage.h * sharp
      el.getContext('2d')!.scale(sharp, sharp)
    }
    const pour = !fresh && burst && burst.key !== poured.current && loads.some((l) => l.key === burst.meal.id) ? burst : null
    if (pour) poured.current = pour.key
    beads.now.load(loads, { still: resized || reduced, pour: pour?.meal.id, from: pour?.from })
    wake()
    return () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
  }, [loads, stage, jars, burst, reduced, beads, wake])
  useEffect(wake, [near, wake])
  // The light changes through the day.
  useEffect(() => {
    const watch = new MutationObserver(() => {
      colors.current = null
      wake()
    })
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
    return () => watch.disconnect()
  }, [wake])

  const inJar = (e: React.PointerEvent) => ({ x: e.clientX / stage.k, y: e.clientY / stage.k })
  const pointed = shown.find((m) => m.id === near)
  return (
    <>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        {jars.map((j) => <path key={j.x} className="jar-back" d={glass(j)} />)}
      </svg>
      <canvas ref={canvas} className="sparks" style={{ width: stage.w, height: stage.h }} aria-hidden="true" />
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        {jars.map((j) => (
          <g key={j.x}>
            <path className="jar-front" d={open(j)} />
            <path className="jar-shine" d={`M${j.x + 15} ${j.top + 34}V${j.top + 92}`} />
            <path
              className="jar-touch" d={glass(j)}
              onPointerMove={(e) => {
                pointer.current = inJar(e)
                const key = beads.now.at(pointer.current.x, pointer.current.y)
                if (!draft && key !== near && key !== 'try') food.setNear(key)
                wake()
              }}
              onPointerLeave={() => {
                pointer.current = null
                if (!draft) food.setNear(null)
                wake()
              }}
              onClick={() => !draft && near && food.pick(near)}
            />
          </g>
        ))}
      </svg>
      {macros.map(({ id, name }, i) => {
        const foods = shown.flatMap((m) => m.foods)
        const sure = draft?.kind === 'usual' ? trying! : foods
        const plus = draft?.kind !== 'usual' && trying ? gramsOf(trying)[id] : 0
        const counted = pointed?.foods ?? sure
        return (
          <div key={id} className="jar-sum" style={{ left: jars[i].x - 16, width: jars[i].w + 32, top: jars[i].top - 72, '--bead': `var(--${id})` } as React.CSSProperties}>
            <b><Count value={gramsOf(counted)[id]} guess={isGuess(counted, id)} /> g</b>
            <span>
              <i />{name}
              {pointed ? <> of {guessText(gramsOf(sure)[id], isGuess(sure, id))}</> : plus > 0 && <em>+{gramText(plus)}</em>}
            </span>
          </div>
        )
      })}
    </>
  )
}

/** Open at the top, with a rim on either side. */
const open = ({ x, w, top, bottom }: { x: number; w: number; top: number; bottom: number }) =>
  `M${x - 9} ${top}H${x}V${bottom - 18}Q${x} ${bottom} ${x + 18} ${bottom}H${x + w - 18}Q${x + w} ${bottom} ${x + w} ${bottom - 18}V${top}H${x + w + 9}`
const glass = ({ x, w, top, bottom }: { x: number; w: number; top: number; bottom: number }) =>
  `M${x} ${top}H${x + w}V${bottom - 18}Q${x + w} ${bottom} ${x + w - 18} ${bottom}H${x + 18}Q${x} ${bottom} ${x} ${bottom - 18}Z`

/** A number that runs to its new value. */
function Count({ value, guess }: { value: number; guess: boolean }) {
  const el = useRef<HTMLSpanElement>(null)
  const at = useRef(value)
  const reduced = useReducedMotion()
  const sign = guess && value > 0 ? '~' : ''
  useEffect(() => {
    const show = (v: number, done = false) => {
      at.current = v
      if (el.current) el.current.textContent = sign + (done ? gramText(value) : String(Math.round(v)))
    }
    if (reduced || at.current === value) return show(value, true)
    const run = animate(at.current, value, { duration: 0.4, ease: 'easeOut', onUpdate: (v) => show(v), onComplete: () => show(value, true) })
    return () => run.stop()
  }, [value, sign, reduced])
  return <span ref={el}>{sign + gramText(value)}</span>
}
