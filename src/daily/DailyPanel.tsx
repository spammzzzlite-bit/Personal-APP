import { useMemo, useRef, type Ref, type RefObject, type UIEvent } from 'react'
import { still } from '../calendar/Answers'
import { daysBetween, minutesNow, TURN } from '../data/dates'
import { mealParts } from '../day/parts'
import { gramsOf, isBlank, isOpen, kcalText, proteinText, mealsOn, sumGrams, withoutText } from '../food/meals'
import { deskPlaces } from '../health/places'
import { Said, Unreadable } from '../health/Said'
import type { Place } from '../health/sides'
import { useSomewhere } from '../health/useDays'
import { aboutTime, clockText, durationText, musclesOf, nameFor, on as workoutsOn } from '../health/workouts'
import type { Stage } from '../layout'
import { amountText } from '../supplements/kinds'
import { dayIn } from '../todos/when'
import { doesText } from './apart'
import { partName, type Part } from './line'
import { EVENING, inWords, NONE_OF, questionOf } from './asks'
import { longText, shortAt, spanText } from './sleep'
import { mlText, placeOf, type Habits } from './useHabits'
import { kmText } from '../steps/walks'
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
  const { store, today, pinned, hovered, text, parts, asking, open, trouble, stuck } = habits
  useSomewhere('.daily-column h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const under = useRef<HTMLSpanElement>(null)
  const steady = !hovered || hovered === (pinned ?? today)
  const puzzled = parts.some((p) => p.is === 'puzzle')
  const button = asking ? 'Stop' : doesText(parts, open.length)
  return (
    <div className="desk-column daily-column" data-weeks={habits.weeks || undefined} style={{ height: deskPlaces(stage).top - 72 - 92 }}>
      <div className="desk-head">
        <h1 ref={title} tabIndex={-1}>{headOf(habits)}</h1>
        <Below habits={habits} />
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
      ) : <>{habits.blank && <First habits={habits} />}<Others habits={habits} onOpen={onOpen} /><Trip habits={habits} /></>}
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

