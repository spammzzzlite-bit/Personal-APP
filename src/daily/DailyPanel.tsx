import { useMemo, useRef, type Ref, type RefObject, type UIEvent } from 'react'
import { still } from '../calendar/Answers'
import { mealParts } from '../day/parts'
import { gramsOf, isBlank, isOpen, kcalText, mealsOn, sumGrams, withoutText } from '../food/meals'
import { deskPlaces } from '../health/places'
import { Said, Unreadable } from '../health/Said'
import type { Place } from '../health/sides'
import { useSomewhere } from '../health/useDays'
import { aboutTime, clockText, durationText, musclesOf, nameFor, on as workoutsOn } from '../health/workouts'
import type { Stage } from '../layout'
import { amountText } from '../supplements/kinds'
import { doesText } from './apart'
import { partName, type Part } from './line'
import { PillList } from './PillList'
import { longText, shortAt, spanText } from './sleep'
import { mlText, placeOf, type Habits } from './useHabits'
import { Thumb } from '../Thumb'
import { valueIn, weightText } from '../weight/trend'

interface Props {
  stage: Stage
  habits: Habits
  title: Ref<HTMLHeadingElement>
  onBackups: () => void
  /** To what else the day holds, in its own place. */
  onOpen: (place: Place, date: string) => void
}

