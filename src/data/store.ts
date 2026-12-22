import { useSyncExternalStore } from 'react'
import type { Backup, Snapshot, Workout } from './format'

/**
 * The page's copy of your data. A change shows at once and is written to the file behind it.
 * If the app's window was closed, the change waits in the browser, even through a reload, and is
 * written when the app is back. The browser holds nothing else.
 */
export interface Store {
  ready: boolean
  workouts: Workout[]
  backups: Backup[]
  file: string
  /** The file can't be used until a backup is restored. */
  problem: string | null
  /** Changes not yet in the file. */
  waiting: number
  /** The last change the file refused. */
  refused: string | null
}

let state: Store = { ready: false, workouts: [], backups: [], file: '', problem: null, waiting: 0, refused: null }
const listeners = new Set<() => void>()
const set = (next: Partial<Store>) => {
  state = { ...state, ...next }
  listeners.forEach((f) => f())
}
export const useStore = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => state,
  )

class Refused extends Error {}
async function ask<T = Snapshot>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const value = await res.json()
  if (!res.ok) throw new Refused(value.error)
  return value
}

/** Changes on their way to the file: the workout as it should be, or null when deleted. */
const waiting = new Map<string, Workout | null>()
const KEY = 'waiting:'
for (const key of Object.keys(localStorage)) {
  if (key.startsWith(KEY)) waiting.set(key.slice(KEY.length), JSON.parse(localStorage.getItem(key)!))
}
const hold = (id: string, w: Workout | null) => {
  waiting.set(id, w)
  localStorage.setItem(KEY + id, JSON.stringify(w))
}
const release = (id: string) => {
  waiting.delete(id)
  localStorage.removeItem(KEY + id)
}
const apply = (workouts: Workout[]) => {
  let next = workouts
  for (const [id, w] of waiting) {
    next = next.filter((x) => x.id !== id)
    if (w) next = [...next, w]
  }
  return next
}
const take = (s: Snapshot) =>
  set({ ready: true, workouts: apply(s.saved.health.workouts), backups: s.backups, file: s.file, problem: s.problem, waiting: waiting.size })

let sending = false
let retry = 0
async function send() {
  if (sending) return
  sending = true
  clearTimeout(retry)
  try {
    while (waiting.size) {
      const [id, w] = waiting.entries().next().value!
      try {
        const got = await (w ? ask('PUT', `/health/workouts/${id}`, w) : ask('DELETE', `/health/workouts/${id}`))
        // It may have been changed again while this was being written.
        if (waiting.get(id) === w) release(id)
        take(got)
      } catch (e) {
        if (!(e instanceof Refused)) throw e
        release(id)
        set({ refused: e.message })
        take(await ask('GET', '/data'))
      }
    }
  } catch {
    set({ waiting: waiting.size })
    retry = window.setTimeout(send, 2000)
  } finally {
    sending = false
  }
}

function change(id: string, workout: Workout | null) {
  hold(id, workout)
  set({ workouts: apply(state.workouts), refused: null })
  void send()
}
export const saveWorkout = (w: Workout) => change(w.id, w)
export const removeWorkout = (id: string) => change(id, null)

export async function load() {
  try {
    take(await ask('GET', '/data'))
    if (waiting.size) void send()
  } catch {
    if (!state.ready) retry = window.setTimeout(load, 1000)
  }
}

/** Each returns a sentence about what went wrong, or null. */
const tell = (e: unknown) => (e instanceof Refused ? e.message : 'The app isn’t running. Open start.bat again.')
export async function backUp(): Promise<string | null> {
  try {
    take(await ask('POST', '/backups', {}))
    return null
  } catch (e) {
    return tell(e)
  }
}
export async function restore(from: { name: string } | { file: unknown } | { empty: true }): Promise<{ error: string } | { error: null; undo: string | null }> {
  try {
    const got = await ask<Snapshot & { undo: string | null }>('POST', '/restore', from)
    for (const id of [...waiting.keys()]) release(id)
    set({ refused: null })
    take(got)
    return { error: null, undo: got.undo }
  } catch (e) {
    return { error: tell(e) }
  }
}

void load()
// Another tab may have changed the file.
window.addEventListener('focus', () => void (waiting.size ? send() : load()))
