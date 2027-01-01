import { askLater } from '../data/away'
import { ONLINE } from '../data/where'
import { PHOTO } from './ask'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Aim, Count, Food, Meal, Target, Usual } from '../data/format'
import { LIMITS, MOST } from '../data/format'
import { minutesNow } from '../data/dates'
import { setChoice, remove as removeOne, removeMeal, removeUsual, save as saveOne, saveMeal, saveUsual, useStore } from '../data/store'
import { byTab, useDays, useToday } from '../health/useDays'
import { sayingOn, useUndo } from '../health/useUndo'
import { latestStart, minutesOf, NIGHT, timeOf } from '../health/workouts'
import { targetOn } from '../weight/trend'
import { logged } from '../health/notes'
import { MOST_FOODS } from './ask'
import { estimate } from './estimate'
import { kindOf } from './kinds'
import { eaten, hasGaps, isOpen, itemsOf, mealsOn, type Item, type Ready } from './meals'
import { portionOf, type Known } from './portions'
import type { Photo } from './photo'
import { gapsText, withRest } from './given'
import { isChar, keyDid, Letters, lineDone, intoField } from '../words/letters'
import { hiddenIn, hideOf, offersFor, sameMeal, slotOf, slots, type Offer, type SlotId } from './slots'

/** What you are writing down, or looking into, and is not saved like this yet. */
export interface Draft {
  /** The meal being changed, or null for a new one. */
  of: Meal | null
  /** The usual meal it is. */
  usual?: string
  date: string
  time: string
  /** You only know roughly when it was. */
  rough: boolean
  /** The time you gave. Without one it is the usual time, which another day may change. */
  given: { time: string; rough: boolean } | null
  name: string
  items: Item[]
  /** Keep it as a usual meal, or let the usual one change with it. */
  keep: boolean
}
/** What the page shows of every food and every day. */
export type Lens = Count
/** How much of something you can pull it to. */
export const PORTION = { least: 0.25, most: 4 }
const quarters = (times: number) => Math.min(PORTION.most, Math.max(PORTION.least, Math.round(times * 4) / 4))

const nowTime = () => timeOf(Math.floor(minutesNow() / 5) * 5)
const listOf = (foods: Food[]) => foods.map((f) => f.name).join(', ').slice(0, 60)
const short = (name: string) => (name.length > 26 ? `${name.slice(0, 24).trimEnd()}…` : name)
/** A meal by its words alone. Its numbers can come later, and until then nothing counts them as none. */
const wordsAlone = (name: string): Food => ({ ...emptyFood(name), unknown: true })
/**
 * Keeps words as a meal without numbers, on its day, and gives it back so that it can be undone. Without an hour you gave
 * it is roughly then. What stands beside every sum, and one click for the numbers, is on the page of Food.
 */
export function keepWithoutNumbers(name: string, time: string, date: string, rough = true): Meal {
  const at = new Date().toISOString()
  const said = name.trim().replace(/\s+/g, ' ').slice(0, 200)
  const meal: Meal = { id: crypto.randomUUID(), date, time, ...(rough ? { rough } : {}), name: said[0].toUpperCase() + said.slice(1), foods: [wordsAlone(said)], created: at, changed: at }
  saveMeal(meal)
  return meal
}
const emptyFood = (name: string): Food => ({ name, amount: '', protein: 0, carbs: 0, fat: 0, estimated: [], drawing: kindOf(name) })
const foodsOf = (d: Draft) => d.items.map(eaten).map((f) => ({ ...f, name: f.name.trim() || 'Food' }))
const opened = (m: Meal): Draft => {
  const time = { time: m.time, rough: !!m.rough }
  return { of: m, usual: m.usual, date: m.date, ...time, given: time, name: m.name, items: itemsOf(m.foods), keep: false }
}
/** Whether there is anything to save. A new meal always has. */
export function changed(d: Draft): boolean {
  const { of } = d
  if (!of) return true
  return d.keep || d.date !== of.date || d.time !== of.time || d.rough !== !!of.rough || d.name.trim() !== of.name || JSON.stringify(d.items.map(eaten)) !== JSON.stringify(itemsOf(of.foods).map(eaten))
}

