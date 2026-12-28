import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { sumGrams, gramsOf, kcalText, mealsOn, readyFrom, shelfFor } from '../food/meals'
import { Dish } from '../food/Dish'
import type { FoodState } from '../food/useFood'
import { cheer } from '../health/party'
import { minutesNow } from '../data/dates'
import { mlText, type Habits } from '../daily/useHabits'
import { readSteps } from '../steps/walks'
import { PieceArt } from '../wall/PieceArt'
import { boxOf, lettering } from '../wall/pieces'
import type { WallState } from '../wall/useWall'
import { readWeight, valueIn, weightText } from '../weight/trend'
import { addDays } from '../data/dates'
import { nicheBox, nicheIds, SIDE, type Doors, type NicheId } from './doors'

interface Props {
  doors: Doors
  /** The places in use, from the top. */
  shown: NicheId[]
  food: FoodState
  habits: Habits
  wall: WallState
  go: (place: NicheId) => void
  /** Something was logged from here, so its words and its undo belong here too. */
  onLog: (place: NicheId) => void
}

/** What you use of Health besides the gym: a cabinet in the wall with a shelf for each. */
export function Niches({ doors, shown, food, habits, wall, go, onLog }: Props) {
  const of = (id: NicheId, shell: Shell) => {
    if (id === 'weight') return <WeightNiche key={id} {...shell} habits={habits} onLog={onLog} />
    if (id === 'food') return <FoodNiche key={id} {...shell} food={food} onLog={onLog} />
    if (id === 'daily') return <DailyNiche key={id} {...shell} habits={habits} onLog={onLog} />
    return <WallNiche key={id} {...shell} wall={wall} />
  }
  const { x, w, pitch, floor } = doors.cabinet
  const tall = pitch * nicheIds.length
  return (
    <div className="cabinet" style={{ '--round': `${(w - SIDE - 3) / 2}px` } as CSSProperties}>
      <i style={{ left: x, top: floor - tall - 6, width: w, height: tall + 6 }} />
      <s style={{ left: x + SIDE, top: floor - tall, width: w - SIDE - 3, height: tall }} />
      {shown.map((id, i) => of(id, { id, box: nicheBox(doors, i), go }))}
    </div>
  )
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
      style={{ left: box.x, top: box.y, height: box.h, '--closed': `${box.w}px`, '--out': `${out}px`, '--k': Math.min(1.25, box.h / 92) } as CSSProperties}
      onClick={(e) => { if (!(e.target as Element).closest('.niche-tools button, .niche-tools input')) go(id) }}
    >
      {children}
    </div>
  )
}

