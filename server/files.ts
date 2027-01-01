import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, createWriteStream, promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Readable } from 'node:stream'
import { freshFrom } from '../src/data/fresh.ts'
import { countsOf, emptySaved, FILE, lists, nameOfOne, PICTURE, problemWith, readSaved, type Backup, type List, type Lists, type Saved, type Snapshot } from '../src/data/format.ts'
import { SecondPlace } from './second.ts'

/**
 * Everything is one readable file in your user folder. It is kept out of the app's own folder,
 * so replacing or uploading the app never touches it, and out of Documents, which Windows
 * often copies to OneDrive.
 */
const folder = path.resolve(process.env.PERSONAL_APP_DATA || path.join(os.homedir(), 'Personal App'))
const file = path.join(folder, 'data.json')
const backups = path.join(folder, 'backups')
/** Every picture is a file of its own, named after what is in it. It is written once and never changed. */
const pictures = path.join(folder, 'pictures')
/** What you study from and dropped into College: files of their own in the same way. */
const files = path.join(folder, 'files')
const KEEP = { daily: 30, 'before-restore': 10 } as const

const second = new SecondPlace(folder, KEEP.daily, () => day(), async () => {
  const { saved } = await current()
  const named = [...new Set(saved?.health.materials.flatMap((m) => m.file ?? []) ?? [])]
  return (await Promise.all(named.map(async (name) => ({ name, at: (await openFile(name))?.at })))).flatMap(({ name, at }) => (at ? { name, at } : []))
})

/** Something to tell the person as it is written. */
export class Refusal extends Error {}

const two = (n: number) => String(n).padStart(2, '0')
const day = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
const stamp = (d = new Date()) => `${day(d)}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}${String(d.getMilliseconds()).padStart(3, '0')}`

async function readText(at: string): Promise<string | null> {
  try {
    return await fs.readFile(at, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e
  }
}

/** Writes beside the file and swaps it in, so a crash or a flat battery can't leave half a file. */
async function writeWhole(at: string, text: string | Buffer) {
  await fs.mkdir(path.dirname(at), { recursive: true })
  const temp = `${at}.${randomUUID().slice(0, 8)}.tmp`
  const handle = await fs.open(temp, 'w')
  try {
    await handle.writeFile(text)
    await handle.sync()
  } finally {
    await handle.close()
  }
  for (let tries = 0; ; tries++) {
    try {
      return await fs.rename(temp, at)
    } catch (e) {
      // Windows refuses for a moment while a virus scanner has the file open.
      if (tries === 8) {
        await fs.rm(temp, { force: true })
        throw e
      }
      await new Promise((done) => setTimeout(done, 40 * (tries + 1)))
    }
  }
}

const writeData = async (saved: Saved) => {
  await writeWhole(file, textOf(saved))
  heard.change()
}
const textOf = (saved: Saved) => `${JSON.stringify(saved, null, 2)}\n`

type Current = { saved: Saved; problem: null } | { saved: null; problem: string }
async function current(): Promise<Current> {
  const text = await readText(file)
  if (text === null) return { saved: emptySaved(), problem: null }
  try {
    return { saved: readSaved(JSON.parse(text)), problem: null }
  } catch (e) {
    return { saved: null, problem: e instanceof SyntaxError ? 'Your data file is damaged.' : (e as Error).message }
  }
}

const kinds = { manual: /^manual-/, daily: /^daily-/, 'before-restore': /^before-restore-/ }
const kindOf = (name: string) => (Object.keys(kinds) as Backup['kind'][]).find((k) => kinds[k].test(name))

/** What is in a copy never changes, so each is only read once. */
const read1 = new Map<string, Backup>()
async function listBackups(): Promise<Backup[]> {
  const names = await fs.readdir(backups).catch(() => [] as string[])
  const found = await Promise.all(
    names.filter((n) => n.endsWith('.json')).map(async (name): Promise<Backup | null> => {
      const kind = kindOf(name)
      if (!kind) return null
      try {
        const at = path.join(backups, name)
        const { mtime, size } = await fs.stat(at)
        const known = read1.get(`${name} ${size} ${mtime.getTime()}`)
        if (known) return known
        const saved = readSaved(JSON.parse((await readText(at))!))
        const is = { name, kind, at: mtime.toISOString(), counts: countsOf(saved.health) }
        read1.set(`${name} ${size} ${mtime.getTime()}`, is)
        return is
      } catch {
        return null
      }
    }),
  )
  return found.filter((b) => b !== null).sort((a, b) => b.at.localeCompare(a.at) || b.name.localeCompare(a.name))
}

async function copyTo(name: string, saved: Saved) {
  await writeWhole(path.join(backups, name), textOf(saved))
  const kind = kindOf(name)!
  if (kind === 'manual') return
  const names = (await fs.readdir(backups)).filter((n) => kinds[kind].test(n) && n.endsWith('.json')).sort()
  for (const old of names.slice(0, -KEEP[kind])) await fs.rm(path.join(backups, old), { force: true })
}

/** The first time the file is opened on a day, a copy of it is put aside. */
async function daily(saved: Saved) {
  const name = `daily-${day()}.json`
  if (lists.every((list) => !saved.health[list].length) || (await readText(path.join(backups, name))) !== null) return
  await copyTo(name, saved)
  await sweep()
}

/** What the first bytes say the picture is, whatever it is called. */
function endingOf(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b.subarray(0, 8).toString('latin1') === '\x89PNG\r\n\x1a\n') return 'png'
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp'
  return null
}
const MOST_BYTES = 12_000_000
async function writePicture(data: unknown): Promise<string> {
  const bytes = typeof data === 'string' ? Buffer.from(data, 'base64') : Buffer.alloc(0)
  const ending = endingOf(bytes)
  if (!ending) throw new Refusal('That isn’t a picture the app can keep.')
  if (bytes.length > MOST_BYTES) throw new Refusal('That picture is too big.')
  const name = `${createHash('sha256').update(bytes).digest('hex').slice(0, 32)}.${ending}`
  const at = path.join(pictures, name)
  if (await fs.stat(at).catch(() => null)) await fs.utimes(at, new Date(), new Date())
  else await writeWhole(at, bytes)
  return name
}
export const addPicture = (data: unknown) => inTurn(async () => ({ picture: await writePicture(data) }))
export async function readPicture(name: string): Promise<{ bytes: Buffer; type: string } | null> {
  if (!PICTURE.test(name)) return null
  const bytes = await fs.readFile(path.join(pictures, name)).catch(() => null)
  return bytes && { bytes, type: `image/${name.endsWith('jpg') ? 'jpeg' : name.split('.')[1]}` }
}

