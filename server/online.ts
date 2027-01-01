import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { lists, problemWith, type Food, type Lists, type Meal, type Saved } from '../src/data/format.ts'
import { isList, listOf, shaOf, stretch, tooWeak, type Change, type Device, type Item, type SyncAnswer } from '../src/data/sync.ts'
import type { Online } from '../src/data/format.ts'
import { withRest } from '../src/food/given.ts'
import { hasGaps, isOpen } from '../src/food/meals.ts'
import { PHOTO } from '../src/food/ask.ts'
import { estimate, readAsk } from './claude.ts'
import { folder, heard, placeOf, Refusal, withData, writeWhole } from './files.ts'

/*
 * Keeps the file on this laptop and the online copy the same, once online.bat has made one. The file stays what it is: this
 * only compares it with how both were when they last agreed, so a restore, a fresh start or a change by hand goes up too.
 */
interface Place { url: string; key: string }
/** How each thing was when both had it: its number there, and a print of it. No print: this version can't read it, and leaves it. */
type Knows = Record<string, [rev: number, print: string | null]>
const at = { place: path.join(folder, 'online.json'), knows: path.join(folder, 'online-knows.json') }
const printOf = (x: Item) => createHash('sha1').update(JSON.stringify(x)).digest('base64').slice(0, 16)
const mapOf = (saved: Saved) => new Map<string, Item>(lists.flatMap((l) => (saved.health[l] as Item[]).map((x): [string, Item] => [`${l}/${x.id}`, x])))
const readJson = async <T>(from: string): Promise<T | null> => { try { return JSON.parse(await fs.readFile(from, 'utf8')) } catch { return null } }

const MOST = 150
const PART = 1_000_000
const MOST_FILE = 100_000_000
/** While the app is open it also looks by itself, for when the open line broke without a word. */
const LOOK = 4 * 60_000
const QUICK = typeof WebSocket === 'undefined' ? 15_000 : LOOK

let old: string | null = null
let place: Place | null = null
let state = { last: null as string | null, trouble: null as string | null, devices: 0 }
let port = 0
let running = false
let wanted = false
let timer: NodeJS.Timeout | undefined
let line: WebSocket | null = null
let tries = 0
/** The pages that are open on this laptop, which hear when something came in. */
const pages = new Set<() => void>()
export const listen = (f: () => void) => { pages.add(f); return () => void pages.delete(f) }

export const told = (): Online | null => place && { url: place.url, last: state.last, trouble: state.trouble ?? old }

async function call<T>(method: string, route: string, body?: unknown): Promise<T> {
  const res = await fetch(`${place!.url}/api${route}`, {
    method, signal: AbortSignal.timeout(60_000),
    headers: { Authorization: `Bearer ${place!.key}`, 'X-Personal-App': '1', ...(body === undefined ? {} : { 'Content-Type': body instanceof Uint8Array ? 'application/octet-stream' : 'application/json' }), ...(body instanceof Uint8Array ? { 'X-Print': await shaOf(body) } : {}) },
    body: body === undefined ? undefined : body instanceof Uint8Array ? body as BodyInit : typeof body === 'string' ? body : JSON.stringify(body),
  })
  const value = (await res.json()) as T & { error?: string }
  if (res.status === 401) throw new Refusal('The online copy doesn’t know this laptop any more. Run online.bat again.')
  if (!res.ok) throw res.status === 409 ? new Refusal(value.error!) : new Error(value.error ?? String(res.status))
  return value
}

