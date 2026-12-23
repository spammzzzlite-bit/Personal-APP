import { useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { dayText } from '../data/dates'
import type { Food, Meal } from '../data/format'
import { Said, Unreadable } from '../health/GymPanel'
import { mealParts } from '../day/parts'
import { Roughly } from '../health/Roughly'
import { TimeField } from '../health/TimeField'
import { aboutTime } from '../health/workouts'
import { MOST_FOODS } from './ask'
import { Dish } from './Dish'
import { eaten, fitting, gramText, guessText, macros, mealsOn, sumText, type Item, type Ready } from './meals'
import { readPhoto } from './photo'
import type { FoodState } from './useFood'

interface Props {
  food: FoodState
  title: Ref<HTMLHeadingElement>
  onBackups: () => void
}

/** The left of Food: what you ate, in words, and the numbers to check. */
export function FoodPanel({ food, title, onBackups }: Props) {
  const { store, draft, asking, day, today, pinned, hovered, meals } = food
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  if (draft && (draft.items.length || asking !== 'new')) return <Check food={food} title={title} />
  if (draft) return <Waiting food={food} title={title} />

  const list = mealsOn(meals, day)
  const steady = !hovered || hovered === (pinned ?? today)
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{food.forShelf ? 'What do you eat often?' : day === today ? 'What did you eat?' : dayText(day, today)}</h1>
      <Box food={food} />
      {food.trouble ? (
        <div className="trouble" role="alert">
          <p>{food.trouble}</p>
          <div className="acts">
            <button type="button" className="quiet" onClick={food.byHand}>Enter numbers yourself</button>
            {(food.words || food.photo) && <button type="button" className="quiet" onClick={() => food.ask(food.words, food.photo)}>Try again</button>}
          </div>
        </div>
      ) : (
        <>
          <ul className="meals">
            {list.map((m) => <Row key={m.id} food={food} meal={m} />)}
          </ul>
          {!list.length && !food.forShelf && (
            <p className="hint">{day === today ? 'Type it, paste a photo, or take one from your shelf.' : steady ? 'Nothing logged. What you add now goes on this day.' : 'Nothing logged.'}</p>
          )}
        </>
      )}
      {steady && <Said store={store} said={food.said} undoable={food.undoable} undo={food.undo} />}
    </>
  )
}

