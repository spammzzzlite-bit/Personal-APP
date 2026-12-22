import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { emptySaved, readSaved, workoutProblem, type Backup, type Saved, type Snapshot, type Workout } from '../src/data/format.ts'

/**
 * Everything is one readable file in your user folder. It is kept out of the app's own folder,
 * so replacing or uploading the app never touches it, and out of Documents, which Windows
 * often copies to OneDrive.
 */
const folder = path.resolve(process.env.PERSONAL_APP_DATA || path.join(os.homedir(), 'Personal App'))
const file = path.join(folder, 'data.json')
const backups = path.join(folder, 'backups')
const KEEP = { daily: 30, 'before-restore': 10 } as const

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
async function writeWhole(at: string, text: string) {
  await fs.mkdir(path.dirname(at), { recursive: true })
  const temp = `${at}.${randomUUID().slice(0, 8)}.tmp`
  const handle = await fs.open(temp, 'w')
  try {
    await handle.writeFile(text, 'utf8')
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

async function listBackups(): Promise<Backup[]> {
  const names = await fs.readdir(backups).catch(() => [] as string[])
  const found = await Promise.all(
    names.filter((n) => n.endsWith('.json')).map(async (name): Promise<Backup | null> => {
      const kind = kindOf(name)
      if (!kind) return null
      try {
        const at = path.join(backups, name)
        const saved = readSaved(JSON.parse((await readText(at))!))
        return { name, kind, at: (await fs.stat(at)).mtime.toISOString(), workouts: saved.health.workouts.length }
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
  if (!saved.health.workouts.length || (await readText(path.join(backups, name))) !== null) return
  await copyTo(name, saved)
}

async function snapshot(): Promise<Snapshot> {
  const now = await current()
  if (now.saved) await daily(now.saved)
  return { saved: now.saved ?? emptySaved(), backups: await listBackups(), file, problem: now.problem }
}

/** One change at a time, each on the file as it is now, so two open tabs can't undo each other. */
let queue: Promise<unknown> = Promise.resolve()
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job)
  queue = run.catch(() => undefined)
  return run
}

async function change(edit: (workouts: Workout[]) => Workout[]) {
  const { saved, problem } = await current()
  if (!saved) throw new Refusal(problem)
  await daily(saved)
  await writeWhole(file, textOf({ ...saved, health: { ...saved.health, workouts: edit(saved.health.workouts) } }))
  return snapshot()
}

export const read = () => inTurn(snapshot)

export const putWorkout = (id: string, body: unknown) =>
  inTurn(() => {
    const problem = workoutProblem(body) ?? ((body as Workout).id === id ? null : 'its id is not valid')
    if (problem) throw new Refusal(`That workout wasn’t saved: ${problem}.`)
    const workout = body as Workout
    return change((all) => (all.some((w) => w.id === id) ? all.map((w) => (w.id === id ? workout : w)) : [...all, workout]))
  })

export const deleteWorkout = (id: string) => inTurn(() => change((all) => all.filter((w) => w.id !== id)))

export const backUp = () =>
  inTurn(async () => {
    const { saved, problem } = await current()
    if (!saved) throw new Refusal(problem)
    const name = `manual-${stamp()}.json`
    await copyTo(name, saved)
    return { ...(await snapshot()), name }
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
    } else next = parse(() => from.file)

    // What is there now is put aside first, whatever state it is in, so a restore can be undone.
    const now = await current()
    let undo: string | null = null
    if (now.saved) {
      undo = `before-restore-${stamp()}.json`
      await copyTo(undo, now.saved)
    } else await writeWhole(path.join(backups, `damaged-${stamp()}.txt`), (await readText(file)) ?? '')
    await writeWhole(file, textOf(next))
    return { ...(await snapshot()), undo }
  })

function parse(get: () => unknown): Saved {
  try {
    return readSaved(get())
  } catch (e) {
    throw new Refusal(e instanceof SyntaxError ? 'That backup is damaged.' : (e as Error).message)
  }
}

export const download = () =>
  inTurn(async () => {
    const { saved, problem } = await current()
    if (!saved) throw new Refusal(problem)
    return { name: `personal-app-${day()}.json`, text: textOf(saved) }
  })