/** One round: what changed here goes up, what changed elsewhere comes in. Gives back whether anything here is new. */
async function exchange(): Promise<boolean> {
  let knows = (await readJson<{ vault: string; since: number; of: Knows }>(at.knows)) ?? { vault: '', since: 0, of: {} }
  const mine = await withData(async ({ saved, problem, missing }) => {
    if (!saved) throw new Refusal(`${problem} Nothing goes online until it can be read again.`)
    // The file is gone, which nobody meant as "take everything away": what is online comes back.
    if (missing) knows = { vault: knows.vault, since: 0, of: {} }
    return mapOf(saved)
  })
  const prints = new Map([...mine].map(([key, x]) => [key, printOf(x)]))
  const changes: Change[] = []
  for (const [key, x] of mine) if (knows.of[key]?.[1] !== prints.get(key)) changes.push([key, x, knows.of[key]?.[0] ?? 0])
  for (const [key, [rev, print]] of Object.entries(knows.of)) if (print && !mine.has(key)) changes.push([key, null, rev])

  let fresh = false
  let jobs: string[] = []
  for (let more = true, first = true; more || changes.length; first = false) {
    let size = 0
    const some: Change[] = []
    while (changes.length && some.length < MOST && size < 300_000) { some.push(changes.shift()!); size += JSON.stringify(some.at(-1)).length }
    const got = await call<SyncAnswer & { jobs: string[] }>('POST', '/sync', { since: knows.since, changes: some })
    more = got.more
    jobs = got.jobs
    if (got.vault !== knows.vault) {
      // Another online copy than before, like a new one. Everything here goes up to it, and nothing is taken for deleted.
      const begun = !knows.vault
      knows = { vault: got.vault, since: 0, of: {} }
      if (!begun || !first) { await writeWhole(at.knows, JSON.stringify(knows)); return exchange() }
    }
    for (const [key] of got.refused) if (mine.has(key)) knows.of[key] = [knows.of[key]?.[0] ?? 0, prints.get(key)!]
    const wrote = await withData(async ({ saved }, write) => {
      if (!saved) return false
      const now = mapOf(saved)
      let changed = false
      for (const [key, x, rev] of got.news) {
        const list = listOf(key)
        const is = now.get(key)
        const print = is ? printOf(is) : null
        // It was changed here in this very moment: the next round compares the two.
        if (print !== (prints.get(key) ?? null)) continue
        if (x && (!isList(list) || problemWith[list](x))) { knows.of[key] = [rev, null]; continue }
        const next = x && printOf(x)
        if (next !== print) {
          if (x) now.set(key, x)
          else now.delete(key)
          changed = true
        }
        if (x) { knows.of[key] = [rev, next]; prints.set(key, next!) }
        else { delete knows.of[key]; prints.delete(key) }
      }
      if (!changed) return false
      // Each stays where it was in its list, and what is new comes behind.
      const health = Object.fromEntries(lists.map((l) => [l, [] as Item[]]))
      for (const [key, x] of now) health[listOf(key)].push(x)
      await write({ ...saved, health: { ...saved.health, ...health } as unknown as Lists as never })
      return true
    })
    fresh ||= wrote
    knows.since = got.rev
    await writeWhole(at.knows, JSON.stringify(knows))
  }
  for (const id of jobs) await fill(id)
  return fresh
}

// Pictures, and what is studied from.

let known = ''
async function files() {
  const wall = await withData(async ({ saved }) => (saved ? [
    ...saved.health.wall.flatMap((p) => (p.picture ? [[p.picture, 'pictures'] as const] : [])),
    ...saved.health.materials.flatMap((m) => (m.file ? [[m.file, 'files'] as const] : [])),
  ] : []))
  const names = [...new Map(wall)]
  const print = JSON.stringify(names)
  if (print === known || !names.length) return false
  let whole = true
  let came = false
  const { missing } = await call<{ missing: string[] }>('POST', '/files/missing', { names: names.map(([n]) => n) })
  for (const [name, where] of names) {
    const here = placeOf(name, where)
    const size = here && (await fs.stat(here).catch(() => null))?.size
    try {
      if (missing.includes(name) && size && size <= MOST_FILE) await up(name, here, size)
      else if (!missing.includes(name) && here && !size) came = (await down(name, where, here)) || came
      else if (!size) whole = false
    } catch (e) {
      // A full or refusing copy says so, and the others still go.
      if (!(e instanceof Refusal)) throw e
      state.trouble = e.message
    }
  }
  if (whole) known = print
  return came
}
async function up(name: string, from: string, size: number) {
  const handle = await fs.open(from)
  try {
    for (let n = 0; n * PART < size; n++) {
      const part = Buffer.alloc(Math.min(PART, size - n * PART))
      await handle.read(part, 0, part.length, n * PART)
      await call('PUT', `/files/${name}/${n}?size=${size}`, part)
    }
  } finally {
    await handle.close()
  }
}
async function down(name: string, where: 'files' | 'pictures', to: string) {
  const res = await fetch(`${place!.url}/api/${where}/${name}`, { headers: { Authorization: `Bearer ${place!.key}` }, signal: AbortSignal.timeout(300_000) })
  if (!res.ok) return false
  const bytes = Buffer.from(await res.arrayBuffer())
  if (createHash('sha256').update(bytes).digest('hex').slice(0, 32) !== name.slice(0, 32)) return false
  await writeWhole(to, bytes)
  return true
}

