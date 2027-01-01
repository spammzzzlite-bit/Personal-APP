import { emptyLists, type Backup, type List, type Lists, type Saved, type Snapshot } from './format'
import { all, forget, write } from './keep'
import { isList, listOf, shaOf, stretch, tooWeak, type Change, type Item, type SyncAnswer } from './sync'

/*
 * The store's other half on the phone. The laptop answers with its whole file; out here everything is kept on the phone and
 * only what changed goes over the line. To the store it looks the same: it asks, and a snapshot comes back.
 */
export class Refused extends Error {}
/** This device isn't signed in, or not any more. */
export class Outside extends Error {}

export interface Away {
  /** null until it is known. */
  signedIn: boolean | null
  laptop: SyncAnswer['laptop']
  /** When it last heard from the online copy. */
  heard: number | null
}
let state: Away = { signedIn: null, laptop: { seen: null, here: false }, heard: null }
const listeners = new Set<() => void>()
const tell = (next: Partial<Away>) => { state = { ...state, ...next }; listeners.forEach((f) => f()) }
export const away = { get: () => state, listen: (f: () => void) => { listeners.add(f); return () => void listeners.delete(f) } }

const HEADERS = { 'Content-Type': 'application/json', 'X-Personal-App': '1' }
let entries = 0
export async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const before = entries
  const res = await fetch(`/api${path}`, { method, headers: method === 'GET' ? undefined : HEADERS, body: body === undefined ? undefined : JSON.stringify(body) })
  const value = await res.json()
  if (res.status === 401 && path !== '/login' && path !== '/join') {
    // It was asked before this device came in, and answered after.
    if (entries !== before) throw new Error(value.error)
    tell({ signedIn: false })
    throw new Outside(value.error)
  }
  // A fault over there is no reason to throw away what was written.
  if (res.status >= 500) throw new Error(value.error)
  if (!res.ok) throw new Refused(value.error)
  return value
}

interface Known { x: Item | null; rev: number }
const known = new Map<string, Known>()
let since = 0
let vault = ''
let backups: Backup[] = []
let read: Promise<void> | null = null
const ready = () => (read ??= (async () => {
  const [items, meta] = await Promise.all([all<Known>('items'), all<string | number | Backup[]>('meta')])
  for (const [at, k] of items) known.set(at, k)
  const of = Object.fromEntries(meta)
  since = Number(of.since ?? 0)
  vault = String(of.vault ?? '')
  backups = (of.backups as Backup[] | undefined) ?? []
  if (since) tell({ signedIn: true, heard: Number(of.heard ?? 0) || null })
})())

/** Everything as the phone knows it, one list each. Lists of a newer app wait until this one is renewed. */
function snapshot(): Snapshot {
  const health = emptyLists() as { [L in List]: Lists[L][] }
  for (const [at, { x }] of known) if (x && isList(listOf(at))) (health[listOf(at) as List] as Item[]).push(x)
  return { saved: { app: 'personal-app', version: 1, health } as Saved, backups, file: '', problem: null }
}

/** One at a time, so that the numbers never cross. */
let line: Promise<unknown> = Promise.resolve()
const inTurn = <T>(job: () => Promise<T>): Promise<T> => {
  const run = line.then(job, job)
  line = run.catch(() => undefined)
  return run
}
/** Sends what changed here and takes in what changed elsewhere. */
const exchange = (changes: [string, Item | null][]) => inTurn(async () => {
  await ready()
  let send: Change[] = changes.map(([at, x]) => [at, x, known.get(at)?.rev ?? 0])
  const refused: SyncAnswer['refused'] = []
  for (;;) {
    const got = await call<SyncAnswer>('POST', '/sync', { since, changes: send })
    const writes: Parameters<typeof write>[0] = []
    if (got.vault !== vault) {
      // Another copy than the one this phone knew. What it knew counts for nothing, and it asks again from the start.
      const first = !vault
      for (const at of known.keys()) writes.push(['items', at, undefined])
      known.clear()
      ;[vault, since] = [got.vault, 0]
      writes.push(['meta', 'vault', vault], ['meta', 'since', 0])
      if (!first) { await write(writes); send = []; continue }
    }
    for (const [at, x, rev] of got.news) {
      if (x) known.set(at, { x, rev })
      else known.delete(at)
      writes.push(['items', at, x ? { x, rev } : undefined])
    }
    since = got.rev
    refused.push(...got.refused)
    writes.push(['meta', 'since', since], ['meta', 'heard', Date.now()])
    await write(writes)
    tell({ signedIn: true, laptop: got.laptop, heard: Date.now() })
    send = []
    if (!got.more) break
  }
  if (refused.length) throw new Refused(refused[0][1])
})

/** Answers the store as the laptop's server would. */
export async function askAway(method: string, path: string, body?: unknown): Promise<unknown> {
  await ready()
  if (path === '/data') {
    await exchange([])
    return snapshot()
  }
  if (path === '/many') {
    await exchange(body as [string, Item | null][])
    return snapshot()
  }
  const at = path.match(/^\/health\/(.+)$/)?.[1]
  if (at) {
    await exchange([[at, method === 'DELETE' ? null : (body as Item)]])
    return snapshot()
  }
  if (path === '/restore' && body && 'file' in (body as object)) body = { file: await withoutBytes((body as { file: unknown }).file) }
  const got = await call<{ backups: Backup[] } & object>(method, path, body ?? {})
  backups = got.backups
  void write([['meta', 'backups', backups]])
  await exchange([])
  return { ...got, ...snapshot() }
}
/** A downloaded copy has its pictures and files inside. They go up by themselves, and the rest without them. */
async function withoutBytes(file: unknown) {
  if (!file || typeof file !== 'object') return file
  const { pictures, files, ...rest } = file as { pictures?: Record<string, string>; files?: Record<string, string> }
  for (const [where, all] of [['pictures', pictures], ['files', files]] as const) for (const [name, data] of Object.entries(all ?? {})) await keepBytes(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]), name.split('.')[1], where)
  return rest
}
/** What the phone has by itself, at once. null the very first time. */
export async function local(): Promise<Snapshot | null> {
  await ready()
  return since ? snapshot() : null
}
export async function seeBackups() {
  backups = (await call<{ backups: Backup[] }>('GET', '/backups')).backups
  void write([['meta', 'backups', backups]])
  return snapshot()
}

