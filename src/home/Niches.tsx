import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { gramText, gramsOf, isGuess, mealsOn, readyFrom, shelfFor } from '../food/meals'
import { Dish } from '../food/Dish'
import type { FoodState } from '../food/useFood'
import { cheer } from '../health/party'
import { timeOf } from '../health/workouts'
import { walkFor } from '../steps/path'
import { readSteps, type StepsState } from '../steps/useSteps'
import { amountText, Pill } from '../supplements/kinds'
import type { SupplementState } from '../supplements/useSupplements'
import { PieceArt } from '../wall/PieceArt'
import { boxOf } from '../wall/pieces'
import type { WallState } from '../wall/useWall'
import { Balloon } from '../weight/Balloon'
import { valueIn, weightText } from '../weight/trend'
import { readWeight, type WeightState } from '../weight/useWeight'
import { nicheBox, type Doors, type NicheId } from './doors'

const nowTime = () => {
  const d = new Date()
  return timeOf(d.getHours() * 60 + d.getMinutes())
}

interface Props {
  doors: Doors
  /** The places in use, from the top. */
  shown: NicheId[]
  food: FoodState
  weight: WeightState
  steps: StepsState
  supplements: SupplementState
  wall: WallState
  go: (place: NicheId) => void
  /** Something was logged from here, so its words and its undo belong here too. */
  onLog: (place: NicheId) => void
}

/** What you use of Health besides the gym, each in its own niche in the wall. */
export function Niches({ doors, shown, food, weight, steps, supplements, wall, go, onLog }: Props) {
  const of = (id: NicheId, shell: Shell) => {
    if (id === 'weight') return <WeightNiche key={id} {...shell} weight={weight} onLog={onLog} />
    if (id === 'food') return <FoodNiche key={id} {...shell} food={food} onLog={onLog} />
    if (id === 'steps') return <StepsNiche key={id} {...shell} steps={steps} onLog={onLog} />
    if (id === 'supplements') return <SupplementsNiche key={id} {...shell} supplements={supplements} onLog={onLog} />
    return <WallNiche key={id} {...shell} wall={wall} />
  }
  return shown.map((id, i) => of(id, { id, box: nicheBox(doors, i), go }))
}

interface Shell {
  id: NicheId
  box: ReturnType<typeof nicheBox>
  go: Props['go']
}
/** The niche itself. Pointed at, it opens to the side by `out`, for what you can do without going in. */
function Niche({ id, box, go, out, asking, children }: Shell & { out: number; asking?: boolean; children: ReactNode }) {
  return (
    <div
      className="niche" data-niche={id} data-asking={asking || undefined}
      style={{ left: box.x, top: box.y, height: box.h, '--closed': `${box.w}px`, '--out': `${out}px`, '--k': box.h / 85 } as CSSProperties}
      onClick={(e) => { if (!(e.target as Element).closest('.niche-tools button, .niche-tools input')) go(id) }}
    >
      {children}
    </div>
  )
}

/** The front of a niche: what it is, drawn, and today's number. A click goes in. */
const Face = ({ name, value, children }: { name: string; value: string; children: ReactNode }) => (
  <button type="button" className="niche-face" aria-label={`${name}: ${value}`}>
    <svg viewBox="-46 -30 92 60" aria-hidden="true">{children}</svg>
    <span>{value}</span>
  </button>
)
/** A puff over the niche something was logged from. */
const puff = (el: Element | null, colors?: string[]) => {
  const stage = document.querySelector('.stage')
  if (!el || !stage) return
  const k = stage.getBoundingClientRect().width / (stage as HTMLElement).offsetWidth
  const box = el.getBoundingClientRect()
  cheer({ x: (box.left + box.width / 2) / k, y: (box.top + box.height / 2) / k, size: 'puff', colors })
}

function NumberLine({ label, unit, hint, read, log }: { label: string; unit?: string; hint: string; read: (text: string) => number | null; log: (value: number) => void }) {
  const [text, setText] = useState('')
  const value = read(text)
  const form = useRef<HTMLFormElement>(null)
  return (
    <form
      ref={form} className="niche-line"
      onSubmit={(e) => {
        e.preventDefault()
        if (value === null) return
        log(value)
        setText('')
        ;(document.activeElement as HTMLElement | null)?.blur()
        puff(form.current!.closest('.niche'))
      }}
    >
      <input value={text} inputMode="decimal" autoComplete="off" aria-label={label} placeholder={hint} onChange={(e) => setText(e.target.value)} />
      {unit && <i>{unit}</i>}
      {text && <button type="submit" className="quiet" disabled={value === null}>Log</button>}
    </form>
  )
}

