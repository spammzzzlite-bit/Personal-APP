import { intoField } from '../words/letters'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { addDays, minutesNow } from '../data/dates'
import type { Bill, Limit, Settle, Spend } from '../data/format'
import { useStore } from '../data/store'
import type { Module, Views } from '../desk/module'
import { byTab, useDays, useToday } from '../health/useDays'
import { step, useUndo, type Step } from '../health/useUndo'
import { kindFrom, kindName } from './kinds'
import { evenOf, leftOf, usualsOf, type Usual } from './now'
import { readMoney, type Known, type Part } from './read'
import { billOf, dayName, doneText, incomeOf, sayAll, settleOf, spendOf } from './say'
import {
  addMonths, balancesOf, byDay, climb, comingUp, daysIn, dayIn, duesOf, fold, isIn, limitIn, money, monthName, monthOf, moneyText, nameText, paidFor, placeKeys, sameLift, sumOf, takes, thingsIn, thingsOf,
  type Due, type Lift, type Thing,
} from './sums'

/** What stays strong while the rest steps back: a kind, everything of one name, or what came in. */
export interface Focus { by: 'kind' | 'name' | 'in'; id: string }
/** What stands open in the one small box. */
export interface Open { is: 'spend' | 'bill' | 'person'; id: string }
export type Out = Extract<Part, { is: 'spend' }>

const now = () => new Date().toISOString()
const short = (t: string) => (t.length > 26 ? `${t.slice(0, 24).trimEnd()}…` : t)

/** The limit of the month there is now, and of all after it. */
function limitStep(limits: Limit[], today: string, value: number | null): Step {
  const m = monthOf(today)
  const was = limits.find((l) => l.id === `limit-${m}`) ?? null
  const is: Limit = { id: `limit-${m}`, created: was?.created ?? now(), date: `${m}-01`, value: value === null ? null : money(value), changed: now() }
  return step('limits', was, is)
}

