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
import { NOTHING, sameQuestion, type Question, type Rule } from './ask'
import { answers, daysOf, Live, readOrder, spans, stretchOf, useLive, writeOrder, type SpanId } from './live'
import { linesFor, middleOf, offersFor, type Offer } from './offers'
import { meant, readQuestion } from './read'
import { dayNumber, fromNumber, gather, isRow, rowOf, type RowId } from './rows'
import { days, nameOfQuestion, wallText } from './say'

const ORDER = 'patterns-rows'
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
  const span = useLive(live, (s) => s.span)

  const { days: notes, sleeps, weights, water, steps, meals, supplements, doses, workouts, todos, classes, semesters, breaks, spends, leads, settings, finds, wall } = store
  const table = useMemo(
    () => gather({ days: notes, sleeps, weights, water, steps, meals, supplements, doses, workouts, todos, classes, semesters, breaks, spends, leads, settings }, today, (w) => nameFor(musclesOf(w))),
    [notes, sleeps, weights, water, steps, meals, supplements, doses, workouts, todos, classes, semesters, breaks, spends, leads, settings, today],
  )
  const ordered = settings.find((s) => s.id === ORDER) ?? null
  /** The rows there is anything for, in your order, and the ones you put away. */
  const { shown, away } = useMemo(() => {
    const { shown, away } = readOrder(ordered?.value)
    return { shown: shown.filter((id) => table.rows.has(id)), away: away.filter((id) => table.rows.has(id)) }
  }, [ordered?.value, table])
  const begun = table.written >= BEGINS

  const now = useRef({ table, today, shown, away, finds, wall, ordered })
  now.current = { table, today, shown, away, finds, wall, ordered }

  // The question.
  const playing = useRef(0)
  const stop = useCallback(() => { cancelAnimationFrame(playing.current); playing.current = 0 }, [])
  useEffect(() => stop, [stop])
  /** Asks something else. It can be taken back like anything that is saved. */
  const ask = useCallback((q: Question, was = live.state.q, words = '', look: RowId | null = q.rules.length ? live.state.look : null) => {
    stop()
    const { look: before } = live.state
    live.set({ q, look, tryout: null })
    if (sameQuestion(q, was) && look === before) return
    did(words, 'As it was before.', () => { stop(); live.set({ q: was, look: before, tryout: null }) })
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

  /** Brings a stretch of days into sight. */
  const reveal = useCallback((q: Question) => {
    const { table: t } = now.current
    const d = q.rules.find((r) => r.row === 'dates')
    if (!d || d.from === null) return
    const first = dayNumber(t.start) + stretchOf(t, live.state.span, live.state.back).from
    if (d.from >= first && (d.to ?? d.from) <= dayNumber(t.today) - live.state.back) return
    const long = dayNumber(t.today) - d.from + 1
    live.set({ back: 0, span: spans.find((s) => s.days >= long)?.id ?? '365' })
  }, [live])
  /** Draws the line of an offered question by itself, so that you see how it is done. */
  const play = useCallback((offer: Pick<Offer, 'q'>) => {
    const { q } = offer
    const r = q.rules[0]
    const row = isRow(r.row) ? now.current.table.rows.get(r.row) : null
    ask(q, undefined, '', null)
    if (!row || row.def.whole || r.from === null || r.to !== null || reducedMotion()) return
    const over = stretchOf(now.current.table, live.state.span, live.state.back)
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
  }, [ask, live])

  // The days.
  const step1 = useCallback((by: number, grow = false) => {
    const { table: t, today } = now.current
    const s = live.state
    const from = s.hovered ?? s.pinned ?? (by < 0 && !grow ? addDays(today, -s.back + 1) : addDays(today, -s.back))
    const to = addDays(from, by)
    if (to > today || to < t.start) return
    const ago = daysBetween(to, today)
    const { n } = stretchOf(t, s.span, s.back)
    live.set({ hovered: to, back: ago < s.back ? ago : ago >= s.back + n ? ago - n + 1 : s.back })
    if (!grow) return
    const d = s.q.rules.find((r) => r.row === 'dates')
    // The end you are on moves, the other one stays.
    const other = d && d.from !== null && d.to !== null && (d.from === dayNumber(from) || d.to === dayNumber(from)) ? fromNumber(d.from === dayNumber(from) ? d.to : d.from) : from
    stretch(other, to)
  }, [live, stretch])
  const setBack = useCallback((to: (back: number) => number) => {
    const { table: t } = now.current
    const { back, span } = live.state
    live.set({ back: clamp(to(back), 0, Math.max(0, t.n - stretchOf(t, span, 0).n)) })
  }, [live])
  const pin = useCallback((date: string | null) => live.set({ pinned: date && live.state.pinned !== date ? date : null }), [live])
  const setSpan = useCallback((id: string) => live.set({ span: id as SpanId, back: 0, hovered: null }), [live])
  const look = useCallback((date: string) => {
    const ago = daysBetween(date, today)
    if (ago < 0) return
    const { n } = stretchOf(now.current.table, live.state.span, 0)
    live.set({ pinned: date, back: ago < n ? 0 : ago - n + 1 })
  }, [live, today])

  // The rows.
  const order = useCallback((shown: readonly RowId[], away: readonly RowId[], words: string, undone: string) => {
    const { ordered, table } = now.current
    // A row there is nothing for yet isn't named, and will stand where it stands by itself.
    const gone = readOrder(ordered?.value).away.filter((id) => !table.rows.has(id))
    act([step('settings', ordered, { id: ORDER, value: writeOrder(shown, [...away, ...gone]), changed: stamp() })], words, undone)
  }, [act])
  const putAway = useCallback((id: RowId) => {
    const { shown, away } = now.current
    live.set({ about: null })
    order(shown.filter((x) => x !== id), [...away.filter((x) => x !== id), id], `${rowOf(id).name} is put away. What you logged stays.`, `${rowOf(id).name} is back.`)
  }, [order, live])
  const bringBack = useCallback((id: RowId) => {
    const { shown, away } = now.current
    // Where it stands by itself.
    const next = readOrder(writeOrder(shown, [])).shown.filter((x) => x === id || shown.includes(x))
    order(next, away.filter((x) => x !== id), `${rowOf(id).name} is back.`, `${rowOf(id).name} is put away again.`)
  }, [order])
  const moveTo = useCallback((id: RowId, to: number) => {
    const { shown, away } = now.current
    const rest = shown.filter((x) => x !== id)
    const at = clamp(to, 0, rest.length)
    if (shown.indexOf(id) === at) return
    rest.splice(at, 0, id)
    order(rest, away, `${rowOf(id).name} moved.`, 'Moved back.')
  }, [order])

  // What is kept.
  const lookAt = useCallback((q: Question): RowId[] => {
    const { shown } = now.current
    return [...shown, ...q.rules.flatMap((r) => (isRow(r.row) && !shown.includes(r.row) ? [r.row] : []))]
  }, [])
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
    const { q, span, back } = live.state
    const { table, wall, shown } = now.current
    const text = wallText(q, answerTo(table, q, stretchOf(table, span, back), shown), table)
    act([step('wall', null, newPiece({ kind: 'line', text }, wall))], 'It hangs on your Wall.', 'It’s down again.')
  }, [live, act, answerTo])

  // The line you type.
  const unit = table.unit
  const reads = useCallback((text: string) => { const { table: t } = now.current; return readQuestion(text, today, unit, (id) => middleOf(t, stretchOf(t, live.state.span, live.state.back), id)) }, [live, today, unit])
  const write = useCallback((text: string) => {
    const read = text.trim() ? reads(text) : null
    live.set({ text, tryout: read?.rules.length ? meant(read, live.state.q) : null, stuck: false })
  }, [live, reads])
  /** Takes what was read. What couldn't be read stays in the line, and is added once it can be. */
  const enter = useCallback(() => {
    const { text, q } = live.state
    const read = reads(text)
    if (!read.rules.length) return live.set({ stuck: true })
    ask(meant(read, q), undefined, '', read.look ?? (read.and ? live.state.look : null))
    live.set({ text: read.puzzles.length ? `and ${read.puzzles.map((p) => p.words).join(', ')}` : '', stuck: read.puzzles.length > 0, tryout: null })
    reveal(live.state.q)
  }, [live, ask, reads, reveal])
  const open = useCallback((q: Question) => { ask(q, undefined, '', null); reveal(q) }, [ask, reveal])

  const leave = useCallback(() => {
    stop()
    setSaid(null)
    live.set({ hovered: null, pinned: null, about: null, near: null, tryout: null, hand: null, order: null, text: '', stuck: false })
  }, [live, stop, setSaid])
  const forget = useCallback(() => { leave(); forgetSteps(); live.set({ q: NOTHING, look: null, back: 0 }) }, [leave, forgetSteps, live])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const el = e.target as HTMLElement
    const typing = el.tagName === 'INPUT'
    const s = live.state
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (el as HTMLInputElement).value)) { undo(); return true }
    if (e.ctrlKey || e.metaKey || e.altKey) return e.altKey && !!el.closest('[data-arrows]') && e.key.startsWith('Arrow')
    if (e.key === 'Escape' && (typing || s.text || s.about || s.hovered || s.pinned || s.q.rules.length)) {
      if (typing || s.text) { if (typing) el.blur(); if (!typing || el.matches('[data-line]')) live.set({ text: '', stuck: false, tryout: null }) }
      else if (s.about) live.set({ about: null })
      else if (s.hovered || s.pinned) live.set({ hovered: null, pinned: null })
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
    if (/^[\p{L}\p{N}<>]$/u.test(e.key)) {
      // At once, or the next key is still lost.
      flushSync(() => write(s.text + e.key))
      const field = document.querySelector<HTMLInputElement>('.headline input[data-line]')
      field?.focus({ preventScroll: true })
      field?.setSelectionRange(field.value.length, field.value.length)
      return true
    }
    if (el.closest('[data-arrows]')) return false
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (!now.current.table.written) return false
      step1(e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey)
      return true
    }
    return false
  }, [live, undo, clear, enter, write, pin, step1])

  const offers = useMemo(() => (begun ? offersFor(table, stretchOf(table, span, 0), longText) : []), [table, span, begun])
  /** The row whose line stands there ready to be pulled, before anything is asked, and where. */
  const way = useMemo(() => offers.find((o) => isRow(o.q.rules[0].row) && o.q.rules[0].row !== 'sky' && shown.includes(o.q.rules[0].row)) ?? null, [offers, shown])
  const tries = useMemo(() => (begun ? linesFor(table, stretchOf(table, span, 0), shown) : []), [table, span, begun, shown])
  const views = useMemo(() => {
    // As far as there are days.
    const all = spans.filter((_, i) => !i || table.n > spans[i - 1].days)
    return all.length > 1 ? { label: 'How far back', at: span, all, go: setSpan } : null
  }, [table.n, span, setSpan])
  // After a restore there may be fewer days than were looked at.
  useEffect(() => { if (span !== '28' && table.n <= daysOf(spans[spans.findIndex((s) => s.id === span) - 1].id)) live.set({ span: '28', back: 0 }) }, [span, table.n, live])

  const status = table.written ? `${days(table.written)} written down` : 'All your days'
  return useMemo(() => ({
    store, today, said, turn, undoable, undo, forget, leave, key, views, status, live, table, shown, away, begun, offers, way, tries, reads, finds, answerTo, lookAt,
    ask, open, without, clear, rule, edge, toggle, stretch, setAfter, play, setBack, pin, look, putAway, bringBack, moveTo, keep, letGo, hang, write, enter,
  } satisfies Module & Record<string, unknown>), [
    store, today, said, turn, undoable, undo, forget, leave, key, views, status, live, table, shown, away, begun, offers, way, tries, reads, finds, answerTo, lookAt,
    ask, open, without, clear, rule, edge, toggle, stretch, setAfter, play, setBack, pin, look, putAway, bringBack, moveTo, keep, letGo, hang, write, enter,
  ])
}
export type Patterns = ReturnType<typeof usePatterns>