/**
 * Pictures you took down are only cleared away once no copy of your data names them any more, damaged
 * ones included, and never on the day they came, so every undo and every restore still finds them.
 */
async function sweep() {
  const there = await fs.readdir(pictures).catch(() => [] as string[])
  const held = await fs.readdir(files).catch(() => [] as string[])
  if (!there.length && !held.length) return
  const texts = [file, ...(await fs.readdir(backups)).map((n) => path.join(backups, n))]
  const named = new Set<string>()
  for (const at of texts) for (const [name] of ((await readText(at)) ?? '').matchAll(/[0-9a-f]{32}\.[a-z0-9]{1,8}/g)) named.add(name)
  for (const name of there) {
    const at = path.join(pictures, name)
    if (!PICTURE.test(name) || named.has(name) || Date.now() - (await fs.stat(at)).mtimeMs < 3 * 86_400_000) continue
    await fs.rm(at, { force: true })
  }
  for (const name of held) {
    const at = path.join(files, name)
    // One that was only half written is no use to anybody.
    if (!(FILE.test(name) || name.endsWith('.part')) || named.has(name) || Date.now() - (await fs.stat(at)).mtimeMs < 3 * 86_400_000) continue
    await fs.rm(at, { force: true })
  }
}

/** The most one file can have. */
const MOST_FILE = 200_000_000
/** Keeps a file as it comes in, without ever holding all of it at once. It is named after what is in it. */
export async function addFile(from: Readable, called: string): Promise<{ file: string }> {
  const ending = called.match(/\.([a-z0-9]{1,8})$/i)?.[1].toLowerCase() ?? 'bin'
  await fs.mkdir(files, { recursive: true })
  const temp = path.join(files, `${randomUUID()}.part`)
  const hash = createHash('sha256')
  const out = createWriteStream(temp)
  let size = 0
  try {
    await new Promise<void>((done, fail) => {
      out.on('error', fail)
      from.on('error', fail)
      from.on('aborted', () => fail(new Refusal('It didn’t come through whole. Try it again.')))
      from.on('data', (part: Buffer) => {
        size += part.length
        if (size > MOST_FILE) { from.pause(); return fail(new Refusal('That file is over 200 MB. Keep it in Drive and put its link here.')) }
        hash.update(part)
        if (!out.write(part)) { from.pause(); out.once('drain', () => from.resume()) }
      })
      from.on('end', () => out.end(() => done()))
    })
    if (!size) throw new Refusal('That file is empty.')
    const file = `${hash.digest('hex').slice(0, 32)}.${ending}`
    const at = path.join(files, file)
    if (await fs.stat(at).catch(() => null)) await fs.utimes(at, new Date(), new Date())
    else await fs.rename(temp, at)
    return { file }
  } finally {
    out.destroy()
    await fs.rm(temp, { force: true }).catch(() => undefined)
  }
}
/** Only what a browser shows without running anything in it opens in the page. Everything else is saved by it. */
const SHOWN: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8' }
export async function openFile(name: string) {
  if (!FILE.test(name)) return null
  const at = path.join(files, name)
  const is = await fs.stat(at).catch(() => null)
  return is?.isFile() ? { stream: () => createReadStream(at), size: is.size, type: SHOWN[name.split('.')[1]] ?? null, at } : null
}

