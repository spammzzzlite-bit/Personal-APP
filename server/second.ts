import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Second } from '../src/data/format.ts'

/**
 * A second place for the copies: one folder you name, like a stick or another drive. The laptop itself writes there and
 * nothing is sent anywhere. Each copy is whole, with its pictures inside, so that it can be brought back on any laptop
 * with "Restore from a file". Only what the app wrote there itself is ever cleared away: it keeps a list of that.
 */
export type SecondKind = 'daily' | 'manual'
interface Record_ {
  at: string
  /** The names of what the app wrote there, the oldest first. */
  wrote: string[]
  last: string | null
  /** The day of the last daily copy. */
  day: string | null
}
const NAME = /^personal-app-(daily|manual)-[\d-]+\.json$/
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/** How long the page waits for a slow or missing drive. */
const PATIENCE = 1500
const AWAY = 'The folder isn’t there right now. It goes on by itself when it is back.'

const real = (at: string) => fs.realpath(at).catch(() => path.resolve(at))
const inside = (at: string, of: string) => {
  const fold = (p: string) => (process.platform === 'linux' ? p : p.toLowerCase())
  const way = path.relative(fold(of), fold(at))
  return !way || (!way.startsWith('..') && !path.isAbsolute(way))
}

/** Why a folder can't be used, or null. */
async function against(at: string, own: string): Promise<string | null> {
  if (/^(?:\\\\|\/\/|[a-z][a-z+.-]+:\/\/)/i.test(at)) return 'That is on a network. Name a folder on this laptop, on a stick or on another drive.'
  if (!path.isAbsolute(at) || (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(at))) return 'Write the whole way to it, like E:\\Copies.'
  const is = await fs.stat(at).catch(() => null)
  if (!is) return 'There is no such folder. Make it first, then name it here.'
  if (!is.isDirectory()) return 'That is a file. Name the folder it is in.'
  const [place, home, code] = await Promise.all([real(at), real(own), real(app)])
  if (inside(place, home)) return 'That is where the copies are already. Another drive is safer.'
  if (inside(place, code)) return 'That is the app’s own folder, which is replaced when the app is.'
  const probe = path.join(at, `.personal-app-${randomUUID().slice(0, 8)}.tmp`)
  try {
    await fs.writeFile(probe, '')
    await fs.rm(probe)
  } catch {
    return 'Nothing can be written in that folder.'
  }
  return null
}

export class SecondPlace {
  private file: string
  private trouble: string | null = null
  private running: Promise<unknown> = Promise.resolve()
  private busy = 0
  private tried = 0
  private folder: string
  private keep: number
  private today: () => string
  /** What was dropped into College, as it stands at home: each goes there once, beside the copies, so that no copy has to carry it. */
  private files: () => Promise<{ name: string; at: string }[]>
  constructor(folder: string, keep: number, today: () => string, files: () => Promise<{ name: string; at: string }[]> = async () => []) {
    this.files = files
    this.folder = folder
    this.keep = keep
    this.today = today
    this.file = path.join(folder, 'second-place.json')
  }

  private async record(): Promise<Record_ | null> {
    try {
      const x = JSON.parse(await fs.readFile(this.file, 'utf8')) as Record_
      return typeof x.at === 'string' && Array.isArray(x.wrote) ? { ...x, wrote: x.wrote.filter((n) => NAME.test(n)) } : null
    } catch {
      return null
    }
  }
  private async note(r: Record_) {
    await fs.mkdir(this.folder, { recursive: true })
    const temp = `${this.file}.tmp`
    await fs.writeFile(temp, `${JSON.stringify(r, null, 2)}\n`)
    await fs.rename(temp, this.file)
  }
  /** What the page says about it. */
  async told(): Promise<Second | null> {
    const r = await this.record()
    return r && { at: r.at, last: r.last, trouble: this.trouble }
  }

  /** Names the folder, or none any more. What is there stays there. Gives back why not. */
  async choose(at: unknown): Promise<string | null> {
    if (at === null) {
      await fs.rm(this.file, { force: true })
      this.trouble = null
      return null
    }
    if (typeof at !== 'string' || !at.trim() || at.length > 1000) return 'Write the whole way to it, like E:\\Copies.'
    // "Copy as path" puts it in quotes.
    const named = at.trim().replace(/^"(.*)"$/, '$1')
    const no = await against(named, this.folder)
    if (no) return no
    const place = path.resolve(named)
    const was = await this.record()
    if (was?.at !== place) await this.note({ at: place, wrote: [], last: null, day: null })
    this.trouble = null
    this.tried = 0
    return null
  }

  /** Puts a copy there. The daily one once a day, and again later when the drive wasn't in. It never holds up what is saved at home. */
  write(kind: SecondKind, stamp: string, text: () => Promise<string>, patience = kind === 'manual' ? 8000 : PATIENCE): Promise<unknown> {
    if (kind === 'daily' && (this.busy || Date.now() - this.tried < 60_000)) return Promise.resolve()
    this.busy++
    const job = this.running.then(() => this.put(kind, stamp, text)).catch(() => (this.trouble = 'The last copy couldn’t be written there. It is tried again.')).finally(() => this.busy--)
    this.running = job
    return Promise.race([job, new Promise((done) => setTimeout(done, patience).unref())])
  }
  private async carry(to: string) {
    const all = await this.files()
    if (!all.length) return
    const folder = path.join(to, 'personal-app-files')
    await fs.mkdir(folder).catch(() => undefined)
    const there = new Set(await fs.readdir(folder))
    for (const { name, at } of all) {
      if (there.has(name)) continue
      const temp = path.join(folder, `${name}.tmp`)
      await fs.copyFile(at, temp)
      await fs.rename(temp, path.join(folder, name))
    }
  }
  private async put(kind: SecondKind, stamp: string, text: () => Promise<string>) {
    const r = await this.record()
    if (!r || (kind === 'daily' && r.day === this.today())) return
    this.tried = Date.now()
    if (!(await fs.stat(r.at).catch(() => null))?.isDirectory()) return void (this.trouble = AWAY)
    let name = `personal-app-${kind}-${stamp}.json`
    // One of that name that isn't on the list may be anybody's.
    if (!r.wrote.includes(name) && (await fs.stat(path.join(r.at, name)).catch(() => null))) name = `personal-app-${kind}-${stamp}-${Date.now()}.json`
    const at = path.join(r.at, name)
    const temp = `${at}.tmp`
    // Straight into the folder: a stick that was pulled out must not be made anew on this drive.
    const handle = await fs.open(temp, 'w')
    try {
      await handle.writeFile(await text())
      await handle.sync()
    } finally {
      await handle.close()
    }
    await fs.rename(temp, at)
    await this.carry(r.at)
    const wrote = [...r.wrote.filter((n) => n !== name), name]
    const old = kind === 'daily' ? wrote.filter((n) => n.startsWith('personal-app-daily-')).slice(0, -this.keep) : []
    for (const n of old) await fs.rm(path.join(r.at, n), { force: true })
    await this.note({ ...r, wrote: wrote.filter((n) => !old.includes(n)), last: new Date().toISOString(), ...(kind === 'daily' ? { day: this.today() } : {}) })
    this.trouble = null
  }
}
