import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { addDays, daysBetween } from '../data/dates'
import type { Find } from '../data/format'
import { useStore } from '../data/store'
import type { Module } from '../desk/module'
import { longText } from '../daily/sleep'
import { byTab, useToday } from '../health/useDays'
import { step, useUndo } from '../health/useUndo'
import { musclesOf, nameFor } from '../health/workouts'
import { clamp, reducedMotion } from '../motion'
import { newPiece } from '../wall/pieces'
import { tellingOf, NOTHING, sameQuestion, type Question, type Rule } from './ask'
import { stretchOf, weeksOf } from './arrange'
import { answers, Live } from './live'
import { linesFor, middleOf, offersFor, type Offer } from './offers'
import { meant, readQuestion } from './read'
import { dayNumber, fromNumber, gather, isRow, type RowId } from './rows'
import { days, nameOfQuestion, wallText } from './say'
import { isChar, Letters, behind } from '../words/letters'

/** With fewer days than this there is nothing to ask yet. */
export const BEGINS = 5
const stamp = () => new Date().toISOString()
export type Edge = 'from' | 'to'

/** Everything Patterns remembers while you use it. What moves with the hand is in `live`, see there. */
export function usePatterns() {
  const store = useStore()
  const today = useToday()
  const { said, setSaid, turn, undoable, did, act, undo, forget: forgetSteps } = useUndo('patterns')
  const [live] = useState(() => new Live())
  const [answerTo] = useState(answers)

  const { days: notes, sleeps, weights, water, steps, meals, supplements, doses, workouts, todos, classes, semesters, breaks, spends, leads, settings, finds, wall } = store
  const table = useMemo(
    () => gather({ days: notes, sleeps, weights, water, steps, meals, supplements, doses, workouts, todos, classes, semesters, breaks, spends, leads, settings }, today, (w) => nameFor(musclesOf(w))),
    [notes, sleeps, weights, water, steps, meals, supplements, doses, workouts, todos, classes, semesters, breaks, spends, leads, settings, today],
  )
  /** The things there is anything for. */
  const shown = useMemo(() => [...table.rows.keys()], [table])
  const begun = table.written >= BEGINS

  const now = useRef({ table, today, shown, finds, wall })
  now.current = { table, today, shown, finds, wall }

  // The question.
  const playing = useRef(0)
  const stop = useCallback(() => { cancelAnimationFrame(playing.current); playing.current = 0 }, [])
  useEffect(() => stop, [stop])
  /** Asks something else. It can be taken back like anything that is saved. */
  const ask = useCallback((q: Question, was = live.state.q, words = '', thing: RowId | null = live.state.thing) => {
    stop()
    const { thing: before } = live.state
    live.set({ q, thing, tryout: null })
    if (sameQuestion(q, was)) return
    did(words, 'As it was before.', () => { stop(); live.set({ q: was, thing: before, tryout: null }) })
  }, [live, did, stop])
  const without = useCallback((row: string) => {
    const { q } = live.state
    const rules = q.rules.filter((r) => r.row !== row)
    ask({ rules, after: q.after && rules.length > 0 })
  }, [live, ask])
  const clear = useCallback(() => ask(NOTHING), [ask])
  /** Puts other rules on one row in place of what was there. The rest of the question stays. */
  const rule = useCallback((row: string, rules: Omit<Rule, 'row'>[], done = true, was?: Question) => {
    const { q } = live.state
    const at = q.rules.findIndex((r) => r.row === row)
    const rest = q.rules.filter((r) => r.row !== row)
    const next = [...rest]
    next.splice(at < 0 ? rest.length : at, 0, ...rules.map((r) => ({ row, ...r })))
    const to = { rules: next, after: q.after && next.length > 0 }
    if (done) return ask(to, was ?? q)
    stop()
    if (!sameQuestion(to, q)) live.set({ q: to, tryout: null })
  }, [live, ask, stop])
  /** The line on one side of a row. Pulled over the other one it takes that away, and pulled back to its edge it is gone. `was` is the question before the hand took it. */
  const edge = useCallback((row: RowId, side: Edge, value: number | null, done = true, was?: Question) => {
    const old = (was ?? live.state.q).rules.find((r) => r.row === row) ?? { from: null, to: null }
    const is = { from: old.from, to: old.to, [side]: value }
    if (is.from !== null && is.to !== null && is.from > is.to) is[side === 'from' ? 'to' : 'from'] = null
    rule(row, is.from === null && is.to === null ? [] : [is], done, was)
  }, [live, rule])
  /** One more answer beside the ones there are, or one less: a sign, a day of the week. */
  const toggle = useCallback((row: 'sky' | 'weekday', v: number) => {
    const on = live.state.q.rules.filter((r) => r.row === row)
    const rest = on.filter((r) => !(r.from === v && r.to === v))
    rule(row, rest.length < on.length ? rest : [...on.filter((r) => r.from === r.to && r.from !== null), { from: v, to: v }])
  }, [live, rule])
  const stretch = useCallback((a: string, b: string, done = true, was?: Question) => rule('dates', [{ from: dayNumber(a < b ? a : b), to: dayNumber(a < b ? b : a) }], done, was), [rule])
  const setAfter = useCallback((after: boolean) => ask({ ...live.state.q, after }), [live, ask])

  const show = useCallback((thing: RowId) => live.set({ thing }), [live])
  /** The next thing in the line of names, or the one before. */
  const turnTo = useCallback((by: number) => {
    const { shown } = now.current
    if (shown.length) live.set({ thing: shown[(shown.indexOf(live.state.thing ?? shown[0]) + by + shown.length) % shown.length] })
  }, [live])
  const sort = useCallback((sorted = !live.state.sorted) => live.set({ sorted: sorted && now.current.table.written > 0, hovered: null, pinned: null }), [live])
  /** What a question is about, to see it in the squares. */
  const about = useCallback((q: Question) => {
    const own = q.rules.map((r) => r.row).find(isRow)
    if (own !== 'sky') return own ?? live.state.thing
    // How a day was explains itself with itself: the squares show what was most different on those days.
    const { table, shown } = now.current
    return tellingOf(answerTo(table, q, stretchOf(table, live.state.back), shown)) ?? own
  }, [live, answerTo])
  /** Brings a stretch of days onto the page. */
  const reveal = useCallback((q: Question) => {
    const { table: t } = now.current
    const d = q.rules.find((r) => r.row === 'dates')
    if (!d || d.from === null) return
    const [first, back] = [dayNumber(t.start) + stretchOf(t, live.state.back).from, dayNumber(t.today) - (d.to ?? d.from)]
    if (d.from >= first && back >= live.state.back) return
    live.set({ back: Math.max(0, Math.floor(back / 7) * 7) })
  }, [live])
  /** Draws the line of an offered question by itself, so that you see how it is done. */
  const play = useCallback((offer: Pick<Offer, 'q'>) => {
    const { q } = offer
    const r = q.rules[0]
    const row = isRow(r.row) ? now.current.table.rows.get(r.row) : null
    ask(q, undefined, '', about(q))
    if (!row || row.def.whole || r.from === null || r.to !== null || reducedMotion()) return
    const over = stretchOf(now.current.table, live.state.back)
    const known = row.values.slice(Math.max(0, over.from)).filter((v) => !Number.isNaN(v))
    const low = row.def.often ? 0 : known.reduce((a, b) => Math.min(a, b), r.from)
    const high = known.reduce((a, b) => Math.max(a, b), r.from)
    // It comes from where it lights everything, goes a little too far, and settles.
    const way = (t: number) => (t < 0.7 ? low + (r.from! + (high - r.from!) * 0.35 - low) * (1 - (1 - t / 0.7) ** 3) : r.from! + (high - r.from!) * 0.35 * (1 - (t - 0.7) / 0.3) ** 2)
    let begun = 0
    const frame = (time: number) => {
      begun ||= time
      const t = (time - begun) / 900
      if (t >= 1) { playing.current = 0; return live.set({ q }) }
      const v = Math.round(way(t) / row.def.step) * row.def.step
      live.set({ q: { ...q, rules: [{ ...r, from: v }] } })
      playing.current = requestAnimationFrame(frame)
    }
    playing.current = requestAnimationFrame(frame)
  }, [ask, live, about])

  // The days.
  const step1 = useCallback((by: number, grow = false) => {
    const { table: t, today } = now.current
    const s = live.state
    const from = s.hovered ?? s.pinned ?? (by < 0 && !grow ? addDays(today, -s.back + 1) : addDays(today, -s.back))
    const to = addDays(from, by)
    if (to > today || to < t.start) return
    const ago = daysBetween(to, today)
    const { from: first } = stretchOf(t, s.back)
    const at = dayNumber(to) - dayNumber(t.start)
    live.set({ hovered: to, pinned: null, back: ago < s.back ? Math.floor(ago / 7) * 7 : at < first ? s.back + Math.ceil((first - at) / 7) * 7 : s.back })
    if (!grow) return
    const d = s.q.rules.find((r) => r.row === 'dates')
    // The end you are on moves, the other one stays.
    const other = d && d.from !== null && d.to !== null && (d.from === dayNumber(from) || d.to === dayNumber(from)) ? fromNumber(d.from === dayNumber(from) ? d.to : d.from) : from
    stretch(other, to)
  }, [live, stretch])
  /** Weeks back, when there is more than a year. */
  const setBack = useCallback((by: number) => {
    const { table: t } = now.current
    const { back } = live.state
    const { before, after } = weeksOf(t, back)
    live.set({ back: clamp(after + by, 0, after + before) * 7, hovered: null, pinned: null })
  }, [live])
  const pin = useCallback((date: string | null) => live.set({ pinned: date && live.state.pinned !== date ? date : null }), [live])
  const look = useCallback((date: string) => { if (date <= today && date >= now.current.table.start) live.set({ pinned: date, hovered: null }) }, [live, today])

  // What is kept.
  const keep = useCallback(() => {
    const { q } = live.state
    const { finds, table } = now.current
    if (!q.rules.length || finds.some((f) => sameQuestion({ rules: f.rules, after: !!f.after }, q))) return
    const at = stamp()
    const made: Find = { id: crypto.randomUUID(), text: nameOfQuestion(q, table).slice(0, 200), rules: q.rules, ...(q.after ? { after: true } : {}), created: at, changed: at }
    act([step('finds', null, made)], 'Kept.', 'Not kept any more.')
  }, [live, act])
  const letGo = useCallback((f: Find) => act([step('finds', f, null)], 'Not kept any more.', 'Kept again.'), [act])
  const hang = useCallback(() => {
    const { q, back } = live.state
    const { table, wall, shown } = now.current
    const text = wallText(q, answerTo(table, q, stretchOf(table, back), shown), table)
    act([step('wall', null, newPiece({ kind: 'line', text }, wall))], 'It hangs on your Wall.', 'It’s down again.')
  }, [live, act, answerTo])

  // The line you type.
  const unit = table.unit
  const reads = useCallback((text: string) => { const { table: t } = now.current; return readQuestion(text, today, unit, (id) => middleOf(t, stretchOf(t, live.state.back), id)) }, [live, today, unit])
  const write = useCallback((text: string) => {
    const read = text.trim() ? reads(text) : null
    live.set({ text, tryout: read?.rules.length ? meant(read, live.state.q) : null, stuck: false })
  }, [live, reads])
  /** Takes what was read. What couldn't be read stays in the line, and is added once it can be. */
  const enter = useCallback(() => {
    const { text, q } = live.state
    const read = reads(text)
    if (!read.rules.length) return live.set({ stuck: true })
    ask(meant(read, q), undefined, '', read.look ?? about(read))
    live.set({ text: read.puzzles.length ? `and ${read.puzzles.map((p) => p.words).join(', ')}` : '', stuck: read.puzzles.length > 0, tryout: null })
    reveal(live.state.q)
  }, [live, ask, reads, reveal, about])
  const open = useCallback((q: Question) => { ask(q, undefined, '', about(q)); reveal(q) }, [ask, reveal, about])

  const leave = useCallback(() => {
    stop()
    setSaid(null)
    live.set({ hovered: null, pinned: null, tryout: null, hand: null, text: '', stuck: false })
  }, [live, stop, setSaid])
  const forget = useCallback(() => { leave(); forgetSteps(); live.set({ q: NOTHING, thing: null, sorted: false, back: 0 }) }, [leave, forgetSteps, live])

  const letters = useRef(new Letters()).current
  const key = useCallback((e: KeyboardEvent): boolean => {
    const el = e.target as HTMLElement
    const typing = el.tagName === 'INPUT'
    const s = live.state
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (el as HTMLInputElement).value)) { undo(); return true }
    if (e.ctrlKey || e.metaKey || e.altKey) return e.altKey && !!el.closest('[data-arrows]') && e.key.startsWith('Arrow')
    if (e.key === 'Escape' && (typing || s.text || s.sorted || s.hovered || s.pinned || s.q.rules.length)) {
      if (typing || s.text) { if (typing) el.blur(); if (!typing || el.matches('[data-line]')) live.set({ text: '', stuck: false, tryout: null }) }
      else if (s.hovered || s.pinned) live.set({ hovered: null, pinned: null })
      else if (s.sorted) sort(false)
      else clear()
      return true
    }
    // The small boxes have their own keys. Nothing in them turns the page.
    if (el.closest('[role="dialog"], .bubble')) return !['Enter', ' ', 'Tab'].includes(e.key)
    if (e.key === 'Enter') {
      if (el.matches('[data-line]')) { enter(); return true }
      if (typing || (byTab() && el.closest('button, [tabindex="0"]')) || !s.hovered) return false
      pin(s.hovered)
      return true
    }
    if (typing) return true
    const at = performance.now()
    const after = isChar(e) && letters.live(at)
    if (after || /^[\p{L}\p{N}<>]$/u.test(e.key)) {
      // S sorts at once. When more letters follow it was the beginning of a word, like "slept".
      const pressed = letters.press(e.key, at, !s.text && e.key.toLowerCase() === 's' && now.current.table.written > 0)
      if (pressed.acts) {
        if (e.repeat) return true
        const { sorted, hovered, pinned } = s
        letters.did(e.key, at, () => live.set({ sorted, hovered, pinned }))
        sort()
        return true
      }
      // At once, or the next key is still lost.
      flushSync(() => write(after ? s.text + pressed.text : behind(s.text, pressed.text)))
      const field = document.querySelector<HTMLInputElement>('.headline input[data-line], input[data-line]')
      field?.focus({ preventScroll: true })
      field?.setSelectionRange(field.value.length, field.value.length)
      return true
    }
    letters.end()
    if (el.closest('[data-arrows]')) return false
    const by = { '[': -1, ']': 1, PageUp: -1, PageDown: 1 }[e.key]
    if (by) { turnTo(by); return true }
    const days = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (!days || !now.current.table.written) return false
    step1(days, e.shiftKey)
    return true
  }, [live, undo, clear, enter, write, pin, step1, sort, turnTo])

  const offers = useMemo(() => (begun ? offersFor(table, stretchOf(table), longText) : []), [table, begun])
  const tries = useMemo(() => (begun ? linesFor(table, stretchOf(table), shown) : []), [table, begun, shown])

  const status = table.written ? `${days(table.written)} written down` : 'All your days'
  return useMemo(() => ({
    store, today, said, turn, undoable, undo, forget, leave, key, views: null, status, live, table, shown, begun, offers, tries, reads, finds, answerTo,
    ask, open, without, clear, rule, edge, toggle, stretch, setAfter, play, show, sort, setBack, pin, look, keep, letGo, hang, write, enter,
  } satisfies Module & Record<string, unknown>), [
    store, today, said, turn, undoable, undo, forget, leave, key, status, live, table, shown, begun, offers, tries, reads, finds, answerTo,
    ask, open, without, clear, rule, edge, toggle, stretch, setAfter, play, show, sort, setBack, pin, look, keep, letGo, hang, write, enter,
  ])
}
export type Patterns = ReturnType<typeof usePatterns>
