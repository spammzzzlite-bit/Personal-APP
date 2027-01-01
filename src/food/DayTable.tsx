import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import type { Food, Macro, Meal } from '../data/format'
import { flowAt } from '../day/theme'
import { Empty } from '../desk/kit'
import { aboutTime, latestStart, timeOf } from '../health/workouts'
import { minutesNow } from '../data/dates'
import type { Stage } from '../layout'
import { clamp, reducedMotion, useFrame } from '../motion'
import { Roll } from '../Roll'
import { splitOf } from './energy'
import { Table } from './FoodPanel'
import { eaten, gramsOf, hasGaps, isBlank, isGuess, kcalText, macros, NONE_YET, partText, sumGrams } from './meals'
import { gapsText } from './given'
import { portionText, timesOf } from './portions'
import type { Offer } from './slots'
import { countOf, dayRows, FOOD_BAND, layDay, layList, LIST_HEAD, openRow, sourcesOf, tablePlaces, type Counts, type Laid } from './table'
import { Threads, type End, type Source } from './threads'
import { changed, PORTION, type FoodState, type Lens } from './useFood'

const grams = (n: number, guess: boolean) => `${guess && n > 0 ? '~' : ''}${sumGrams(n)} g`
/** What a meal comes to, in what the page shows. */
export const howMuch = (foods: Food[], lens: Lens) => (isBlank(foods) ? NONE_YET : lens === 'calories' ? kcalText(foods) : grams(gramsOf(foods)[lens], isGuess(foods, lens)))
/** What isn't in the open meal. */
const REST = 'rest'
const TRY = 'try '
/** Before the first meal: two of them as they will run here, in dashes. They have no numbers and are nobody's. */
const SOON = [{ row: 1, foods: [[30, 78, 16]] }, { row: 3, foods: [[38, 60, 24]] }].map(({ row, foods }) => ({ row, count: countOf(foods.map(([protein, carbs, fat]) => ({ name: '', amount: '', protein, carbs, fat, estimated: [], drawing: 'bowl' }) as Food)) }))
export const TRIES = ['2 rotis, dal and a lassi', 'oats, a banana and milk', 'chicken biryani']
export const writeIn = (food: FoodState, t: string) => { food.setWords(t); document.querySelector<HTMLElement>('[data-box]')?.focus({ preventScroll: true }) }
/** The second click of a double click is no second meal. */
const TWICE = 350

/**
 * The day as one table: Breakfast to Dinner, what you had in each, and from every meal its threads to the protein, carbs and fat
 * on the right. What you usually have stands in the rows that are still empty, and one click logs it. An open meal has its foods
 * in the same place, each with its own threads.
 */
