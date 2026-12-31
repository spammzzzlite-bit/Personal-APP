import { useCallback, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { minutesNow, todayKey } from '../data/dates'
import type { Slip } from '../data/format'
import { remove, setChoice, useStore } from '../data/store'
import type { Module } from '../desk/module'
import { hush, step, useUndo } from '../health/useUndo'
import { timeOf } from '../health/workouts'
import { clamp } from '../motion'
import { isChar, keyDid, Letters, lineDone, behind } from '../words/letters'
import { bitName, inDay, toDay } from './day'
import { chance } from './lay'
import { Live, type Side } from './live'
import { hasLink, isRefused, readPaste, type Draft } from './read'
import { fits, hayOf, nameOf, partName, sameAddress, siteName } from './say'

/** The ones that came out by chance last, by name. */
const PULLED = 'pulled'
const byNewest = (a: Slip, b: Slip) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.created.localeCompare(a.created)
export const sideOf = (s: Slip): Side => (s.must ? 'must' : 'maybe')

/** Everything kept for later: what comes in, the drawer it stands in, and what happens to it there. */
export function useLater() {
  const store = useStore()
  const { slips } = store
  const today = todayKey()
  const { said, setSaid, turn, undoable, act, undo, forget: forgetSteps } = useUndo('later')
  const [live] = useState(() => new Live())
  const all = useMemo(() => [...slips].sort(byNewest), [slips])
  const open = useMemo(() => all.filter((s) => !s.done), [all])
  const hays = useMemo(() => new Map(all.map((s) => [s.id, hayOf(s)])), [all])
  const now = useRef({ all, open, hays, settings: store.settings })
  now.current = { all, open, hays, settings: store.settings }

  /** What stands on one side, the newest first. While something is typed only what fits, and behind it what you were done with. */
  const standing = useCallback((side: Side, text: string): Slip[] => {
    const { open, all, hays } = now.current
    const words = text.trim()
    if (!words) return open.filter((s) => sideOf(s) === side)
    const hit = all.filter((s) => sideOf(s) === side && fits(hays.get(s.id)!, words))
    return [...hit.filter((s) => !s.done), ...hit.filter((s) => s.done)]
  }, [])
  const find = useCallback((id: string | null) => now.current.all.find((s) => s.id === id) ?? null, [])
  /** The sites there is something from, the most first. */
  const sites = useMemo(() => {
    const n = new Map<string, number>()
    for (const s of open) { const site = siteName(s); if (site) n.set(site, (n.get(site) ?? 0) + 1) }
    return [...n].sort((a, b) => b[1] - a[1]).map(([name]) => name)
  }, [open])

  /** Puts it in front of the drawer. What is there already only comes to the front again. */
  const keep = useCallback((draft: Draft, more: Partial<Slip> = {}): Slip => {
    const at = new Date().toISOString()
    const when = { date: todayKey(), time: timeOf(minutesNow()) }
    const had = draft.link ? now.current.all.find((s) => s.link && sameAddress(s.link, draft.link!)) : undefined
    const made: Slip = had
      ? { ...draft, ...had, ...when, ...(draft.must ? { must: true } : {}), done: null, changed: at }
      : { id: crypto.randomUUID(), ...when, ...draft, ...more, done: null, created: at, changed: at }
    const name = nameOf(made)
    act([step('slips', had ?? null, made)], had ? `${name}, in front again.` : `Kept for later: ${name}.`, had ? 'Back where it stood.' : 'Not kept after all.')
    // The strip about it says so, on every page.
    hush('later')
    live.set({ kept: { id: made.id, says: had ? (had.done ? 'You were done with this. It stands in front again' : 'You had this already. It stands in front again') : 'Kept for later', key: performance.now() }, says: null })
    return made
  }, [act, live])
  /** Whether there was something in it to keep. `words`: also without an address. */
  const keepText = useCallback((raw: string, words = false): Slip | null => {
    if (!words && !hasLink(raw)) return null
    const draft = readPaste(raw)
    return draft && keep(draft)
  }, [keep])
  const change = useCallback((s: Slip, is: Partial<Slip>, words: string, undone: string) => {
    const next: Slip = { ...s, ...is, changed: new Date().toISOString() }
    for (const k of ['name', 'note', 'parts', 'must'] as const) if (next[k] === undefined || next[k] === '' || next[k] === false) delete next[k]
    act([step('slips', s, next)], words, undone)
  }, [act])
  const move = useCallback((s: Slip, to: Side) => {
    if (sideOf(s) === to) return
    change(s, { must: to === 'must' }, to === 'must' ? `Must learn: ${nameOf(s)}.` : `Maybe: ${nameOf(s)}.`, 'Back on its side.')
    live.set({ side: to, at: s.id })
  }, [change, live])
  const tick = useCallback((s: Slip, i: number) => {
    const p = s.parts![i]
    change(s, { parts: s.parts!.map((x, j) => (j === i ? { ...x, done: x.done ? null : todayKey() } : x)) }, p.done ? `${partName(p)}, open again.` : `Through with ${partName(p)}.`, p.done ? 'It was done.' : 'Open again.')
  }, [change])
  const finish = useCallback((s: Slip) => {
    live.set({ out: null, at: null, pulled: false })
    change(s, { done: s.done ? null : todayKey() }, s.done ? `${nameOf(s)} is back in the drawer.` : `Done with ${nameOf(s)}.`, s.done ? 'You are done with it.' : 'Back in the drawer.')
  }, [change, live])
  /** A to-do of it for today, any time. It stays in the drawer until it is done. */
  const intoToday = useCallback((slip: Slip, part?: number) => {
    const b = { slip, ...(part === undefined ? {} : { part }) }
    if (inDay(store.todos, b, todayKey())) return false
    const made = toDay(b, todayKey(), new Date().toISOString())
    act([step('todos', null, made)], `${bitName(b)} is in today. It stays here until it is done.`, 'It is only here again.')
    return true
  }, [act, store.todos])
  const letGo = useCallback((s: Slip) => {
    live.set({ out: null, at: null, pulled: false })
    act([step('slips', s, null)], `Let go of ${nameOf(s)}.`, 'Back in the drawer.')
  }, [act, live])
  const rename = useCallback((s: Slip, name: string) => { const to = name.trim().slice(0, 200); if (to !== (s.name ?? '') && (to || s.link || s.parts)) change(s, { name: to || undefined }, `Its name is ${nameOf({ ...s, name: to || undefined })} now.`, 'It has the name it had.') }, [change])
  const write = useCallback((s: Slip, note: string) => { const to = note.trim(); if (to !== (s.note ?? '')) change(s, { note: to || undefined }, to ? 'Your note is on it.' : 'The note is off it.', 'As it was before.') }, [change])
  /** What was just kept, to the other side and back, while the strip still says so. */
  const turnKept = useCallback(() => {
    const { kept } = live.state
    const s = kept && find(kept.id)
    if (!s) return
    if (kept.moved) undo()
    else move(s, s.must ? 'maybe' : 'must')
    hush('later')
    live.set({ kept: { ...kept, moved: !kept.moved } })
  }, [live, find, move, undo])
  /** Several addresses that only came together become one thing each. */
  const keepApart = useCallback((s: Slip) => {
    const at = new Date().toISOString()
    const { parts = [], name: _, link: __, note, ...rest } = s
    const seen: Slip[] = []
    const steps = parts.flatMap((p, i) => {
      if (seen.some((x) => sameAddress(x.link!, p.link!))) return []
      // One that is there already only comes to the front, as always.
      const had = now.current.all.find((x) => x.id !== s.id && x.link && sameAddress(x.link, p.link!))
      const is: Slip = had ? { ...had, date: s.date, time: s.time, done: null, changed: at } : { ...rest, id: crypto.randomUUID(), ...(p.text ? { name: p.text } : {}), link: p.link, ...(note && !i ? { note } : {}), done: null, created: new Date(Date.parse(at) - i).toISOString(), changed: at }
      seen.push(is)
      return [step('slips', had ?? null, is)]
    })
    act([step('slips', s, null), ...steps], `${seen.length} things kept for later.`, 'One thing again.')
    hush('later')
    live.set({ at: null, out: null, kept: { id: seen[0].id, says: `Kept apart, ${seen.length} things`, key: performance.now(), apart: { names: seen.map(nameOf).join(', '), of: s.id } } })
  }, [act, live])
  /** Takes back that it was just kept. */
  const unkeep = useCallback(() => {
    const apart = live.state.kept?.apart
    if (apart) {
      undo()
      hush('later')
      return live.set({ at: null, out: null, kept: { id: apart.of, says: 'One thing again', key: performance.now() } })
    }
    if (live.state.kept?.moved) undo()
    undo()
    hush('later')
    live.set({ kept: null, at: null, out: null, says: { text: 'Taken back.', key: performance.now() } })
  }, [undo, live])

  /** Takes one out, wherever it stands. */
  const look = useCallback((id: string) => {
    const s = find(id)
    if (s) live.set({ at: id, out: id, side: sideOf(s), pulled: false, text: s.done ? nameOf(s) : '' })
  }, [live, find])
  /** One by chance, for when there is time. Of those that take at most `minutes`, when that is asked. */
  const pull = useCallback((minutes?: number) => {
    const { open, settings } = now.current
    const shown = (settings.find((x) => x.id === PULLED)?.value ?? '').split(' ').filter(Boolean)
    const s = chance(minutes ? open.filter((x) => x.minutes && x.minutes <= minutes) : open, shown)
    if (!s) return
    setChoice(PULLED, [s.id, ...shown.filter((x) => x !== s.id)].slice(0, 5).join(' '))
    live.set({ at: s.id, out: s.id, side: sideOf(s), pulled: true, text: '' })
  }, [live])
  /** How long the ones take that say so: only then it can be asked. */
  const lengths = useMemo(() => [10, 30, 60].filter((m, i, all) => open.some((s) => s.minutes && s.minutes <= m && s.minutes > (all[i - 1] ?? 0))), [open])

  /** Along the drawer, or to the other side of it. */
  const leaf = useCallback((by: number) => {
    const { at, side, text } = live.state
    const s = find(at)
    const on = s ? sideOf(s) : standing(side, text).length ? side : side === 'maybe' ? 'must' : 'maybe'
    const list = standing(on, text)
    if (!list.length) return
    const i = s ? list.findIndex((x) => x.id === s.id) : -1
    const to = list[clamp(i < 0 ? (by > 0 ? 0 : list.length - 1) : i + by, 0, list.length - 1)]
    live.set({ at: to.id, side: on, ...(live.state.out ? { out: to.id, pulled: false } : {}) })
  }, [live, find, standing])
  const across = useCallback((to: Side) => {
    const { at, text } = live.state
    const s = find(at)
    const list = standing(to, text)
    if (!list.length) return
    const i = s ? standing(sideOf(s), text).findIndex((x) => x.id === s.id) : 0
    live.set({ at: list[Math.min(Math.max(i, 0), list.length - 1)].id, side: to, out: null, pulled: false })
  }, [live, find, standing])
  const set = useCallback((text: string) => {
    const hits = text.trim() ? [...standing('maybe', text), ...standing('must', text)] : []
    const { at, side } = live.state
    live.set({ text, out: null, pulled: false, keyed: false, at: hits.some((s) => s.id === at) ? at : null, ...(hits.length && !hits.some((s) => sideOf(s) === side) ? { side: sideOf(hits[0]) } : {}) })
  }, [live, standing])
  /** Enter: an address is kept, and so are words nothing fits. Otherwise it takes out the first that fits. */
  const enter = useCallback((anyway = false) => {
    const { text, side } = live.state
    const hits = [...standing(side, text), ...standing(side === 'maybe' ? 'must' : 'maybe', text)]
    if (!text.trim()) return
    if (isRefused(text)) return live.set({ says: { text: 'That is no web address, so it isn’t kept.', key: performance.now() } })
    if (!anyway && hits.length && !hasLink(text)) { live.set({ at: hits[0].id, out: hits[0].id, side: sideOf(hits[0]), pulled: false }); return }
    const made = keepText(text, true)
    if (made) live.set({ text: '', at: null, side: sideOf(made) })
  }, [live, standing, keepText])

  const leave = useCallback(() => { setSaid(null); live.set({ text: '', at: null, out: null, pulled: false, keyed: false, site: null }) }, [live, setSaid])
  const forget = useCallback(() => { leave(); forgetSteps(); live.set({ kept: null, says: null }) }, [leave, forgetSteps, live])

  const letters = useRef(new Letters()).current
  const key = useCallback((e: KeyboardEvent): boolean => {
    const el = e.target as HTMLElement
    const typing = el.matches('input, textarea')
    const s = live.state
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (e.key === 'Escape') {
      if (s.out) live.set({ out: null, pulled: false })
      else if (typing || s.text) { if (typing) el.blur(); set('') }
      else if (s.at) live.set({ at: null })
      else return false
      return true
    }
    const button = el.closest('button, a')
    if (e.key === 'Enter') {
      if (typing) { enter(e.shiftKey); if (live.state.out) el.blur(); return true }
      if (button || !s.at) return false
      if (s.out) document.querySelector<HTMLElement>('.lt-card .lt-open')?.click()
      else live.set({ out: s.at })
      return true
    }
    const by = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10, ...(typing ? {} : { Home: -1e6, End: 1e6 }) }[e.key]
    if (by) { e.preventDefault(); if (typing) el.blur(); leaf(by); letters.end(); live.set({ keyed: true }); return true }
    if (typing) return true
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (!now.current.open.length) return false; across(e.key === 'ArrowLeft' ? 'maybe' : 'must'); letters.end(); live.set({ keyed: true }); return true }
    const it = find(s.at)
    if (e.key === 'Delete' && it) { letGo(it); return true }
    const when = performance.now()
    /** Right behind P or M anything goes on with the word. */
    const after = letters.live(when)
    if (e.key === ' ' && !after) { if (button || !it) return false; live.set({ out: s.out ? null : it.id, pulled: false }); return true }
    if (!isChar(e) || !(after || /^[\p{L}\p{N}"“#@/]$/u.test(e.key))) return false
    const low = e.key.toLowerCase()
    // P, M and T do it at once. When more letters follow they were the beginning of a word, like "pm". M and T are for the one you went to, never for one under the pointer.
    const mine = it && s.keyed ? it : null
    const held = low === 't' && it && !it.done ? el.closest('.lt-hold, .lt-card') : null
    const pressed = letters.press(e.key, when, !s.text && ((low === 'p' && now.current.open.length > 0) || (low === 'm' && !!mine) || !!held))
    if (pressed.acts) {
      if (e.repeat) return true
      const was = { at: s.at, out: s.out, pulled: s.pulled, side: s.side, keyed: s.keyed }
      const shown = now.current.settings.find((x) => x.id === PULLED)?.value
      if (low === 'p') { pull(); live.set({ keyed: true }) }
      else if (low === 'm') {
        move(mine!, mine!.must ? 'maybe' : 'must')
        keyDid(`${nameOf(mine!)}: ${mine!.must ? 'maybe' : 'must learn'}.`, () => { undo(); lineDone() })
      } else {
        const part = el.closest<HTMLElement>('[data-part]')?.dataset.part
        if (!intoToday(it!, part === undefined ? undefined : Number(part))) return true
        keyDid(`${nameOf(it!)}: into today.`, () => { undo(); lineDone() })
      }
      letters.did(e.key, when, () => { if (low !== 'p') undo(); else if (shown === undefined) remove('settings', PULLED); else setChoice(PULLED, shown); live.set(was); lineDone() })
      return true
    }
    // At once, or the next key is still lost.
    flushSync(() => set(after ? s.text + pressed.text : behind(s.text, pressed.text)))
    const field = document.querySelector<HTMLInputElement>('input[data-line]')
    field?.focus({ preventScroll: true })
    field?.setSelectionRange(field.value.length, field.value.length)
    return true
  }, [live, set, enter, leaf, across, find, letGo, pull, move, undo, intoToday])

  const [newest] = open
  const status = newest ? `Kept last: ${nameOf(newest)}` : 'Links and things to come back to'
  return useMemo(() => ({
    store, today, said, turn, undoable, undo, forget, leave, key, views: null, status, live, all, open, newest: newest as Slip | undefined, sites, lengths, find, standing,
    keep, keepText, turnKept, unkeep, keepApart, rename, write, move, tick, finish, letGo, intoToday, look, pull, set, enter,
  } satisfies Module & Record<string, unknown>), [
    store, today, said, turn, undoable, undo, forget, leave, key, status, live, all, open, newest, sites, lengths, find, standing,
    keep, keepText, turnKept, unkeep, keepApart, rename, write, move, tick, finish, letGo, intoToday, look, pull, set, enter,
  ])
}
export type LaterState = ReturnType<typeof useLater>
