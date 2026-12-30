import { useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { dayText } from '../data/dates'
import { LIMITS, type Count, type Food } from '../data/format'
import { Choice, Exact, Fact, still } from '../calendar/Answers'
import { MonthGrid } from '../calendar/MonthGrid'
import { mealParts } from '../day/parts'
import { Drop } from '../health/Drop'
import { deskPlaces } from '../health/places'
import { click } from '../health/GymPanel'
import { Said, Unreadable } from '../health/Said'
import { useSomewhere } from '../health/useDays'
import { clockText, latestStart, minutesOf, timeOf } from '../health/workouts'
import type { Stage } from '../layout'
import { Roll } from '../Roll'
import { MOST_FOODS } from './ask'
import { caloriesOf, splitOf } from './energy'
import { amountOf } from './foodBars'
import { amountBeside, eaten, fitting, gramsOf, gramText, guessText, isBlank, isGuess, isRough, kcalOf, kcalText, macros, withoutText, type Item, type Ready } from './meals'
import { readPhoto } from './photo'
import { slots, spotsIn, type Spot } from './slots'
import { changed, type FoodState } from './useFood'

interface Props {
  stage: Stage
  food: FoodState
  title: Ref<HTMLHeadingElement>
  onBackups: () => void
}

/** The left of Food: what the day comes to, a line to write in, and what you usually have. Or the meal that is open, with its numbers. */
export function FoodPanel({ stage, food, title, onBackups }: Props) {
  const { store, draft, asking } = food
  useSomewhere('.food-column h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const checking = draft && (draft.items.length > 0 || asking !== 'new')
  return (
    <div className="desk-column food-column" data-day={!draft || undefined} style={{ height: deskPlaces(stage).free.bottom - 82 }}>
      <div className="desk-head">{checking ? <Composer food={food} title={title} /> : draft ? <Waiting food={food} title={title} /> : <About food={food} title={title} />}</div>
      {checking ? <Table food={food} /> : !draft && <><Box food={food} /><Slots food={food} /></>}
    </div>
  )
}

const rolled = (guess: boolean, unit: string) => (n: number) => `${guess && n > 0 ? '~' : ''}${Math.round(n).toLocaleString()} ${unit}`

export function About({ food, title }: { food: FoodState; title: Ref<HTMLHeadingElement> }) {
  const { shown, day, today, pinned, hovered, store, lens, aimOn } = food
  const steady = !hovered || hovered === (pinned ?? today)
  const foods = shown.flatMap((m) => m.foods)
  const name = day === today ? 'Today' : dayText(day, today)
  const count = `${shown.length} meal${shown.length === 1 ? '' : 's'}`
  const target = lens === 'calories' || lens === 'protein' ? aimOn(lens, day) : null
  const calories = lens === 'calories'
  const without = withoutText(foods)
  return (
    <>
      <h1 ref={title} tabIndex={-1}>
        {isBlank(foods) ? count : foods.length ? <Roll value={calories ? kcalOf(foods) : gramsOf(foods)[lens]} text={calories ? rolled(isRough(foods), 'kcal') : rolled(isGuess(foods, lens), `g ${lens}`)} /> : day === today ? 'What did you eat?' : name}
      </h1>
      <p>
        {isBlank(foods) ? `${name}, ${foods.map((f) => f.name).join(', ').slice(0, 60)}. No numbers yet.` : foods.length
          ? `${name}, ${count}${target ? `. Your target is ${target.toLocaleString()} ${calories ? 'kcal' : 'g'}` : calories ? `, ${amountOf(foods, 'protein')}` : `, ${kcalText(foods)}`}${without && `, ${without}`}.`
          : day === today ? food.usuals.length || food.meals.length ? `Write it down, or ${click().toLowerCase()} what you usually have.` : `Write it down, or ${click() === 'Tap' ? 'take' : 'paste'} a photo of it.` : pinned === day ? 'Nothing logged yet. What you add now goes here.' : 'Nothing logged.'}
      </p>
      {steady && <Later food={food} />}
      {steady && <Said store={store} said={food.said} undoable={food.undoable} undo={food.undo} />}
    </>
  )
}

/** The meals without numbers: one click asks Claude for all of them, and the next one keeps what it says. */
function Later({ food }: { food: FoodState }) {
  const { open, filled, filling, trouble } = food
  if (!open.length || food.draft) return null
  const done = open.filter((m) => filled.has(m.id))
  if (filling) return <div className="acts open-meals"><p role="status">{open.length > 1 ? `${done.length + 1} of ${open.length}, ` : ''}Claude is working it out<Dots /></p><button type="button" className="quiet" {...still} onClick={food.leaveOpen}>Stop</button></div>
  if (done.length) return (
    <div className="acts open-meals">
      <button type="button" className="solid" {...still} onClick={food.keepFilled}>Keep {done.length > 1 ? `all ${done.length} guesses` : 'the guess'}</button>
      <button type="button" className="act" {...still} onClick={food.leaveOpen}>Not now</button>
      <p>{kcalText(done.flatMap((m) => filled.get(m.id)!))}</p>
    </div>
  )
  const days = new Set(open.map((m) => m.date)).size
  return trouble ? null : <div className="acts open-meals"><button type="button" className="act" {...still} title={open.map((m) => m.name).join(', ')} onClick={() => void food.fill(open.slice(0, 12))}>Ask Claude for {open.length > 1 ? `the ${Math.min(12, open.length)} without numbers` : days && open[0].date !== food.day ? `the numbers of ${open[0].name.slice(0, 18)}` : 'its numbers'}</button></div>
}

/** The words, the photo and the camera. Your own meals appear as you type. */
export function Box({ food }: { food: FoodState }) {
  const { words, usuals, meals, trouble, camera, slot } = food
  const chooser = useRef<HTMLInputElement>(null)
  const [at, setAt] = useState(0)
  const [open, setOpen] = useState(false)
  const own = useMemo(() => fitting(words, usuals, meals), [words, usuals, meals])
  useEffect(() => setAt(0), [words])
  const { setTryout } = food
  const shown = open && !!words.trim() && !trouble
  const tried = (shown && at > 0 && own[at - 1]) || null
  useEffect(() => {
    setTryout(tried && { ...tried, time: '29:59' })
    return () => setTryout(null)
  }, [tried, setTryout])

  const go = (i: number) => {
    const one: Ready | undefined = own[i - 1]
    if (i > own.length) food.keepWords()
    else if (one) food.logAgain(one, slot ? { slot } : {})
    else food.ask(words, null)
  }
  const choose = async (file?: File) => {
    if (!file) return
    try {
      food.use(await readPhoto(file))
    } catch (e) {
      food.setTrouble((e as Error).message)
    }
  }
  const named = slots.find((s) => s.id === slot)?.name
  return (
    <div className="write" onFocus={() => { setOpen(true); food.setHovered(null) }} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <div className="lift-line">
        {named && <button type="button" className="write-for" aria-label={`For ${named}. Click for any time`} {...still} onClick={() => food.setSlot(null)}>{named}</button>}
        <input
          data-box value={words} maxLength={500} placeholder={named ? 'dal, 2 rotis' : '2 rotis, dal and a lassi'} aria-label="What you ate" autoComplete="off" spellCheck={false}
          role="combobox" aria-expanded={shown} aria-controls="own-meals" aria-activedescendant={shown ? `own-${at}` : undefined}
          onChange={(e) => {
            food.setWords(e.target.value)
            if (trouble) food.setTrouble(null)
          }}
          onKeyDown={(e) => {
            const by = { ArrowDown: 1, ArrowUp: -1 }[e.key]
            if (by && shown) {
              e.preventDefault()
              setAt((at + by + own.length + 2) % (own.length + 2))
            }
            if (e.key === 'Backspace' && !words && slot) food.setSlot(null)
            if (e.key !== 'Enter' || !words.trim() || e.repeat) return
            e.preventDefault()
            e.stopPropagation()
            e.currentTarget.blur()
            go(at)
          }}
        />
        <button type="button" className="tool" aria-label="Choose a photo" title="Choose a photo" onClick={() => chooser.current?.click()}>
          <svg width="22" height="22" viewBox="0 0 26 26" aria-hidden="true"><rect x="3" y="4.5" width="20" height="17" rx="4" /><path d="M4 18L10 12L14.5 16.5L17 14L22.5 19.5" /><circle cx="17.5" cy="9.5" r="1.6" /></svg>
        </button>
        <button type="button" className="tool" aria-label="Take a photo" title="Take a photo" aria-pressed={camera} onClick={() => food.setCamera(!camera)}>
          <svg width="22" height="22" viewBox="0 0 26 26" aria-hidden="true"><path d="M3 9.5Q3 7 5.5 7H8L10 4H16L18 7H20.5Q23 7 23 9.5V18.5Q23 21 20.5 21H5.5Q3 21 3 18.5Z" /><circle cx="13" cy="13.5" r="4" /></svg>
        </button>
        <input ref={chooser} type="file" accept="image/*" hidden onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {shown && (
        <ul id="own-meals" className="under-line own-meals" role="listbox" onPointerDown={(e) => e.preventDefault()}>
          <li id="own-0" role="option" aria-selected={at === 0} onPointerEnter={() => setAt(0)} onClick={() => go(0)}><b>Ask Claude</b><span>for an estimate</span></li>
          {own.map((r, i) => (
            <li key={r.key} id={`own-${i + 1}`} role="option" aria-selected={at === i + 1} onPointerEnter={() => setAt(i + 1)} onClick={() => go(i + 1)}><b>{r.name}</b><span>log again, {kcalText(r.foods)}</span></li>
          ))}
          <li id={`own-${own.length + 1}`} role="option" aria-selected={at === own.length + 1} onPointerEnter={() => setAt(own.length + 1)} onClick={() => go(own.length + 1)}><b>Keep it, numbers later</b><span>or never</span></li>
          <li role="option" aria-selected={false} className="by-hand" onClick={food.byHand}><b>Enter the numbers yourself</b></li>
        </ul>
      )}
      {trouble && (
        <div className="under-line" role="alert">
          <p>{trouble}</p>
          <div className="acts">
            {words && <button type="button" className="solid" onClick={food.keepWords}>Keep it, numbers later</button>}
            <button type="button" className={words ? 'act' : 'solid'} onClick={food.byHand}>Enter numbers</button>
            {!words && !food.photo && food.open.length > 0 && <button type="button" className="act" onClick={() => void food.fill(food.open.slice(0, 12))}>Try again</button>}
            {(words || food.photo) && <button type="button" className="act" onClick={() => food.ask(words, food.photo)}>Try again</button>}
          </div>
        </div>
      )}
    </div>
  )
}

/** How many meals stand beside each other. */
const ROOM = 3
/** Breakfast, lunch, snacks and dinner: what you had, and with one click what you usually have. */
export function Slots({ food }: { food: FoodState }) {
  const { offers, meals, day, today, hovered, pinned } = food
  // Running along the bars shows other days, but what you can click stays what it is for the day you are on.
  const steady = !hovered || hovered === (pinned ?? today)
  const over = latestStart(day)
  return (
    <div className="slots" data-away={!steady || undefined}>
      {slots.map((s) => {
        const spots = spotsIn(s.id, offers[s.id], meals, day, ROOM)
        const ahead = s.from * 60 > over
        return (
          <section key={s.id} aria-label={s.name} data-ahead={ahead || undefined}>
            <h2>{s.name}</h2>
            <div className="slot">
              {spots.map((spot) => <Chip key={spot.key} spot={spot} food={food} off={ahead && !spot.meal} onLog={() => food.logAgain(spot.offer!, { date: day, slot: s.id, at: spot.offer!.time })} />)}
              <button type="button" className="slot-more" data-wide={spots.length < ROOM || undefined} disabled={ahead} aria-label={`Something else for ${s.name.toLowerCase()}`} title="Something else" {...still} onClick={() => food.writeFor(s.id)}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2V12M2 7H12" /></svg></button>
            </div>
          </section>
        )
      })}
    </div>
  )
}
/** One meal in a row. Filled is what you had: a click opens it. The others are logged with a click. */
function Chip({ spot, food, off, onLog }: { spot: Spot; food: FoodState; off: boolean; onLog: () => void }) {
  const { meal, offer } = spot
  const what = meal ?? offer!
  const split = useMemo(() => splitOf(what.foods), [what.foods])
  const all = Object.values(split).reduce((a, b) => a + b, 0) || 1
  const show = (on: boolean) => {
    if (meal) food.setNear(on ? meal.id : null)
    else food.setTryout(on && !off ? offer! : null)
  }
  return (
    <span className="chip-spot">
      <button
        type="button" className="chip" data-had={!!meal || undefined} data-near={(meal && food.near === meal.id) || undefined} disabled={off} aria-label={meal ? `${what.name}, logged. Open it` : `Log ${what.name}`} title={what.name.length > 26 ? what.name : undefined}
        {...still} onPointerEnter={() => show(true)} onPointerLeave={() => show(false)} onFocus={() => show(true)} onBlur={() => show(false)}
        onClick={() => (meal ? food.edit(meal) : onLog())}
      >
        <b>{what.name}</b>
        <span>{isBlank(what.foods) ? 'no numbers' : kcalText(what.foods)}</span>
        <i className="split" aria-hidden="true">{(['protein', 'carbs', 'fat', 'other'] as const).map((id) => <i key={id} className={id} style={{ flexGrow: split[id] / all }} />)}</i>
      </button>
      {!meal && !off && (
        <button type="button" className="chip-open" aria-label={`Change ${what.name} before logging it`} title="Change it first" {...still} onClick={() => food.prepare(offer!, offer!.time)}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10L2.6 7.6L8.4 1.8L10.2 3.6L4.4 9.4Z" /></svg></button>
      )}
    </span>
  )
}

/** Claude is working and nothing has arrived yet. */
export function Waiting({ food, title }: { food: FoodState; title: Ref<HTMLHeadingElement> }) {
  const { draft, photo } = food
  return (
    <>
      <h1 ref={title} tabIndex={-1} className="long asked">{draft!.name || (photo ? 'Your photo' : '')}</h1>
      <p role="status">Claude is {photo ? 'looking at it' : 'working it out'}<Dots /></p>
      <div className="acts">
        <button type="button" className="act" onClick={food.cancel}>Stop</button>
        {draft!.name && <button type="button" className="act" onClick={food.keepWords}>Numbers later</button>}
        <button type="button" className="act" onClick={food.byHand}>Enter numbers yourself</button>
      </div>
    </>
  )
}
const Dots = () => <span className="thinking" aria-hidden="true"><i /><i /><i /></span>

/** A meal: its name, the day and when, each as one word with its usual answer in it. */
export function Composer({ food, title }: { food: FoodState; title: Ref<HTMLHeadingElement> }) {
  const draft = food.draft!
  const { today, meals, asking } = food
  const [open, setOpen] = useState<string | null>(null)
  const close = () => setOpen(null)
  const hour = minutesOf(draft.time) / 60
  const over = latestStart(draft.date)
  const day = draft.date === today ? 'Today' : dayText(draft.date, today)
  const part = mealParts.find((p) => hour < p.to) ?? mealParts[4]
  const when = draft.rough ? part.name : clockText(draft.time)
  const f = { open, setOpen }
  const busy = useMemo(() => new Set(meals.map((m) => m.date)), [meals])
  const dirty = changed(draft)
  const { of } = draft
  return (
    <>
      <h1 ref={title} tabIndex={-1} className="name">
        <input
          aria-label="Name of the meal" placeholder="Name it" maxLength={120} spellCheck={false} autoComplete="off" value={draft.name} data-size={draft.name.length > 34 ? 'small' : draft.name.length > 22 ? 'long' : undefined}
          onChange={(e) => food.adjust({ name: e.target.value })}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur() } }}
        />
      </h1>
      <div className="facts">
        <span className="answer">
          <Fact {...f} id="day" label={`Day: ${day}`}>{day}</Fact>
          {open === 'day' && <Drop label="Which day" onClose={close}><MonthGrid value={draft.date} today={today} max={today} busy={(d) => busy.has(d)} focus onPick={(date) => { food.adjust({ date }); close() }} /></Drop>}
        </span>
        <span className="answer">
          <Fact {...f} id="time" label={`Time: ${when}`}>{draft.rough ? '~ ' : ''}{when}</Fact>
          {open === 'time' && (
            <Drop label="When" onClose={close}>
              <div className="choices">
                {mealParts.map((p) => <Choice key={p.id} on={draft.rough && part.id === p.id} off={p.from * 60 > over} onClick={() => { food.adjust({ time: timeOf(Math.min(over, p.at * 60)), rough: true }); close() }}>{p.name}</Choice>)}
                <Exact value={draft.time} label="Exact time" onSet={(time) => { food.adjust({ time }); close() }} />
              </div>
            </Drop>
          )}
        </span>
      </div>
      <div className="acts">
        {asking ? <button type="button" className="act" onClick={food.cancel}>Stop</button> : (
          <>
            {(!of || dirty) && <button type="button" className="solid" data-save disabled={!draft.items.length} onClick={food.save}>{of ? 'Save changes' : 'Log meal'}</button>}
            {of && <button type="button" className="act" onClick={() => food.remove(of)}>Delete</button>}
            <button type="button" className="act" data-save={(of && !dirty) || undefined} onClick={food.cancel}>{of && !dirty ? 'Close' : 'Cancel'}</button>
          </>
        )}
      </div>
    </>
  )
}