/** The front of a niche: what it is, drawn, and today's number. A click goes in. */
const Face = ({ name, value, more, children }: { name: string; value: string; more?: string; children: ReactNode }) => (
  <button type="button" className="niche-face" aria-label={`${name}: ${more || value}`}>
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

function WeightNiche({ habits, onLog, ...shell }: Shell & { habits: Habits; onLog: Props['onLog'] }) {
  const { last, unit, missingWeight: asking, today } = habits
  // The line of the last four weeks, as in Daily.
  const line = Array.from({ length: 10 }, (_, i) => habits.trendOn(addDays(today, (i - 9) * 3)))
  const seen = line.filter((v): v is number => v !== null)
  const [low, high] = [Math.min(...seen), Math.max(...seen)]
  const spot = (v: number, i: number) => `${-36 + i * 8} ${(((low + high) / 2 - v) / Math.max(1, high - low)) * 26 - 1}`
  const path = line.map((v, i) => (v === null ? '' : `${line[i - 1] == null ? 'M' : 'L'}${spot(v, i)}`)).join('')
  const shown = last ? weightText(valueIn(last, unit)) : unit === 'kg' ? '65' : '143'
  return (
    <Niche {...shell} out={asking ? 262 : 186} asking={!!asking}>
      <Face name="Weight" value={last ? `${shown} ${unit}` : 'Weigh in'}>{!last && <path className="niche-later" d="M-36 8L-20 2L-4 5L12 -4L36 -9" />}{last && <><path className="niche-stride" data-done d={path} strokeLinejoin="round" /><circle cx={36} cy={Number(spot(line[9] ?? low, 9).split(' ')[1])} r={5} fill="currentColor" /></>}</Face>
      <div className="niche-tools">
        <b>Weigh in{asking ? '?' : ''}</b>
        <div className="niche-row">
          <NumberLine
            label={`Weight in ${unit}`} unit={unit} hint={shown} read={(text) => readWeight(text, unit)}
            log={(value) => { habits.weigh(value, { date: today }); onLog('weight') }}
          />
          {asking && <button type="button" className="quiet later" onClick={habits.later}>Not today</button>}
        </div>
      </div>
    </Niche>
  )
}

/** Water as a glass, or steps for someone who never writes water down. What you take is in here too. */
function DailyNiche({ habits, onLog, ...shell }: Shell & { habits: Habits; onLog: Props['onLog'] }) {
  const { today, list } = habits
  const steps = habits.amount('steps', today)
  const ml = habits.amount('water', today)
  const left = habits.missing(today)
  const goal = habits.aimOn('steps', today) ?? 10_000
  const rows = 26
  const glass = habits.store.water.length > 0 || !steps
  const full = Math.min(1, ml / (habits.aimOn('water', today) ?? 3000))
  // The glass is wider at the top, so its water is too.
  const [y, half] = [25 - full * 46, 13 + full * 4.4]
  const said = [ml > 0 && mlText(ml), steps > 0 && `${steps.toLocaleString()} steps`].filter(Boolean)
  return (
    <Niche {...shell} out={list.length ? 368 : 288}>
      <Face name="Daily" value={glass ? (ml ? mlText(ml) : habits.used ? '0 ml' : 'Water') : `${steps.toLocaleString()} steps`} more={said.join(', ')}>
        {glass ? (
          <>
            {full > 0 && <path className="niche-water" d={`M${-half} ${y}L-12.500 25.500H12.500L${half} ${y}Z`} />}
            <path className={habits.used ? 'niche-glass' : 'niche-glass niche-later'} d="M-18.500 -28L-13 22Q-12.600 26 -9 26H9Q12.600 26 13 22L18.500 -28" />
          </>
        ) : Array.from({ length: rows }, (_, i) => {
          const done = i < (steps / goal) * rows
          return <path key={i} className="niche-stride" data-done={done || undefined} d={`M${-39 + (i % 13) * 6.5} ${(i < 13 ? -11 : 12) - (done ? 8 : 4)}v${done ? 16 : 8}`} />
        })}
      </Face>
      <div className="niche-tools">
        <b>{said.length ? `${said.join(' and ')} today` : 'Water and steps today'}</b>
        <div className="niche-row">
          <button type="button" className="quiet" aria-label="Add a glass of water, 250 ml" onClick={() => { habits.put('water', ml + 250, { date: today }); onLog('daily') }}>+250 ml</button>
          <NumberLine label="Steps today so far" unit="steps" hint={steps ? '+500' : '6,000'} read={(text) => readSteps(text, steps)} log={(value) => { habits.put('steps', value, { date: today }); onLog('daily') }} />
          {list.length > 0 && <button type="button" className="quiet" disabled={!left.length} onClick={() => { habits.tookAll(today); onLog('daily') }}>{left.length ? 'Took all' : 'All taken'}</button>}
        </div>
      </div>
    </Niche>
  )
}

function FoodNiche({ food, onLog, ...shell }: Shell & { food: FoodState; onLog: Props['onLog'] }) {
  const { meals, usuals, today } = food
  const eaten = useMemo(() => mealsOn(meals, today).flatMap((m) => m.foods), [meals, today])
  const half = Math.floor(minutesNow() / 30) * 30
  const shelf = useMemo(() => shelfFor(usuals, meals, half, today).slice(0, 3), [usuals, half, today])
  const grams = gramsOf(eaten)
  return (
    <Niche {...shell} out={shelf.length ? shelf.length * 88 + 10 : 190}>
      <Face name="Food" value={eaten.length ? kcalText(eaten) : meals.length ? 'Nothing yet' : 'Log a meal'}>
        <g transform="translate(0 -1)"><Dish foods={eaten} r={25} plate /></g>
      </Face>
      <div className="niche-tools">
        {shelf.length ? (
          <div className="niche-row">
            {shelf.map((u) => (
              <button key={u.id} type="button" className="niche-meal" aria-label={`Log ${u.name}`} onClick={(e) => { food.logAgain(readyFrom(u), { date: today }); puff(e.currentTarget, ['c0', 'paper', 'food-gold']); onLog('food') }}>
                <svg viewBox="-21 -21 42 42" aria-hidden="true"><Dish foods={u.foods} r={20} /></svg><span>{u.name}</span>
              </button>
            ))}
          </div>
        ) : <b className="niche-words">{eaten.length ? `${sumGrams(grams.protein)} g protein, ${sumGrams(grams.carbs)} g carbs` : 'Click to log a meal'}</b>}
      </div>
    </Niche>
  )
}

const short = (text: string) => {
  const { lines } = lettering(text)
  return lines.length > 4 ? [...lines.slice(0, 3), `${lines[3]}…`] : lines
}
function WallNiche({ wall, ...shell }: Shell & { wall: WallState }) {
  const { lit, notes } = wall
  const note = notes[0]
  // On a shelf this small a line of yours is only its words, not a poster of them.
  const words = lit?.kind === 'line' ? short(lit.text) : null
  const fit = (w: number, h: number) => {
    if (!lit) return 1
    const one = boxOf({ ...lit, size: 1 })
    return Math.min(w / one.w, h / one.h)
  }
  return (
    <Niche {...shell} out={note ? 216 : 170}>
      <button type="button" className="niche-face" aria-label="Your wall">
        {lit?.kind === 'line' ? <span className="niche-words-of" style={{ fontSize: Math.min(16, 148 / Math.max(...words!.map((w) => w.length)), 44 / words!.length) }}>{words!.map((w, i) => <i key={i}>{w}</i>)}</span> : lit ? <span className="niche-piece"><PieceArt piece={{ ...lit, size: fit(76, 44) }} /></span> : (
          <svg viewBox="-46 -30 92 60" aria-hidden="true"><path className="niche-star niche-later" d="M0 -25L7 -8L25 -7L11 4L16 22L0 12L-16 22L-11 4L-25 -7L-7 -8Z" /></svg>
        )}
        <span>{lit ? 'Your wall' : 'Hang a line'}</span>
      </button>
      <div className="niche-tools">
        <b className="niche-words">{note ? note.text : lit?.text || 'Today’s picture'}</b>
      </div>
    </Niche>
  )
}
