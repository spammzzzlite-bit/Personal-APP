import { useCallback, useMemo, useRef, useState } from 'react'
import type { Food, Macro, Meal, Usual } from '../data/format'
import { MOST } from '../data/format'
import { removeMeal, removeUsual, saveMeal, saveUsual, useStore } from '../data/store'
import { byTab, useDays, useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'
import { minutesNow } from '../data/dates'
import { latestStart, minutesOf, NIGHT, timeOf } from '../health/workouts'
import { MOST_FOODS } from './ask'
import { estimate } from './estimate'
import { kindOf } from './kinds'
import { eaten, itemsOf, type Item, type Ready } from './meals'
import type { Photo } from './photo'

/** What is on the plate and not yet saved. */
export interface Draft {
  /** A meal for a day, or one for the shelf. */
  kind: 'meal' | 'usual'
  /** The one being changed, or null for a new one. */
  of: Meal | Usual | null
  /** The shelf meal it started from. */
  usual?: string
  date: string
  time: string
  /** You only know roughly when it was. */
  rough: boolean
  name: string
  items: Item[]
  /** Put it on the shelf as well. */
  keep: boolean
  /** The food last thrown off, to put back. */
  gone: { item: Item; at: number } | null
}

const inThePast = (d: Draft): Draft => ({ ...d, time: timeOf(Math.min(minutesOf(d.time), latestStart(d.date))) })
const nowTime = () => timeOf(Math.floor(minutesNow() / 5) * 5)
/** The hour you mostly have this meal at, once you had it before. */
function usualTime(meals: Meal[], r: Ready): string | null {
  const times = meals.filter((m) => (r.usual ? m.usual === r.usual : m.name === r.name)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7).map((m) => m.time).sort()
  return times[Math.floor(times.length / 2)] ?? null
}
const listOf = (foods: Food[]) => foods.map((f) => f.name).join(', ').slice(0, 60)
const short = (name: string) => (name.length > 26 ? `${name.slice(0, 24).trimEnd()}…` : name)
const PORTION = { least: 0.25, most: 4 }

/** Everything Food remembers while you use it. What it saves lives in data/store.ts. */
export function useFood() {
  const store = useStore()
  const { meals, usuals } = store
  const today = useToday()
  const [draft, setDraft] = useState<Draft | null>(null)
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, draft?.kind === 'meal' ? draft.date : undefined)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo()

  /** What stands in the box, and whether it is for the day or for the shelf. */
  const [words, setWords] = useState('')
  const [forShelf, setForShelf] = useState(false)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [camera, setCamera] = useState(false)
  /** Claude is working: on a new meal, or on putting this one right. */
  const [asking, setAsking] = useState<'new' | 'fix' | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  /** The food or meal you are pointing at, and the meal you clicked. */
  const [near, setNear] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  /** A meal you point at on the shelf or in the list, tried out in the jars. */
  const [tryout, setTryout] = useState<Ready | null>(null)
  /** The latest meal logged here, for the beads. */
  const [burst, setBurst] = useState<{ key: number; meal: Meal; from: { x: number; y: number }[] } | null>(null)
  /** Where things lie on the stage, so beads can start from them. */
  const spots = useRef(new Map<string, { x: number; y: number }>())
  const stop = useRef<() => void>(() => undefined)

  const quiet = useCallback(() => {
    setSaid(null)
    setTrouble(null)
  }, [setSaid])

  const blank = useCallback(
    (kind: Draft['kind']): Draft =>
      inThePast({ kind, of: null, date: pinned ?? today, time: nowTime(), rough: false, name: '', items: [], keep: false, gone: null }),
    [pinned, today],
  )
  /** The kitchen is empty again. */
  const clear = useCallback(() => {
    stop.current()
    setAsking(null)
    setDraft(null)
    setPhoto(null)
    setCamera(false)
    setForShelf(false)
    setNear(null)
    setTryout(null)
  }, [])

  const ask = useCallback(
    (text: string, picture: Photo | null) => {
      text = text.trim()
      if (!text && !picture) return
      stop.current()
      const control = new AbortController()
      stop.current = () => control.abort()
      quiet()
      setCamera(false)
      setChosen(null)
      setTryout(null)
      setPhoto(picture)
      setWords(text)
      setAsking('new')
      setDraft({ ...blank(forShelf ? 'usual' : 'meal'), name: text })
      void estimate({ text, photo: picture?.data }, control.signal, (told) => {
        if ('name' in told) setDraft((d) => d && { ...d, name: told.name || d.name })
        else if ('food' in told) setDraft((d) => d && { ...d, items: [...d.items, ...itemsOf([told.food])] })
        else if ('done' in told) {
          // The foods are on the plate already; only what differs is changed.
          setDraft((d) => d && { ...d, name: told.done.name, items: told.done.foods.map((food, i) => (d.items[i]?.food.name === food.name ? { ...d.items[i], food } : itemsOf([food])[0])) })
          setAsking(null)
          setWords('')
        } else {
          setAsking(null)
          setDraft(null)
          setTrouble(told.text)
        }
      })
    },
    [blank, forShelf, quiet],
  )
  const fix = useCallback(
    (what: string) => {
      if (!draft || !what.trim()) return
      stop.current()
      const control = new AbortController()
      stop.current = () => control.abort()
      quiet()
      setAsking('fix')
      void estimate({ text: draft.name, photo: photo?.data, before: draft.items.map(eaten), fix: what }, control.signal, (told) => {
        if ('done' in told) {
          setDraft((d) => {
            if (!d) return d
            // What stays on the plate stays where it is.
            const left = [...d.items]
            const items = told.done.foods.map((food) => {
              const at = left.findIndex((i) => i.food.name.toLowerCase() === food.name.toLowerCase())
              return at < 0 ? itemsOf([food])[0] : { key: left.splice(at, 1)[0].key, food, times: 1 }
            })
            return { ...d, name: told.done.name, items, gone: null }
          })
          setAsking(null)
        } else if ('trouble' in told) {
          setAsking(null)
          setTrouble(told.text)
        }
      })
    },
    [draft, photo, quiet],
  )
  const cancel = useCallback(() => {
    // Stopping a question keeps the words; stopping a correction keeps the meal.
    if (asking === 'fix') {
      stop.current()
      return setAsking(null)
    }
    clear()
    setTrouble(null)
  }, [asking, clear])

  const emptyFood = (name: string): Food => ({ name, amount: '', protein: 0, carbs: 0, fat: 0, estimated: [], drawing: kindOf(name) })
  /** You know the numbers, or Claude can't be reached. */
  const byHand = useCallback(() => {
    stop.current()
    setAsking(null)
    setCamera(false)
    quiet()
    const name = words.trim()
    setDraft((d) => ({ ...(d && !d.of ? d : blank(forShelf ? 'usual' : 'meal')), name, items: itemsOf([emptyFood(name)]) }))
    setWords('')
    setTimeout(() => document.querySelector<HTMLElement>(name ? '[data-grams]' : '[data-food-name]')?.focus())
  }, [words, blank, forShelf, quiet])

  /** Opens something you logged or keep, to change it or to log it with changes. */
  const open = useCallback(
    (kind: Draft['kind'], from: Meal | Usual | Ready, of: Meal | Usual | null) => {
      clear()
      quiet()
      setHovered(null)
      setChosen(null)
      const base = blank(kind)
      const usual = 'usual' in from ? from.usual : undefined
      setDraft({ ...base, of, usual, name: from.name, items: itemsOf(from.foods), ...(of && 'date' in of ? { date: of.date, time: of.time, rough: !!of.rough } : {}) })
    },
    [blank, clear, quiet, setHovered],
  )
  const edit = useCallback((m: Meal) => open('meal', m, m), [open])
  const editUsual = useCallback((u: Usual) => open('usual', u, u), [open])
  /** Puts a meal's foods beside what is on the plate, as far as there is room. */
  const join = useCallback((r: Ready) => {
    setTryout(null)
    setDraft((d) => d && { ...d, items: [...d.items, ...itemsOf(r.foods)].slice(0, MOST_FOODS), name: d.name && !d.of ? `${d.name}, ${r.name}`.slice(0, 120) : d.name })
  }, [])
  const checking = !!draft?.items.length && !asking
  const plateUp = useCallback((r: Ready) => (checking ? join(r) : open('meal', r, null)), [checking, join, open])
  const newUsual = useCallback(() => {
    clear()
    quiet()
    setForShelf(true)
    setTimeout(() => document.querySelector<HTMLElement>('[data-box]')?.focus())
  }, [clear, quiet])

  const adjust = useCallback((by: Partial<Pick<Draft, 'date' | 'time' | 'rough' | 'name' | 'keep'>>) => setDraft((d) => d && inThePast({ ...d, ...(by.time ? { rough: false } : {}), ...by })), [])
  const change = useCallback((key: string, to: (item: Item) => Item) => setDraft((d) => d && { ...d, items: d.items.map((i) => (i.key === key ? to(i) : i)) }), [])
  /** How much of it you had. Its grams follow. */
  const portion = useCallback(
    (key: string, times: number) => change(key, (i) => ({ ...i, times: Math.min(PORTION.most, Math.max(PORTION.least, Math.round(times * 4) / 4)) })),
    [change],
  )
  /** A number you typed is yours, no longer a guess. */
  const type = useCallback(
    (key: string, macro: Macro, grams: number) =>
      change(key, (i) => ({ ...i, food: { ...i.food, [macro]: Math.min(MOST, Math.max(0, grams)) / i.times, estimated: i.food.estimated.filter((m) => m !== macro) } })),
    [change],
  )
  const rename = useCallback(
    (key: string, name: string) =>
      change(key, (i) => ({ ...i, food: { ...i.food, name, drawing: i.food.estimated.length || kindOf(name) === 'other' ? i.food.drawing : kindOf(name) } })),
    [change],
  )
  const add = useCallback(() => {
    setDraft((d) => d && d.items.length < MOST_FOODS ? { ...d, items: [...d.items, ...itemsOf([emptyFood('')])] } : d)
    setTimeout(() => [...document.querySelectorAll<HTMLElement>('[data-food-name]')].at(-1)?.focus())
  }, [])
  const throwOff = useCallback((key: string) => {
    setNear(null)
    setDraft((d) => {
      const at = d ? d.items.findIndex((i) => i.key === key) : -1
      return d && at >= 0 ? { ...d, items: d.items.filter((i) => i.key !== key), gone: { item: d.items[at], at } } : d
    })
  }, [])
  const putBack = useCallback(() => setDraft((d) => (d?.gone ? { ...d, items: [...d.items.slice(0, d.gone.at), d.gone.item, ...d.items.slice(d.gone.at)], gone: null } : d)), [])

  const land = useCallback(
    (meal: Meal, from: { x: number; y: number }[]) => {
      setBurst({ key: Date.now(), meal, from })
      setPinned(meal.date === today ? null : meal.date)
      setChosen(null)
    },
    [setPinned, today],
  )
  const save = useCallback(() => {
    if (!draft?.items.length || asking) return
    const now = new Date().toISOString()
    const { of, kind, date, time, rough, keep } = draft
    const foods = draft.items.map(eaten).map((f) => ({ ...f, name: f.name.trim() || 'Food' }))
    const name = draft.name.trim() || listOf(foods)
    const from = draft.items.map((i) => spots.current.get(i.key)).filter((x) => x !== undefined)
    if (kind === 'usual') {
      const was = of as Usual | null
      const usual: Usual = was ? { ...was, name, foods, changed: now } : { id: crypto.randomUUID(), name, foods, created: now, changed: now }
      saveUsual(usual)
      if (was) did(`${short(name)} changed on the shelf.`, 'Changed back.', () => saveUsual(was))
      else did(`${short(name)} is on the shelf.`, `${short(name)} taken off again.`, () => removeUsual(usual.id))
    } else {
      const was = of as Meal | null
      const kept: Usual | null = keep ? { id: crypto.randomUUID(), name, foods, created: now, changed: now } : null
      const usual = kept?.id ?? draft.usual
      const { rough: _, ...rest } = was ?? {}
      const about = rough ? { rough } : {}
      const meal: Meal = was
        ? { ...(rest as Meal), ...about, date, time, name, foods, changed: now }
        : { id: crypto.randomUUID(), date, time, ...about, name, foods, ...(usual ? { usual } : {}), created: now, changed: now }
      if (kept) saveUsual(kept)
      saveMeal(meal)
      if (was) did('Changed.', 'Changed back.', () => saveMeal(was))
      else {
        did(kept ? 'Logged, and on the shelf.' : 'Logged.', `${short(name)} taken back.`, () => {
          removeMeal(meal.id)
          if (kept) removeUsual(kept.id)
        })
      }
      land(meal, from)
    }
    clear()
    setTrouble(null)
  }, [draft, asking, did, land, clear])

  /**
   * One click: a meal you had before, now or at the time you dropped it on. If you are checking
   * another meal it joins that one, so nothing on the plate is ever lost.
   */
  const logAgain = useCallback(
    (r: Ready, from: { x: number; y: number }, when: { date?: string; time?: string } = {}) => {
      if (checking && !when.date && !when.time) return join(r)
      const now = new Date().toISOString()
      const date = when.date ?? pinned ?? today
      // Late at night, or on another day, it was at the hour you usually have it.
      const usual = !when.time && (date !== today || minutesNow() >= NIGHT * 60) ? usualTime(meals, r) : null
      const rough = usual !== null && minutesOf(usual) <= latestStart(date)
      const time = timeOf(Math.min(minutesOf(when.time ?? (rough ? usual : nowTime())), latestStart(date)))
      const meal: Meal = { id: crypto.randomUUID(), date, time, ...(rough ? { rough } : {}), name: r.name, foods: r.foods, ...(r.usual ? { usual: r.usual } : {}), created: now, changed: now }
      if (!checking) {
        clear()
        setWords('')
      }
      setTrouble(null)
      saveMeal(meal)
      did(`${short(r.name)} logged.`, `${short(r.name)} taken back.`, () => removeMeal(meal.id))
      if (checking) setBurst({ key: Date.now(), meal, from: [from] })
      else land(meal, [from])
    },
    [meals, pinned, today, checking, join, clear, did, land],
  )
  const keepIt = useCallback(
    (m: Meal) => {
      const now = new Date().toISOString()
      const usual: Usual = { id: crypto.randomUUID(), name: m.name, foods: m.foods, created: now, changed: now }
      saveUsual(usual)
      // From now on this log counts for the shelf's order too.
      saveMeal({ ...m, usual: usual.id })
      did(`${short(m.name)} is on the shelf.`, `${short(m.name)} taken off again.`, () => {
        removeUsual(usual.id)
        saveMeal(m)
      })
    },
    [did],
  )
  const remove = useCallback(
    (m: Meal) => {
      removeMeal(m.id)
      clear()
      setChosen(null)
      did(`${short(m.name)} deleted.`, `${short(m.name)} is back.`, () => saveMeal(m))
    },
    [clear, did],
  )
  const takeOff = useCallback(
    (u: Usual) => {
      removeUsual(u.id)
      clear()
      did(`${short(u.name)} taken off the shelf.`, `${short(u.name)} is back on the shelf.`, () => saveUsual(u))
    },
    [clear, did],
  )

  const undo = useCallback(() => {
    clear()
    setChosen(null)
    takeBack()
  }, [clear, takeBack])
  const forget = useCallback(() => {
    clear()
    setChosen(null)
    setPinned(null)
    forgetSteps()
  }, [clear, forgetSteps, setPinned])

  /** A click on a day opens it, or moves the meal you are writing to it. */
  const choose = useCallback(
    (date: string) => {
      if (date > today) return
      if (draft?.kind === 'meal') return adjust({ date })
      setPinned((now) => (now === date || date === today ? null : date))
      setChosen(null)
      setSaid(null)
    },
    [draft?.kind, today, adjust, setPinned, setSaid],
  )
  const pick = useCallback((id: string | null) => {
    setChosen((now) => (now === id ? null : id))
    setSaid(null)
  }, [setSaid])
  /** Leaving the page keeps what you were writing. */
  const leave = useCallback(() => {
    setPinned(null)
    setHovered(null)
    setNear(null)
    setChosen(null)
    setTryout(null)
    setCamera(false)
    setBack(0)
    setSaid(null)
  }, [setPinned, setHovered, setBack, setSaid])
  /** Arriving from a meal on another page. */
  const look = useCallback(
    (m: { id: string; date: string }) => {
      setPinned(m.date === today ? null : m.date)
      setChosen(m.id)
    },
    [today, setPinned],
  )

  const use = useCallback(
    (p: Photo | null) => {
      quiet()
      setCamera(false)
      if (p) ask(words, p)
    },
    [ask, words, quiet],
  )

  /** Keys that belong to Food. True when it used one. */
  const key = useCallback(
    (e: KeyboardEvent): boolean => {
      const target = e.target as HTMLElement
      const typing = /^(INPUT|TEXTAREA)$/.test(target.tagName)
      const dialog = !!target.closest('[role="dialog"]')
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) {
        if (draft?.gone) putBack()
        else undo()
        return true
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return false
      if (dialog) return true
      if (e.key === 'Escape') {
        if (typing) target.blur()
        if (camera) setCamera(false)
        else if (draft) cancel()
        else if (trouble || words) {
          setTrouble(null)
          setWords('')
        }
        else if (forShelf) setForShelf(false)
        else if (chosen) setChosen(null)
        else if (pinned) setPinned(null)
        else return typing
        return true
      }
      if (typing) return true
      // Enter logs, unless you walked to a button with Tab and mean that one.
      if (e.key === 'Enter' && draft && !asking && (!byTab() || target.tagName !== 'BUTTON')) {
        save()
        return true
      }
      // Whatever you start typing is a meal.
      if (e.key.length === 1 && e.key !== ' ' && !camera) {
        document.querySelector<HTMLElement>('[data-box]')?.focus()
        return true
      }
      return !!target.closest('[data-arrows]')
    },
    [draft, camera, words, trouble, forShelf, chosen, pinned, asking, putBack, undo, cancel, setPinned, save],
  )

  return useMemo(
    () => ({
      store, meals, usuals, today, day, draft, pinned, hovered, back, said, undoable, words, forShelf, photo, camera, asking, trouble, near, chosen, tryout, burst, spots,
      setWords, setCamera, setTrouble, setNear, setTryout, setHovered, setBack, ask, fix, use, cancel, byHand, edit, editUsual, plateUp, newUsual, adjust, portion, type, rename,
      add, throwOff, putBack, save, logAgain, keepIt, remove, takeOff, undo, forget, choose, pick, leave, look, key,
    }),
    [
      store, meals, usuals, today, day, draft, pinned, hovered, back, said, undoable, words, forShelf, photo, camera, asking, trouble, near, chosen, tryout, burst,
      setHovered, setBack, ask, fix, use, cancel, byHand, edit, editUsual, plateUp, newUsual, adjust, portion, type, rename,
      add, throwOff, putBack, save, logAgain, keepIt, remove, takeOff, undo, forget, choose, pick, leave, look, key,
    ],
  )
}
export type FoodState = ReturnType<typeof useFood>