export function DayTable({ stage, food, hour, here }: { stage: Stage; food: FoodState; hour: number; here: () => number }) {
  const { draft, shown, asking, near, tryout, lens, today, day, filled, setNear } = food
  const at = useMemo(() => tablePlaces(stage), [stage])
  const steady = !food.hovered || food.hovered === (food.pinned ?? today)
  /** It begins once the page is there. */
  const [begun, setBegun] = useState(false)
  useFrame(() => void (!begun && here() > 0.55 && setBegun(true)))
  /** What is held while something is pulled, so that it doesn't run away under your hand. */
  const [held, setHeld] = useState<{ gap: number; each: number } | null>(null)

  const over = latestStart(day)
  const now = timeOf(minutesNow())
  const seeks = asking === 'new'
  const blank = !food.meals.length && !draft && !seeks
  const rows = useMemo(() => dayRows(shown, food.offers, steady ? openRow(food.meals, day, today, now, food.slot) : null, over, steady), [shown, food.offers, food.meals, food.slot, steady, day, today, now, over])
  const tried = useMemo(() => (tryout && !draft ? countOf(tryout.foods) : null), [tryout, draft])
  const laid = useMemo(() => layDay(stage, rows, [...(tried ? [tried] : []), ...(blank ? SOON.map((s) => s.count) : [])], held), [stage, rows, tried, held, blank])

  const others = useMemo(() => (draft ? shown.filter((m) => m.id !== draft.of?.id) : []), [draft, shown])
  const parts = useMemo(() => (draft ? draft.items.map(eaten) : []), [draft])
  const list = useMemo(() => (draft ? layList(stage, parts, others.length ? others.flatMap((m) => m.foods) : null, seeks, held?.gap) : null), [stage, draft, parts, others, seeks, held])

  const spots = useMemo(() => {
    const out = new Map<string, { offer: Offer; x: number; y: number }>()
    laid.rows.forEach((r, i) => rows[i].offers.slice(0, r.offers).forEach((offer, n) => out.set(`${r.key} ${offer.key}`, { offer, x: n % 2, y: r.offersAt + (n >> 1) * 62 })))
    return out
  }, [laid, rows])
  const sources = useMemo((): Source[] => {
    if (draft && list) return [
      ...draft.items.map((item, i): Source => ({ key: item.key, count: list.lines[i].count, y: isBlank([parts[i]]) ? list.lines[i].y + list.line / 2 : list.lines[i].bundle, gap: list.gap, open: isBlank([parts[i]]) })),
      ...(list.rest ? [{ key: REST, count: list.rest.count, y: list.rest.bundle, gap: list.rest.gap, dim: true }] : []),
    ]
    const all = sourcesOf(laid, shown, (m) => ({ dim: !!tryout, ...(filled.has(m.id) ? { ghost: true } : {}) }))
    if (blank && !tried) return SOON.map(({ row, count }) => { const r = laid.rows[row]; const n = Object.values(count).reduce((a, b) => a + b, 0); return { key: `soon ${row}`, count, gap: 1.8, y: r.y + r.tall / 2 - n * 0.9, ghost: true, still: true } })
    if (!tryout || !tried) return all
    const n = Object.values(tried).reduce((a, b) => a + b, 0)
    const gap = Math.min(laid.gap, 90 / Math.max(1, n))
    const spot = [...spots].find(([key, s]) => s.offer.key === tryout.key && (tryout.slot ? key.startsWith(`${tryout.slot} `) : true))?.[1]
    const row = laid.rows.find((_, i) => rows[i].open) ?? laid.rows[3]
    const middle = spot ? spot.y + 27 : row.offersAt + Math.max(0, row.y + row.tall - row.offersAt) / 2
    return [...all, { key: TRY + tryout.key, count: tried, gap, y: clamp(middle - (n * gap) / 2, at.top + 6, at.bottom - n * gap), ghost: true }]
  }, [draft, list, parts, laid, shown, tryout, tried, filled, blank, spots, rows, at])
  const { tops, talls, ats, wide } = draft && list ? list : laid
  const seeking = draft ? list?.seeking ?? null : null

  const half = (at.x0 - 22 - at.words - 10) / 2
  const { quick } = food
  useEffect(() => {
    const i = rows.findIndex((r) => r.open)
    quick.current = draft || i < 0 ? [] : rows[i].offers.slice(0, laid.rows[i].offers).map((offer) => ({ offer, slot: rows[i].id, n: offer.n }))
    return () => void (quick.current = [])
  }, [quick, rows, laid, draft])

  const keys = sources.map((s) => s.key)
  const lit = near && near !== REST && keys.includes(near) ? near : null
  const [end, setEnd] = useState<End | null>(null)
  const seen = end ?? (lens === 'calories' ? null : lens)
  const click = (key: string | null) => {
    // A click beside what you only look into closes it.
    if (draft) return void (!asking && !changed(draft) && (!key || key === REST) && food.cancel())
    const m = food.meals.find((x) => x.id === key)
    if (m) food.edit(m)
  }
  const logged = useRef(0)
  const log = (offer: Offer, slot: (typeof rows)[number]['id']) => {
    if (performance.now() - logged.current < TWICE) return
    logged.current = performance.now()
    food.logAgain(offer, { date: day, slot, at: offer.time })
  }

  const foods = useMemo(() => (draft ? [...others.flatMap((m) => m.foods), ...parts] : shown.flatMap((m) => m.foods)), [draft, others, parts, shown])
  const own = !lit ? tryout && !draft ? tryout.foods : null : draft ? parts[draft.items.findIndex((i) => i.key === lit)] && [parts[draft.items.findIndex((i) => i.key === lit)]] : shown.find((m) => m.id === lit)?.foods ?? null
  const trying = !lit && !!tryout && !draft

  return (
    <div className="day-table" data-level={draft ? undefined : laid.level} data-held={!!held || undefined} data-trying={trying || undefined} data-lit={!!lit || undefined}>
      <Loom stage={stage} hour={hour} begun={begun} blank={blank} sources={sources} tops={tops} wide={wide} seeking={seeking} lit={lit} seen={seen} onNear={setNear} onClick={click} open={!!lit && !draft} />
      {begun && !draft && rows.map((row, i) => {
        const r = laid.rows[i]
        return (
          <section key={row.id} className="row" aria-label={row.name} data-open={row.open || undefined} data-ahead={row.ahead || undefined}>
            <div className="row-ground" style={{ left: at.left - 14, width: at.right - at.left + 28, height: r.tall, transform: `translateY(${r.y.toFixed(1)}px)` }}><i style={{ width: at.x0 - at.left }} onClick={() => !row.ahead && steady && food.writeFor(row.id)} /></div>
            <button type="button" className="row-name" disabled={row.ahead || !steady} aria-label={`Something else for ${row.name.toLowerCase()}`} {...still} style={{ left: at.left, transform: `translateY(${(r.y + 15).toFixed(1)}px)` }} onClick={() => food.writeFor(row.id)}>
              <b>{row.name}</b>{!row.ahead && steady && laid.level < 2 && <span>something else</span>}
            </button>
            {row.meals.map((m, n) => <MealLine key={m.id} meal={m} place={r.meals[n]} laid={laid} food={food} stage={stage} near={lit === m.id} back={(!!lit && lit !== m.id) || trying} onHold={setHeld} />)}
            {!blank && row.offers.slice(0, r.offers).map((offer) => {
              const spot = spots.get(`${row.id} ${offer.key}`)!
              return (
                <span key={offer.key} className="again-spot" style={{ left: at.words + spot.x * (half + 10), width: half, transform: `translateY(${spot.y.toFixed(1)}px)` }}>
                  <button
                    type="button" className="again" disabled={row.ahead} aria-label={`Log ${offer.name}, ${kcalText(offer.foods)}`} aria-keyshortcuts={row.open && offer.n < 7 ? String(offer.n) : undefined} title={offer.name.length > 52 ? offer.name : undefined} {...still}
                    onPointerEnter={() => !row.ahead && food.setTryout({ ...offer, slot: row.id })} onPointerLeave={() => food.setTryout(null)} onFocus={() => food.setTryout({ ...offer, slot: row.id })} onBlur={() => food.setTryout(null)} onClick={() => log(offer, row.id)}
                  >
                    {row.open && offer.n < 7 && <kbd aria-hidden="true">{offer.n}</kbd>}
                    <span><b>{offer.name}</b><small><i>{portionText(offer.name, offer.foods)}</i><u>{howMuch(offer.foods, lens)}</u></small></span>
                  </button>
                  {!row.ahead && <button type="button" className="again-change" aria-label={`Change ${offer.name} before logging it`} title="Change it first" {...still} onClick={() => food.prepare(offer, offer.time)}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10L2.6 7.6L8.4 1.8L10.2 3.6L4.4 9.4Z" /></svg></button>}
                  {!row.ahead && <button type="button" className="again-change again-hide" aria-label={`Don’t offer ${offer.name} any more`} title="Don’t offer it any more" {...still} onClick={() => food.hide(offer)}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button>}
                </span>
              )
            })}
            {blank && row.open && TRIES.map((t, n) => (
              <span key={t} className="again-spot" style={{ left: at.words + (n % 2) * (half + 10), width: half, transform: `translateY(${r.y + 13 + (n >> 1) * 62}px)` }}><button type="button" className="again" {...still} onClick={() => writeIn(food, t)}><span><b>{t}</b><small>write this</small></span></button></span>
            ))}
          </section>
        )
      })}
      {begun && draft && list && draft.items.length > 0 && (
        <div className="day-list" style={{ left: at.left, top: at.top, width: at.x0 - at.left - 16, '--line': `${list.line}px`, '--head': `${LIST_HEAD}px` } as React.CSSProperties}><Table food={food} /></div>
      )}
      {begun && draft && list && draft.items.map((item, i) => !asking && <Edge key={item.key} stage={stage} x={at.x0} place={list.lines[i]} name={parts[i].name || 'Food'} says={howMuch([parts[i]], lens)} times={item.times} onHold={(on) => setHeld(on ? { gap: list.gap, each: 0 } : null)} onPull={(times) => food.portion(item.key, times)} onDone={() => undefined} onStep={(by) => food.portion(item.key, item.times + by)} onNear={(on) => setNear(on ? item.key : null)} near={lit === item.key} />)}
      {begun && draft && list?.rest && (
        <button type="button" className="rest-line" style={{ left: at.left, width: at.x0 - at.left - 22, top: list.rest.y - 13 }} {...still} onClick={() => click(REST)}><b>{others.length === 1 ? others[0].name : `${others.length} other meals`}</b><span>{howMuch(others.flatMap((m) => m.foods), lens)}</span></button>
      )}
      <Ends foods={foods} own={own} trying={trying} blank={blank} seen={seen} ats={ats} talls={talls} x={at.x1 + 24} food={food} onEnd={setEnd} />
      {blank && begun && !tryout && (
        <div className="day-first" style={{ left: at.x0 + 46, top: (at.top + at.bottom) / 2 - 62 }}>
          <Empty title="Every meal runs to what is in it">One thread for every 10 kcal, to its protein, carbs and fat. Write what you had, as you would say it.</Empty>
        </div>
      )}
    </div>
  )
}

/** A meal in its row: its whole name, how much of it, what it comes to, and where its threads begin. */
function MealLine({ meal, place, laid, food, stage, near, back, onHold }: { meal: Meal; place: Laid['rows'][number]['meals'][number]; laid: Laid; food: FoodState; stage: Stage; near: boolean; back: boolean; onHold: (held: { gap: number; each: number } | null) => void }) {
  const { lens, pulling, filled, setNear } = food
  const at = tablePlaces(stage)
  const real = food.meals.find((m) => m.id === meal.id) ?? meal
  const times = pulling?.id === meal.id ? pulling.times : 1
  const guessed = filled.has(meal.id) && hasGaps(real.foods)
  const blank = isBlank(meal.foods)
  const says = howMuch(meal.foods, lens)
  const live = food.day === (food.pinned ?? food.today)
  return (
    <>
      <div className="meal" data-near={near || undefined} data-back={back || undefined} data-blank={blank || undefined} style={{ left: at.words, width: at.x0 - 20 - at.words, height: place.tall, transform: `translateY(${place.y.toFixed(1)}px)` }} onPointerEnter={() => setNear(meal.id)} onPointerLeave={() => setNear(null)}>
        <button type="button" className="meal-open" aria-label={`${meal.name}, ${says}, ${aboutTime(meal.time, meal.rough)}. Open it`} onFocus={() => setNear(meal.id)} onBlur={() => setNear(null)} onClick={() => food.edit(real)}
          onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); food.remove(real) } }} />
        <div className="meal-words"><b title={meal.name.length > 60 ? meal.name : undefined}>{meal.name}</b>{laid.level < 2 && !blank && <Amount key={real.changed} meal={real} foods={meal.foods} food={food} />}</div>
        <div className="meal-sum"><b>{says}</b>{laid.level < 2 && <span>{guessed ? 'a guess to keep' : times !== 1 ? `${partText(times)} × of it` : aboutTime(meal.time, meal.rough)}</span>}</div>
        {live && <button type="button" className="meal-drop" aria-label={`Take ${meal.name} away`} title="Take it away" {...still} onClick={() => food.remove(real)}><svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button>}
      </div>
      {!blank && live && (
        <Edge
          stage={stage} x={at.x0} place={place} name={meal.name} says={says} times={times} near={near} onNear={(on) => setNear(on ? meal.id : null)} onHold={(on) => onHold(on ? { gap: laid.gap, each: laid.each } : null)}
          onPull={(t) => food.stretch(real, t)} onDone={(t) => food.release(real, t)} onStep={(by) => food.release(real, 1 + by)} onClick={() => food.edit(real)}
        />
      )}
    </>
  )
}

