import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { minutesNow } from '../data/dates'
import type { Lead, Todo, Touch } from '../data/format'
import { useStore } from '../data/store'
import type { Module, Views } from '../desk/module'
import { useDays, useToday } from '../health/useDays'
import { step, useUndo } from '../health/useUndo'
import { byEnd, dayWords, dueOf, finds, FOLLOW, happen, isOpen, ordered, perDay, plannedText, statusOf, todoFor, todoOf, type Happened, type Way } from './leads'
import { apply, isRead, read, stepFrom, type Read } from './read'
import { kindOf, kinds, stageOf, stages } from './stages'

/** The one small box, and what it is about. */
export type Box =
  /** What is planned, to change it, or something to plan. */
  | { what: 'next'; id: string }
  /** The step is done: what was it? */
  | { what: 'happened'; id: string }
  /** A letter went out: write again when? */
  | { what: 'after'; id: string }
  /** An answer names a day: is that the next step? */
  | { what: 'plan'; id: string; next: NonNullable<Lead['next']> }
  | { what: 'fact'; id: string; fact: Fact }
  /** The day of something that was said. */
  | { what: 'day'; id: string; i: number }
export type Fact = 'stage' | 'kind' | 'role' | 'person' | 'pay' | 'link'
/** Someone who is only being typed. */
export const TRYOUT = 'tryout'
export type View = 'open' | 'closed'
const views: Views['all'] = [{ id: 'open', name: 'Open' }, { id: 'closed', name: 'Closed' }]
const stamp = () => new Date().toISOString()
const dayText = (date: string, today: string) => dayWords(date, today).replace(/^on /, '')
/** What was saved, in a few words. */
function shortly(r: Read, today: string): string {
  const { who, touch, next, change } = r
  const day = touch && touch.date !== today ? ` ${dayWords(touch.date, today)}` : ''
  const did = !touch ? (r.lead ? '' : `${who} is on your list.`)
    : touch.way === 'sent' ? `You wrote to ${who}${day}.` : touch.way === 'reply' ? `${who} answered${day}.` : touch.way === 'met' ? `You talked with ${who}${day}.` : change?.stage ? `${who}: ${touch.text!.replace(/^A(?= (?:yes|no)\b)|^An?(?= )/, (a) => a.toLowerCase())}.` : `Noted for ${who}.`
  const plan = next && (r.lead || touch) ? `${did ? 'Next' : who}: ${next.what}, ${dayText(next.date, today)}.` : ''
  const more = !did && !plan ? `${who}: ${r.says}` : ''
  return [did, plan, more].filter(Boolean).join(' ')
}