export function useMoney() {
  const store = useStore()
  const { workouts, spends, settles, bills, limits, settings } = store
  const today = useToday()
  const { said, setSaid, turn, undoable, act, undo: takeBack, forget: forgetSteps } = useUndo('money')
  const { day, pinned, setPinned, hovered, setHovered } = useDays(today, undefined)
  /** null is the month it is, also once that is the next one. */
  const [monthAt, setMonthAt] = useState<string | null>(null)
  const [view, setView] = useState<'month' | 'year'>('month')
  const [words, setWords] = useState('')
  /** Enter was pressed with something in the line that can't be read. */
  const [stuck, setStuck] = useState(false)
  /** The kinds you put right in the line, before it is saved. */
  const [puts, setPuts] = useState<Record<string, string>>({})
  /** Words in it that look like a name and are none. */
  const [notPeople, setNotPeople] = useState<string[]>([])
  const [at, setAt] = useState<Focus | null>(null)
  const [pointed, setPointed] = useState<Focus | null>(null)
  /** The one thing you point at. */
  const [near, setNear] = useState<string | null>(null)
  const [lifts, setLifts] = useState<Lift[]>([])
  const [open, setOpen] = useState<Open | null>(null)
  /** The limit while it is pulled, in hundredths. */
  const [aiming, setAiming] = useState<number | null>(null)
  /** Where the strip begins, once you opened the smaller ones. */
  const [deep, setDeep] = useState(0)

  const current = monthOf(today)
  const month = monthAt ?? current
  const goTo = useCallback((m: string) => setMonthAt(m >= monthOf(today) ? null : m), [today])

  /* What there is */
  const sign = settings.find((s) => s.id === 'currency')?.value || '₹'
  const text = useCallback((c: number) => moneyText(c, sign), [sign])
  const days = useMemo(() => byDay(spends), [spends])
  const all = useMemo(() => thingsIn(days, '0000', '9999'), [days])
  const place = useMemo(() => placeKeys(all), [all])
  const placeName = useCallback((key: string) => all.find((t) => fold(t.what) === key)?.what ?? all.find((t) => place(t.what) === key)?.what ?? key, [all, place])
  const things = useMemo(() => (view === 'year' ? thingsIn(days, `${month.slice(0, 4)}-01-01`, `${month.slice(0, 4)}-12-31`) : thingsOf(days, month)), [days, month, view])
  const came = useMemo(() => spends.filter((s) => s.way === 'in' && (view === 'year' ? s.date.slice(0, 4) === month.slice(0, 4) : monthOf(s.date) === month)).sort((a, b) => a.date.localeCompare(b.date)), [spends, month, view])
  const income = useMemo(() => came.reduce((sum, s) => sum + Math.round(s.amount * 100), 0), [came])
  const balances = useMemo(() => balancesOf(spends, settles), [spends, settles])
  /** Everyone you shared something with, the latest first. */
  const people = useMemo(() => {
    const met = [...spends.flatMap((s) => [...(s.split ?? []).map((p) => p.who), ...(s.paidBy ? [s.paidBy] : [])].map((who) => ({ who, at: s.changed }))), ...settles.map((s) => ({ who: s.who, at: s.changed }))]
    const out = new Map<string, string>()
    for (const { who } of met.sort((a, b) => b.at.localeCompare(a.at))) if (!out.has(fold(who))) out.set(fold(who), who)
    return [...out.values()]
  }, [spends, settles])
  const coming = useMemo(() => comingUp(bills, spends, today), [bills, spends, today])
  /** The bills that are still to come this month, on their days. */
  const ahead = useMemo(() => {
    if (month !== current) return []
    const paid = paidFor(spends)
    const late = coming.filter((d) => d.date < today)
    return [...late, ...bills.flatMap((bill) => duesOf(bill, today, dayIn(month, daysIn(month) - 1)).filter((date) => !paid.has(`${bill.id} ${date}`)).map((date): Due => ({ bill, date })))].sort((a, b) => a.date.localeCompare(b.date))
  }, [bills, spends, coming, month, current, today])
  const limitOf = useCallback((m: string) => (aiming !== null && m === current ? aiming : limitIn(limits, m)), [limits, aiming, current])
  const limit = limitOf(month)
  const kindFor = useMemo(() => kindFrom(spends), [spends])

  /* The line */
  /** "/swiggy" looks for words and writes nothing. */
  const query = words.startsWith('/') ? fold(words.slice(1)) : null
  const known = useMemo<Known>(() => ({ today, day: pinned ?? today, now: minutesNow(), sign, people, balances, kindFor, bills, spends, tell: !!monthAt || !!pinned, limit: limitIn(limits, monthOf(today)), things: new Set(notPeople), lifts: new Set(workouts.flatMap((w) => (w.lifts ?? []).map((l) => fold(l.name)))) }), [workouts, today, pinned, sign, people, balances, kindFor, bills, spends, monthAt, notPeople, words, limits])
  const parts = useMemo(() => {
    if (query !== null || !words.trim()) return []
    return readMoney(words, known).map((p) => ('kind' in p ? { ...p, kind: puts[`${p.is === 'income' ? 'in' : 'out'} ${fold(p.what)}`] ?? p.kind } : p))
  }, [words, known, query, puts])
  const reads = useMemo(() => sayAll(parts, known), [parts, known])
  const write = useCallback((t: string) => {
    setWords(t)
    setStuck(false)
    if (t) return
    setPuts({})
    setNotPeople([])
  }, [])
  const putKind = useCallback((way: 'out' | 'in', what: string, kind: string) => setPuts((p) => ({ ...p, [`${way} ${fold(what)}`]: kind })), [])

  const noOne = useCallback((who: string) => setNotPeople((all) => [...all, fold(who)]), [])

  /* What is lit, and what is lifted out */
  const matches = useMemo(() => {
    if (!query) return null
    const asked = query.split(' ')
    const fits = (s: Spend, kind: string) => {
      const said = ` ${fold([s.what, kind, ...(s.split ?? []).map((p) => p.who), s.paidBy ?? ''].join(' '))}`
      return asked.every((w) => said.includes(` ${w}`))
    }
    return new Set(spends.filter((s) => fits(s, kindName(s.kind, s.way))).map((s) => s.id))
  }, [query, spends])
  const focus = pointed ?? at
  const taken = useMemo(() => takes(lifts, things, place), [lifts, things, place])
  /** Everything that is out, in every month: a kind or a name is gone from all of them. */
  const gone = useMemo(() => new Set(lifts.length ? all.filter((t) => lifts.some((l) => isIn(l, t, place))).map((t) => t.id) : []), [lifts, all, place])
  const lit = useMemo(() => {
    if (matches || !focus || focus.by === 'in') return matches
    const is = { by: focus.by, id: focus.id }
    const own = all.filter((t) => isIn(is, t, place) && !gone.has(t.id))
    // What is lifted out is nowhere to be lit.
    return own.length ? new Set(own.map((t) => t.id)) : null
  }, [matches, focus, all, place, gone])
  const liftName = useCallback((l: Lift) => {
    if (l.by === 'kind') return kindName(l.id)
    if (l.by === 'name') return placeName(l.id)
    return l.by === 'day' ? dayName(l.id, today) : all.find((t) => t.id === l.id)?.what ?? ''
  }, [placeName, all, today])
  const lift = useCallback((l: Lift) => {
    // What it holds already falls into it: Swiggy goes with food.
    const holds = new Set(all.filter((t) => isIn(l, t, place)).map((t) => t.id))
    if (!holds.size) return
    setLifts((was) => (was.some((x) => sameLift(x, l)) ? was : [...was.filter((x) => !all.every((t) => !isIn(x, t, place) || holds.has(t.id))), l]))
    setNear(null)
    setPointed(null)
    // The headline is about what is left now, not about the day under the pointer.
    setHovered(null)
    setSaid(null)
  }, [all, place, setSaid, setHovered])
  const putBack = useCallback((l: Lift | null) => setLifts((was) => (l ? was.filter((x) => !sameLift(x, l)) : [])), [])

  const total = useMemo(() => sumOf(things), [things])
  const less = taken.reduce((sum, t) => sum + t.sum, 0)
  const before = addMonths(month, -1)
  const lastClimb = useMemo(() => climb(days, before), [days, before])
  const without = useCallback((t: Thing) => gone.has(t.id), [gone])
  const upTo = useMemo(() => climb(days, month, without), [days, month, without])

  /* What it says first */
  const left = useMemo(() => leftOf(month, today, total, limit, income), [month, today, total, limit, income])
  /** What the bills of this month still come to. */
  const due = useMemo(() => ahead.reduce((sum, d) => sum + Math.round(d.bill.amount * 100), 0), [ahead])
  const even = left ? evenOf(limit, total - less, due, left.days) : null
  const usuals = useMemo(() => usualsOf(spends, pinned ?? today, pinned && pinned !== today ? null : minutesNow()), [spends, pinned, today, words]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Doing */
  const land = useCallback((date: string) => {
    setMonthAt(monthOf(date) === monthOf(today) ? null : monthOf(date))
    setView('month')
  }, [today])
  /** Saves what was read, all of it with one undo. Nothing is saved by halves: false when something in it can't be read. */
  const keep = useCallback((parts: Part[]): boolean => {
    const good = parts.filter((p): p is Exclude<Part, { is: 'puzzle' }> => p.is !== 'puzzle')
    if (!good.length || good.length < parts.length) return false
    const steps: Step[] = good.map((p) => (p.is === 'spend' ? step('spends', null, spendOf(p)) : p.is === 'income' ? step('spends', null, incomeOf(p)) : p.is === 'settle' ? step('settles', null, settleOf(p)) : p.is === 'limit' ? limitStep(limits, today, p.amount) : step('bills', p.instead ?? null, billOf(p))))
    act(steps, doneText(good, sign), good.length > 1 ? 'All of it taken back.' : 'Taken back.')
    const on = good.flatMap((p) => (p.is === 'spend' ? [p.date] : []))
    if (on.length) {
      land(on.at(-1)!)
      if (pinned && !on.includes(pinned)) setPinned(null)
    }
    return true
  }, [act, sign, land, pinned, setPinned, limits, today])
  const enter = useCallback(() => {
    if (query !== null || !parts.length) return
    if (!keep(parts)) return setStuck(true)
    write('')
  }, [parts, query, keep, write])
  /** What you buy again and again, written down with one click. */
  const again = useCallback((u: Usual) => {
    const at = now()
    const x: Spend = { id: crypto.randomUUID(), date: pinned ?? today, time: null, what: u.what, amount: money(u.amount), way: 'out', kind: u.kind, created: at, changed: at }
    act([step('spends', null, x)], `${short(u.what)}, ${text(u.amount)}, written down.`, 'Taken back.')
    land(x.date)
  }, [act, land, pinned, today, text])
  /** The same from outside this page: what a line would be read as, and writing it down. */
  const readFor = useCallback((line: string, on = today) => {
    // Neither the day nor the month this page stands on counts there, so every part says its own day. `on` is the day the words are about.
    const from = { ...known, day: on, now: minutesNow(), tell: true }
    const parts = readMoney(line, from)
    return { parts, reads: sayAll(parts, from) }
  }, [known, today])
  const logLine = useCallback((line: string, on?: string) => keep(readFor(line, on).parts), [keep, readFor])

  const change = useCallback((s: Spend, by: Partial<Spend>) => {
    const is = { ...s, ...by, changed: now() }
    for (const k of ['split', 'paidBy', 'bill', 'due'] as const) if (is[k] === undefined) delete is[k]
    if (JSON.stringify({ ...is, changed: '' }) === JSON.stringify({ ...s, changed: '' })) return
    act([step('spends', s, is)], 'Changed.', 'Changed back.')
    if (is.date === s.date) return
    land(is.date)
    if (pinned) setPinned(is.date)
  }, [act, land, pinned, setPinned])
  const drop = useCallback((s: Spend) => {
    setOpen(null)
    setNear(null)
    act([step('spends', s, null)], `${short(s.what)} deleted.`, `${short(s.what)} is back.`)
  }, [act])
  /** Something is settled between you and them: all that is open, or a part of it. */
  const settle = useCallback((who: string, amount: number, way: 'got' | 'gave') => {
    setOpen(null)
    const at = now()
    const x: Settle = { id: crypto.randomUUID(), date: pinned ?? today, who, amount: money(amount), way, created: at, changed: at }
    act([step('settles', null, x)], way === 'got' ? `${nameText(who)} gave back ${text(amount)}.` : `You gave ${nameText(who)} ${text(amount)} back.`, `${nameText(who)} is open again.`)
  }, [act, pinned, today, text])
  const dropSettle = useCallback((id: string) => {
    const x = settles.find((s) => s.id === id)
    if (x) act([step('settles', x, null)], 'Taken out.', 'It is back.')
  }, [act, settles])

  /** A bill is paid on the day it was due, or today when that is still to come. */
  const pay = useCallback((d: Due, amount = d.bill.amount) => {
    const at = now()
    const date = d.date < today ? d.date : today
    const x: Spend = { id: crypto.randomUUID(), date, time: null, what: d.bill.what, amount, way: 'out', kind: d.bill.kind, bill: d.bill.id, due: d.date, created: at, changed: at }
    setOpen(null)
    act([step('spends', null, x)], `${short(d.bill.what)} paid${date === today ? '' : `, written on ${dayName(date, today)}`}.`, `${short(d.bill.what)} is open again.`)
    land(date)
  }, [act, land, today])
  const changeBill = useCallback((b: Bill, by: Partial<Bill>, words = 'Changed.', undone = 'Changed back.') => act([step('bills', b, { ...b, ...by, changed: now() })], words, undone), [act])
  const skip = useCallback((d: Due) => { setOpen(null); changeBill(d.bill, { off: [...d.bill.off, d.date] }, `No ${short(d.bill.what)} this time.`, `${short(d.bill.what)} is open again.`) }, [changeBill])
  /** What was due stays as it was. One that never was due is simply gone. */
  const stop = useCallback((b: Bill) => {
    setOpen(null)
    if (b.from >= today) act([step('bills', b, null)], `${short(b.what)} deleted.`, `${short(b.what)} is back.`)
    else changeBill(b, { until: duesOf(b, b.from, today).filter((d) => d < today).at(-1) ?? b.from, off: b.off }, `${short(b.what)} doesn’t come any more.`, `${short(b.what)} comes again.`)
  }, [act, changeBill, today])

  /** The most for a month, from this one on. While it is pulled nothing is saved. */
  const setLimit = useCallback((value: number | null, done = true) => {
    if (!done) return setAiming(value)
    setAiming(null)
    const m = monthOf(today)
    if (value === limitIn(limits, m)) return
    act([limitStep(limits, today, value)], value === null ? 'No limit any more.' : `At most ${text(value)} a month, from ${monthName(m, today)} on.`, value === null ? 'The limit is back.' : 'The limit is as it was.')
  }, [act, limits, today, text])
  const setSign = useCallback((value: string) => {
    const was = settings.find((s) => s.id === 'currency') ?? null
    if (value === sign) return
    act([step('settings', was, { id: 'currency', value, changed: now() })], `All amounts are in ${value} now. Nothing was converted.`, 'The sign is as it was.')
  }, [act, settings, sign])

  /* Going places */
  /** In another month a kind or a name that is out stays out, a single thing doesn't. */
  const show = useCallback((m: string) => {
    if (m > current) return
    goTo(m)
    setPinned(null)
    setHovered(null)
    setNear(null)
    setOpen(null)
    setLifts((was) => was.filter((l) => l.by === 'kind' || l.by === 'name'))
  }, [current, goTo, setPinned, setHovered])
  const pin = useCallback((date: string | null) => {
    setPinned(date)
    setHovered(null)
    setSaid(null)
    setOpen(null)
    if (date) goTo(monthOf(date))
  }, [setPinned, setHovered, setSaid, goTo])
  const choose = useCallback((date: string) => {
    if (date > today) return
    setView('month')
    pin(pinned === date ? null : date)
  }, [today, pin, pinned])
  const look = useCallback((date: string) => {
    setView('month')
    setAt(null)
    pin(date > today ? today : date)
  }, [pin, today])
  /** One thing, wherever it was clicked: its day opens, and it stands open in it. */
  const see = useCallback((id: string) => {
    const s = spends.find((x) => x.id === id)
    if (!s) return
    look(s.date)
    setNear(null)
    setOpen({ is: 'spend', id })
  }, [spends, look])
  /** Along the days with the arrows. An open day goes along, and beyond the first of a month comes the last one of the month before. */
  const walk = useCallback((by: number) => {
    setNear(null)
    const from = pinned ?? hovered
    const end = month === current ? today : dayIn(month, daysIn(month) - 1)
    const to = from ? addDays(from, by) : end
    if (to > today) return
    if (pinned) return look(to)
    if (monthOf(to) !== month) show(monthOf(to))
    setHovered(to)
  }, [pinned, hovered, month, current, today, look, show, setHovered])
  const pick = useCallback((f: Focus | null) => {
    setPinned(null)
    setPointed(null)
    setOpen(null)
    setDeep(0)
    setAt((was) => (f && was && was.by === f.by && was.id === f.id ? null : f))
  }, [setPinned])
  const setPart = useCallback((id: string) => { setView(id as 'month' | 'year'); setDeep(0); setPinned(null); setHovered(null); setOpen(null) }, [setPinned, setHovered])

  const leave = useCallback(() => {
    setPinned(null); setHovered(null); setPointed(null); setNear(null); setOpen(null); setAt(null); setLifts([]); setMonthAt(null); setView('month'); setDeep(0); setSaid(null); setAiming(null)
    // What you were looking for is done with. What is half written stays.
    setWords((w) => (w.startsWith('/') ? '' : w))
  }, [setPinned, setHovered, setSaid])
  const undo = useCallback(() => { setOpen(null); takeBack() }, [takeBack])
  const forget = useCallback(() => { leave(); forgetSteps() }, [leave, forgetSteps])

  // What the box is about may be gone.
  useEffect(() => {
    if (open?.is === 'spend' && !spends.some((s) => s.id === open.id)) setOpen(null)
    if (open?.is === 'bill' && !bills.some((b) => b.id === open.id)) setOpen(null)
  }, [open, spends, bills])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const el = e.target as HTMLElement
    const typing = el.tagName === 'INPUT'
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (el as HTMLInputElement).value)) {
      undo()
      return true
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (e.key === 'Escape') {
      // One thing at a time.
      if (open) setOpen(null)
      else if (typing && !words) el.blur()
      else if (words) {
        write('')
        if (typing) el.blur()
      } else if (deep) setDeep(0)
      else if (at) setAt(null)
      else if (pinned) setPinned(null)
      else if (hovered && el.closest('[data-days]')) { setHovered(null); setNear(null) }
      else if (lifts.length) setLifts([])
      else if (monthAt) show(current)
      else return false
      return true
    }
    // The days are the way through this page, so the arrows run along them from wherever you are.
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && view === 'month' && !(typing && (el as HTMLInputElement).value) && !el.closest('[role="dialog"], [data-arrows]')) {
      document.querySelector<HTMLElement>('.of-money [data-days], .s-money [data-days]')?.focus({ preventScroll: true })
      walk(e.key === 'ArrowLeft' ? -1 : 1)
      return true
    }
    if (typing) return false
    // Something is in the line: Enter means that, unless you walked to a button with Tab.
    if (e.key === 'Enter' && parts.length && !open && !byTab()) {
      enter()
      return true
    }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      const by = e.key === 'PageUp' ? -1 : 1
      show(view === 'year' ? [addMonths(month, by * 12), current].sort()[0] : addMonths(month, by))
      return true
    }
    if (e.key === 'Delete' && open?.is === 'spend') {
      drop(spends.find((s) => s.id === open.id)!)
      return true
    }
    // Whatever you start typing is something to write down.
    if (e.key.length === 1 && e.key !== ' ' && !el.closest('[role="dialog"]')) intoField(document.querySelector<HTMLInputElement>('.money [data-line]'), parts.length > 0 && !parts.some((p) => p.is === 'puzzle'))
    return e.key.length > 1 && !!el.closest('[data-arrows]') && e.key.startsWith('Arrow')
  }, [undo, enter, parts, open, words, write, at, deep, pinned, setPinned, hovered, setHovered, lifts, monthAt, show, walk, current, view, month, drop, spends])

  /* For the main page */
  const mainSteps = useMemo(() => {
    const steps = climb(days, current).slice(0, Number(today.slice(8)))
    const most = Math.max(steps.at(-1) ?? 0, climb(days, addMonths(current, -1)).at(-1) ?? 0, limitIn(limits, current) ?? 0)
    return { steps: most ? steps.map((s) => s / most) : [], days: daysIn(current), sum: steps.at(-1) ?? 0 }
  }, [days, current, today, limits])
  const stairs = useMemo(() => ({ steps: mainSteps.steps, days: mainSteps.days }), [mainSteps])
  const status = !spends.length ? 'Nothing written down yet' : mainSteps.sum ? `${text(mainSteps.sum)} in ${monthName(current, today)}` : `Nothing yet in ${monthName(current, today)}`
  const views = useMemo<Views | null>(() => (spends.length ? { label: 'In Money', at: view, all: [{ id: 'month', name: 'Month' }, { id: 'year', name: 'Year' }], go: setPart } : null), [spends.length, view, setPart])

  const list = { store, spends, today, day, pinned, hovered, said, turn, undoable, month, current, before, view, sign, words, stuck, query, parts, reads, puts, at, pointed, focus, near, lifts, taken, gone, lit, open, aiming, deep, days, all, place, placeName, things, came, left, due, even, usuals, income, balances, people,
    coming, ahead, limit, limitOf, total, less, lastClimb, climb: upTo, stairs, status, views, text, liftName, write, putKind, noOne, enter, readFor, logLine, change, drop, settle, dropSettle, pay, changeBill, skip, stop, setLimit, setSign, show, pin, choose, look, see, walk, again, pick, setPointed, setNear, setHovered, setDeep, setOpen, setView, lift, putBack, undo, forget, leave, key }
  // One object as long as nothing in it changes, so that what isn't touched isn't drawn again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => list satisfies Module, Object.values(list))
}
export type Money = ReturnType<typeof useMoney>
/** The day, seen by its own part of what is spent. */
export const ownSum = (list: Thing[], gone: Set<string>) => list.reduce((sum, t) => sum + (gone.has(t.id) ? 0 : t.own), 0)
