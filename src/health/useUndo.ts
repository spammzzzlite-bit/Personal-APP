import { useCallback, useSyncExternalStore } from 'react'
import type { List, Lists } from '../data/format'
import { remove, save } from '../data/store'
import { justWritten, watch, type Write } from '../data/writes'

/** One change to what is saved: what was there, and what is there now. null is nothing. */
export type Step = { [L in List]: { list: L; was: Lists[L] | null; is: Lists[L] | null } }[List]
export const step = <L extends List>(list: L, was: Lists[L] | null, is: Lists[L] | null) => ({ list, was, is }) as Step
const write = (list: List, x: Lists[List] | null, other: Lists[List] | null) => (x ? save(list, x as never) : other && remove(list, other.id))

/*
 * One history for the whole app. Every page writes down in it what was done there, so that Ctrl+Z always takes back what
 * was done last, wherever that was, and says where.
 */

/** Whose it is: the hook it was done with. */
export const undoers = { gym: 'Gym', food: 'Food', daily: 'Daily', wall: 'the Wall', todos: 'the Calendar', college: 'College', money: 'Money', outreach: 'Outreach', patterns: 'Patterns', later: 'Later' }
export type Undoer = keyof typeof undoers
interface Done {
  by: Undoer
  /** What was said when it was done, and what is said when it is taken back. */
  words: string
  undone: string
  run: () => void
  /** Only what the page shows was changed, like a question in Patterns: from another page it is left alone. */
  shown: boolean
  wrote: Write[]
  /** Done at once with others, from the line for everything. */
  group: number
}
interface Again { by: Undoer; words: string; undone: string; wrote: Write[]; group: number }
let done: Done[] = []
let again: Again[] = []
let group = 0
let together: number | null = null

interface View {
  said: string | null
  /** Goes up with every change, also when it says the same words again. */
  turn: number
  undoable: number
  /** What is said is about something done elsewhere, so that its Undo is about the latest thing of all. */
  far: boolean
  /** Nothing was done, so there is nothing to take back beside it. */
  plain: boolean
}
const EMPTY: View = { said: null, turn: 0, undoable: 0, far: false, plain: false }
const views = new Map<Undoer, View>()
const listeners = new Set<() => void>()
const show = (by: Undoer, next: Partial<View>) => {
  const was = views.get(by) ?? EMPTY
  const own = done.filter((d) => d.by === by).length
  const far = next.far ?? was.far
  const is = { ...was, ...next, far, undoable: next.plain || (next.plain === undefined && was.plain) ? 0 : far && done.length ? Math.max(1, own) : far ? 0 : own }
  if ((Object.keys(is) as (keyof View)[]).every((k) => is[k] === was[k])) return
  views.set(by, is)
  listeners.forEach((f) => f())
}
const listen = (f: () => void) => { listeners.add(f); return () => void listeners.delete(f) }
const say = (by: Undoer, said: string) => show(by, { said, turn: (views.get(by) ?? EMPTY).turn + 1, far: false, plain: false })

/** Everything done while this runs is one thing for Ctrl+Z. */
export function asOne(run: () => void) {
  together = ++group
  try { run() } finally { together = null }
}
function put(d: Omit<Done, 'group'>) {
  const x = { ...d, group: together ?? ++group }
  done.push(x)
  if (!x.shown) again = []
  // Some hooks say it first and save then.
  else if (typeof queueMicrotask === 'function') queueMicrotask(() => {
    const late = x.wrote.length ? [] : real(justWritten())
    if (late.length) { x.shown = false; x.wrote = late; again = [] }
  })
  say(d.by, d.words)
}
/** Takes one back, and keeps how it was for doing it again. */
function back(d: Done) {
  done = done.filter((x) => x !== d)
  const w = watch(d.run)
  if (w.length) again.push({ by: d.by, words: d.words, undone: d.undone, wrote: w, group: d.group })
  say(d.by, d.undone)
}

const last = <T,>(all: T[], is: (x: T) => boolean) => { for (let i = all.length - 1; i >= 0; i--) if (is(all[i])) return all[i]; return null }
/** What you opened last is kept too, and is nothing you did. */
const real = (all: Write[]) => all.filter((w) => w.list !== 'settings')