async function snapshot(): Promise<Snapshot> {
  const now = await current()
  if (now.saved) {
    const { saved } = now
    await daily(saved)
    if (lists.some((list) => saved.health[list].length)) await second.write('daily', day(), () => wholeOf(saved, false))
  }
  return { saved: now.saved ?? emptySaved(), backups: await listBackups(), file, problem: now.problem, second: await second.told() }
}

/** One change at a time, each on the file as it is now, so two open tabs can't undo each other. */
/** Told after every change of the file, so that it can go online too (online.ts). */
export const heard: { change: () => void } = { change: () => undefined }
let queue: Promise<unknown> = Promise.resolve()
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job)
  queue = run.catch(() => undefined)
  return run
}

async function change<L extends List>(list: L, edit: (items: Lists[L][]) => Lists[L][]) {
  const { saved, problem } = await current()
  if (!saved) throw new Refusal(problem)
  await daily(saved)
  await writeData({ ...saved, health: { ...saved.health, [list]: edit(saved.health[list]) } })
  return snapshot()
}

export const read = () => inTurn(snapshot)
/** Looks at the data as it is now and may write it anew, with nothing else in between. `missing` is when there is no file at all. */
export const withData = <T>(job: (now: Current & { missing: boolean }, write: (next: Saved) => Promise<void>) => Promise<T>) =>
  inTurn(async () => {
    const now = await current()
    return job({ ...now, missing: (await readText(file)) === null }, async (next) => {
      if (now.saved) await daily(now.saved)
      await writeData(next)
    })
  })
/** Where a picture or a file is, or would be. null when that is no name. */
export const placeOf = (name: string, where: 'files' | 'pictures') => ((where === 'files' ? FILE : PICTURE).test(name) ? path.join(where === 'files' ? files : pictures, name) : null)
export { folder, writeWhole }

export const put = <L extends List>(list: L, id: string, body: unknown) =>
  inTurn(() => {
    const problem = problemWith[list](body) ?? ((body as Lists[L]).id === id ? null : 'its id is not valid')
    if (problem) throw new Refusal(`That ${nameOfOne[list]} wasn’t saved: ${problem}.`)
    const item = body as Lists[L]
    return change(list, (all) => (all.some((x) => x.id === id) ? all.map((x) => (x.id === id ? item : x)) : [...all, item]))
  })

export const remove = (list: List, id: string) => inTurn(() => change(list, (all) => all.filter((x) => x.id !== id)))

/** Several at once, as putting in a whole subject is. They are written together or not at all. */
export const putMany = (changes: unknown) =>
  inTurn(async () => {
    if (!Array.isArray(changes) || changes.length > 1000) throw new Refusal('That wasn’t saved.')
    const { saved, problem } = await current()
    if (!saved) throw new Refusal(problem)
    const next = { ...saved.health } as Record<List, { id: string }[]>
    for (const [at, x] of changes as [string, { id: string } | null][]) {
      const [list, id] = [String(at).slice(0, String(at).indexOf('/')) as List, String(at).slice(String(at).indexOf('/') + 1)]
      if (!lists.includes(list)) throw new Refusal('That wasn’t saved.')
      const wrong = x && (problemWith[list](x) ?? (x.id === id ? null : 'its id is not valid'))
      if (wrong) throw new Refusal(`That ${nameOfOne[list]} wasn’t saved: ${wrong}.`)
      next[list] = !x ? next[list].filter((y) => y.id !== id) : next[list].some((y) => y.id === id) ? next[list].map((y) => (y.id === id ? x : y)) : [...next[list], x]
    }
    await daily(saved)
    await writeData({ ...saved, health: next as unknown as Saved['health'] })
    return snapshot()
  })