/** Everything Outreach remembers while you use it. What it saves are the leads in data/store.ts. */
export function useOutreach() {
  const store = useStore()
  const { leads, todos } = store
  const today = useToday()
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, undefined)
  const { said, setSaid, turn, undoable, act, undo: takeBack, forget: forgetSteps } = useUndo('outreach')
  const [view, setView] = useState<View>('open')
  /** Only these, when you clicked one of the words above the threads, or typed after "/". */
  const [kind, setKind] = useState<string | null>(null)
  const [stage, setStage] = useState<string | null>(null)
  const [find, setFind] = useState('')
  const [opened, setOpened] = useState<string | null>(null)
  /** What you point at: a thread, and the knot on it that is nearest. */
  const [near, point] = useState<{ id: string; i: number | null } | null>(null)
  const setNear = useCallback((id: string | null, i: number | null = null) => point((was) => (id === null ? null : was?.id === id && was.i === i ? was : { id, i })), [])
  const [text, setText] = useState('')
  /** You pressed Enter on something that can't be read, so it says so louder. */
  const [tried, setTried] = useState(false)
  const [box, setBox] = useState<Box | null>(null)
  /** A letter was just written down in the words on the left: write again when? */
  const [offer, setOffer] = useState<string | null>(null)
  /** The thread something was just done with. A wave runs through it. */
  const [burst, setBurst] = useState<{ key: number; id: string; date: string } | null>(null)

  /** What was half written about someone stays, also when you look at another. */
  const half = useRef(new Map<string, string>()).current
  const latest = useRef({ leads, todos, pinned, opened })
  latest.current = { leads, todos, pinned, opened }
  const stored = (id: string) => latest.current.leads.find((l) => l.id === id) ?? null

  const write = useCallback((text: string) => {
    setText(text)
    setTried(false)
  }, [])
  // What it says about a day or an hour goes with the clock, so it is read anew with every letter.
  const reading = useMemo(() => read(text, leads, today, minutesNow(), pinned ?? today), [text, leads, today, pinned])

  /** How it would look, drawn as a trial on its thread before anything is saved. */
  const tryout = useMemo(() => (isRead(reading) && !reading.open ? apply(reading, today, new Date().toISOString(), TRYOUT) : null), [reading, today])

  /** Saves someone changed, and says it. */
  const keep = useCallback((was: Lead | null, is: Lead, words: string, undone?: string) => {
    act([step('leads', was, { ...is, changed: stamp() })], words, undone ?? (was ? `${was.name} is as it was.` : `${is.name} taken back.`))
    setBurst({ key: Date.now(), id: is.id, date: is.touches.length > (was?.touches.length ?? 0) ? is.touches.at(-1)!.date : '' })
  }, [act])
  const set = useCallback((id: string, by: Partial<Lead>, words: string) => {
    const was = stored(id)
    if (!was) return
    const is: Lead = { ...was, ...by }
    // Emptied, it is gone from the file and not an empty word in it.
    for (const key of ['person', 'role', 'pay', 'link'] as const) if (is[key] === undefined || is[key] === '') delete is[key]
    keep(was, stageOf(is.stage).closed ? { ...is, next: null } : is, words)
  }, [keep])

  /** Something happened. `at` is where a follow-up is offered, if it was a letter. */
  const log = useCallback((id: string, way: Way, more: Partial<Omit<Happened, 'way'>> & { at?: 'box' | 'words' } = {}) => {
    const was = stored(id)
    if (!was) return
    const date = more.date ?? latest.current.pinned ?? today
    const { is, off } = happen(was, { way, date, text: more.text, done: more.done }, today)
    const day = date === today ? '' : ` ${dayWords(date, today)}`
    const did = way === 'sent' ? `You wrote to ${was.name}${day}.` : way === 'reply' ? `${was.name} answered${day}.` : way === 'met' ? `You talked with ${was.name}${day}.` : `Noted for ${was.name}.`
    keep(was, is, `${did}${off ? ` ${off.what === FOLLOW ? 'The follow-up' : off.what} for ${dayText(off.date, today)} is off.` : ''}`)
    const ask = way === 'sent' && !is.next && isOpen(is) && date === today
    setOffer(ask && more.at !== 'box' ? id : null)
    const step = way === 'reply' && more.text && date === today && isOpen(is) ? stepFrom(more.text, today, minutesNow()) : null
    setBox(ask && more.at === 'box' ? { what: 'after', id } : step && (step.date !== is.next?.date || step.what !== is.next.what) ? { what: 'plan', id, next: step } : null)
  }, [keep, today])
  const plan = useCallback((id: string, next: Lead['next']) => {
    const was = stored(id)
    if (!was || (was.next?.date === next?.date && was.next?.what === next?.what)) return
    keep(was, { ...was, next }, next ? `${was.name}: ${next.what}, ${dayText(next.date, today)}.` : `${was.name}: nothing planned.`)
    setOffer(null)
  }, [keep, today])
  /** It didn't have to be done after all. */
  const skip = useCallback((id: string) => {
    const was = stored(id)
    if (!was?.next) return
    keep(was, { ...was, next: null }, `${was.next.what}, ${was.name}: not needed.`)
    setBox(null)
  }, [keep])
  const amend = useCallback((id: string, i: number, by: Partial<Touch>) => {
    const was = stored(id)
    if (!was?.touches[i]) return
    const next: Touch = { ...was.touches[i], ...by }
    if (!next.text?.trim()) delete next.text
    else next.text = next.text.trim().slice(0, 2000)
    if (JSON.stringify(next) === JSON.stringify(was.touches[i])) return
    keep(was, { ...was, touches: was.touches.map((t, k) => (k === i ? next : t)) }, `Changed with ${was.name}.`)
  }, [keep])
  const strike = useCallback((id: string, i: number) => {
    const was = stored(id)
    if (!was?.touches[i]) return
    keep(was, { ...was, touches: was.touches.filter((_, k) => k !== i) }, `Taken away from ${was.name}.`)
    setNear(null)
  }, [keep, setNear])
  const remove = useCallback((id: string) => {
    const was = stored(id)
    if (!was) return
    act([step('leads', was, null)], `${was.name} is gone.`, `${was.name} is back.`)
    setOpened(null)
    setBox(null)
    setOffer(null)
  }, [act])
  /** A to-do for the next step, only when you ask for it. If it stands there on another day, it moves. */
  const toCalendar = useCallback((id: string) => {
    const l = stored(id)
    const made = l && todoFor(l)
    if (!l || !made) return
    const was = todoOf(latest.current.todos, l)
    const at = stamp()
    const is: Todo = was ? { ...was, date: made.date, time: made.time, changed: at } : { id: crypto.randomUUID(), ...made, created: at, changed: at }
    act([step('todos', was, is)], `${is.text}, ${dayText(is.date, today)}, is in the Calendar.`, was ? `${is.text} is where it was.` : `${is.text} is out of the Calendar again.`)
  }, [act, today])

  const open = useCallback((id: string | null) => {
    setBox(null)
    setNear(null)
    setOpened(id)
    const l = id && stored(id)
    if (l) setView(isOpen(l) ? 'open' : 'closed')
  }, [setNear])
  /** Saves what was read, also from outside this page, and gives it back with what was said about it. */
  const take = useCallback((r: Read) => {
    const at = stamp()
    const is = apply(r, today, at, crypto.randomUUID())
    const words = shortly(r, today)
    keep(r.lead, is, words)
    return { is, words }
  }, [today, keep])
  const enter = useCallback(() => {
    const r = read(text, latest.current.leads, today, minutesNow(), latest.current.pinned ?? today)
    if (!isRead(r)) return setTried(true)
    setText('')
    setTried(false)
    if (r.open) return open(r.lead!.id)
    const { is } = take(r)
    setBox(null)
    setOffer(r.touch?.way === 'sent' && r.touch.date === today && !is.next && isOpen(is) ? is.id : null)
    // Someone who was put away and is talked with again stands with the open ones.
    if (!latest.current.opened) setView(isOpen(is) ? 'open' : 'closed')
  }, [text, today, take, open])

  const inView = useMemo(() => leads.filter((l) => isOpen(l) === (view === 'open')), [leads, view])
  const fits = useCallback((l: Lead, but?: 'kind' | 'stage') => (but === 'kind' || !kind || l.kind === kind) && (but === 'stage' || !stage || l.stage === stage) && (!find.trim() || finds(l, find)), [kind, stage, find])
  /** Those you see, in the one order there is. The one you opened stays, whatever becomes of it. */
  const list = useMemo(() => {
    const shown = [...inView.filter((l) => fits(l) || l.id === opened), ...leads.filter((l) => l.id === opened && !inView.includes(l))]
    if (view === 'closed') return byEnd(shown)
    return ordered(tryout?.id === TRYOUT && !opened ? [...shown, tryout] : shown, today)
  }, [inView, leads, fits, opened, view, today, tryout])
  /** The words above the threads, with how many there are of each. */
  const sorts = useMemo(() => {
    const count = (of: 'kind' | 'stage') => {
      const n = new Map<string, number>((of === 'kind' ? kinds : stages).map((x) => [x.id, 0]))
      for (const l of inView) if (fits(l, of)) n.set(l[of], (n.get(l[of]) ?? 0) + 1)
      // What you chose stays there, so that you can let go of it.
      return [...n].filter(([id, n]) => n || id === (of === 'kind' ? kind : stage))
    }
    return { kinds: count('kind').map(([id, n]) => ({ id, name: kindOf(id).all, n })), stages: count('stage').map(([id, n]) => ({ id, name: stageOf(id).name, n })) }
  }, [inView, fits, kind, stage])
  const due = useMemo(() => ordered(leads, today).flatMap((lead) => {
    const step = dueOf(lead, today)
    return step ? [{ lead, what: step.what, when: step.date ? plannedText(step.date, today) : lead.role ?? '' }] : []
  }), [leads, today])
  const done = useMemo(() => perDay(leads), [leads])
  const openCount = leads.filter(isOpen).length
  const letters = useMemo(() => ({ all: openCount, due: due.length }), [openCount, due.length])

  // Whoever is gone, also by an undo or in the other window, can't stay open.
  useEffect(() => {
    const gone = (id: string | null | undefined) => !!id && !leads.some((l) => l.id === id)
    if (gone(opened)) setOpened(null)
    if (gone(box?.id)) setBox(null)
    if (gone(offer)) setOffer(null)
  }, [leads, opened, box, offer])

  const show = useCallback((id: string) => {
    setOpened(null)
    setBox(null)
    setKind(null)
    setStage(null)
    setView(id === 'closed' ? 'closed' : 'open')
  }, [])
  const choose = useCallback((date: string) => {
    if (date > today) return
    setPinned((was) => (was === date || date === today ? null : date))
    setHovered(null)
    setSaid(null)
    setOffer(null)
  }, [today, setPinned, setHovered, setSaid])
  const undo = useCallback(() => {
    setBox(null)
    setOffer(null)
    takeBack()
  }, [takeBack])
  const forget = useCallback(() => {
    forgetSteps()
    setBox(null)
    setOffer(null)
    setOpened(null)
  }, [forgetSteps])
  const leave = useCallback(() => {
    setBox(null)
    setOffer(null)
    setOpened(null)
    setNear(null)
    setPinned(null)
    setHovered(null)
    setBack(0)
    setFind('')
    setKind(null)
    setStage(null)
    setSaid(null)
    setTried(false)
  }, [setNear, setPinned, setHovered, setBack, setSaid])
  /** From another page to one of them. */
  const look = useCallback((id: string) => open(id), [open])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const target = e.target as HTMLElement
    const typing = target.tagName === 'INPUT'
    if (target.tagName === 'TEXTAREA') return false
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (target as HTMLInputElement).value)) {
      undo()
      return true
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (e.key === 'Escape') {
      // One thing at a time.
      if (box) setBox(null)
      else if (typing && target.matches('[data-find]')) {
        if (find) setFind('')
        else target.blur()
      } else if (text) {
        write('')
        if (typing) target.blur()
      } else if (typing) target.blur()
      else if (offer) setOffer(null)
      else if (opened) {
        open(null)
        setTimeout(() => document.querySelector<HTMLElement>(`[data-row="${CSS.escape(opened)}"] .lead-name`)?.focus({ preventScroll: true }))
      } else if (find) setFind('')
      else if (kind || stage) {
        setKind(null)
        setStage(null)
      } else if (pinned) setPinned(null)
      else return false
      return true
    }
    if (typing || target.closest('.bubble')) return typing && e.key !== 'Enter'
    if (e.key === '/') {
      document.querySelector<HTMLElement>('[data-find]')?.focus()
      return true
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !target.closest('[data-arrows]')) {
      document.querySelector<HTMLElement>('.lead-name')?.focus()
      return true
    }
    // Whatever you start typing is about one of them. With one open it is about that one.
    if (e.key.length === 1 && e.key !== ' ') document.querySelector<HTMLElement>(opened ? '[data-say]' : '[data-line]')?.focus()
    return !!target.closest('[data-arrows]') && e.key.startsWith('Arrow')
  }, [box, find, text, offer, opened, kind, stage, pinned, undo, write, open, setPinned])

  const status = statusOf(leads, today)
  const header = useMemo<Views | null>(() => (leads.length ? { label: 'In Outreach', at: view, all: views, go: show } : null), [leads.length > 0, view, show])
  return useMemo(
    () => ({
      store, leads, today, day, pinned, hovered, back, said, turn, undoable, view, kind, stage, find, opened, near, text, tried, reading, tryout, box, offer, burst, list, inView, sorts, due, done, letters, status, half, views: header,
      setHovered, setBack, setKind, setStage, setFind, setNear, setBox, setOffer, setView, write, take, enter, open, look, show, choose, log, plan, skip, set, amend, strike, remove, toCalendar, undo, forget, leave, key,
    }),
    [
      store, leads, today, day, pinned, hovered, back, said, turn, undoable, view, kind, stage, find, opened, near, text, tried, reading, tryout, box, offer, burst, list, inView, sorts, due, done, letters, status, half, header,
      setHovered, setBack, setNear, write, take, enter, open, look, show, choose, log, plan, skip, set, amend, strike, remove, toCalendar, undo, forget, leave, key,
    ],
  ) satisfies Module
}
export type Outreach = ReturnType<typeof useOutreach>