/** Every food with its numbers, to check and type over. */
export function Table({ food }: { food: FoodState }) {
  const draft = food.draft!
  const { asking, near, usuals } = food
  const { items } = draft
  const foods = items.map(eaten)
  const guessed = foods.some((f) => f.estimated.length > 0)
  const sum = gramsOf(foods)
  const [tell, setTell] = useState('')
  useEffect(() => {
    if (!asking) setTell('')
  }, [asking])
  const list = useRef<HTMLUListElement>(null)
  const count = useRef(items.length)
  // A food that was just added is in sight.
  useEffect(() => {
    if (items.length > count.current && list.current) list.current.scrollTop = list.current.scrollHeight
    count.current = items.length
  }, [items.length])
  const usual = usuals.find((u) => u.id === draft.usual)
  const same = usual && JSON.stringify(usual.foods) === JSON.stringify(foods) && usual.name === draft.name
  return (
    <div className="table">
      <div className="table-head">
        <span>{guessed ? '~ is a guess' : ''}</span>
        <span><small>kcal</small><b>{isBlank(foods) ? '–' : kcalText(foods).replace(' kcal', '')}</b></span>
        {macros.map(({ id, name }) => <span key={id} className={id}><small>{name}</small><b>{isBlank(foods) ? '–' : guessText(Math.round(sum[id]), isGuess(foods, id))}</b></span>)}
      </div>
      <ul ref={list}>
        {items.map((item, i) => <Line key={item.key} item={item} now={foods[i]} food={food} near={near === item.key} />)}
      </ul>
      {isBlank(foods) && draft.of && !asking ? (
        <div className="lift-line tell"><span>Type its numbers above, or</span><button type="button" className="lift-add" {...still} onClick={() => void food.fill([draft.of!])}>Ask Claude</button></div>
      ) : asking ? <p className="table-asking" role="status">Claude is {asking === 'fix' ? 'putting it right' : 'still adding'}<Dots /></p> : (
        <div className="lift-line tell">
          <input
            data-tell value={tell} maxLength={300} placeholder={guessed ? 'Off or missing? Tell Claude' : 'Something missing? Tell Claude'} aria-label="Tell Claude what is off or missing" autoComplete="off"
            onChange={(e) => setTell(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && tell) {
                e.stopPropagation()
                setTell('')
              }
              if (e.key !== 'Enter' || !tell.trim()) return
              e.preventDefault()
              e.stopPropagation()
              e.currentTarget.blur()
              food.fix(tell)
            }}
          />
          {tell.trim() ? <button type="button" className="lift-add" {...still} onClick={() => food.fix(tell)}>Ask</button> : items.length < MOST_FOODS && <button type="button" className="lift-add" {...still} onClick={food.add}>Add by hand</button>}
        </div>
      )}
      {food.trouble ? <p className="lift-hint" role="alert">{food.trouble}</p> : !asking && (
        <div className="table-foot">
          {usual && same ? <button type="button" className="quiet" onClick={() => food.unkeep(usual)}>Not a usual meal any more</button> : (
            <label className="usual"><input type="checkbox" checked={draft.keep} onChange={(e) => food.adjust({ keep: e.target.checked })} /><i />{usual ? 'Change the usual meal too' : 'Keep as a usual meal'}</label>
          )}
        </div>
      )}
    </div>
  )
}

