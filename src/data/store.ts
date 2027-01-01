import { useSyncExternalStore } from 'react'
import { emptyLists, lists, type Backup, type List, type Lists, type Meal, type Online, type Saved, type Second, type Snapshot, type Usual, type Workout } from './format'
import { askAway, away, keepBytes, local, Outside, Refused, seeBackups, stayClose } from './away'
import { ONLINE, words } from './where'
import { wrote } from './writes'

/**
 * The page's copy of your data. A change shows at once and is written to the file behind it.
 * If the app's window was closed, the change waits in the browser, even through a reload, and is
 * written when the app is back. The browser holds nothing else.
 */
export type Store = Saved['health'] & {
  ready: boolean
  backups: Backup[]
  file: string
  /** The file can't be used until a backup is restored. */
  problem: string | null
  /** Changes not yet in the file. */
  waiting: number
  /** The last change the file refused. */
  refused: string | null
  /** The second place the copies go to. */
  second: Second | null
  /** The copy online, for the phone. */
  online: Online | null
}

let state: Store = { ...emptyLists(), ready: false, backups: [], file: '', problem: null, waiting: 0, refused: null, second: null, online: null }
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

async function ask<T = Snapshot>(method: string, path: string, body?: unknown): Promise<T> {
  if (ONLINE) return askAway(method, path, body) as Promise<T>
  const res = await fetch(`/api${path}`, {
    method,
    headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const value = await res.json()
  if (!res.ok) throw new Refused(value.error)
  return value
}

/** Changes on their way to the file, by "meals/id": the thing as it should be, or null when deleted. */
type Item = Lists[List]
const waiting = new Map<string, Item | null>()
const KEY = 'waiting:'
for (const key of Object.keys(localStorage)) {
  if (!key.startsWith(KEY)) continue
  const where = key.slice(KEY.length)
  // Before there were meals, only the id of a workout was written.
  const at = where.includes('/') ? where : `workouts/${where}`
  waiting.set(at, JSON.parse(localStorage.getItem(key)!))
  if (at === where) continue
  localStorage.setItem(KEY + at, localStorage.getItem(key)!)
  localStorage.removeItem(key)
}
const hold = (at: string, x: Item | null) => {
  waiting.set(at, x)
  localStorage.setItem(KEY + at, JSON.stringify(x))
}
const release = (at: string) => {
  waiting.delete(at)
  localStorage.removeItem(KEY + at)
}
function apply<L extends List>(list: L, items: Lists[L][]): Lists[L][] {
  let next = items
  for (const [at, x] of waiting) {
    if (!at.startsWith(`${list}/`)) continue
    next = next.filter((y) => `${list}/${y.id}` !== at)
    if (x) next = [...next, x as Lists[L]]
  }
  return next
}
const withWaiting = (from: { [L in List]: Lists[L][] }) =>
  Object.fromEntries(lists.map((list) => [list, apply(list, from[list] as Lists[typeof list][])])) as { [L in List]: Lists[L][] }
/** The server didn't answer. Things that are only on their way, one after the other, are no reason to say so. */
let cutOff = false
const take = (s: Snapshot) => {
  set({ ready: true, ...withWaiting(s.saved.health), backups: s.backups, file: s.file, problem: s.problem, second: s.second ?? null, online: s.online ?? null, waiting: cutOff ? waiting.size : 0 })
  if (s.online) hear()
}

/** What you write on the phone shows here at once. */
let hears = false
function hear() {
  if (hears || ONLINE || typeof EventSource === 'undefined') return
  hears = true
  new EventSource('/api/live').onmessage = () => look()
}

let sending = false
let retry = 0
let pause = 2000
async function send() {
  if (sending) return
  sending = true
  let apart = false
  clearTimeout(retry)
  try {
    while (waiting.size) {
      // Many at once go together. If one of them isn't right, each goes by itself, and that one says so.
      if (waiting.size > 3 && !apart) {
        const all = [...waiting].slice(0, 500)
        try {
          const got = await ask<Snapshot>('POST', '/many', all)
          for (const [at, x] of all) if (waiting.get(at) === x) release(at)
          cutOff = false
          take(got)
          continue
        } catch (e) {
          if (!(e instanceof Refused)) throw e
          apart = true
        }
      }
      const [at, x] = waiting.entries().next().value!
      try {
        const got = await (x ? ask('PUT', `/health/${at}`, x) : ask('DELETE', `/health/${at}`))
        // It may have been changed again while this was being written.
        if (waiting.get(at) === x) release(at)
        cutOff = false
        take(got)
      } catch (e) {
        if (!(e instanceof Refused)) throw e
        release(at)
        set({ refused: e.message })
        take(await ask('GET', '/data'))
      }
    }
    pause = 2000
  } catch (e) {
    cutOff = true
    set({ waiting: waiting.size })
    // The laptop is there again in a moment. A phone may be without a net for hours, and hears when it is back.
    if (!(e instanceof Outside)) retry = window.setTimeout(send, pause)
    if (ONLINE) pause = Math.min(60_000, pause * 2)
  } finally {
    sending = false
  }
}

function change(at: string, x: Item | null) {
  const [list, id] = [at.slice(0, at.indexOf('/')) as List, at.slice(at.indexOf('/') + 1)]
  wrote({ list, was: (state[list] as Item[]).find((y) => y.id === id) ?? null, is: x })
  hold(at, x)
  set({ ...withWaiting(state), refused: null })
  void send()
}
export const save = <L extends List>(list: L, x: Lists[L]) => change(`${list}/${x.id}`, x)
export const remove = (list: List, id: string) => change(`${list}/${id}`, null)
export const setChoice = (id: string, value: string) => save('settings', { id, value, changed: new Date().toISOString() })
export const saveWorkout = (w: Workout) => change(`workouts/${w.id}`, w)
export const removeWorkout = (id: string) => change(`workouts/${id}`, null)
export const saveMeal = (m: Meal) => change(`meals/${m.id}`, m)
export const removeMeal = (id: string) => change(`meals/${id}`, null)
export const saveUsual = (u: Usual) => change(`usuals/${u.id}`, u)
export const removeUsual = (id: string) => change(`usuals/${id}`, null)

export async function load() {
  if (ONLINE && !state.ready) {
    const here = await local()
    if (here) take(here)
  }
  // What waits goes along, so that the two are compared as they were when it was written.
  if (ONLINE && waiting.size) return void send()
  try {
    take(await ask('GET', '/data'))
    if (waiting.size) void send()
  } catch (e) {
    if (!state.ready && !(e instanceof Outside)) retry = window.setTimeout(load, 1000)
  }
}

/** Each returns a sentence about what went wrong, or null. */
const tell = (e: unknown) => (e instanceof Refused ? e.message : words.again)
export async function backUp(): Promise<string | null> {
  try {
    take(await ask('POST', '/backups', {}))
    return null
  } catch (e) {
    return tell(e)
  }
}
/** Names the folder that gets every copy too, or null for none. */
export async function keepAlsoIn(at: string | null): Promise<string | null> {
  try {
    take(await ask('POST', '/second', { at }))
    return null
  } catch (e) {
    return tell(e)
  }
}
export async function restore(from: { name: string } | { file: unknown } | { empty: true }): Promise<{ error: string } | { error: null; undo: string | null }> {
  try {
    const got = await ask<Snapshot & { undo: string | null }>('POST', '/restore', from)
    for (const at of [...waiting.keys()]) release(at)
    set({ refused: null })
    take(got)
    return { error: null, undo: got.undo }
  } catch (e) {
    return { error: tell(e) }
  }
}

/** Puts a picture beside the data file and gives its name. Throws a sentence that can be shown as it is. */
export async function keepPicture(data: string): Promise<string> {
  try {
    if (ONLINE) {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
      const ending = bytes[0] === 0xff ? 'jpg' : bytes[0] === 0x89 ? 'png' : bytes[0] === 0x52 ? 'webp' : null
      if (!ending) throw new Refused('That isn’t a picture the app can keep.')
      return await keepBytes(new Blob([bytes], { type: `image/${ending === 'jpg' ? 'jpeg' : ending}` }), ending, 'pictures')
    }
    return (await ask<{ picture: string }>('POST', '/pictures', { data })).picture
  } catch (e) {
    throw new Error(tell(e)!)
  }
}
/** Keeps a file beside the data, as it is, and gives its name. */
export async function keepFile(file: File): Promise<string> {
  try {
    if (ONLINE) {
      if (!file.size) throw new Refused('That file is empty.')
      if (file.size > 100_000_000) throw new Refused('That file is over 100 MB. Keep it in Drive and put its link here.')
      return await keepBytes(file, file.name.match(/\.([a-z0-9]{1,8})$/i)?.[1].toLowerCase() ?? 'bin', 'files')
    }
    const res = await fetch(`/api/files?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file })
    const value = await res.json()
    if (!res.ok) throw new Refused(value.error)
    return value.file
  } catch (e) {
    throw new Error(tell(e)!)
  }
}
export const fileUrl = (name: string, called: string) => `/api/files/${name}?name=${encodeURIComponent(/\.[a-z0-9]{1,8}$/i.test(called) ? called : `${called}.${name.split('.')[1]}`)}`
/** Empties the app but for what stays, after a copy of everything. Other windows of it begin anew, so that nothing in them comes back by itself. */
export async function startFresh(): Promise<{ error: string } | { error: null; undo: string }> {
  for (let n = 0; waiting.size && !cutOff && n < 100; n++) await new Promise((done) => setTimeout(done, 100))
  if (waiting.size) return { error: `Some changes aren’t saved yet. ${words.again}` }
  try {
    const got = await ask<Snapshot & { undo: string }>('POST', '/fresh', {})
    set({ refused: null })
    take(got)
    others?.postMessage('fresh')
    return { error: null, undo: got.undo }
  } catch (e) {
    return { error: tell(e) }
  }
}
const others = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('personal-app')
others?.addEventListener('message', () => location.reload())

export const pictureUrl = (name: string) => `/api/pictures/${name}`

/** The copies that are kept online, for when they are looked at. */
export const lookAtBackups = () => { if (ONLINE) void seeBackups().then(take, () => undefined) }

const look = () => void (waiting.size ? send() : load())
void load()
// Another tab may have changed the file.
if (!ONLINE) window.addEventListener('focus', look)
else {
  stayClose(look)
  // It just came in, and has nothing yet.
  let was = away.get().signedIn
  away.listen(() => { const now = away.get().signedIn; if (now && !was && !state.ready) void load(); was = now })
}