/** What a thing is called, when "Changed." doesn't say it. */
const plain: Partial<Record<List, string>> = { workouts: 'a workout', weights: 'your weight', sleeps: 'your night', targets: 'a target', limits: 'your limit', settles: 'something settled', settings: 'a setting', days: 'how the day was' }
function called({ words, wrote: w }: Pick<Done, 'words' | 'wrote'>): string {
  const told = words.replace(/,? written down\.?$/, '').replace(/\.$/, '')
  // One word, or one about how it was kept, names nothing.
  if (/\s/.test(told) && !/^(?:changed|logged|added),|^(?:it|that|they)\b/i.test(told)) return told
  const x = w.find((s) => s.is ?? s.was)
  const of = (x?.is ?? x?.was) as { name?: string; what?: string; text?: string; count?: number; ml?: number } | undefined
  const name = x && (of?.count ? `${of.count.toLocaleString()} steps` : of?.ml ? `${of.ml.toLocaleString()} ml of water` : plain[x.list] ?? of?.name ?? of?.what ?? of?.text)
  return name ? (name.length > 40 ? `${name.slice(0, 38).trimEnd()}…` : name) : told
}
/** The last thing that can be taken back from a page: what only another page shows is not among it. */
const lastDone = (here: readonly Undoer[]) => last(done, (d) => !d.shown || here.includes(d.by))
/** What one step back is about, all of it that was done at once. */
export interface Taken { by: Undoer[]; what: string; where: string }
const about = (all: (Pick<Done, 'by' | 'words' | 'wrote'>)[]): Taken => {
  const by = [...new Set(all.map((d) => d.by))]
  const names = by.map((b) => undoers[b])
  return { by, what: all.length > 2 ? `${all.length} things` : all.map(called).join(' and '), where: names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` }
}
const groupOf = <T extends { group: number }>(all: T[], x: T | null | undefined) => (x ? all.filter((d) => d.group === x.group) : [])
export const nextBack = (here: readonly Undoer[] = []): Taken | null => { const d = lastDone(here); return d && about(groupOf(done, d)) }
export const nextAgain = (): Taken | null => (again.length ? about(groupOf(again, again.at(-1)).reverse()) : null)
/** Takes back what was done last anywhere, and gives what it was. null when there is nothing. */
export function takeBackLast(here: readonly Undoer[] = []): Taken | null {
  const all = groupOf(done, lastDone(here))
  if (!all.length) return null
  const it = about(all)
  for (const d of [...all].reverse()) back(d)
  return it
}
/** Does again what was taken back last. */
export function doAgain(): Taken | null {
  const all = groupOf(again, again.at(-1)).reverse()
  if (!all.length) return null
  const it = about(all)
  again = again.filter((x) => !all.includes(x))
  const now = ++group
  for (const x of all) {
    const steps = watch(() => [...x.wrote].reverse().forEach((w) => write(w.list, w.was, w.is)))
    done.push({ by: x.by, words: x.words, undone: x.undone, shown: false, wrote: steps, group: now, run: () => [...steps].reverse().forEach((w) => write(w.list, w.was, w.is)) })
    say(x.by, x.words)
  }
  return it
}
/** Says something on a page that was done on another one. */
export const tellOn = (by: Undoer, words: string, plain = false) => show(by, { said: words, turn: (views.get(by) ?? EMPTY).turn, far: true, plain })
/** What a page says now, at once and not only when it is drawn again. */
export const sayingOn = (by: Undoer) => views.get(by)?.said ?? null
/** Where it was is said elsewhere already. */
export const hush = (by: Undoer) => show(by, { said: null, far: false, plain: false })
/** Nothing has been done yet. For the tests. */
export function newHistory() { done = []; again = []; views.clear() }

/** Every change can be taken back, the latest first, and says so in words. */
export function useUndo(by: Undoer) {
  const read = () => views.get(by) ?? EMPTY
  const { said, turn, undoable } = useSyncExternalStore(listen, read, read)
  const setSaid = useCallback((words: string | null) => show(by, { said: words, far: false, plain: false }), [by])

  const did = useCallback((words: string, undone: string, run: () => void) => {
    const w = real(justWritten())
    put({ by, words, undone, run, shown: !w.length, wrote: w })
  }, [by])
  /** Saves some changes that belong together, and takes them back together. */
  const act = useCallback((steps: Step[], words: string, undone: string) => {
    for (const s of steps) write(s.list, s.is, s.was)
    justWritten()
    put({ by, words, undone, run: () => [...steps].reverse().forEach((s) => write(s.list, s.was, s.is)), shown: false, wrote: steps })
  }, [by])
  /** The button beside what is said takes back just that. */
  const undo = useCallback(() => {
    if (views.get(by)?.far) return void takeBackLast()
    const mine = last(done, (d) => d.by === by)
    if (mine) back(mine)
  }, [by])
  /** After a restore the old steps no longer fit what is there. */
  const forget = useCallback(() => {
    done = done.filter((d) => d.by !== by)
    again = []
    show(by, { said: null, far: false, plain: false })
  }, [by])
  return { said, setSaid, turn, undoable, did, act, undo, forget }
}