// Coming in, and going out.

const nameOfThis = () => {
  const a = navigator.userAgent
  const what = a.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)?.[1]
  return /Android/.test(a) ? (what && what !== 'K' ? `Android, ${what}` : 'Android phone') : /iPhone|iPad/.test(a) ? 'iPhone' : /Windows/.test(a) ? 'Windows' : /Mac/.test(a) ? 'Mac' : 'A browser'
}
export async function setPassword(password: string, before: string) {
  const weak = tooWeak(password)
  if (weak) throw new Refused(weak)
  await call('POST', '/password', { password: await stretch(password, location.host), before: before && await stretch(before, location.host) })
}
export async function signIn(how: { password: string } | { code: string }) {
  await call('POST', 'code' in how ? '/join' : '/login', { ...('code' in how ? how : { password: await stretch(how.password, location.host) }), name: nameOfThis() })
  entries++
  tell({ signedIn: true })
}
/** This device forgets everything it holds. */
export async function signOut(id: string) {
  await call('DELETE', `/devices/${id}`, {})
  await leave()
}
export async function leave() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('waiting:')) localStorage.removeItem(key)
  await forget()
  if (typeof caches !== 'undefined') await caches.delete('kept').catch(() => undefined)
  location.replace('/')
}

// Pictures and files: kept here first, and sent when there is a net.

const PART = 1_000_000
interface Out { kind: 'file'; name: string; bytes: Blob }
interface Later { kind: 'later'; ask: unknown }
export async function keepBytes(bytes: Blob, ending: string, where: 'files' | 'pictures'): Promise<string> {
  const name = `${(await shaOf(await bytes.arrayBuffer())).slice(0, 32)}.${ending}`
  if (typeof caches !== 'undefined') await (await caches.open('kept')).put(`/api/${where}/${name}`, new Response(bytes, { headers: bytes.type ? { 'Content-Type': bytes.type } : undefined })).catch(() => undefined)
  // Without room here it has to go up right now, or the person hears that it didn't.
  if (!(await write([['out', name, { kind: 'file', name, bytes } satisfies Out]]))) await upload(name, bytes)
  else void flush()
  return name
}
async function upload(name: string, bytes: Blob) {
  if (!(await call<{ missing: string[] }>('POST', '/files/missing', { names: [name] })).missing.length) return
  for (let n = 0; n * PART < bytes.size; n++) {
    const part = bytes.slice(n * PART, (n + 1) * PART)
    const res = await fetch(`/api/files/${name}/${n}?size=${bytes.size}`, { method: 'PUT', headers: { 'X-Personal-App': '1', 'X-Print': await shaOf(await part.arrayBuffer()) }, body: part })
    if (res.status === 409) throw new Refused((await res.json()).error)
    if (!res.ok) throw new Error('It didn’t go up.')
  }
}
/** Asks Claude once the laptop is there again. */
export async function askLater(key: string, ask: unknown) {
  await write([['out', `later-${key}`, { kind: 'later', ask } satisfies Later]])
  void flush()
}
let flushing = false
/** Something was put out while the others were on their way. */
let more = false
export async function flush() {
  if (flushing) { more = true; return }
  flushing = true
  more = false
  try {
    for (const [key, o] of await all<Out | Later>('out')) {
      try {
        if (o.kind === 'file') await upload(o.name, o.bytes)
        else await call('POST', '/later', o.ask)
      } catch (e) {
        // What the online copy never takes stays on this phone, and isn't tried for ever.
        if (!(e instanceof Refused)) throw e
      }
      await write([['out', key, undefined]])
    }
  } catch { more = false /* when there is a net again */ } finally {
    flushing = false
  }
  if (more) await flush()
}

/** The open line, over which the phone hears at once that something changed on the laptop. Only while it is looked at. */
export function stayClose(changed: () => void) {
  let ws: WebSocket | null = null
  let again = 0
  let wait = 1000
  const open = () => {
    clearTimeout(again)
    if (ws || document.hidden || !navigator.onLine || state.signedIn !== true) return
    const mine = (ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/live`))
    mine.onopen = () => (wait = 1000)
    mine.onmessage = ({ data }) => {
      const said = JSON.parse(data) as { rev?: number; laptop?: boolean }
      if (said.laptop !== undefined) tell({ laptop: { here: said.laptop, seen: new Date().toISOString() } })
      if (said.rev !== undefined && said.rev > since) changed()
    }
    mine.onclose = () => {
      if (ws === mine) ws = null
      wait = Math.min(60_000, wait * 2)
      again = window.setTimeout(open, wait)
    }
  }
  const look = () => {
    if (document.hidden) { ws?.close(); return }
    changed()
    void flush()
    open()
  }
  document.addEventListener('visibilitychange', look)
  window.addEventListener('online', look)
  listeners.add(() => { if (state.signedIn && !ws) open() })
  open()
}