export const backUp = () =>
  inTurn(async () => {
    const { saved, problem } = await current()
    if (!saved) throw new Refusal(problem)
    const name = `manual-${stamp()}.json`
    await copyTo(name, saved)
    await second.write('manual', stamp(), () => wholeOf(saved, false))
    return { ...(await snapshot()), name }
  })
/** Names the second place for the copies, or none any more, and puts the first copy there. */
export const chooseSecond = (at: unknown) =>
  inTurn(async () => {
    const no = await second.choose(at)
    if (no) throw new Refusal(no)
    return snapshot()
  })

/** Replaces everything with a backup from the folder, a file you chose, or an empty start. */
export const restore = (from: { name?: unknown; file?: unknown; empty?: unknown }) =>
  inTurn(async () => {
    let next: Saved
    if (from.empty === true) next = emptySaved()
    else if (typeof from.name === 'string') {
      const text = kindOf(from.name) && path.basename(from.name) === from.name ? await readText(path.join(backups, from.name)) : null
      if (text === null) throw new Refusal('That backup is no longer there.')
      next = parse(() => JSON.parse(text))
    } else {
      next = parse(() => from.file)
      // A downloaded copy has its pictures inside. They become files again, and leave the data as it was.
      const { pictures: inside, files: held, ...rest } = next as Saved & { pictures?: unknown; files?: unknown }
      next = rest
      for (const data of Object.values((inside as Record<string, unknown> | undefined) ?? {})) await writePicture(data)
      for (const [name, data] of Object.entries((held as Record<string, unknown> | undefined) ?? {})) if (FILE.test(name) && typeof data === 'string') await writeWhole(path.join(files, name), Buffer.from(data, 'base64'))
    }

    // What is there now is put aside first, whatever state it is in, so a restore can be undone.
    const now = await current()
    let undo: string | null = null
    if (now.saved) {
      undo = `before-restore-${stamp()}.json`
      await copyTo(undo, now.saved)
    } else await writeWhole(path.join(backups, `damaged-${stamp()}.txt`), (await readText(file)) ?? '')
    await writeData(next)
    return { ...(await snapshot()), undo }
  })

/**
 * Empties the app, but for what was asked to stay. First everything is put aside as a copy made by hand, which is never cleared away,
 * and read back: only when it is whole anything goes. Bringing that copy back brings back everything.
 */
export const startFresh = () =>
  inTurn(async () => {
    const { saved, problem } = await current()
    if (!saved) throw new Refusal(problem)
    const name = `manual-${stamp()}.json`
    const text = textOf(saved)
    await copyTo(name, saved)
    const back = await readText(path.join(backups, name))
    if (back !== text || countsText(readSaved(JSON.parse(back))) !== countsText(saved)) throw new Refusal('The copy of your data couldn’t be made, so nothing was cleared.')
    await second.write('manual', stamp(), () => wholeOf(saved, false))
    await writeData({ ...saved, health: freshFrom(saved.health) })
    return { ...(await snapshot()), undo: name }
  })
const countsText = (s: Saved) => JSON.stringify(countsOf(s.health))

function parse(get: () => unknown): Saved {
  try {
    return readSaved(get())
  } catch (e) {
    throw new Refusal(e instanceof SyntaxError ? 'That backup is damaged.' : (e as Error).message)
  }
}

/** As much of the files goes into a copy that is one file. */
const MOST_INSIDE = 150_000_000
/** One file with everything in it, pictures too, to keep somewhere else. */
async function wholeOf(saved: Saved, files = true): Promise<string> {
  const inside: Record<string, string> = {}
  for (const { picture } of saved.health.wall) {
    const found = picture ? await readPicture(picture) : null
    if (found) inside[picture!] = found.bytes.toString('base64')
  }
  // Files too, the small ones first, as long as one file can still hold them. What is left out is still in the folder "files".
  const held: Record<string, string> = {}
  let room = MOST_INSIDE
  const all = await Promise.all([...new Set((files ? saved.health.materials : []).flatMap((m) => m.file ?? []))].map(async (name) => ({ name, found: await openFile(name) })))
  for (const { name, found } of all.sort((a, b) => (a.found?.size ?? 0) - (b.found?.size ?? 0))) if (found && (room -= found.size) >= 0) held[name] = (await fs.readFile(found.at)).toString('base64')
  return textOf({ ...saved, ...(Object.keys(inside).length ? { pictures: inside } : {}), ...(Object.keys(held).length ? { files: held } : {}) } as Saved)
}
export const download = () =>
  inTurn(async () => {
    const { saved, problem } = await current()
    if (!saved) throw new Refusal(problem)
    return { name: `personal-app-${day()}.json`, text: await wholeOf(saved) }
  })