function Line({ item, now, food, near }: { item: Item; now: Food; food: FoodState; near: boolean }) {
  const facts = [amountBeside(now.amount), now.grams && !/\d\s*(g|ml)\b/i.test(now.amount) ? `${now.grams} g` : ''].filter(Boolean).join(', ')
  const name = now.name || 'this food'
  const calories = Math.round(caloriesOf(now))
  return (
    <li data-near={near || undefined} onPointerEnter={() => food.setNear(item.key)} onPointerLeave={() => food.setNear(null)}>
      <span className="food-name">
        <input
          data-food-name aria-label="Food" placeholder="Food" maxLength={120} spellCheck={false} autoComplete="off" value={item.food.name} onChange={(e) => food.rename(item.key, e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur() } }}
        />
        {facts && <span>{facts}</span>}
      </span>
      <Number label={`Calories in ${name}`} value={calories} blank={now.unknown} guess={isRough([now])} most={LIMITS.calories} step={10} what="calories" onSet={(v) => food.type(item.key, 'calories', v)} />
      {macros.map(({ id, name: macro }) => <Number key={id} label={`${macro} in ${name}, grams`} value={now[id]} blank={now.unknown} guess={now.estimated.includes(id)} most={5000} step={1} what={id} onSet={(v) => v !== null && food.type(item.key, id, v)} />)}
      <button type="button" className="lift-drop" aria-label={`Take ${name} away`} {...still} onClick={() => food.throwOff(item.key)}><svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button>
    </li>
  )
}