/** The words, the photo and the camera. Your own meals appear as you type. */
function Box({ food }: { food: FoodState }) {
  const { words, usuals, meals, forShelf, trouble, camera } = food
  const chooser = useRef<HTMLInputElement>(null)
  const [at, setAt] = useState(0)
  const [open, setOpen] = useState(false)
  const own = useMemo(() => (forShelf ? [] : fitting(words, usuals, meals)), [words, usuals, meals, forShelf])
  useEffect(() => setAt(0), [words])
  const { setTryout } = food
  const shown = open && !!words.trim() && !trouble
  const tried = shown && at > 0 ? own[at - 1] : null
  useEffect(() => {
    setTryout(tried)
    return () => setTryout(null)
  }, [tried, setTryout])

  const box = useRef<HTMLDivElement>(null)
  const go = (i: number) => {
    const one: Ready | undefined = own[i - 1]
    if (!one) return food.ask(words, null)
    const r = box.current!.getBoundingClientRect()
    const k = r.width / box.current!.offsetWidth
    food.logAgain(one, { x: (r.left + 60 * k) / k, y: (r.top + 20 * k) / k })
  }
  const choose = async (file?: File) => {
    if (!file) return
    try {
      food.use(await readPhoto(file))
    } catch (e) {
      food.setTrouble((e as Error).message)
    }
  }
  return (
    <div ref={box} className="box" onFocus={() => setOpen(true)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <div className="box-line">
        <input
          data-box
          value={words}
          maxLength={500}
          placeholder={forShelf ? 'Oats with milk and a banana' : '2 rotis, dal and a lassi'}
          aria-label="What you ate"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={shown}
          aria-controls="own-meals"
          aria-activedescendant={shown ? `own-${at}` : undefined}
          onChange={(e) => {
            food.setWords(e.target.value)
            if (trouble) food.setTrouble(null)
          }}
          onKeyDown={(e) => {
            const by = { ArrowDown: 1, ArrowUp: -1 }[e.key]
            if (by && shown) {
              e.preventDefault()
              setAt((at + by + own.length + 1) % (own.length + 1))
            }
            if (e.key !== 'Enter' || !words.trim()) return
            e.preventDefault()
            e.currentTarget.blur()
            go(at)
          }}
        />
        <button type="button" className="tool" aria-label="Choose a photo" title="Choose a photo" onClick={() => chooser.current?.click()}>
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="3" y="4.5" width="20" height="17" rx="4" /><path d="M4 18L10 12L14.5 16.5L17 14L22.5 19.5" /><circle cx="17.5" cy="9.5" r="1.6" /></svg>
        </button>
        <button type="button" className="tool" aria-label="Take a photo" title="Take a photo" aria-pressed={camera} onClick={() => food.setCamera(!camera)}>
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M3 9.5Q3 7 5.5 7H8L10 4H16L18 7H20.5Q23 7 23 9.5V18.5Q23 21 20.5 21H5.5Q3 21 3 18.5Z" /><circle cx="13" cy="13.5" r="4" /></svg>
        </button>
        <input ref={chooser} type="file" accept="image/*" hidden onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {shown && (
        <ul id="own-meals" className="own" role="listbox" onPointerDown={(e) => e.preventDefault()}>
          <li id="own-0" role="option" aria-selected={at === 0} onPointerEnter={() => setAt(0)} onClick={() => go(0)}>
            <b>Ask Claude</b><span>for an estimate</span>
          </li>
          {own.map((r, i) => (
            <li key={r.key} id={`own-${i + 1}`} role="option" aria-selected={at === i + 1} onPointerEnter={() => setAt(i + 1)} onClick={() => go(i + 1)}>
              <svg width="30" height="30" viewBox="-15 -15 30 30" aria-hidden="true"><Dish foods={r.foods} r={14} /></svg>
              <b>{r.name}</b><span>log again</span>
            </li>
          ))}
          <li role="option" aria-selected={false} className="by-hand" onClick={food.byHand}>Enter the numbers yourself</li>
        </ul>
      )}
    </div>
  )
}

function Row({ food, meal }: { food: FoodState; meal: Meal }) {
  const { chosen, near } = food
  const open = chosen === meal.id
  return (
    <li data-near={near === meal.id || undefined} data-open={open || undefined} onPointerEnter={() => food.setNear(meal.id)} onPointerLeave={() => food.setNear(null)}>
      <button type="button" className="meal" aria-expanded={open} onClick={() => food.pick(meal.id)}>
        <b>{meal.name}</b>
        <span>{aboutTime(meal.time, meal.rough)}</span>
      </button>
      {open && (
        <div className="meal-open">
          <p>{sumText(meal.foods)}</p>
          <div className="acts">
            <button type="button" className="quiet" onClick={() => food.edit(meal)}>Edit</button>
            <button type="button" className="quiet" onClick={() => food.remove(meal)}>Delete</button>
            {!food.usuals.some((u) => u.id === meal.usual) && <button type="button" className="quiet" onClick={() => food.keepIt(meal)}>Keep on shelf</button>}
          </div>
        </div>
      )}
    </li>
  )
}

/** Claude is working and nothing has arrived yet. */
function Waiting({ food, title }: { food: FoodState; title: Ref<HTMLHeadingElement> }) {
  const { draft, photo } = food
  return (
    <>
      <h1 ref={title} tabIndex={-1} className="asked">{draft!.name || (photo ? 'Your photo' : '')}</h1>
      <p className="working-on" role="status">Claude is {photo ? 'looking' : 'working it out'}<i /><i /><i /></p>
      <div className="acts">
        <button type="button" className="quiet" onClick={food.cancel}>Stop</button>
        <button type="button" className="quiet" onClick={food.byHand}>Enter numbers yourself</button>
      </div>
    </>
  )
}

/** The numbers, to check before they are saved. */
function Check({ food, title }: { food: FoodState; title: Ref<HTMLHeadingElement> }) {
  const draft = food.draft!
  const { today, asking, near } = food
  const picker = useRef<HTMLInputElement>(null)
  const [off, setOff] = useState('')
  const { kind, of, items } = draft
  const foods = items.map(eaten)
  const guessed = foods.some((f) => f.estimated.length > 0)
  const enter = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.blur()
  }
  useEffect(() => {
    if (!asking) setOff('')
  }, [asking])
  return (
    <div className="check" data-many={items.length > 5 || undefined} data-full={items.length > 6 || undefined}>
      <h1 ref={title} tabIndex={-1}>
        <textarea rows={1} aria-label="Name of the meal" placeholder="Name it" maxLength={120} spellCheck={false} value={draft.name} onChange={(e) => food.adjust({ name: e.target.value.replace(/\n/g, ' ') })} onKeyDown={enter} />
      </h1>
      <div className="when">
        {kind === 'usual' ? (
          of ? 'On your shelf' : 'For your shelf'
        ) : (
          <>
            <span className="date">
              <button type="button" className="token" onClick={() => picker.current?.showPicker()}>{draft.date === today ? 'Today' : dayText(draft.date, today)}</button>
              <input ref={picker} type="date" tabIndex={-1} aria-hidden="true" max={today} value={draft.date} onChange={(e) => e.target.value && e.target.value <= today && food.adjust({ date: e.target.value })} />
            </span>
            {draft.rough ? 'around' : 'at'}
            <TimeField value={draft.time} label="Time you ate" onSet={(time) => food.adjust({ time })} onKeyDown={enter} />
          </>
        )}
      </div>
      {kind === 'meal' && <Roughly choices={mealParts} time={draft.time} rough={draft.rough} isToday={draft.date === today} onSet={(time) => food.adjust({ time, rough: true })} />}
      <table>
        <thead>
          <tr>
            <th scope="col">{guessed ? 'Claude’s estimate' : 'Grams of'}</th>
            {macros.map((m) => <th key={m.id} scope="col">{m.name}</th>)}
            <td />
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <Line key={item.key} item={item} now={foods[i]} food={food} near={near === item.key} enter={enter} />
          ))}
        </tbody>
      </table>
      <div className="under-table">
        {draft.gone && <button type="button" className="quiet" onClick={food.putBack}>Put {draft.gone.item.food.name || 'it'} back</button>}
        {!asking && items.length < MOST_FOODS && <button type="button" className="quiet" onClick={food.add}>Add a food</button>}
        {guessed && !(items.length > 6 && draft.gone) && <span>~ is a guess. Type over any number.</span>}
      </div>
      {asking ? (
        <p className="working-on" role="status">Claude is {asking === 'fix' ? 'putting it right' : 'still adding'}<i /><i /><i /></p>
      ) : (
        guessed && (
          <input
            className="off" value={off} maxLength={300} placeholder="Something off? Tell Claude" aria-label="Tell Claude what is off" autoComplete="off"
            onChange={(e) => setOff(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && off.trim()) food.fix(off)
              enter(e)
            }}
          />
        )
      )}
      {food.trouble && <p className="trouble" role="alert">{food.trouble}</p>}
      <div className="acts">
        <button type="button" className="solid" data-save disabled={!items.length || !!asking} onClick={food.save}>
          {of ? 'Save changes' : kind === 'usual' ? 'Keep on shelf' : 'Log meal'}
        </button>
        {of && kind === 'meal' && <button type="button" className="quiet" onClick={() => food.remove(of as Meal)}>Delete</button>}
        {of && kind === 'usual' && <button type="button" className="quiet" onClick={() => food.takeOff(of)}>Take off shelf</button>}
        {!of && kind === 'meal' && !draft.usual && (
          <label className="keep"><input type="checkbox" checked={draft.keep} onChange={(e) => food.adjust({ keep: e.target.checked })} /><i />Keep on shelf</label>
        )}
        <button type="button" className="quiet" onClick={food.cancel}>{asking ? 'Stop' : 'Cancel'}</button>
      </div>
    </div>
  )
}