function WeightNiche({ weight, onLog, ...shell }: Shell & { weight: WeightState; onLog: Props['onLog'] }) {
  const { last, unit, asking, today } = weight
  const shown = weightText(valueIn(last!, unit))
  return (
    <Niche {...shell} out={asking ? 262 : 186} asking={!!asking}>
      <Face name="Weight" value={`${shown} ${unit}`}><g transform="translate(0 -7) scale(0.16)"><Balloon line={13} /></g></Face>
      <div className="niche-tools">
        <b>Weigh in{asking ? '?' : ''}</b>
        <div className="niche-row">
          <NumberLine
            label={`Weight in ${unit}`} unit={unit} hint={shown} read={(text) => readWeight(text, unit)}
            log={(value) => { weight.put(value, today, nowTime(), null); onLog('weight') }}
          />
          {asking && <button type="button" className="quiet later" onClick={weight.later}>Not today</button>}
        </div>
      </div>
    </Niche>
  )
}

function StepsNiche({ steps, onLog, ...shell }: Shell & { steps: StepsState; onLog: Props['onLog'] }) {
  const { items, today, todayTarget, goal } = steps
  const count = items.find((s) => s.date === today)?.count ?? 0
  const share = Math.min(1, walkFor(count, todayTarget?.value ?? goal))
  const path = 'M-15 21C-2 19 15 17 9 9S-10 3 -5 -5S4 -10 0 -17'
  return (
    <Niche {...shell} out={186}>
      <Face name="Steps" value={count ? `${count.toLocaleString()} steps` : 'Steps'}>
        <path className="niche-hill" d="M-42 24L-6 -17Q0 -24 6 -17L42 24Z" />
        <path className="niche-path" d={path} />
        <path className="niche-path walked" d={path} pathLength={1} style={{ strokeDasharray: `${share} 2`, opacity: share > 0.01 ? 1 : 0 }} />
        {todayTarget && <path className="niche-flag" data-up={share >= 1 || undefined} d="M0 -18V-31L13 -26L0 -21" />}
      </Face>
      <div className="niche-tools">
        <b>Steps so far</b>
        <NumberLine
          label="Steps today so far" hint={count ? '+500' : '6,000'} read={(text) => readSteps(text, count)}
          log={(value) => { steps.put(value, today, nowTime(), null); onLog('steps') }}
        />
      </div>
    </Niche>
  )
}

function FoodNiche({ food, onLog, ...shell }: Shell & { food: FoodState; onLog: Props['onLog'] }) {
  const { meals, usuals, today } = food
  const eaten = useMemo(() => mealsOn(meals, today).flatMap((m) => m.foods), [meals, today])
  const now = new Date()
  const half = Math.floor((now.getHours() * 60 + now.getMinutes()) / 30) * 30
  const shelf = useMemo(() => shelfFor(usuals, meals, half, today).slice(0, 3), [usuals, half, today])
  const grams = gramsOf(eaten)
  return (
    <Niche {...shell} out={shelf.length ? shelf.length * 88 + 10 : 190}>
      <Face name="Food" value={eaten.length ? `${isGuess(eaten, 'protein') ? '~' : ''}${gramText(grams.protein)} g protein` : 'Food'}>
        <g transform="translate(0 -1)"><Dish foods={eaten} r={25} plate /></g>
      </Face>
      <div className="niche-tools">
        {shelf.length ? (
          <div className="niche-row">
            {shelf.map((u) => (
              <button key={u.id} type="button" className="niche-meal" aria-label={`Log ${u.name}`} onClick={(e) => { food.logAgain(readyFrom(u), { x: 0, y: 0 }, { date: today, time: nowTime() }); puff(e.currentTarget, ['c0', 'paper', 'food-gold']); onLog('food') }}>
                <svg viewBox="-21 -21 42 42" aria-hidden="true"><Dish foods={u.foods} r={20} /></svg><span>{u.name}</span>
              </button>
            ))}
          </div>
        ) : <b className="niche-words">{eaten.length ? `${gramText(grams.carbs)} g carbs, ${gramText(grams.fat)} g fat` : 'Click to log a meal'}</b>}
      </div>
    </Niche>
  )
}