/** The left of Daily: one line for the whole day, what it was read as, and what the day holds in the other places. */
export function DailyPanel({ stage, habits, title, onBackups, onOpen }: Props) {
  const { store, day, today, pinned, hovered, text, parts, asking, open, trouble, stuck } = habits
  useSomewhere('.daily-column h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const steps = habits.amount('steps', day)
  const water = habits.amount('water', day)
  const night = habits.slept(day)
  const heavy = habits.heavy(day)
  const taken = habits.dosesBy.get(day)?.size ?? 0
  const facts = [
    night && `${longText(night.to - night.from)} of sleep`, heavy !== null && `${weightText(heavy)} ${habits.unit}`, steps && `${steps.toLocaleString()} steps`,
    water && `${mlText(water)} of water`, taken && `${taken} supplement${taken > 1 ? 's' : ''}`,
  ].filter(Boolean) as string[]
  const under = useRef<HTMLSpanElement>(null)
  const steady = !hovered || hovered === (pinned ?? today)
  const puzzled = parts.some((p) => p.is === 'puzzle')
  const button = asking ? 'Stop' : doesText(parts, open.length)
  return (
    <div className="desk-column daily-column" data-weeks={habits.weeks || undefined} style={{ height: deskPlaces(stage).top - 72 - 82 }}>
      <div className="desk-head" data-morning={habits.morning || undefined}>
        <h1 ref={title} tabIndex={-1}>{habits.morning ? ASLEEP : habits.dayName}</h1>
        <div className="switch small mode" role="group" aria-label="How much of it">
          <Thumb at={String(habits.weeks)} />
          <button type="button" aria-pressed={!habits.weeks} {...still} onClick={() => habits.setWeeks(false)}>Day</button>
          <button type="button" aria-pressed={habits.weeks} {...still} onClick={() => habits.setWeeks(true)}>Weeks</button>
        </div>
        {habits.morning ? <Morning habits={habits} /> : <p>{habits.weeks ? 'Click any day to write in it. Over the squares you can also pull.' : facts.length ? `${facts.length > 1 ? `${facts.slice(0, -1).join(', ')} and ${facts.at(-1)}` : facts[0]}.` : day === today ? 'What was today like? One line is enough.' : pinned === day ? 'What you write now goes to this day.' : 'Nothing written down.'}</p>}
        {steady && <Said store={store} said={habits.said} undoable={habits.undoable} undo={habits.undo} />}
      </div>
      {!habits.weeks && <>
      <div className="lift-line" data-puzzled={(stuck && puzzled) || undefined}>
        <Under habits={habits} of={under} />
        <input
          data-line value={text} maxLength={600} autoComplete="off" spellCheck={false} placeholder="slept 1 to 9, 72.4 kg, 8200 steps, dal rice" aria-label="The whole day in one line" onScroll={follows(under)}
          onChange={(e) => habits.write(e.target.value)} onFocus={() => habits.setHovered(null)}
        />
      </div>
      {parts.length > 0 ? (
        <>
          <ul className="parts" data-many={parts.length > 4 || undefined} data-scroll aria-label="What it was read as">{parts.map((p, i) => <PartRow key={`${p.is} ${p.words} ${i}`} part={p} habits={habits} />)}</ul>
          {trouble && <p className="parts-note" role="alert">{trouble}{parts.length > open.length && ' The rest can be logged without it: take the meal out with its cross.'}</p>}
          <div className="acts">
            <button type="button" className="solid" {...still} onClick={asking ? habits.cancelAsk : habits.enter}>{button}</button>
            {!asking && <button type="button" className="act" {...still} onClick={() => habits.write('')}>Clear</button>}
          </div>
          {open.length > 0 && !asking && !trouble && <p className="parts-note">Only the words of {open.length > 1 ? 'these meals' : 'this meal'} go to Claude. Then you check, and log.</p>}
        </>
      ) : <>{habits.blank && <First habits={habits} />}<PillList habits={habits} />{!habits.editing && habits.list.length < 7 && <Others habits={habits} onOpen={onOpen} />}</>}
      </>}
    </div>
  )
}

/** The same words behind the field, for the stroke under what isn't clear. A word you are in the middle of isn't a riddle yet. */
export function Under({ habits: { text, parts, stuck }, of }: { habits: Habits; of: RefObject<HTMLSpanElement | null> }) {
  let at = 0
  const bits = parts.flatMap((p) => {
    const from = p.is === 'puzzle' ? placeOf(p, text) : null
    const to = from && from.index! + from[0].length
    if (!to || from.index! < at || !(stuck || (p.is === 'puzzle' && p.offer) || to < text.trimEnd().length)) return []
    const was = at
    at = to
    return [text.slice(was, from.index), <u key={to}>{from[0]}</u>]
  })
  return <span className="gym-under" aria-hidden="true"><span ref={of}>{bits}{text.slice(at)}</span></span>
}
export const follows = (of: RefObject<HTMLSpanElement | null>) => (e: UIEvent<HTMLInputElement>) => { if (of.current) of.current.style.transform = `translateX(${-e.currentTarget.scrollLeft}px)` }

export const ASLEEP = 'How did you sleep?'
/** Before noon: your usual night, dotted on the line, is one Enter away. And the day before, which you may not have written down. */
export function Morning({ habits }: { habits: Habits }) {
  const { offer } = habits
  return (
    <>
      <p>{offer ? habits.early ? 'The dots are your usual night, until now. Pull along the hours for another one, or write 1 to 9.' : 'The dots are your usual night. Pull along the hours for another one, or write 1 to 9.' : 'Write it below, like slept 1 to 9, or pull along the hours.'}</p>
      <div className="acts morning">
        {offer && <button type="button" className="solid" {...still} onClick={() => habits.rest(offer)}>~{shortAt(offer.from)} to {shortAt(offer.to)}{habits.early ? '' : ', as usual'}<kbd>Enter</kbd></button>}
        <button type="button" className="act" {...still} onClick={habits.toYesterday}>Yesterday</button>
      </div>
    </>
  )
}
const TRIES = ['slept 1 to 9', '72.4 kg', '6000 steps', '1.5 l water', 'push day 1h']
/** Before anything was written down: lines to begin with. A click writes one, and nothing is saved yet. */
export const First = ({ habits }: { habits: Habits }) => (
  <div className="daily-first empty-tries">
    <p>Write one of these, or all of them. The line beside it then hangs, dips and winds like your own day.</p>
    {TRIES.map((t) => <button key={t} type="button" {...still} onClick={() => { habits.write(habits.text.trim() ? `${habits.text}, ${t}` : t); document.querySelector<HTMLElement>('[data-line]')?.focus({ preventScroll: true }) }}>{t}</button>)}
  </div>
)
/** What is there already is replaced, and that is said before it happens. */
const instead = (was: number | undefined, is: number, say: (n: number) => string) => (was && was !== is ? `instead of ${say(was)}` : '')
const NAMES: Record<Part['is'], string> = { gym: 'Workout', steps: 'Steps', water: 'Water', weight: 'Weight', sleep: 'Sleep', dose: 'Supplement', meal: 'Meal', puzzle: 'Not clear' }
export function PartRow({ part: p, habits }: { part: Part; habits: Habits }) {
  const guess = p.is === 'meal' ? habits.foodsOf(p) : null
  const thinking = p.is === 'meal' && habits.asking === p.name
  const weighed = habits.weighed.get(habits.on)
  const [big, small] =
    p.is === 'gym' ? [nameFor(p.muscles), [p.time ? clockText(p.time) : p.part ? `~ ${partName(p.part)}` : '', p.minutes ? durationText(p.minutes) : '', ...p.lifts.map((l) => `${l.name} ${l.weight ?? ''}${l.reps ? `×${l.reps}` : ''}`)].filter(Boolean).join(', ') || 'at your usual time']
      : p.is === 'steps' ? [`${p.count.toLocaleString()} steps`, instead(habits.stepsBy.get(habits.on)?.count, p.count, (n) => n.toLocaleString())]
        : p.is === 'water' ? [mlText(p.ml), instead(habits.waterBy.get(habits.on)?.ml, p.ml, mlText)]
          : p.is === 'weight' ? [`${weightText(p.value)} ${habits.unit}`, instead(weighed && valueIn(weighed, habits.unit), p.value, weightText)]
            : p.is === 'sleep' ? [longText(p.night.to - p.night.from), spanText(p.night)]
            : p.is === 'dose' ? [p.of.name, [amountText({ amount: p.amount, unit: p.of.unit }), habits.dosesBy.get(habits.on)?.has(p.of.id) && 'once more that day'].filter(Boolean).join(', ')]
              : p.is === 'meal' ? [guess?.name ?? p.name, `${p.slot ? `${mealParts.find((s) => s.id === p.slot)!.name}, ` : ''}${guess?.foods.length ? `${kcalText(guess.foods)}, ${sumGrams(gramsOf(guess.foods).protein)} g protein` : thinking ? 'Claude is thinking…' : 'not estimated yet'}`]
                : [p.words, p.why]
  return (
    <li data-is={p.is} data-thinking={thinking || undefined}>
      <i>{NAMES[p.is]}</i>
      <span><b>{big}</b>{small && <small>{small}</small>}</span>
      {p.is === 'puzzle' && p.offer?.map((o) => <button key={o.name} type="button" className="gym-offer" {...still} onClick={() => habits.instead(p, o.words)}>{o.name}</button>)}
      <button type="button" className="lift-drop" aria-label={`Take ${p.words} out of the line`} {...still} onClick={() => habits.without(p)}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button>
    </li>
  )
}

/** What the day holds in the other places. A click goes there. What isn't there isn't mentioned. */
function Others({ habits, onOpen }: { habits: Habits; onOpen: Props['onOpen'] }) {
  const { store, day } = habits
  const rows = useMemo(() => {
    const meals = mealsOn(store.meals, day)
    const foods = meals.flatMap((m) => m.foods)
    return [
      ...workoutsOn(store.workouts, day).map((w) => ({ key: w.id, place: 'gym' as Place, big: nameFor(musclesOf(w)), small: `${aboutTime(w.start, w.rough)}, ${durationText(w.minutes)}` })),
      ...(meals.length ? [{ key: 'food', place: 'food' as Place, big: isBlank(foods) ? `${foods[0].name.length > 22 ? `${foods[0].name.slice(0, 21).trimEnd()}…` : foods[0].name}${foods.length > 1 ? ` and ${foods.length - 1} more` : ''}, ${kcalText(foods)}` : kcalText(foods), small: `${meals.length} meal${meals.length > 1 ? 's' : ''}, ${isBlank(foods) ? '' : `${isOpen(foods) ? '~' : ''}${sumGrams(gramsOf(foods).protein)} g protein, `}${withoutText(foods)}`.replace(/, $/, '') }] : []),
    ]
  }, [store.meals, store.workouts, day])
  if (!rows.length) return null
  return (
    <div className="others">
      <h2>Also on this day</h2>
      <div className="pours">{rows.slice(0, 3).map((r) => <button key={r.key} type="button" className="pour" title={r.small} {...still} onClick={() => onOpen(r.place, day)}>{r.big}</button>)}</div>
    </div>
  )
}