/** How much of a meal, to type over: "1.5", "300 g" where that is known, "3 rotis", "600 kcal". Its threads follow while you type. */
export function Amount({ meal, foods, food }: { meal: Meal; foods: Food[]; food: FoodState }) {
  const [text, setText] = useState<string | null>(null)
  const over = useRef(false)
  const done = (keep: boolean) => {
    if (over.current || text === null) return
    over.current = true
    food.release(meal, keep ? timesOf(text, meal.foods) : null, true)
    setText(null)
  }
  if (text === null) return <button type="button" className="amount" aria-label={`How much of ${meal.name}: ${portionText(meal.name, foods) || 'as it is'}. Click to change it`} title="Change how much" {...still} onClick={() => { over.current = false; setText('') }}>{[portionText(meal.name, foods), gapsText(foods)].filter(Boolean).join(', ') || '1 ×'}</button>
  return (
    <span className="amount-field">
      <input
        autoFocus value={text} maxLength={20} placeholder="1.5 or 300 g" aria-label={`How much of ${meal.name}`} autoComplete="off" spellCheck={false}
        onChange={(e) => { setText(e.target.value); food.stretch(meal, timesOf(e.target.value, meal.foods) ?? 1, true) }}
        onBlur={() => done(true)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== 'Escape') return
          e.preventDefault()
          e.stopPropagation()
          if (e.key === 'Escape' || !text.trim() || timesOf(text, meal.foods)) done(e.key === 'Enter')
        }}
      />
      <small>{!text.trim() || timesOf(text, meal.foods) ? portionText(meal.name, foods) : /g$/i.test(text.trim()) ? 'What it weighs isn’t known. Try 1.5, or 600 kcal.' : 'Like 1.5, half, or 600 kcal.'}</small>
    </span>
  )
}

