import { useMemo, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { splitOf } from '../food/energy'
import { About, Box, Composer, Slots, Table, Waiting } from '../food/FoodPanel'
import { Aim, lenses, usePhotos } from '../food/FoodWorld'
import { amountOf, useFoodBars } from '../food/foodBars'
import { gramsOf, isBlank, isGuess, kcalOf, kcalText, partText, sumGrams } from '../food/meals'
import { PORTION, type FoodState, type Lens } from '../food/useFood'
import { Viewfinder } from '../food/Viewfinder'
import type { Food, Meal } from '../data/format'
import { aboutTime } from '../health/workouts'
import { clamp } from '../motion'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { addUp, marksTo } from './rows'
import { Strip } from './Strip'
import { follow } from './touch'

const FROM = ['protein', 'carbs', 'fat', 'other'] as const
/** The least a line across the page stands for, so that a small breakfast doesn't fill it. */
const LEAST: Record<Lens, number> = { calories: 2000, protein: 100, carbs: 250, fat: 80 }
const amount = (foods: Food[], lens: Lens) => (lens === 'calories' ? kcalOf(foods) : gramsOf(foods)[lens])

/** Food in a narrow window: what the day comes to as one measured line, what you usually have, and how the meals add up to that line. */
export function SmallFood({ world: { food } }: { world: World }) {
  const { draft, asking, photo, camera, lens, shown } = food
  const title = useRef<HTMLHeadingElement>(null)
  const bars = useFoodBars(plainStage(), food)
  const dropping = usePhotos(food, true)
  const checking = draft && (draft.items.length > 0 || asking !== 'new')
  const picture = photo && draft && !camera && <img className="s-photo" src={photo.url} alt="Your photo of the meal" style={{ aspectRatio: photo.shape }} />
  if (checking || draft) {
    return (
      <div className="s-page headline desk-words s-food s-open">
        <Crest>{checking ? <Composer food={food} title={title} /> : <Waiting food={food} title={title} />}</Crest>
        {picture}
        {checking && <Table food={food} />}
      </div>
    )
  }
  return (
    <div className="s-page headline desk-words s-food">
      <Crest><About food={food} title={title} /></Crest>
      <Measured food={food} />
      <Box food={food} />
      {camera && <Viewfinder stage={plainStage()} food={food} />}
      {dropping && <p className="s-none">Let go, and it is looked at.</p>}
      <Slots food={food} />
      {shown.length > 0 && <Adding food={food} />}
      {(lens === 'calories' || lens === 'protein') && <Aim key={lens} food={food} lens={lens} />}
      <Dock><Strip bars={bars} /></Dock>
    </div>
  )
}

/** How far the lines go: the day, a target, or at least an ordinary day. */
const reachOf = (food: FoodState) => {
  const { lens, shown, day } = food
  const target = lens === 'calories' || lens === 'protein' ? food.aimOn(lens, day) : null
  return { target, most: Math.max(LEAST[lens], (target ?? 0) * 1.04, amount(shown.flatMap((m) => m.foods), lens) * 1.02) }
}
const Colours = ({ foods, lens }: { foods: Food[]; lens: Lens }) => {
  const split = useMemo(() => splitOf(foods), [foods])
  return <>{lens === 'calories' ? FROM.map((id) => split[id] > 0 && <i key={id} className={id} style={{ flexGrow: split[id] }} />) : <i className={lens} style={{ flexGrow: 1 }} />}</>
}

/** The whole day as one line along a scale, in the colours of where it comes from. Each of the three is a tap away from having the page to itself. */
function Measured({ food }: { food: FoodState }) {
  const { shown, lens, day } = food
  const foods = useMemo(() => shown.flatMap((m) => m.foods), [shown])
  const { target, most } = reachOf(food)
  const all = amount(foods, lens)
  const grams = gramsOf(foods)
  const other = splitOf(foods).other
  const unit = lens === 'calories' ? 'kcal' : 'g'
  return (
    <section className="s-measure" aria-label={foods.length ? `${amountOf(foods, lens)} on ${day}` : 'Nothing yet'}>
      <div className="s-scale">
        <div className="s-total" style={{ width: `${(all / most) * 100}%` }}><Colours foods={foods} lens={lens} /></div>
        {target !== null && <i className="s-target" style={{ left: `${(target / most) * 100}%` }} />}
        {marksTo(most * 0.985).map((m, i, list) => <span key={m} style={{ left: `${(m / most) * 100}%` }}><i />{m.toLocaleString()}{i === list.length - 1 && ` ${unit}`}</span>)}
      </div>
      <div className="s-lenses" role="group" aria-label="What the page shows">
        {lenses.map((l) => (
          <button key={l.id} type="button" aria-pressed={lens === l.id} {...still} onClick={() => food.setLens(l.id)}>
            <span>{l.id !== 'calories' && <i className={l.id} />}{l.name}</span>
            <b>{isBlank(foods) ? '–' : l.id === 'calories' ? kcalText(foods).replace(' kcal', '') : `${isGuess(foods, l.id) ? '~' : ''}${sumGrams(grams[l.id])} g`}</b>
          </button>
        ))}
      </div>
      {other > 1 && lens === 'calories' && <p className="s-note"><i className="other" /> ~{Math.round(other)} kcal come from something else, like alcohol.</p>}
    </section>
  )
}

/** Every meal begins where the one before ended, so you see the line above being made. Pull its end for more or less of it. */
function Adding({ food }: { food: FoodState }) {
  const { shown, lens } = food
  const { most } = reachOf(food)
  // The scale stands still while one is being pulled, or it would run away from your hand.
  const [held, setHeld] = useState<number | null>(null)
  const rows = addUp(shown, (m) => amount(m.foods, lens))
  return (
    <section className="s-adding" aria-label="How it adds up">
      <h2 className="s-h2">How it adds up</h2>
      <ol>{rows.map(({ of, from, to }) => <OneMeal key={of.id} food={food} meal={of} from={from} to={to} most={held ?? most} onHold={(on) => setHeld(on ? most : null)} />)}</ol>
    </section>
  )
}
function OneMeal({ food, meal, from, to, most, onHold }: { food: FoodState; meal: Meal; from: number; to: number; most: number; onHold: (on: boolean) => void }) {
  const { lens, pulling, day, today, pinned } = food
  const real = food.meals.find((m) => m.id === meal.id) ?? meal
  const times = pulling?.id === meal.id ? pulling.times : 1
  const once = amount(real.foods, lens)
  const live = day === (pinned ?? today) && once > 0
  const pull = (e: React.PointerEvent) => {
    if (e.button || !live) return
    e.preventDefault()
    const width = (e.currentTarget.closest('.s-run') as HTMLElement).getBoundingClientRect().width
    let now = 1
    onHold(true)
    follow(e, {
      move: ({ dx }) => { now = clamp((once + (dx / width) * most) / once, PORTION.least, PORTION.most); food.stretch(real, now) },
      end: (_, moved, off) => { onHold(false); food.release(real, moved && !off ? now : null) },
    })
  }
  const g = gramsOf(meal.foods)
  return (
    <li>
      <button type="button" className="s-meal-line" aria-label={`${meal.name}, ${kcalText(meal.foods)}. Open it`} onClick={() => food.edit(real)}>
        <b>{meal.name}</b><span>{amountOf(meal.foods, lens).replace(/ (protein|carbs|fat)$/, '')}</span>
        <small>{aboutTime(meal.time, meal.rough)}{!isBlank(meal.foods) && ', '}{!isBlank(meal.foods) && (['protein', 'carbs', 'fat'] as const).map((id) => `${isGuess(meal.foods, id) ? '~' : ''}${sumGrams(g[id])} g ${id}`).join(', ')}</small>
      </button>
      <div className="s-run" data-own>
        <div className="s-part" style={{ marginLeft: `${(from / most) * 100}%`, width: `${((to - from) / most) * 100}%` }}><Colours foods={meal.foods} lens={lens} /></div>
        {live && (
          <span
            className="s-end" role="slider" tabIndex={0} data-arrows aria-label={`How much of ${meal.name}`} aria-valuemin={PORTION.least} aria-valuemax={PORTION.most} aria-valuenow={times} aria-valuetext={`${times === 1 ? '' : `${partText(times)} times, `}${kcalText(meal.foods)}`} style={{ left: `${(to / most) * 100}%` }} onPointerDown={pull}
            onKeyDown={(e) => {
              const by = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key]
              if (!by) return
              e.preventDefault()
              e.stopPropagation()
              food.release(real, 1 + by)
            }}
          ><i />{pulling?.id === meal.id && <b className="s-hand">{partText(times)} ×, {amountOf(meal.foods, lens)}</b>}</span>
        )}
      </div>
    </li>
  )
}