/** The hour you mostly have this meal at, once you had it before. */
function usualTime(meals: Meal[], r: Pick<Ready, 'name' | 'usual'>): string | null {
  const times = meals.filter((m) => (r.usual ? m.usual === r.usual : m.name === r.name)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7).map((m) => m.time).sort()
  return times[Math.floor(times.length / 2)] ?? null
}
/**
 * When a meal was, if you don't say. During the day that is now. At night and for another day it is the hour you usually have it
 * at. Something new at night is roughly the meal of that hour, or simply now once that was had, and so is the same thing again.
 * On another day it is the first time of the day that has nothing yet.
 */
export function timeFor(meals: Meal[], date: string, today: string, { slot, r, at }: { slot?: SlotId | null; r?: Pick<Ready, 'name' | 'usual'>; at?: string } = {}): { time: string; rough: boolean } {
  const here = slotOf(nowTime())
  if (date === today && minutesNow() < NIGHT * 60 && (!slot || here === slot)) return { time: nowTime(), rough: false }
  const latest = latestStart(date)
  const had = mealsOn(meals, date)
  const empty = (id: SlotId) => !had.some((m) => slotOf(m.time) === id)
  const again = !!r && had.some((m) => sameMeal(m, r))
  const usual = at ?? (slot || !r || again ? null : usualTime(meals, r))
  const free = slots.find((s) => empty(s.id) && s.from * 60 < latest) ?? slots.filter((s) => s.from * 60 < latest).at(-1) ?? slots[0]
  const part = slot ?? (date !== today ? free.id : !again && empty(here) ? here : null)
  const time = usual ? minutesOf(usual) : part ? slots.find((s) => s.id === part)!.at * 60 : minutesOf(nowTime())
  return { time: timeOf(Math.min(time, latest)), rough: true }
}