function Line({ item, now, food, near, enter }: { item: Item; now: Food; food: FoodState; near: boolean; enter: (e: React.KeyboardEvent<HTMLElement>) => void }) {
  const facts = [now.amount, now.grams && !/\d\s*(g|ml)\b/i.test(now.amount) ? `${now.grams} g` : ''].filter(Boolean).join(', ')
  return (
    <tr data-near={near || undefined} onPointerEnter={() => food.setNear(item.key)} onPointerLeave={() => food.setNear(null)}>
      <th scope="row">
        <input data-food-name aria-label="Food" placeholder="Food" maxLength={120} spellCheck={false} value={item.food.name} onChange={(e) => food.rename(item.key, e.target.value)} onKeyDown={enter} />
        {facts && <span>{facts}</span>}
      </th>
      {macros.map(({ id, name }) => (
        <td key={id}>
          <Grams label={`${name} in ${now.name || 'this food'}, grams`} value={now[id]} guess={now.estimated.includes(id)} onChange={(g) => food.type(item.key, id, g)} />
        </td>
      ))}
      <td className="away">
        <button type="button" aria-label={`Take ${now.name || 'this food'} off`} onClick={() => food.throwOff(item.key)}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg>
        </button>
      </td>
    </tr>
  )
}

/** One number. Once you type over it, it is yours and loses its ~. */
function Grams({ label, value, guess, onChange }: { label: string; value: number; guess: boolean; onChange: (grams: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  const settle = () => {
    const read = text?.replace(',', '.').match(/\d+(\.\d+)?|\.\d+/)?.[0]
    if (read !== undefined) onChange(Number(read))
    setText(null)
  }
  return (
    <input
      className="grams" data-grams data-guess={guess || undefined} inputMode="decimal" aria-label={guess ? `${label}, a guess` : label} autoComplete="off"
      value={text ?? guessText(value, guess)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={settle}
      onKeyDown={(e) => {
        const by = { ArrowUp: 1, ArrowDown: -1 }[e.key]
        if (by) {
          e.preventDefault()
          setText(null)
          onChange(Math.max(0, Number(text === null ? gramText(value) : text.replace(/[^\d.]/g, '')) + by))
        }
        if (e.key === 'Escape') {
          e.stopPropagation()
          setText(null)
          const el = e.currentTarget
          setTimeout(() => el.blur())
        }
        if (e.key !== 'Enter') return
        // Enter keeps the number; the next Enter logs the meal.
        e.preventDefault()
        e.stopPropagation()
        e.currentTarget.blur()
      }}
    />
  )
}