/** The lower edge of where threads begin. Pull it down for more of it, up for less. */
function Edge({ stage, x, place, name, says, times, near, onNear, onHold, onPull, onDone, onStep, onClick }: { stage: Stage; x: number; place: { bundle: number; thick: number }; name: string; says: string; times: number; near: boolean; onNear: (on: boolean) => void; onHold: (on: boolean) => void; onPull: (times: number) => void; onDone: (times: number | null) => void; onStep: (by: number) => void; onClick?: () => void }) {
  const latest = useRef({ onPull, onDone, onClick, onHold })
  latest.current = { onPull, onDone, onClick, onHold }
  const pull = (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    e.stopPropagation()
    const from = e.clientY
    // Something very small would jump with every pixel.
    const one = Math.max(64, place.thick / times)
    let now = times
    let moved = false
    const move = (ev: PointerEvent) => {
      const dy = (ev.clientY - from) / stage.k
      if (!moved) {
        if (Math.abs(dy) < 4) return
        moved = true
        latest.current.onHold(true)
        document.documentElement.classList.add('stretching')
      }
      now = clamp(times + dy / one, PORTION.least, PORTION.most)
      latest.current.onPull(now)
    }
    const stop = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      document.documentElement.classList.remove('stretching')
      latest.current.onHold(false)
      if (moved) latest.current.onDone(ev.type === 'pointerup' ? now : null)
      else latest.current.onClick?.()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }
  return (
    <span
      className="flow-edge" data-near={near || undefined} role="slider" tabIndex={0} data-arrows aria-label={`How much ${name}`} aria-valuemin={PORTION.least} aria-valuemax={PORTION.most} aria-valuenow={times} aria-valuetext={`${partText(times)} times, ${says}`}
      style={{ left: x - 21, top: 0, height: place.thick + 11, transform: `translateY(${place.bundle.toFixed(1)}px)` }}
      onPointerDown={pull} onPointerEnter={() => onNear(true)} onPointerLeave={() => onNear(false)} onFocus={() => onNear(true)} onBlur={() => onNear(false)}
      onKeyDown={(e) => {
        const by = { ArrowUp: -0.25, ArrowLeft: -0.25, ArrowDown: 0.25, ArrowRight: 0.25 }[e.key]
        if (!by) return
        e.preventDefault()
        onStep(by)
      }}
    ><i /></span>
  )
}

