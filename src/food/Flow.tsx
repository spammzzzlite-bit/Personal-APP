import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Macro, Meal } from '../data/format'
import { flowAt } from '../day/theme'
import { aboutTime } from '../health/workouts'
import type { Stage } from '../layout'
import { clamp, reducedMotion, useFrame } from '../motion'
import { Empty } from '../desk/kit'
import { Roll } from '../Roll'
import { amountBeside, eaten, gramsOf, sumGrams, isBlank, isGuess, isOpen, kcalText, NONE_YET, macros, partText } from './meals'
import { flowPlaces, layFlow, type Group } from './bundles'
import { splitOf } from './energy'
import { Threads, type End } from './threads'
import { changed, PORTION, type FoodState } from './useFood'

/** What the threads that aren't in the open meal belong to. */
const REST = 'rest'
const grams = (n: number, guess: boolean) => `${guess && n > 0 ? '~' : ''}${sumGrams(n)} g`

interface Line {
  key: string
  name: string
  note: string
  meal?: Meal
  /** It has no numbers yet. */
  open?: boolean
  /** Can be pulled, and how much of it there is now. */
  times?: number
}

/** Before the first meal: two of them as they will run here, in dashes. They have no numbers and are nobody's. */
const SOON: Group[] = [['Lunch', 30, 78, 16], ['Dinner', 38, 60, 24]].map(([name, protein, carbs, fat]) => ({ key: `soon ${name}`, ghost: true, still: true, foods: [{ name: '', amount: '', protein, carbs, fat, estimated: [], drawing: 'bowl' } as Group['foods'][number]] }))
const TRIES = ['2 rotis, dal and a lassi', 'oats, a banana and milk', 'chicken biryani']
/** The day as threads: every meal, or every food of the one that is open, runs to its protein, carbs and fat. */
export function Flow({ stage, food, hour, here }: { stage: Stage; food: FoodState; hour: number; here: () => number }) {
  const { draft, shown, asking, near, tryout, lens, pulling, today, filled } = food
  const box = useMemo(() => flowPlaces(stage), [stage])
  const canvas = useRef<HTMLCanvasElement>(null)
  const threads = useRef<Threads | null>(null)
  /** It begins once the page is there. */
  const [begun, setBegun] = useState(false)
  useFrame(() => void (!begun && here() > 0.55 && setBegun(true)))

  /** What is held while something is pulled, so that it doesn't run away under your hand. */
  const [held, setHeld] = useState<{ gap: number; start: number } | null>(null)
  const { groups, lines } = useMemo(() => {
    const groups: Group[] = []
    const lines: Line[] = []
    const note = (foods: Group['foods'], more = '') =>
      isBlank(foods) ? `${NONE_YET}${more}` : lens === 'calories' ? `${kcalText(foods)}${more}` : `${grams(gramsOf(foods)[lens], isGuess(foods, lens))} ${lens}`
    if (draft) {
      const others = shown.filter((m) => m.id !== draft.of?.id)
      if (others.length) {
        const foods = others.flatMap((m) => m.foods)
        groups.push({ key: REST, foods, dim: true })
        lines.push({ key: REST, name: others.length === 1 ? others[0].name : `${others.length} other meals`, note: note(foods) })
      }
      for (const item of draft.items) {
        const f = eaten(item)
        groups.push({ key: item.key, foods: [f] })
        lines.push({ key: item.key, name: f.name || 'Food', note: [amountBeside(f.amount), note([f])].filter(Boolean).join(', '), times: item.times })
      }
      return { groups, lines }
    }
    const all = shown.map((m) => ({ time: m.time, m }))
    for (const { m } of all) {
      const pulled = pulling?.id === m.id ? pulling.times : 1
      groups.push({ key: m.id, foods: m.foods, dim: !!tryout, ...(filled.has(m.id) ? { ghost: true } : {}) })
      lines.push({ key: m.id, name: m.name, open: isBlank(m.foods), note: filled.has(m.id) && isOpen(food.meals.find((x) => x.id === m.id)!.foods) ? `${note(m.foods)}, a guess to keep` : pulled === 1 ? note(m.foods, `, ${aboutTime(m.time, m.rough)}`) : `${partText(pulled)} × of it, ${note(m.foods)}`, meal: m, ...(isBlank(m.foods) ? {} : { times: pulled }) })
    }
    if (tryout) {
      const at = all.filter((x) => x.time <= tryout.time).length
      groups.splice(at, 0, { key: `try ${tryout.key}`, foods: tryout.foods, ghost: true })
      lines.splice(at, 0, { key: `try ${tryout.key}`, name: tryout.name, note: note(tryout.foods) })
    }
    return { groups, lines }
  }, [draft, shown, tryout, lens, pulling, filled, food.meals])
  const seeks = asking === 'new'
  const blank = !food.meals.length && !draft && !tryout && !seeks
  const layout = useMemo(() => layFlow(stage, blank ? SOON : groups, seeks, held, blank ? 170 : 0), [stage, groups, seeks, held, blank])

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
  useLayoutEffect(() => {
    const { k } = stage
    threads.current!.resize(box.width, box.height, Math.min(2.5, k * window.devicePixelRatio))
  }, [stage, box])
  useLayoutEffect(() => {
    if (!begun) return
    threads.current!.set({ x0: box.x0, x1: box.x1, sources: layout.sources, tops: layout.tops, gap: layout.gap, seeking: layout.seeking })
  }, [begun, layout, box])
  const [end, setEnd] = useState<End | null>(null)
  const lit = near && near !== REST && lines.some((l) => l.key === near) ? near : null
  const seen = end ?? (lens === 'calories' ? null : lens)
  useEffect(() => threads.current!.light({ source: lit, end: seen }), [lit, seen, layout])

  const { setNear } = food
  const at = useRef<{ x: number; y: number } | null>(null)
  const over = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / stage.k, y: (e.clientY - r.top) / stage.k }
  }
  const click = (key: string | null) => {
    if (draft) {
      // A click beside what you only look into closes it.
      if (!asking && !changed(draft) && (!key || key === REST)) food.cancel()
      return
    }
    const line = lines.find((l) => l.key === key)
    if (line?.meal) food.edit(line.meal)
  }

  const dragged = useRef(false)
  /** Pulls the lower edge of a bundle: down for more of it, up for less. */
  const pull = (line: Line) => (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    e.stopPropagation()
    const row = layout.rows.find((r) => r.key === line.key)!
    const from = { y: e.clientY, times: line.times! }
    // Something very small would jump with every pixel.
    const one = Math.max(64, row.tall / from.times)
    let times = from.times
    dragged.current = false
    const move = (ev: PointerEvent) => {
      const dy = (ev.clientY - from.y) / stage.k
      if (!dragged.current) {
        if (Math.abs(dy) < 4) return
        dragged.current = true
        setHeld({ gap: layout.gap, start: layout.start })
        document.documentElement.classList.add('stretching')
      }
      times = clamp(from.times + dy / one, PORTION.least, PORTION.most)
      if (line.meal) latest.current.stretch(line.meal, times)
      else latest.current.portion(line.key, times)
    }
    const stop = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      document.documentElement.classList.remove('stretching')
      setHeld(null)
      if (dragged.current && line.meal) latest.current.release(original.current!, ev.type === 'pointerup' ? times : null)
      else if (!dragged.current) click(line.key)
    }
    original.current = line.meal ? food.meals.find((m) => m.id === line.key)! : null
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }
  const original = useRef<Meal | null>(null)
  const latest = useRef(food)
  latest.current = food

  const foods = useMemo(() => (draft ? [...shown.filter((m) => m.id !== draft.of?.id).flatMap((m) => m.foods), ...draft.items.map(eaten)] : shown.flatMap((m) => m.foods)), [draft, shown])
  const sum = gramsOf(foods)
  const other = Math.round(splitOf(foods).other)
  const own = lit ? groups.find((g) => g.key === lit)!.foods : tryout ? tryout.foods : null
  const part = own && gramsOf(own)
  const empty = !foods.length && !tryout

  return (
    <div className="flow" data-empty={empty || undefined} data-blank={blank || undefined} style={{ left: box.left, width: box.width, height: box.height }}>
      <canvas ref={canvas} style={{ width: box.width, height: box.height }} aria-hidden="true" />
      <div
        className="flow-touch" style={{ left: box.x0 - 20, width: box.x1 - box.x0 + 30, top: box.top - 10, height: box.bottom - box.top + 20 }}
        onPointerMove={(e) => {
          const p = over(e)
          if (at.current && !e.buttons) threads.current!.run(at.current, p)
          at.current = p
          setNear(threads.current!.at(p.x, p.y)?.source ?? null)
        }}
        onPointerLeave={() => { at.current = null; setNear(null) }}
        data-on={(lit && !draft) || undefined}
        onClick={(e) => { const p = over(e); click(threads.current!.at(p.x, p.y)?.source ?? null) }}
      />
      {begun && lines.map((line) => {
        const row = layout.rows.find((r) => r.key === line.key)!
        const ghost = line.key.startsWith('try ')
        return (
          <div key={line.key} className="flow-line" data-near={lit === line.key || undefined} data-back={(!!lit && lit !== line.key) || (!lit && line.key === REST) || (!lit && !!tryout && !ghost) || undefined} data-ghost={ghost || undefined} data-open={line.open || undefined} data-held={!!held || undefined} style={{ transform: `translateY(${row.at.toFixed(1)}px)` }}>
            <button
              type="button" className="flow-name" style={{ width: box.x0 - 22 }} tabIndex={ghost ? -1 : undefined} aria-label={`${line.name}, ${line.note}`}
              onPointerDown={(e) => e.preventDefault()} onPointerEnter={() => setNear(line.key)} onPointerLeave={() => setNear(null)} onFocus={() => setNear(line.key)} onBlur={() => setNear(null)}
              onClick={() => click(line.key)}
            >
              <b>{line.name}</b><span>{line.note}</span>
            </button>
            {line.times !== undefined && !asking && (
              <span
                className="flow-edge" role="slider" tabIndex={0} data-arrows aria-label={`How much ${line.name}`} aria-valuemin={PORTION.least} aria-valuemax={PORTION.most} aria-valuenow={line.times} aria-valuetext={`${partText(line.times)} times, ${line.note}`}
                style={{ left: box.x0 - 21, top: row.y - row.at, height: row.tall + 11 }}
                onPointerDown={pull(line)} onPointerEnter={() => setNear(line.key)} onPointerLeave={() => setNear(null)} onFocus={() => setNear(line.key)} onBlur={() => setNear(null)}
                onKeyDown={(e) => {
                  const by = { ArrowUp: -0.25, ArrowLeft: -0.25, ArrowDown: 0.25, ArrowRight: 0.25 }[e.key]
                  if (!by) return
                  e.preventDefault()
                  if (line.meal) food.release(line.meal, 1 + by)
                  else food.portion(line.key, line.times! + by)
                }}
              ><i /></span>
            )}
          </div>
        )
      })}
      {([...macros, { id: 'other', name: 'Other' }] as { id: End; name: string }[]).map(({ id, name }) => {
        if (id === 'other' && !other) return null
        const macro = id as Macro
        const guess = id !== 'other' && isGuess(own ?? foods, macro)
        const all = id === 'other' ? other : sum[macro]
        const now = id === 'other' ? (own ? Math.round(splitOf(own).other) : all) : part ? part[macro] : all
        const unit = id === 'other' ? 'kcal' : 'g'
        return (
          <button
            key={id} type="button" className="flow-end" data-end={id} data-back={(!!seen && seen !== id) || undefined} aria-pressed={id === 'other' ? undefined : lens === id} disabled={id === 'other'}
            style={{ left: box.x1 + 22, transform: `translateY(${layout.ats[id].toFixed(1)}px)` }}
            onPointerDown={(e) => e.preventDefault()} onPointerEnter={() => setEnd(id)} onPointerLeave={() => setEnd(null)} onFocus={() => setEnd(id)} onBlur={() => setEnd(null)}
            onClick={() => food.setLens(lens === id ? 'calories' : macro)}
          >
            <span>{name}</span>
            <b>{blank ? null : all || now ? <Roll value={now} text={(n) => `${guess && now > 0 ? '~' : ''}${sumGrams(n)} ${unit}`} /> : foods.some((f) => f.unknown) ? '–' : `0 ${unit}`}</b>
            <span>{own ? (tryout && !lit ? `on top of ${sumGrams(all)} ${unit}` : `of ${sumGrams(all)} ${unit}`) : ' '}</span>
          </button>
        )
      })}
      {blank && begun && layout.rows.map((r) => <span key={r.key} className="flow-soon" style={{ width: box.x0 - 22, top: r.at - 11 }}>{r.key.slice(5)}</span>)}
      {blank && begun && (
        <div className="flow-first" style={{ left: box.x0 - 16, top: box.bottom - 142 }}>
          <Empty title="Every meal runs to what is in it" tries={TRIES} onTry={(t) => { food.setWords(t); document.querySelector<HTMLElement>('[data-box]')?.focus({ preventScroll: true }) }}>
            One thread for every 10 kcal, to its protein, carbs and fat. Write what you had, as you would say it.
          </Empty>
        </div>
      )}
      {empty && !blank && !seeks && begun && <p className="flow-empty" style={{ left: box.x0 - 60, width: box.x1 - box.x0 + 60, top: (box.top + box.bottom) / 2 - 30 }}>{food.day === today ? 'What you eat runs from here to its protein, carbs and fat.' : 'Nothing logged.'}</p>}
    </div>
  )
}
