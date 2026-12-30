import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { World } from '../anything/world'
import { step, useUndo } from '../health/useUndo'
import { noneText, NONE, nonesOn, type None } from './evening'
import type { Facts } from './facts'

/* The way through the evening's questions, the same in a large window and a small one. */

interface Walk<T> { list: T[]; at: number }
const LASTS = 7000

type OnLog = (to: 'daily' | 'food' | 'todos' | 'money' | 'gym') => void
/** Writes down that there was none of it today, in the words of the page it belongs to. */
export function useNone({ gym, today }: World, onLog: OnLog) {
  const acts = { gym: useUndo('gym').act, food: useUndo('food').act, daily: useUndo('daily').act, money: useUndo('money').act }
  const latest = useRef(acts)
  latest.current = acts
  const { settings } = gym.store
  return useCallback((what: None) => {
    const was = settings.find((s) => s.id === NONE) ?? null
    const by = what === 'gym' ? 'gym' : what === 'spent' ? 'money' : ['breakfast', 'lunch', 'dinner'].includes(what) ? 'food' : 'daily'
    const value = [today, ...new Set([...nonesOn(settings, today), what])].join(' ')
    latest.current[by]([step('settings', was, { id: NONE, value, changed: new Date().toISOString() })], noneText[what], 'It is open again.')
    onLog(by)
  }, [settings, today, onLog])
}

/** What a question goes on with, whichever it is. */
export interface Way<T> {
  what: T
  /** What Enter does here, said by whichever question is showing. */
  enter: RefObject<(() => void) | null>
  /** It is written down: on to the next. */
  onDone: () => void
  onSkip: () => void
  onStop: () => void
  /** Something was saved, and may be undone. */
  onLog: OnLog
  /** There was none of it today. That is an answer too. */
  onNone: (what: None) => void
}
/** `open` is what there is to ask, in its order: on the dial each at its hour. */
export function useWalkOn<T extends string>({ world, it, open, here, onLog, onBegin }: { world: World; it: Facts; open: T[]; here: boolean; onLog: OnLog; onBegin?: () => void }) {
  const [walk, setWalk] = useState<Walk<T> | null>(null)
  const [over, setOver] = useState<Walk<T> | null>(null)
  const asked = walk ? walk.list[walk.at] : null
  const enter = useRef<(() => void) | null>(null)
  const unwritten = useRef(open)
  unwritten.current = open
  const now = useRef(walk)
  now.current = walk
  const isOpen = (what: T) => unwritten.current.includes(what)
  const stop = useCallback(() => { setOver(now.current); setWalk(null) }, [])
  const next = useCallback((by: 1 | -1 = 1) => setWalk((was) => {
    if (!was) return was
    // What is written down by now is passed over, on the way back as well.
    for (let i = was.at + by; i >= 0 && i < was.list.length; i += by) if (by < 0 || isOpen(was.list[i])) return { ...was, at: i }
    if (by > 0) queueMicrotask(stop)
    return was
  }), [stop])
  const begin = useCallback(() => {
    const list = unwritten.current
    if (!list.length) return
    onBegin?.()
    setOver(null)
    setWalk({ list, at: 0 })
  }, [onBegin])
  useEffect(() => { if (!here) { setWalk(null); setOver(null) } }, [here])
  useEffect(() => { if (!over) return; const timer = setTimeout(() => setOver(null), LASTS); return () => clearTimeout(timer) }, [over, it.blanks])
  // Taken back with Ctrl+Z: the question it answered comes again, also right after the last one.
  const were = useRef(open)
  useEffect(() => {
    const came = open.find((b) => !were.current.includes(b))
    were.current = open
    const w = walk ?? over
    if (!came || !w?.list.includes(came)) return
    setOver(null)
    setWalk({ ...w, at: w.list.indexOf(came) })
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const onNone = useNone(world, onLog)
  const asking = useMemo<Way<T> | null>(() => asked && { what: asked, enter, onDone: () => next(), onSkip: () => next(), onStop: stop, onLog, onNone }, [asked, next, stop, onLog, onNone])

  /** The keys while it asks. */
  const key = useCallback((e: KeyboardEvent): boolean => {
    if (!now.current || e.ctrlKey || e.metaKey || e.altKey) return false
    const el = e.target as HTMLElement
    const typed = el.tagName === 'INPUT'
    // What you type goes into the line, wherever you were.
    if (!typed && /^[\p{L}\p{N}]$/u.test(e.key)) document.querySelector<HTMLElement>('.dl-ask input')?.focus({ preventScroll: true })
    if (e.key === 'Escape') stop()
    else if (e.key === 'Tab') { e.preventDefault(); next(e.shiftKey ? -1 : 1) }
    else if (e.key === 'Enter') { if (typed || !el.closest('.dl-ask button')) { e.preventDefault(); enter.current?.() } }
    else if (!typed && !el.closest('[data-arrows]') && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) next()
    else if (!typed && !el.closest('[data-arrows]') && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) next(-1)
    return true
  }, [stop, next])
  return { asked, asking, over: !!over, list: walk?.list ?? null, begin, key }
}