/** The threads themselves, on a canvas between the words and the numbers. Running over them plucks each one you cross. */
function Loom({ stage, hour, begun, blank, sources, tops, wide, seeking, lit, seen, onNear, onClick, open }: { stage: Stage; hour: number; begun: boolean; blank: boolean; sources: Source[]; tops: Counts; wide: number; seeking: { y: number; tall: number } | null; lit: string | null; seen: End | null; onNear: (key: string | null) => void; onClick: (key: string | null) => void; open: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const threads = useRef<Threads | null>(null)
  const { x0, x1, bottom } = useMemo(() => tablePlaces(stage), [stage])
  const box = useMemo(() => ({ left: x0 - 30, top: FOOD_BAND, width: x1 - x0 + 60, height: bottom - FOOD_BAND + 6 }), [x0, x1, bottom])
  useLayoutEffect(() => {
    const drawn = new Threads(canvas.current!, flowAt(hour), reducedMotion())
    threads.current = drawn
    return () => drawn.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useLayoutEffect(() => {
    threads.current!.paint = flowAt(hour)
    threads.current!.wake()
  }, [hour])
  useLayoutEffect(() => threads.current!.resize(box.width, box.height, Math.min(2.5, stage.k * window.devicePixelRatio)), [stage, box])
  useLayoutEffect(() => {
    if (!begun) return
    const up = (y: number) => y - box.top
    threads.current!.set({ x0: 30, x1: 30 + x1 - x0, sources: sources.map((s) => ({ ...s, y: up(s.y) })), tops: { protein: up(tops.protein), carbs: up(tops.carbs), fat: up(tops.fat), other: up(tops.other) }, wide, seeking: seeking && { ...seeking, y: up(seeking.y) } })
  }, [begun, sources, tops, wide, seeking, box, x0, x1])
  useEffect(() => threads.current!.light({ source: lit, end: seen }), [lit, seen, sources])
  const last = useRef<{ x: number; y: number } | null>(null)
  const over = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / stage.k, y: (e.clientY - r.top) / stage.k }
  }
  return (
    <>
      <canvas ref={canvas} className="loom" data-blank={blank || undefined} style={box} aria-hidden="true" />
      <div
        className="loom-touch" style={{ left: x0 - 10, width: x1 - x0 + 16, top: box.top, height: box.height }} data-on={open || undefined}
        onPointerMove={(e) => {
          const p = over(e)
          if (last.current && !e.buttons) threads.current!.run(last.current, p)
          last.current = p
          onNear(threads.current!.at(p.x, p.y)?.source ?? null)
        }}
        onPointerLeave={() => { last.current = null; onNear(null) }}
        onClick={(e) => { const p = over(e); onClick(threads.current!.at(p.x, p.y)?.source ?? null) }}
      />
    </>
  )
}

/** Where the threads end, in large numbers. Each has the page to itself after a click. */
function Ends({ foods, own, trying, blank, seen, ats, talls, x, food, onEnd }: { foods: Food[]; own: Food[] | null; trying: boolean; blank: boolean; seen: End | null; ats: Counts; talls: Counts; x: number; food: FoodState; onEnd: (end: End | null) => void }) {
  const { lens } = food
  const sum = gramsOf(foods)
  const other = Math.round(splitOf(foods).other)
  const part = own && gramsOf(own)
  return (
    <>
      {([...macros, { id: 'other', name: 'Other' }] as { id: End; name: string }[]).map(({ id, name }) => {
        if (id === 'other' && !other) return null
        const macro = id as Macro
        const guess = id !== 'other' && isGuess(own ?? foods, macro)
        const all = id === 'other' ? other : sum[macro]
        const now = id === 'other' ? (own ? Math.round(splitOf(own).other) : all) : part ? part[macro] : all
        const unit = id === 'other' ? 'kcal' : 'g'
        return (
          <button
            key={id} type="button" className="flow-end" data-end={id} data-none={!talls[id] || undefined} data-back={(!!seen && seen !== id) || undefined} aria-pressed={id === 'other' ? undefined : lens === id} disabled={id === 'other'}
            style={{ left: x, transform: `translateY(${ats[id].toFixed(1)}px)` }}
            onPointerDown={(e) => e.preventDefault()} onPointerEnter={() => onEnd(id)} onPointerLeave={() => onEnd(null)} onFocus={() => onEnd(id)} onBlur={() => onEnd(null)}
            onClick={() => food.setLens(lens === id ? 'calories' : macro)}
          >
            <span>{name}</span>
            <b>{blank ? null : own && !now && own.some((f) => macro && f.gaps?.includes(macro)) ? '–' : all || now ? <Roll value={now} text={(n) => `${guess && now > 0 ? '~' : ''}${sumGrams(n)} ${unit}`} /> : foods.some((f) => f.unknown || (macro && f.gaps?.includes(macro))) ? '–' : `0 ${unit}`}</b>
            <span>{own ? (trying ? `on top of ${sumGrams(all)} ${unit}` : `of ${sumGrams(all)} ${unit}`) : ' '}</span>
          </button>
        )
      })}
    </>
  )
}