function SupplementsNiche({ supplements, onLog, ...shell }: Shell & { supplements: SupplementState; onLog: Props['onLog'] }) {
  const { list, doses, today, burst } = supplements
  const [near, setNear] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const taken = useMemo(() => {
    const out = new Map<string, number>()
    for (const d of doses) if (d.date === today) out.set(d.supplement, (out.get(d.supplement) ?? 0) + 1)
    return out
  }, [doses, today])
  const had = list.filter((s) => taken.has(s.id)).length
  const seen = useRef(burst?.key)
  useEffect(() => {
    if (!burst || burst.key === seen.current) return
    seen.current = burst.key
    const s = list.find((x) => x.id === burst.id)
    if (s) puff(root.current?.querySelector(`[data-dose="${s.id}"]`) ?? null, burst.big ? undefined : ['c0', 'paper', `food-${s.tint}`])
  }, [burst, list])
  const size = Math.min(48, 430 / list.length)
  const shown = list.find((s) => s.id === near)
  // What is still to take is in front.
  const front = [...list].sort((a, b) => Number(taken.has(a.id)) - Number(taken.has(b.id))).slice(0, 3)
  return (
    <Niche {...shell} out={Math.max(150, list.length * (size + 6) + 14)}>
      <Face name="Supplements" value={had ? `${had} of ${list.length}` : 'Supplements'}>
        {front.map((s, i) => <g key={s.id} transform={`translate(${(i - (front.length - 1) / 2) * 27} ${i % 2 ? -5 : 2}) scale(0.4)`} opacity={taken.has(s.id) ? 0.35 : 1}><Pill drawing={s.drawing} tint={s.tint} line={7} /></g>)}
      </Face>
      <div ref={root} className="niche-tools">
        <div className="niche-row">
          {list.map((s) => {
            const n = taken.get(s.id) ?? 0
            return (
              <button
                key={s.id} type="button" className="dose" data-dose={s.id} data-taken={n > 0 || undefined} style={{ width: size, height: size }}
                aria-label={`Log ${s.name}${n ? `, taken ${n > 1 ? `${n} times ` : ''}today` : ''}`}
                onPointerEnter={() => setNear(s.id)} onPointerLeave={() => setNear(null)} onFocus={() => setNear(s.id)} onBlur={() => setNear(null)}
                onClick={() => { supplements.take(s, today); onLog('supplements') }}
              >
                <i /><svg viewBox="-60 -60 120 120" aria-hidden="true"><Pill drawing={s.drawing} tint={s.tint} line={7} /></svg>
                {n > 1 && <em>×{n}</em>}
              </button>
            )
          })}
        </div>
        <span className="niche-under">{shown ? [shown.name, amountText(shown)].filter(Boolean).join(', ') : 'Tap what you took'}</span>
      </div>
    </Niche>
  )
}

function WallNiche({ wall, ...shell }: Shell & { wall: WallState }) {
  const { lit, notes } = wall
  const note = notes[0]
  const fit = (w: number, h: number) => {
    if (!lit) return 1
    const one = boxOf({ ...lit, size: 1 })
    return Math.min(w / one.w, h / one.h)
  }
  return (
    <Niche {...shell} out={note ? 216 : 170}>
      <button type="button" className="niche-face" aria-label="Your wall">
        {lit ? <span className="niche-piece"><PieceArt piece={{ ...lit, size: fit(76, 44) }} /></span> : (
          <svg viewBox="-46 -30 92 60" aria-hidden="true"><path className="niche-star" d="M0 -25L7 -8L25 -7L11 4L16 22L0 12L-16 22L-11 4L-25 -7L-7 -8Z" /></svg>
        )}
        <span>Your wall</span>
      </button>
      <div className="niche-tools">
        <b className="niche-words">{note ? note.text : lit?.text || 'Today’s picture'}</b>
      </div>
    </Niche>
  )
}