// What only Claude on this laptop can do.

let filling: Promise<unknown> = Promise.resolve()
const waits = new Map<string, { until: number; missed: number }>()
/** The numbers of a meal that was kept on the phone while this laptop was off. They stay guesses, with their ~. */
function fill(id: string) {
  const wait = waits.get(id) ?? { until: 0, missed: 0 }
  if (wait.until > Date.now()) return
  waits.set(id, { ...wait, until: Date.now() + 30 * 60_000 })
  filling = filling.then(async () => {
    const { ask } = await call<{ ask: { meal?: string } | null }>('GET', `/jobs/${id}`)
    const asked = readAsk(ask)
    const find = (saved: Saved | null) => saved?.health.meals.find((m) => m.id === ask?.meal && hasGaps(m.foods))
    if (!asked || !(await withData(async ({ saved }) => find(saved)))) {
      // The question can be here before the meal is.
      if (asked && wait.missed < 3) return void waits.set(id, { until: Date.now() + 10_000, missed: wait.missed + 1 })
      return call('DELETE', `/jobs/${id}`, {})
    }
    const foods = await new Promise<{ name: string; foods: Food[] } | string>((done) => {
      let last: { name: string; foods: Food[] } | string = 'odd'
      estimate(asked, (told) => { if ('done' in told) last = told.done; else if ('trouble' in told) last = told.trouble }, () => done(last))
    })
    // Claude can't just now: it is asked again in half an hour.
    if (typeof foods === 'string' && foods !== 'nothing') return
    if (typeof foods !== 'string' && foods.foods.length) await withData(async ({ saved }, write) => {
      const meal = find(saved)
      if (!saved || !meal) return
      const full: Meal = {
        ...meal, changed: new Date().toISOString(), name: meal.name === PHOTO ? foods.name : meal.name,
        foods: isOpen(meal.foods) ? [...meal.foods.filter((f) => !f.unknown), ...foods.foods] : meal.foods.map((f) => (f.gaps?.length ? withRest(f, foods.foods) : f)),
      }
      if (problemWith.meals(full)) return
      await write({ ...saved, health: { ...saved.health, meals: saved.health.meals.map((m) => (m === meal ? full : m)) } })
    })
    await call('DELETE', `/jobs/${id}`, {})
    pages.forEach((f) => f())
  }).catch((e) => console.error(e))
}
/** The phone asks something right now: it is done here as if this laptop's own page had asked, and goes back as it is written. */
async function relay(id: string, route: string) {
  const back = (text: string, more = '') => call<{ wanted: boolean }>('POST', `/jobs/${id}/told?${more}`, text)
  try {
    const { ask } = await call<{ ask: { file?: string } | null }>('GET', `/jobs/${id}`)
    if (route === '/handout' && ask?.file) await exchange().then(files)
    const stop = new AbortController()
    const res = await fetch(`http://localhost:${port}/api${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ask), signal: stop.signal })
    const text = new TextDecoder()
    for await (const part of res.body!) if (!(await back(text.decode(part as Uint8Array, { stream: true }), `status=${res.status}`)).wanted) return stop.abort()
    await back('', 'over=1')
  } catch (e) {
    console.error(e)
    await back(`${JSON.stringify({ trouble: 'odd', text: 'Your laptop couldn’t do that.', error: 'Your laptop couldn’t do that.' })}\n`, 'status=400&over=1').catch(() => undefined)
  }
}

// When.

let due = Infinity
/** Soon, and not for every letter. What is due earlier is never put off: a change made while a round was ending goes up right after it. */
function soon(ms = 250) {
  if (!place || due <= Date.now() + ms) return
  clearTimeout(timer)
  due = Date.now() + ms
  timer = setTimeout(round, ms)
}
async function round() {
  due = Infinity
  if (running) return void (wanted = true)
  running = true
  wanted = false
  try {
    const was = state.trouble
    state.trouble = null
    let fresh = await exchange()
    if (await files()) fresh = true
    state.last = new Date().toISOString()
    tries = 0
    if (fresh || was) pages.forEach((f) => f())
    hold()
    soon(QUICK)
  } catch (e) {
    const before = state.trouble
    state.trouble = e instanceof Refusal ? e.message : 'The online copy can’t be reached. It goes on by itself once there is internet.'
    if (!(e instanceof Refusal) && process.env.PERSONAL_APP_TALK) console.error(e)
    if (before !== state.trouble) pages.forEach((f) => f())
    soon(Math.min(LOOK, 5000 * 2 ** tries++))
  } finally {
    running = false
    if (wanted) soon()
  }
}
/** The open line, over which it hears at once. */
function hold() {
  if (line || typeof WebSocket === 'undefined' || !place) return
  const mine = (line = new WebSocket(`${place.url.replace(/^http/, 'ws')}/api/live`, { headers: { Authorization: `Bearer ${place.key}` } } as never))
  const alive = setInterval(() => { if (mine.readyState === 1) mine.send('ping') }, 30_000)
  alive.unref()
  mine.onmessage = ({ data }) => {
    if (data === 'pong') return
    const said = JSON.parse(String(data)) as { rev?: number; job?: string; path?: string }
    if (said.job && said.path) void relay(said.job, said.path)
    else if (said.rev !== undefined) soon(50)
  }
  mine.onclose = mine.onerror = () => {
    clearInterval(alive)
    if (line !== mine) return
    line = null
    soon(5000)
  }
}

/** Begins, when there is an online copy. Called with the port this app's own pages are on. */
export async function start(mine: number) {
  port = mine
  heard.change = () => soon()
  await look()
  if (place) renew()
}
/** After a git pull the phone gets the new version too. It runs beside the app, and only says something when it couldn't. */
function renew() {
  if (process.env.PERSONAL_APP_TALK) return
  const child = spawn(process.execPath, [fileURLToPath(new URL('../online/put.mjs', import.meta.url)), '--update'], { stdio: 'ignore', windowsHide: true })
  child.on('error', () => undefined)
  child.on('close', (code) => { if (code) { old = 'Your phone still has an older version of the app. Run online.bat once to renew it.'; pages.forEach((f) => f()) } })
}
/** online.bat may have just made it, or put it somewhere else. */
async function look() {
  const found = await readJson<Place>(at.place)
  const fine = found && /^https?:\/\/[^/]+$/.test(found.url) && typeof found.key === 'string' ? { url: found.url, key: found.key } : null
  if (fine?.url === place?.url && fine?.key === place?.key) return
  const was = line
  ;[place, line, known] = [fine, null, '']
  was?.close()
  state = { last: null, trouble: null, devices: 0 }
  soon(0)
}
export function stop() {
  clearTimeout(timer)
  due = Infinity
  place = null
  const was = line
  line = null
  was?.close()
  heard.change = () => undefined
}

// What the page asks about it.

const need = async () => { await look(); if (!place) throw new Refusal('There is no online copy yet. Run online.bat in the app’s folder first.') }
export const devices = async () => { await need(); return call<{ devices: Device[]; password: boolean }>('GET', '/devices') }
export const pair = async () => { await need(); return { url: `${place!.url}/#join=${(await call<{ code: string }>('POST', '/pair', {})).code}`, home: place!.url } }
export const password = async (text: unknown) => { await need(); const weak = tooWeak(String(text ?? '')); if (weak) throw new Refusal(weak); await call('POST', '/password', { password: await stretch(String(text), new URL(place!.url).host) }); return {} }
export const letGo = async (id: unknown) => { await need(); await call('DELETE', `/devices/${encodeURIComponent(String(id))}`, {}); return {} }