/** What the page says now: the day you picked, the one question of the hour, or the day in a few words. */
export function headOf(habits: Habits): string {
  const { day, today, weeks, ask, blank, has, usuals4 } = habits
  if (weeks || day !== today) return habits.dayName
  if (ask) return questionOf(ask, habits.untaken(today).map((s) => s.name))
  if (blank || !has.size) return 'What was today like?'
  const night = habits.slept(today)
  const [steps, water] = [habits.amount('steps', today), habits.amount('water', today)]
  // What a day adds up to is only known in the evening.
  const late = minutesNow() / 60 >= EVENING || minutesNow() / 60 < TURN
  return inWords({
    ...(night ? { sleep: { is: night.to - night.from, usual: usuals4.sleep } } : {}),
    ...(late && steps ? { steps: { is: steps, usual: usuals4.steps } } : {}), ...(late && water ? { water: { is: water, usual: usuals4.water } } : {}),
  }) ?? 'Today so far'
}
const NUMBER = { water: 'Water', steps: 'Steps', supplements: 'Supplements' } as const
/** Under the headline: how the question is answered, with the usual one press away, or how to get back to today. */
export function Below({ habits, brief }: { habits: Habits; /** On a small window the buttons say enough. */ brief?: boolean }) {
  const { text, day, today, pinned, weeks, ask, hand, trying, offers, early, blank, has, uses } = habits
  if (weeks) return <p>Click any day to write in it. Over the squares you can also pull.</p>
  if (day !== today) {
    const ago = daysBetween(day, today)
    return (
      <>
        <p>{ago === 1 ? 'Yesterday' : `${ago} days ago`}{pinned === day ? `. What you write goes to this day.` : ''}</p>
        {pinned === day && <div className="acts asked"><button type="button" className="act" {...still} onClick={() => habits.choose(today)}>Back to today<kbd>Esc</kbd></button></div>}
      </>
    )
  }
  if (!ask) {
    const later = (['water', 'steps', 'supplements'] as const).filter((a) => uses.has(a) && !has.has(a) && !habits.dosesBy.get(today)?.size).map((a) => NUMBER[a])
    const said = later.map((x, i) => (i ? x.toLowerCase() : x)).join(', ').replace(/, (\w+)$/, ' and $1')
    return <p>{blank || !has.size ? 'One line is enough.' : later.length && minutesNow() / 60 < EVENING ? `${said} can wait until tonight.` : [...uses].every((a) => has.has(a)) ? 'All of it is written down.' : ''}</p>
  }
  const { sleep, water, steps } = offers
  const night = ask === 'sleep' && sleep ? `${shortAt(sleep.from)} to ${shortAt(sleep.to)}` : null
  const usual = ask === 'water' ? water && mlText(water) : ask === 'steps' ? steps && steps.toLocaleString() : null
  // What Enter says, always. A number that is measured or counted is only saved once you typed, stepped or pulled it.
  const says = ask === 'supplements' ? (habits.untaken(today).length < habits.list.length ? 'Took the rest' : 'Took all') : ask === 'sleep' ? night && `~${night}${early ? '' : ', as usual'}` : NONE_OF[ask]!
  const field = hand === ask
  return (
    <>
      {!brief && <p>{text ? 'Or everything of today in one line.' : field ? (trying ? 'Enter keeps it.' : 'Type it, or up and down from your usual.') : ask === 'supplements' ? 'Or press the ones you took.' : ask === 'sleep' && !says ? 'Just type the hours.' : ask === 'sleep' ? 'The dashes are your usual night. Turn the moon and the sun, or write 1 to 9.' : ask === 'weight' ? 'Type it, or turn the ring. It waits where your line is.' : 'Type it, or turn the ring. The dashes are only your usual.'}</p>}
      <div className="acts asked">
        {says && !(field && trying) && <button type="button" className={ask === 'sleep' || ask === 'supplements' ? 'solid' : 'act'} {...still} onClick={habits.keepAsked}>{says}{!text && <kbd>Enter</kbd>}</button>}
        {usual && !field && <button type="button" className="act" {...still} onClick={habits.asUsual}>As usual, {usual}</button>}
        <button type="button" className="act" {...still} onClick={habits.notNow}>Not now</button>
        {ask === 'sleep' && habits.morning && <button type="button" className="act" {...still} onClick={habits.toYesterday}>Yesterday</button>}
      </div>
    </>
  )
}
const TRIES = ['slept 1 to 9', '72.4 kg', '6000 steps', '1.5 l water', 'push day 1h']
/** Before anything was written down: lines to begin with. A click writes one, and nothing is saved yet. */
export const First = ({ habits }: { habits: Habits }) => (
  <div className="daily-first empty-tries">
    <p>Write one of these, or all of them. The ring beside it does the same: pick a line, then turn it.</p>
    {TRIES.map((t) => <button key={t} type="button" {...still} onClick={() => { habits.write(habits.text.trim() ? `${habits.text}, ${t}` : t); document.querySelector<HTMLElement>('[data-line]')?.focus({ preventScroll: true }) }}>{t}</button>)}
  </div>
)
/** What is there already is replaced, and that is said before it happens. */
const instead = (was: number | undefined, is: number, say: (n: number) => string) => (was && was !== is ? `instead of ${say(was)}` : '')
const NAMES: Record<Part['is'], string> = { gym: 'Workout', steps: 'Steps', water: 'Water', weight: 'Weight', sleep: 'Sleep', dose: 'Supplement', meal: 'Meal', puzzle: 'Not clear' }
export function PartRow({ part: p, habits }: { part: Part; habits: Habits }) {
  const guess = p.is === 'meal' ? habits.foodsOf(p) : null
  const thinking = p.is === 'meal' && habits.asking === p.name
  const on = p.date ?? habits.on
  const weighed = habits.weighed.get(on)
  const [big, small] =
    p.is === 'gym' ? [nameFor(p.muscles), [p.time ? clockText(p.time) : p.part ? `~ ${partName(p.part)}` : '', p.minutes ? durationText(p.minutes) : '', ...p.lifts.map((l) => `${l.name} ${l.weight ?? ''}${l.reps ? `×${l.reps}` : ''}`)].filter(Boolean).join(', ') || 'at your usual time']
      : p.is === 'steps' ? [`${p.count.toLocaleString()} steps`, instead(habits.stepsBy.get(on)?.count, p.count, (n) => n.toLocaleString())]
        : p.is === 'water' ? [mlText(p.ml), instead(habits.waterBy.get(on)?.ml, p.ml, mlText)]
          : p.is === 'weight' ? [`${weightText(p.value)} ${habits.unit}`, instead(weighed && valueIn(weighed, habits.unit), p.value, weightText)]
            : p.is === 'sleep' ? [longText(p.night.to - p.night.from), spanText(p.night)]
            : p.is === 'dose' ? [p.of.name, [amountText({ amount: p.amount, unit: p.of.unit }), habits.dosesBy.get(on)?.has(p.of.id) && 'once more that day'].filter(Boolean).join(', ')]
              : p.is === 'meal' ? [guess?.name ?? p.name, `${p.slot ? `${mealParts.find((s) => s.id === p.slot)!.name}, ` : ''}${guess?.foods.length ? `${kcalText(guess.foods)}, ${proteinText(guess.foods)}` : thinking ? 'Claude is thinking…' : 'not estimated yet'}`]
                : [p.words, p.why]
  const day = p.date && p.date !== habits.on ? dayIn(p.date, habits.today) : ''
  return (
    <li data-is={p.is} data-thinking={thinking || undefined}>
      <i>{NAMES[p.is]}</i>
      <span><b>{big}</b>{(small || day) && <small>{[day, small].filter(Boolean).join(', ')}</small>}</span>
      {p.is === 'puzzle' && p.offer?.map((o) => <button key={o.name} type="button" className="gym-offer" {...still} onClick={() => habits.instead(p, o.words)}>{o.name}</button>)}
      <button type="button" className="lift-drop" aria-label={`Take ${p.words} out of the line`} {...still} onClick={() => habits.without(p)}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button>
    </li>
  )
}

/** Your steps, as a real walk far away. */
function Trip({ habits: { trip: { now, km, done } } }: { habits: Habits }) {
  if (!(now && km > 0) && !done.length) return null
  return (
    <div className="others">
      <h2>Your long walk</h2>
      {now ? <div className="trip"><span>{now.name}</span><i><i style={{ width: `${Math.min(100, (km / now.km) * 100)}%` }} /></i><span>{kmText(km)} of {kmText(now.km)} km</span></div> : <p>Every long walk, end to end.</p>}
    </div>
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