/** One number. Once you type over it, it is yours and loses its ~. Pull it sideways, step it with the arrow keys, or type. */
function Number({ label, value, blank, guess, most, step, what, onSet }: { label: string; value: number; /** Nobody knows it yet. */ blank?: boolean; guess: boolean; most: number; step: number; what: Count; onSet: (value: number | null) => void }) {
  const [text, setText] = useState<string | null>(null)
  const el = useRef<HTMLInputElement>(null)
  const left = useRef(false)
  const fit = (v: number) => Math.min(most, Math.max(0, v))
  const settle = () => {
    const read = text?.replace(',', '.').match(/\d+(\.\d+)?|\.\d+/)?.[0]
    if (!left.current && text !== null) {
      if (read !== undefined) onSet(fit(parseFloat(read)))
      else if (!text.trim() && what === 'calories') onSet(null)
    }
    left.current = false
    setText(null)
  }
  return (
    <input
      ref={el} className="count" data-count data-guess={guess || undefined} data-what={what} inputMode="decimal" aria-label={blank ? `${label}, not known yet` : guess ? `${label}, a guess` : label} autoComplete="off" placeholder={blank ? '–' : undefined} value={text ?? (blank ? '' : guessText(value, guess))}
      onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={settle}
      onKeyDown={(e) => {
        const by = { ArrowUp: step, ArrowDown: -step }[e.key]
        if (by) {
          e.preventDefault()
          setText(null)
          onSet(fit(parseFloat(text === null ? gramText(value) : text.replace(/[^\d.]/g, '') || '0') + by))
        } else if (e.key === 'Enter' || e.key === 'Escape') {
          // Enter keeps the number; the next one logs the meal. Escape leaves it as it was.
          e.preventDefault()
          e.stopPropagation()
          if (e.key === 'Escape') left.current = true
          e.currentTarget.blur()
        }
      }}
      // A press may be the start of a pull. Only a click goes into the field.
      onMouseDown={(e) => { if (document.activeElement !== el.current) e.preventDefault() }} onDragStart={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button) return
        const from = { x: e.clientX, value }
        let pulled = false
        const move = (ev: PointerEvent) => {
          const dx = ev.clientX - from.x
          if (!pulled && Math.abs(dx) < 5) return
          if (!pulled) {
            pulled = true
            el.current?.blur()
            document.documentElement.classList.add('winding')
          }
          onSet(fit(Math.round(from.value + Math.round(dx / 5) * step)))
        }
        const end = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', end)
          window.removeEventListener('pointercancel', end)
          document.documentElement.classList.remove('winding')
          if (!pulled) el.current?.focus({ preventScroll: true })
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', end)
        window.addEventListener('pointercancel', end)
      }}
    />
  )
}
