import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { minutesNow } from '../data/dates'
import type { Lead, Todo, Touch } from '../data/format'
import { useStore } from '../data/store'
import type { Module, Views } from '../desk/module'
import { useToday } from '../health/useDays'
import { sayingOn, step, useUndo } from '../health/useUndo'
import { clamp } from '../motion'
import { isChar, keyDid, Letters, lineDone, intoField } from '../words/letters'
import { byEnd, dayWords, dueOf, finds, FOLLOW, followed, groupsOf, happen, isOpen, laterOf, ordered, plannedText, statusOf, todoFor, todoOf, answersOf, inOrder, waits, type Happened, type Way } from './leads'
import { apply, dayFor, isRead, read, stepFrom, type Read, type Unread } from './read'
import { kindOf, kinds, stageOf, stages } from './stages'

/** The one small box, and what it is about. */
export type Box =
  /** What is planned, to change it, or something to plan. */
  | { what: 'next'; id: string }
  /** An answer names a day: is that the next step? */
  | { what: 'plan'; id: string; next: NonNullable<Lead['next']> }
  | { what: 'fact'; id: string; fact: Fact }
  /** The day of something that was said. */
  | { what: 'day'; id: string; i: number }
export type Fact = 'name' | 'stage' | 'kind' | 'role' | 'person' | 'pay' | 'link'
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
  const { said, setSaid, turn, undoable, act, undo: takeBack, forget: forgetSteps } = useUndo('outreach')
  const [view, setView] = useState<View>('open')
  /** Only these, when you clicked one of the words above the threads, or typed after "/". */
  const [kind, setKind] = useState<string | null>(null)
  const [stage, setStage] = useState<string | null>(null)
  const [find, setFind] = useState('')
  const [opened, setOpened] = useState<string | null>(null)
  /** Whom you chose to stand in front. Otherwise it is who is next. */
  const [picked, setPicked] = useState<string | null>(null)
  /** You took hold of the one in front with the arrows or Tab: only then the letters and digits answer. */
  const [keyed, setKeyed] = useState(false)
  /** You look for someone, or want to see only some of them. */
  const [looking, setLooking] = useState(false)
  /** What was done last, and the day that came out of it. It can still be moved there. */
  const [just, setJust] = useState<{ id: string; date: string | null; back: string } | null>(null)
  /** What you write to someone in front, before you say what it was. */
  const [say, setSay] = useState('')
  /** What you point at: a thread, and the knot on it that is nearest. */
  const [near, point] = useState<{ id: string; i: number | null } | null>(null)
  const setNear = useCallback((id: string | null, i: number | null = null) => point((was) => (id === null ? null : was?.id === id && was.i === i ? was : { id, i })), [])
  const [text, setText] = useState('')
  /** You pressed Enter on something that can't be read, so it says so louder. */
  const [tried, setTried] = useState(false)
  const [box, setBox] = useState<Box | null>(null)
  /** The thread something was just done with. A wave runs through it. */
  const [burst, setBurst] = useState<{ key: number; id: string } | null>(null)

  /** What was half written about someone stays, also when you look at another. */
  const half = useRef(new Map<string, string>()).current
  const latest = useRef({ leads, todos, opened })
  latest.current = { leads, todos, opened }
  const stored = (id: string) => latest.current.leads.find((l) => l.id === id) ?? null

  const write = useCallback((text: string) => {
    setText(text)
    if (text) setKeyed(false)
    setTried(false)
  }, [])
  const groups = useMemo(() => groupsOf(leads, today), [leads, today])
  /** Who stands in front when nothing is typed: whom you opened or chose, or who is next. null: nobody waits for you. */
  const ahead = useMemo(() => {
    const chosen = leads.find((l) => l.id === (opened ?? picked)) ?? null
    return chosen ?? (view === 'closed' ? byEnd(leads.filter((l) => !isOpen(l)))[0] ?? null : groups.today[0] ?? null)
  }, [leads, opened, picked, view, groups])
  /** What it says about a day or an hour goes with the clock, so it is read anew with every letter. Only a day is about what you just did, or who stands in front. */
  const understand = useCallback((text: string): Read | Unread | null => {
    const r = read(text, leads, today, minutesNow())
    const about = leads.find((l) => l.id === just?.id && !picked) ?? ahead
    return (!isRead(r) || !r.lead) && about ? dayFor(text, about, today, minutesNow()) ?? r : r
  }, [leads, today, just, picked, ahead])
  const reading = useMemo(() => understand(text), [text, understand])

  /** How it would look, drawn as a trial on its thread before anything is saved. */
  const tryout = useMemo(() => (isRead(reading) && !reading.open ? apply(reading, today, new Date().toISOString(), TRYOUT) : null), [reading, today])

  /** Saves someone changed, and says it. */
  const keep = useCallback((was: Lead | null, is: Lead, words: string, undone?: string) => {
    const back = undone ?? (was ? `${was.name} is as it was.` : `${is.name} taken back.`)
    act([step('leads', was, { ...is, changed: stamp() })], words, back)
    setBurst({ key: Date.now(), id: is.id })
    setJust({ id: is.id, back, date: is.next && is.next.date > today && (is.next.date !== was?.next?.date || is.next.what !== was.next.what) ? is.next.date : null })
  }, [act, today])
  const set = useCallback((id: string, by: Partial<Lead>, words: string) => {
    const was = stored(id)
    if (!was) return
    const is: Lead = { ...was, ...by }
    // Emptied, it is gone from the file and not an empty word in it.
    for (const key of ['person', 'role', 'pay', 'link'] as const) if (is[key] === undefined || is[key] === '') delete is[key]
    keep(was, stageOf(is.stage).closed ? { ...is, next: null } : is, words)
  }, [keep])

  /** Something happened. A letter sets the day to follow up by itself. With someone open, an answer that names a day asks whether that is the next step. */
  const log = useCallback((id: string, way: Way, more: Partial<Omit<Happened, 'way'>> & { next?: Lead['next'] } = {}) => {
    const was = stored(id)
    if (!was) return
    const date = more.date ?? today
    const { is: then, off } = happen(was, { way, date, text: more.text, done: more.done }, today)
    const is = more.next ? { ...then, next: more.next } : followed(then, { way, date }, today)
    const day = date === today ? '' : ` ${dayWords(date, today)}`
    const did = way === 'sent' ? `You wrote to ${was.name}${day}.` : way === 'reply' ? `${was.name} answered${day}.` : way === 'met' ? `You talked with ${was.name}${day}.` : `Noted for ${was.name}.`
    const next = is.next && is.next !== was.next ? ` Next: ${is.next.what}, ${dayText(is.next.date, today)}.` : ''
    keep(was, is, `${did}${next || (off ? ` ${off.what === FOLLOW ? 'The follow-up' : off.what} for ${dayText(off.date, today)} is off.` : '')}`)
    const step = !more.next && way === 'reply' && more.text && date === today && isOpen(is) ? stepFrom(more.text, today, minutesNow()) : null
    setBox(step && (step.date !== is.next?.date || step.what !== is.next.what) ? { what: 'plan', id, next: step } : null)
  }, [keep, today])
  const plan = useCallback((id: string, next: Lead['next']) => {
    const was = stored(id)
    if (!was || (was.next?.date === next?.date && was.next?.what === next?.what)) return
    keep(was, { ...was, next }, next ? `${was.name}: ${next.what}, ${dayText(next.date, today)}.` : `${was.name}: nothing planned.`)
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
    // Closed again, they still stand in front.
    const l = stored(id ?? latest.current.opened ?? '')
    if (l) {
      setPicked(l.id)
      setView(isOpen(l) ? 'open' : 'closed')
    }
  }, [setNear])
  /** Puts someone in front. null: whoever is next. */
  const pick = useCallback((id: string | null) => {
    setBox(null)
    setNear(null)
    setSay('')
    setPicked(id)
    if (id && latest.current.opened) setOpened(id)
  }, [setNear])
  /** One of the answers beside the step in front. With what you wrote, if anything; then the next one is there. */
  const answer = useCallback((lead: Lead, way: 'sent' | 'reply' | 'met') => {
    const next = way === 'reply' && say.trim() ? stepFrom(say, today, minutesNow()) : null
    log(lead.id, way, { text: say, done: !!dueOf(lead, today), next })
    if (!latest.current.opened) pick(null)
    setSay('')
    setBox(null)
  }, [say, log, pick, today])
  /** Not now: the same step a few days on, or on the day you typed. */
  const later = useCallback((lead: Lead) => {
    const on = say.trim() ? dayFor(say, lead, today, minutesNow())?.next : null
    const next = on ?? laterOf(lead, today)
    if (!next) return
    plan(lead.id, next)
    if (!latest.current.opened) pick(null)
    setSay('')
  }, [say, plan, pick, today])
  const drop = useCallback((lead: Lead) => {
    skip(lead.id)
    if (!latest.current.opened) pick(null)
  }, [skip, pick])
  /** Saves what was read, also from outside this page, and gives it back with what was said about it. */
  const take = useCallback((r: Read) => {
    const at = stamp()
    const is = apply(r, today, at, crypto.randomUUID())
    const words = shortly(r, today)
    keep(r.lead, is, words)
    return { is, words }
  }, [today, keep])
  const enter = useCallback(() => {
    const r = understand(text)
    if (r && !isRead(r) && r.all) {
      const { leads, touch } = r.all
      const names = leads.map((l) => l.name)
      const listed = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
      const at = stamp()
      act(leads.map((l) => step('leads', stored(l.id), { ...followed(happen(l, { ...touch, done: true }, today).is, touch, today), changed: at })), `You ${touch.way === 'met' ? 'talked with' : 'wrote to'} ${listed}${touch.date === today ? '' : ` ${dayWords(touch.date, today)}`}.`, `${listed} as before.`)
      setJust(null)
      return write('')
    }
    if (r && !isRead(r) && r.each) {
      const all = r.each.map((x) => ({ was: x.lead && stored(x.lead.id), is: apply(x, today, stamp(), crypto.randomUUID()) }))
      const listed = all.map((x) => x.is.name).join(' and ')
      act(all.map((x) => step('leads', x.was, x.is)), `You ${r.each[0].touch!.way === 'met' ? 'talked with' : 'wrote to'} ${listed}${r.each[0].touch!.date === today ? '' : ` ${dayWords(r.each[0].touch!.date, today)}`}.`, `${listed} as before.`)
      setJust(null)
      setView('open')
      return write('')
    }
    if (!isRead(r)) return setTried(true)
    setText('')
    setTried(false)
    if (r.open) return pick(r.lead!.id)
    const { is } = take(r)
    setBox(null)
    // Whoever it was about stands in front, so that you see what became of it. A day moves only what you just did.
    if (latest.current.opened || !(r.lead && r.next && !r.touch && r.lead.id !== ahead?.id)) pick(is.id)
    setView(isOpen(is) ? 'open' : 'closed')
  }, [text, understand, take, pick, ahead, act, today, write])

  const inView = useMemo(() => leads.filter((l) => isOpen(l) === (view === 'open')), [leads, view])
  const fits = useCallback((l: Lead, but?: 'kind' | 'stage') => (but === 'kind' || !kind || l.kind === kind) && (but === 'stage' || !stage || l.stage === stage) && (!find.trim() || finds(l, find)), [kind, stage, find])
  /** Everyone in the order they stand on the page, whoever is in front among them. */
  const order = useMemo(() => (view === 'closed' ? byEnd(inView) : [...groups.today, ...groups.next, ...groups.rest]).filter((l) => fits(l)), [view, inView, groups, fits])
  /** Whom you see in front, also while you type about them. */
  const front = isRead(reading) ? tryout ?? reading.lead : ahead
  /** From one to the next, as they stand. */
  const walk = useCallback((by: 1 | -1) => {
    const at = order.findIndex((l) => l.id === ahead?.id)
    const to = order[at < 0 ? (by > 0 ? 0 : order.length - 1) : at + by]
    if (to) pick(to.id)
  }, [order, ahead, pick])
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
  const due = useMemo(() => ordered(leads.filter((l) => waits(l, today)), today).flatMap((lead) => {
    const step = dueOf(lead, today)
    return step ? [{ lead, what: step.what, when: step.date ? plannedText(step.date, today) : lead.role ?? '' }] : []
  }), [leads, today])
  const openCount = leads.filter(isOpen).length
  const letters = useMemo(() => ({ all: openCount, due: due.length }), [openCount, due.length])

  // Whoever is gone, also by an undo or in the other window, can't stay open.
  useEffect(() => {
    const gone = (id: string | null | undefined) => !!id && !leads.some((l) => l.id === id)
    if (gone(opened)) setOpened(null)
    if (gone(box?.id)) setBox(null)
    if (gone(picked)) setPicked(null)
    if (gone(just?.id)) setJust(null)
  }, [leads, opened, box, picked, just])

  const show = useCallback((id: string) => {
    setOpened(null)
    setBox(null)
    setPicked(null)
    setKind(null)
    setStage(null)
    setView(id === 'closed' ? 'closed' : 'open')
  }, [])
  const undo = useCallback(() => {
    setBox(null)
    takeBack()
  }, [takeBack])
  // Taken back, from here or with Ctrl+Z, whoever it was about is in front again.
  useEffect(() => {
    if (!just || said !== just.back) return
    if (stored(just.id)) setPicked(just.id)
    setJust(null)
  }, [said, just])
  const forget = useCallback(() => {
    forgetSteps()
    setBox(null)
    setOpened(null)
  }, [forgetSteps])
  const leave = useCallback(() => {
    setBox(null)
    setOpened(null)
    setNear(null)
    setPicked(null)
    setKeyed(false)
    setJust(null)
    setSay('')
    setLooking(false)
    setFind('')
    setKind(null)
    setStage(null)
    setSaid(null)
    setTried(false)
  }, [setNear, setSaid])
  /** From another page to one of them. */
  const look = useCallback((id: string) => open(id), [open])

  /** What the last letters and digits did. */
  const taps = useRef(new Letters()).current
  // A click is about what you click, and no longer about who has the keys.
  useEffect(() => {
    const down = () => setKeyed(false)
    window.addEventListener('pointerdown', down, true)
    return () => window.removeEventListener('pointerdown', down, true)
  }, [])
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
        else {
          setLooking(false)
          target.blur()
        }
      } else if (typing && target.matches('[data-say]') && say) setSay('')
      else if (text) {
        write('')
        if (typing) target.blur()
      } else if (typing) target.blur()
      else if (opened) open(null)
      else if (find || kind || stage || looking) {
        setFind('')
        setKind(null)
        setStage(null)
        setLooking(false)
      } else if (picked) pick(null)
      else if (keyed) setKeyed(false)
      else return false
      return true
    }
    const now = performance.now()
    const idle = typing && target.matches('[data-line]') && !text
    if ((typing && !(idle && /^Arrow(?:Up|Down)$/.test(e.key))) || target.closest('.bubble')) return typing && e.key !== 'Enter'
    if (e.key === '/') {
      document.querySelector<HTMLElement>('[data-find]')?.focus()
      return true
    }
    if (target.closest('[data-arrows]') && e.key.startsWith('Arrow')) return true
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      taps.end()
      // First you take hold of the one in front, then you go on.
      if (keyed || !ahead || opened) walk(e.key === 'ArrowDown' ? 1 : -1)
      if (idle) target.blur()
      setKeyed(true)
      return true
    }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ahead) {
      // Along the cord, from one thing said to the next.
      const told = inOrder(ahead.touches)
      const at = near?.id === ahead.id && near.i !== null ? told.findIndex((t) => t.i === near.i) : told.length
      const to = told[clamp(at + (e.key === 'ArrowRight' ? 1 : -1), 0, told.length - 1)]
      if (to) setNear(ahead.id, to.i)
      return true
    }
    const button = target.closest('button, a, [role="slider"]')
    if (e.key === 'Enter' && !button && ahead && !opened) {
      open(ahead.id)
      return true
    }
    if (!isChar(e)) return false
    const low = e.key.toLowerCase()
    const by = keyed && ahead && !text && !opened && isOpen(ahead) ? answersOf(ahead, today).find((a) => a.key === low) : null
    const does = !keyed || !ahead || text || opened || !isOpen(ahead) ? null
      : by ? () => answer(ahead, by.way) : low === 'l' && laterOf(ahead, today) ? () => later(ahead) : low === 'n' && ahead.next && ahead.next.date <= today ? () => drop(ahead) : null
    const pressed = taps.press(e.key, now, !!does)
    if (does && pressed.acts) {
      if (e.repeat) return true
      const { id } = ahead!
      const back = () => { undo(); pick(id); lineDone() }
      does()
      taps.did(e.key, now, back)
      keyDid(sayingOn('outreach'), () => { undo(); lineDone() })
      return true
    }
    if (!pressed.acts && pressed.word) {
      const word = pressed.text
      e.preventDefault()
      // At once, or the next key is still lost.
      flushSync(() => write(word))
      const field = document.querySelector<HTMLInputElement>('[data-line]')
      field?.focus()
      field?.setSelectionRange(word.length, word.length)
      return true
    }
    // Whatever you start typing is about one of them. With one open it is about that one.
    if (e.key !== ' ') intoField(document.querySelector<HTMLInputElement>(opened ? '[data-told-say]' : '[data-line]'))
    return false
  }, [box, find, text, say, opened, picked, keyed, looking, kind, stage, near, ahead, today, undo, write, open, pick, walk, answer, later, drop, setNear])

  const status = statusOf(leads, today)
  const header = useMemo<Views | null>(() => (leads.length ? { label: 'In Outreach', at: view, all: views, go: show } : null), [leads.length > 0, view, show])
  const values = {
    store, leads, today, said, turn, undoable, view, kind, stage, find, looking, opened, picked, keyed, near, text, tried, reading, tryout, say, box, burst, just, front, ahead, order, groups, inView, sorts, due, letters, status, half, views: header,
    setKind, setStage, setFind, setLooking, setNear, setBox, setSay, setView, setKeyed, write, take, enter, open, pick, walk, look, show, log, answer, later, drop, plan, skip, set, amend, strike, remove, toCalendar, undo, forget, leave, key,
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => values, Object.values(values)) satisfies Module
}
export type Outreach = ReturnType<typeof useOutreach>