/** Everything Food remembers while you use it. What it saves lives in data/store.ts. */
export function useFood() {
  const store = useStore()
  const { meals, usuals, targets } = store
  /** The meals you don't want offered. */
  const hidden = useMemo(() => hiddenIn(store.settings), [store.settings])
  const today = useToday()
  const [draft, showDraft] = useState<Draft | null>(null)
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, draft?.date)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo('food')

  const [words, setWords] = useState('')
  /** The time of day you are typing for, if you said so. */
  const [slot, setSlot] = useState<SlotId | null>(null)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [camera, setCamera] = useState(false)
  /** Claude is working: on a new meal, or on putting this one right. */
  const [asking, setAsking] = useState<'new' | 'fix' | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  /** The meal or food you are pointing at. */
  const [near, setNear] = useState<string | null>(null)
  /** A usual meal you point at, tried out among the others. */
  const [tryout, setTryout] = useState<(Ready & { time: string; slot?: SlotId }) | null>(null)
  const [lens, setLens] = useState<Lens>('calories')
  /** A meal that is being pulled for more or less of it. */
  const [pulling, setPulling] = useState<{ id: string; times: number } | null>(null)
  /** A target that is being pulled. */
  const [aiming, setAiming] = useState<{ what: Aim; value: number } | null>(null)
  /** The day something was logged on last, so that its bar shows it. */
  const [burst, setBurst] = useState<{ key: number; date: string } | null>(null)
  const stop = useRef<() => void>(() => undefined)
  /** What Claude says of the meals that had no numbers, by their id. Nothing of it is saved before you say so. */
  const [filled, setFilled] = useState<ReadonlyMap<string, Food[]>>(new Map())
  const [filling, setFilling] = useState<string | null>(null)
  const stopFilling = useRef<() => void>(() => undefined)

  /** The draft as it is right now, and how it was before each change. A row of small changes of one kind is one step to take back. */
  const now = useRef<Draft | null>(null)
  const steps = useRef<{ was: Draft; kind: string; at: number }[]>([])
  const setDraft = useCallback((next: Draft | null | ((d: Draft | null) => Draft | null), kind: string | null = '') => {
    const was = now.current
    const to = typeof next === 'function' ? next(was) : next
    if (to === was) return
    const last = steps.current.at(-1)
    if (!to || !was) steps.current = []
    // What comes in from Claude is no step of yours.
    else if (kind === null) void 0
    else if (kind && last?.kind === kind && performance.now() - last.at < 800) last.at = performance.now()
    else steps.current.push({ was, kind, at: performance.now() })
    now.current = to
    showDraft(to)
  }, [])

  const quiet = useCallback(() => {
    setSaid(null)
    setTrouble(null)
  }, [setSaid])
  /** Nothing is being written any more. */
  const clear = useCallback(() => {
    stop.current()
    setAsking(null)
    setDraft(null)
    setPhoto(null)
    setCamera(false)
    setNear(null)
    setTryout(null)
    setSlot(null)
  }, [setDraft])

  // The meal you are looking into may be changed somewhere else meanwhile, like in the Calendar.
  useEffect(() => {
    const d = now.current
    if (!d?.of) return
    const is = meals.find((m) => m.id === d.of!.id)
    if (!is) return setDraft(null)
    if (is === d.of || is.changed === d.of.changed) return
    if (!changed(d)) steps.current = []
    now.current = changed(d) ? { ...d, of: is } : opened(is)
    showDraft(now.current)
  }, [meals, setDraft, draft?.of])

  /** Something half written makes room. It isn't lost: undo brings it back. */
  const putAside = useCallback(
    (words: string) => {
      const was = now.current
      if (was?.items.length && changed(was)) did(words, 'Here it is again.', () => setDraft(was))
    },
    [did, setDraft],
  )
  const blank = useCallback(
    (r?: Ready, at?: string): Draft => {
      const date = pinned ?? today
      const time = timeFor(meals, date, today, { slot, r, at })
      return { of: null, usual: r?.usual, date, ...time, given: slot || at ? time : null, name: r?.name ?? '', items: itemsOf(r?.foods ?? []), keep: false }
    },
    [meals, pinned, today, slot],
  )

  const ask = useCallback(
    (text: string, picture: Photo | null) => {
      text = text.trim()
      if (!text && !picture) return
      stop.current()
      const control = new AbortController()
      stop.current = () => control.abort()
      quiet()
      setCamera(false)
      setTryout(null)
      setPhoto(picture)
      setWords(text)
      setAsking('new')
      setDraft(null)
      setDraft({ ...blank(), name: text })
      void estimate({ text, photo: picture?.data }, control.signal, (told) => {
        if ('name' in told) setDraft((d) => d && { ...d, name: told.name || d.name }, null)
        else if ('food' in told) setDraft((d) => d && { ...d, items: [...d.items, ...itemsOf([told.food])] }, null)
        else if ('done' in told) {
          // The foods are there already; only what differs is changed.
          setDraft((d) => d && { ...d, name: told.done.name, items: told.done.foods.map((food, i) => (d.items[i]?.food.name === food.name ? { ...d.items[i], food: d.items[i].times === 1 ? food : d.items[i].food } : itemsOf([food])[0])) }, null)
          setAsking(null)
          setWords('')
        } else {
          setAsking(null)
          setDraft(null)
          setTrouble(told.text)
        }
      })
    },
    [blank, quiet, setDraft],
  )
  const fix = useCallback(
    (what: string) => {
      const was = now.current
      if (!was || !what.trim()) return
      stop.current()
      const control = new AbortController()
      stop.current = () => control.abort()
      quiet()
      setAsking('fix')
      void estimate({ text: was.name, photo: photo?.data, before: was.items.map(eaten), fix: what }, control.signal, (told) => {
        if ('done' in told) {
          setDraft((d) => {
            if (!d) return d
            // What stays keeps its place.
            const left = [...d.items]
            const items = told.done.foods.map((food) => {
              const at = left.findIndex((i) => i.food.name.toLowerCase() === food.name.toLowerCase())
              return at < 0 ? itemsOf([food])[0] : { key: left.splice(at, 1)[0].key, food, times: 1 }
            })
            return { ...d, name: d.of ? d.name : told.done.name, items }
          })
          setAsking(null)
        } else if ('trouble' in told) {
          setAsking(null)
          setTrouble(told.text)
        }
      })
    },
    [photo, quiet, setDraft],
  )
  const cancel = useCallback(() => {
    // Stopping a question keeps the words; stopping a correction keeps the meal.
    if (asking === 'fix') {
      stop.current()
      return setAsking(null)
    }
    if (asking !== 'new') putAside(now.current?.of ? 'Left as it was.' : 'Not logged.')
    clear()
    setTrouble(null)
  }, [asking, clear, putAside])

  /** Words alone as a meal of a day, with its undo. Home's evening keeps one this way too. */
  const keepNamed = useCallback((name: string, time: string, date: string, rough = true) => {
    const meal = keepWithoutNumbers(name, time, date, rough)
    did(`${short(meal.name)} kept, without numbers.`, `${short(meal.name)} taken back.`, () => removeMeal(meal.id))
    return meal
  }, [did])
  /** What was typed is kept as it is, and its numbers come later or never. */
  const keepWords = useCallback(() => {
    const said = (now.current && !now.current.of ? now.current.name : words).trim()
    const seen = ONLINE ? photo?.data : undefined
    const name = said || (seen ? PHOTO : '')
    if (!name) return
    const at = blank()
    clear()
    setTrouble(null)
    setWords('')
    setBurst({ key: Date.now(), date: at.date })
    setPinned(at.date === today ? null : at.date)
    const meal = keepNamed(name, at.time, at.date, at.rough)
    // Claude is on the laptop, and fills it in once that is on.
    if (ONLINE) void askLater(meal.id, { meal: meal.id, text: said, ...(seen ? { photo: seen } : {}) })
  }, [words, photo, blank, clear, keepNamed, setPinned, today])
  /** The meals nobody knows the numbers of, the latest first: the day you are on, and all the others. */
  const open = useMemo(() => meals.filter((m) => hasGaps(m.foods)).sort((a, b) => Number(b.date === day) - Number(a.date === day) || b.date.localeCompare(a.date) || a.time.localeCompare(b.time)), [meals, day])
  /** Asks Claude for all of them, one after the other, with nothing but their words. */
  const fill = useCallback(async (list: Meal[]) => {
    stopFilling.current()
    const control = new AbortController()
    stopFilling.current = () => control.abort()
    quiet()
    if (now.current?.of) clear()
    for (const m of list) {
      setFilling(m.id)
      let fine = false
      await estimate({ text: m.foods.filter((f) => f.unknown || (f.gaps?.length && !isOpen(m.foods))).map((f) => `${f.amount} ${f.name}`.trim()).join(', ') }, control.signal, (told) => {
        if (control.signal.aborted) return
        if ('done' in told) {
          fine = told.done.foods.length > 0
          if (fine) setFilled((all) => new Map(all).set(m.id, isOpen(m.foods) ? [...m.foods.filter((f) => !f.unknown), ...told.done.foods] : m.foods.map((f) => (f.gaps?.length ? withRest(f, told.done.foods) : f))))
        } else if ('trouble' in told) setTrouble(told.text)
      })
      if (control.signal.aborted) return
      if (!fine) break
    }
    setFilling(null)
  }, [quiet, clear])
  const leaveOpen = useCallback(() => {
    stopFilling.current()
    setFilling(null)
    setFilled(new Map())
    setTrouble(null)
  }, [])
  const keepFilled = useCallback(() => {
    const list = meals.filter((m) => filled.has(m.id) && hasGaps(m.foods))
    const at = new Date().toISOString()
    for (const m of list) saveMeal({ ...m, foods: filled.get(m.id)!, changed: at })
    leaveOpen()
    if (list.length) did(list.length > 1 ? `${list.length} meals have their numbers.` : `${short(list[0].name)} has its numbers.`, 'Without numbers again.', () => list.forEach(saveMeal))
  }, [meals, filled, leaveOpen, did])

  /** You know the numbers, or Claude can't be reached. */
  const byHand = useCallback(() => {
    stop.current()
    setAsking(null)
    setCamera(false)
    quiet()
    const name = words.trim()
    setDraft((d) => ({ ...(d && !d.of ? d : blank()), name, items: itemsOf([emptyFood(name)]) }))
    setWords('')
    setTimeout(() => document.querySelector<HTMLElement>(name ? '[data-count]' : '[data-food-name]')?.focus())
  }, [words, blank, quiet, setDraft])

  /** Opens a meal you logged: its foods, and everything about it. */
  const edit = useCallback(
    (m: Meal) => {
      if (now.current?.of?.id === m.id) return
      putAside('What you were writing was put aside.')
      const aside = !!now.current && changed(now.current)
      clear()
      setTrouble(null)
      if (!aside) setSaid(null)
      setHovered(null)
      setDraft(opened(m))
    },
    [clear, putAside, setDraft, setHovered, setSaid],
  )
  /** A usual meal, to change something about it before it is logged. */
  const prepare = useCallback(
    (r: Ready, at?: string) => {
      const next = blank(r, at)
      clear()
      quiet()
      setDraft(next)
    },
    [blank, clear, quiet, setDraft],
  )
  /** What is typed next is for that time of day. */
  const writeFor = useCallback((id: SlotId) => {
    setSlot(id)
    quiet()
    setTimeout(() => document.querySelector<HTMLElement>('[data-box]')?.focus())
  }, [quiet])

  const adjust = useCallback(
    ({ time, rough = false, ...by }: Partial<Pick<Draft, 'date' | 'time' | 'rough' | 'name' | 'keep'>>) =>
      setDraft((d) => {
        if (!d) return d
        const next = { ...d, ...by, ...(time ? { given: { time, rough } } : {}) }
        const at = next.given ?? timeFor(meals, next.date, today, { r: next })
        const latest = latestStart(next.date)
        return minutesOf(at.time) > latest ? { ...next, time: timeOf(latest), rough: true } : { ...next, ...at }
      }, time ? 'time' : Object.keys(by).join()),
    [meals, today, setDraft],
  )
  const change = useCallback((key: string, to: (item: Item) => Item, kind = '') => setDraft((d) => d && { ...d, items: d.items.map((i) => (i.key === key ? to(i) : i)) }, kind && `${kind} ${key}`), [setDraft])
  /** How much of it you had. Its numbers follow. */
  const portion = useCallback((key: string, times: number) => change(key, (i) => (i.times === quarters(times) ? i : { ...i, times: quarters(times) }), 'portion'), [change])
  /** How much of the whole meal you had. */
  const helping = useCallback((times: number) => setDraft((d) => d && { ...d, items: d.items.map((i) => ({ ...i, times: quarters(times) })) }, 'helping'), [setDraft])
  /** A number you typed is yours, no longer a guess. null takes your calories away, and they are worked out again. */
  const type = useCallback(
    (key: string, what: Count, value: number | null) =>
      change(key, (i) => {
        const { calories, unknown: _, gaps: were = [], ...known } = i.food
        const gaps = were.filter((m) => m !== what)
        const rest = { ...known, ...(gaps.length ? { gaps } : {}) }
        const estimated = i.food.estimated.filter((m) => m !== what)
        if (what === 'calories') return { ...i, food: value === null ? { ...rest, estimated } : { ...rest, estimated, calories: Math.min(LIMITS.calories, Math.max(0, value)) / i.times } }
        // Claude's calories were for Claude's numbers. Without them they are worked out from yours.
        const stale = calories === undefined || estimated.includes('calories')
        return { ...i, food: { ...rest, ...(stale ? {} : { calories }), [what]: Math.min(MOST, Math.max(0, value ?? 0)) / i.times, estimated: estimated.filter((m) => m !== 'calories') } }
      }, what),
    [change],
  )
  const rename = useCallback(
    (key: string, name: string) =>
      change(key, (i) => ({ ...i, food: { ...i.food, name, drawing: i.food.estimated.length || kindOf(name) === 'other' ? i.food.drawing : kindOf(name) } }), 'name'),
    [change],
  )
  const add = useCallback(() => {
    setDraft((d) => (d && d.items.length < MOST_FOODS ? { ...d, items: [...d.items, ...itemsOf([emptyFood('')])] } : d))
    setTimeout(() => [...document.querySelectorAll<HTMLElement>('[data-food-name]')].at(-1)?.focus())
  }, [setDraft])
  const throwOff = useCallback((key: string) => {
    setNear(null)
    setDraft((d) => d && { ...d, items: d.items.filter((i) => i.key !== key) })
  }, [setDraft])

  const land = useCallback(
    (date: string) => {
      setBurst({ key: Date.now(), date })
      setPinned(date === today ? null : date)
    },
    [setPinned, today],
  )
  const save = useCallback(() => {
    const d = now.current
    if (!d?.items.length || asking) return
    if (!changed(d)) return clear()
    const at = new Date().toISOString()
    const { of, date, time, rough } = d
    const foods = foodsOf(d)
    const name = d.name.trim() || listOf(foods)
    const was = usuals.find((u) => u.id === d.usual)
    const kept: Usual | null = d.keep ? (was ? { ...was, name, foods, changed: at } : { id: crypto.randomUUID(), name, foods, created: at, changed: at }) : null
    const usual = kept?.id ?? d.usual
    const { rough: _, ...rest } = of ?? {}
    const about = { date, time, ...(rough ? { rough } : {}), name, foods, ...(usual ? { usual } : {}), changed: at }
    const meal: Meal = of ? { ...(rest as Meal), ...about } : { id: crypto.randomUUID(), created: at, ...about }
    if (kept) saveUsual(kept)
    // Pinned is pinned, also when it was taken from what is offered before.
    if (kept && hidden.has(kept.name.toLowerCase())) setChoice(hideOf(kept), '')
    saveMeal(meal)
    const unkeep = () => void (kept && (was ? saveUsual(was) : removeUsual(kept.id)))
    if (of) did(kept && !was ? 'Changed, and pinned.' : 'Changed.', 'Changed back.', () => { saveMeal(of); unkeep() })
    else did(kept && !was ? `${short(name)}, logged and pinned.` : logged(short(name), meal.date, today), `${short(name)} taken back.`, () => { removeMeal(meal.id); unkeep() })
    land(date)
    clear()
    setTrouble(null)
  }, [asking, usuals, hidden, did, land, clear])

  /** One click, or one Enter: meals you had before, each as much of it as you said. What you are writing stays as it is. */
  const logKnown = useCallback(
    (all: Known[], when: { date?: string; slot?: SlotId; at?: string } = {}) => {
      const at = new Date().toISOString()
      const date = when.date ?? pinned ?? today
      const made = all.map(({ ready: r, times }): Meal => {
        const { time, rough } = timeFor(meals, date, today, { slot: when.slot, r, at: when.at })
        return { id: crypto.randomUUID(), date, time, ...(rough ? { rough } : {}), name: r.name, foods: portionOf(r.foods, times), ...(r.usual ? { usual: r.usual } : {}), created: at, changed: at }
      })
      setTrouble(null)
      setTryout(null)
      made.forEach(saveMeal)
      const names = made.map((m) => short(m.name)).join(' and ')
      const gaps = gapsText(made.flatMap((m) => m.foods))
      did(`${names} logged${gaps && `, ${gaps}`}.`, `${names} taken back.`, () => made.forEach((m) => removeMeal(m.id)))
      if (!now.current) {
        setWords('')
        setSlot(null)
        land(date)
      } else setBurst({ key: Date.now(), date })
    },
    [meals, pinned, today, did, land],
  )
  const logAgain = useCallback((r: Ready, when?: { date?: string; slot?: SlotId; at?: string }) => logKnown([{ ready: r, times: 1 }], when), [logKnown])
  /** What the keys 1 to 6 log while the line is empty: what is offered in the open row, as it stands there. */
  const quick = useRef<{ offer: Offer; slot: SlotId; n: number }[]>([])
  /** What the digits of the open row logged just now. */
  const letters = useRef(new Letters()).current
  const remove = useCallback(
    (m: Meal) => {
      removeMeal(m.id)
      clear()
      did(`${short(m.name)} deleted.`, `${short(m.name)} is back.`, () => saveMeal(m))
    },
    [clear, did],
  )
  const unkeep = useCallback(
    (u: Usual) => {
      removeUsual(u.id)
      did(`${short(u.name)} isn’t pinned any more.`, `${short(u.name)} is pinned again.`, () => saveUsual(u))
    },
    [did],
  )

  /** Pulling a meal of the day for more or less of it. It is saved when you let go. */
  const stretch = useCallback((m: Meal, times: number, exact = false) => setPulling({ id: m.id, times: exact ? times : quarters(times) }), [])
  const release = useCallback(
    (m: Meal, times: number | null, exact = false) => {
      setPulling(null)
      const by = times === null ? 1 : exact ? times : quarters(times)
      if (by === 1) return
      saveMeal({ ...m, foods: portionOf(m.foods, by), changed: new Date().toISOString() })
      did(`${by > 1 ? 'More' : 'Less'} ${short(m.name)}.`, 'Changed back.', () => saveMeal(m))
      setBurst({ key: Date.now(), date: m.date })
    },
    [did],
  )
  /** The meals of the day you look at, as they are while one of them is pulled. */
  const shown = useMemo(
    () => mealsOn(meals, day).map((m) => (pulling?.id === m.id ? { ...m, foods: portionOf(m.foods, pulling.times) } : filled.has(m.id) && hasGaps(m.foods) ? { ...m, foods: filled.get(m.id)! } : m)),
    [meals, day, pulling, filled],
  )
  const offers = useMemo(() => offersFor(usuals, meals, today, hidden), [usuals, meals, today, hidden])
  /** Takes one from what is offered. Nothing that was logged changes, and its name still finds it. */
  const hide = useCallback((o: Offer) => {
    setTryout(null)
    setChoice(hideOf(o), o.name.slice(0, 200))
    did(`${short(o.name)} isn’t offered any more. Type its name to log it.`, `${short(o.name)} is offered again.`, () => setChoice(hideOf(o), ''))
  }, [did])

  /** Targets are there only once you set one, for calories and for protein, and count from that day on. */
  const aimOn = useCallback(
    (what: Aim, date: string) => (aiming?.what === what && date >= today ? aiming.value : targetOn(targets, what, date)?.value ?? null),
    [targets, aiming, today],
  )
  const aim = useCallback(
    (what: Aim, value: number | null, done = true) => {
      if (!done) return setAiming({ what, value: value! })
      setAiming(null)
      const id = `${what}-${today}`
      const was = targets.find((t) => t.id === id) ?? null
      const is = targetOn(targets, what, today)?.value ?? null
      if (value === is) return
      const at = new Date().toISOString()
      saveOne('targets', { ...(was ?? { id, created: at }), what, date: today, value, changed: at } as Target)
      did(value === null ? 'Target taken away.' : 'Target set.', value === null ? 'Target is back.' : 'Target changed back.', () => (was ? saveOne('targets', was) : removeOne('targets', id)))
    },
    [targets, today, did],
  )

  const undo = useCallback(() => {
    // While something is being written it takes back the last change to that, and never what was saved before.
    if (!now.current) {
      clear()
      return takeBack()
    }
    const step = steps.current.pop()
    if (!step) return
    now.current = step.was
    showDraft(step.was)
  }, [clear, takeBack])
  const forget = useCallback(() => {
    clear()
    setPinned(null)
    forgetSteps()
  }, [clear, forgetSteps, setPinned])

  /** A click on a day looks at it, or moves the meal you are writing to it. One you only look into is closed. */
  const choose = useCallback(
    (date: string) => {
      if (date > today) return
      const d = now.current
      if (d && changed(d)) return asking === 'new' ? undefined : adjust({ date })
      if (d) clear()
      setPinned((was) => (was === date || date === today ? null : date))
      setSaid(null)
    },
    [today, asking, adjust, clear, setPinned, setSaid],
  )
  /** Leaving the page keeps what you were writing. */
  const leave = useCallback(() => {
    if (now.current && !changed(now.current)) clear()
    setPinned(null)
    setHovered(null)
    setNear(null)
    setTryout(null)
    setCamera(false)
    setSlot(null)
    setBack(0)
    setSaid(null)
  }, [clear, setPinned, setHovered, setBack, setSaid])
  /** Going to a day, or to a meal on it: arriving from another page, or running along the bars. */
  const look = useCallback(
    (date: string, id?: string) => {
      const m = id && meals.find((x) => x.id === id)
      if (m) edit(m)
      else if (now.current) {
        putAside('What you were writing was put aside.')
        clear()
      }
      setPinned(date === today ? null : date)
    },
    [today, meals, edit, putAside, clear, setPinned],
  )

  const use = useCallback(
    (p: Photo | null) => {
      setCamera(false)
      if (!p) return quiet()
      putAside('What you were writing was put aside.')
      setDraft(null)
      ask(words, p)
    },
    [ask, words, quiet, putAside, setDraft],
  )

  /** Keys that belong to Food. True when it used one. */
  const key = useCallback(
    (e: KeyboardEvent): boolean => {
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT'
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (target as HTMLInputElement).value)) {
        undo()
        return true
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return false
      if (e.key === 'Enter' && e.repeat) return true
      if (e.key === 'Enter' && target.closest('[role="dialog"]')) return false
      if (e.key === 'Escape') {
        // One thing at a time.
        if (camera) setCamera(false)
        else if (typing && (draft || !words)) {
          target.blur()
          setSlot(null)
        } else if (draft) cancel()
        else if (filling || filled.size) leaveOpen()
        else if (trouble || words) {
          setTrouble(null)
          setWords('')
          if (typing) target.blur()
        } else if (slot) setSlot(null)
        else if (lens !== 'calories') setLens('calories')
        else if (pinned) setPinned(null)
        else return false
        return true
      }
      // The numbers of the open row log what stands there, at once. "2 rotis" begins with one too: what goes on after it takes that back.
      const box = target.matches('[data-box]')
      if (!draft && !words && !camera && (!typing || box) && !target.closest('[role="dialog"]')) {
        const one = quick.current.find((q) => q.n === Number(e.key))
        const now = performance.now()
        const pressed = isChar(e) ? letters.press(e.key, now, /^[1-6]$/.test(e.key) && !!one, /^\d+$/) : (letters.end(), null)
        if (one && pressed?.acts) {
          if (e.repeat) return true
          e.preventDefault()
          logKnown([{ ready: one.offer, times: 1 }], { date: day, slot: one.slot, at: one.offer.time })
          letters.did(e.key, now, () => { takeBack(); lineDone() })
          keyDid(sayingOn('food'), () => { takeBack(); lineDone() })
          return true
        }
        if (pressed && !pressed.acts && pressed.word) {
          const word = pressed.text
          e.preventDefault()
          setSaid(null)
          flushSync(() => setWords(word))
          const field = document.querySelector<HTMLInputElement>('[data-box]')
          field?.focus()
          field?.setSelectionRange(word.length, word.length)
          return true
        }
      }
      // Enter logs, unless you walked to a button with Tab and mean that one.
      if (e.key === 'Enter' && draft && !asking && (typing || !byTab() || target.tagName !== 'BUTTON')) {
        // Leaving the field also takes the number that was typed.
        target.blur()
        setTimeout(() => document.querySelector<HTMLButtonElement>('[data-save]')?.click())
        return true
      }
      if (e.key === 'Enter' && !draft && !words && filled.size && !filling && (typing || !byTab() || target.tagName !== 'BUTTON')) return keepFilled(), true
      if (typing) return true
      // Whatever you start typing is a meal, or what to change about the one that is open.
      if (e.key.length === 1 && e.key !== ' ' && !camera && !target.closest('[role="dialog"]')) intoField(document.querySelector<HTMLInputElement>(draft ? '[data-tell]' : '[data-box]'))
      return !!target.closest('[data-arrows]')
    },
    [draft, camera, words, slot, trouble, lens, pinned, asking, undo, cancel, setPinned, filled, filling, keepFilled, leaveOpen, logKnown, takeBack, setSaid, day, meals],
  )

  return useMemo(
    () => ({
      store, meals, usuals, today, day, shown, offers, draft, pinned, hovered, back, said, undoable, words, slot, photo, camera, asking, trouble, near, tryout, lens, pulling, burst, open, filled, filling,
      setWords, setCamera, setTrouble, setNear, setTryout, setHovered, setBack, setLens, setSlot, ask, fix, use, cancel, byHand, keepWords, keepNamed, fill, leaveOpen, keepFilled, edit, prepare, writeFor, adjust, portion, helping, type, rename,
      add, throwOff, save, logAgain, logKnown, quick, remove, unkeep, hide, stretch, release, aimOn, aim, undo, forget, choose, leave, look, key,
    }),
    [
      store, meals, usuals, today, day, shown, offers, draft, pinned, hovered, back, said, undoable, words, slot, photo, camera, asking, trouble, near, tryout, lens, pulling, burst, open, filled, filling,
      setHovered, setBack, ask, fix, use, cancel, byHand, keepWords, keepNamed, fill, leaveOpen, keepFilled, edit, prepare, writeFor, adjust, portion, helping, type, rename,
      add, throwOff, save, logAgain, logKnown, quick, remove, unkeep, hide, stretch, release, aimOn, aim, undo, forget, choose, leave, look, key,
    ],
  )
}
export type FoodState = ReturnType<typeof useFood>
