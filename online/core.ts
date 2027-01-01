import { countsOf, emptyLists, lists, nameOfOne, problemWith, readSaved, type Backup, type List, type Saved } from '../src/data/format.ts'
import { freshFrom } from '../src/data/fresh.ts'
import { AT, isList, listOf, ONE_A_DAY, sameItem, stands, type Change, type Device, type Item, type News, type SyncAnswer } from '../src/data/sync.ts'

/*
 * The online copy: one small database for one person. It knows nothing of where it runs, so the tests give it a plain SQLite.
 * Whatever is written over or taken away is kept beside it for 60 days.
 */
type Value = string | number | null | ArrayBuffer | Uint8Array
export interface Sql { run: <T = Record<string, unknown>>(text: string, ...values: Value[]) => T[] }

/** A sentence the page can show as it is. */
export class No extends Error {
  status: number
  constructor(text: string, status = 409) { super(text); this.status = status }
}

const DAY = 86_400_000
const KEPT = 60 * DAY
/** A reply stays small enough for a slow line. */
const MOST_TOLD = 400_000
const MOST_ITEM = 600_000
export const PART = 1_000_000
/** The most one file, and all of them, can have online. The free plan ends at 1 GB for one database in the strictest reading. */
export const MOST_FILE = 100_000_000
export const MOST_ALL = 900_000_000
const NAME = /^[0-9a-f]{32}\.[a-z0-9]{1,8}$/

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const secret = (bytes = 24) => hex(crypto.getRandomValues(new Uint8Array(bytes)).buffer)
const sha = async (text: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
async function slow(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100_000 }, key, 256))
}
/** Takes as long for a wrong one as for the right one. */
export function same(a: string, b: string) {
  let off = a.length ^ b.length
  for (let i = 0; i < a.length; i++) off |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0)
  return !off
}

export class Core {
  private sql: Sql
  private now: () => number
  private digest: (parts: Iterable<ArrayBuffer>) => Promise<ArrayBuffer>
  /** `digest` is the SHA-256 of many parts one after the other, so that a large file is never in memory as a whole. */
  constructor(sql: Sql, digest: (parts: Iterable<ArrayBuffer>) => Promise<ArrayBuffer>, now: () => number = Date.now) {
    this.sql = sql
    this.digest = digest
    this.now = now
    for (const text of [
      'CREATE TABLE IF NOT EXISTS items (at TEXT PRIMARY KEY, rev INTEGER NOT NULL, x TEXT, day TEXT)',
      'CREATE UNIQUE INDEX IF NOT EXISTS items_rev ON items (rev)',
      'CREATE INDEX IF NOT EXISTS items_day ON items (day) WHERE day IS NOT NULL',
      'CREATE TABLE IF NOT EXISTS past (at TEXT, rev INTEGER, x TEXT, gone INTEGER)',
      'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)',
      'CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, name TEXT, hash TEXT UNIQUE, made INTEGER, seen INTEGER)',
      'CREATE TABLE IF NOT EXISTS pairs (hash TEXT PRIMARY KEY, until INTEGER)',
      'CREATE TABLE IF NOT EXISTS tries (who TEXT, at INTEGER)',
      'CREATE TABLE IF NOT EXISTS files (name TEXT PRIMARY KEY, size INTEGER, parts INTEGER, whole INTEGER, at INTEGER)',
      'CREATE TABLE IF NOT EXISTS parts (name TEXT, n INTEGER, bytes BLOB, PRIMARY KEY (name, n))',
      'CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, ask TEXT, made INTEGER)',
      'CREATE TABLE IF NOT EXISTS backups (name TEXT, n INTEGER, text TEXT, counts TEXT, at INTEGER, PRIMARY KEY (name, n))',
    ]) sql.run(text)
    // Whoever knew another copy than this one begins anew with it.
    if (!this.get('vault')) this.set('vault', secret(8))
  }

  private get(k: string) { return this.sql.run<{ v: string }>('SELECT v FROM meta WHERE k = ?', k)[0]?.v ?? null }
  private set(k: string, v: string | null) {
    if (v === null) this.sql.run('DELETE FROM meta WHERE k = ?', k)
    else this.sql.run('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, v)
  }
  private iso(at: number | null) { return at ? new Date(at).toISOString() : null }

  // What you wrote.

  get rev() { return Number(this.get('rev') ?? 0) }
  private put(at: string, x: Item | null) {
    const rev = this.rev + 1
    this.set('rev', String(rev))
    this.sql.run('INSERT INTO past (at, rev, x, gone) SELECT at, rev, x, ? FROM items WHERE at = ? AND x IS NOT NULL', this.now(), at)
    const day = x && ONE_A_DAY.has(listOf(at)) && 'date' in x ? `${listOf(at)} ${x.date}` : null
    this.sql.run('INSERT INTO items (at, rev, x, day) VALUES (?, ?, ?, ?) ON CONFLICT (at) DO UPDATE SET rev = excluded.rev, x = excluded.x, day = excluded.day', at, rev, x && JSON.stringify(x), day)
  }
  private one(at: string): { rev: number; x: Item | null } | null {
    const row = this.sql.run<{ rev: number; x: string | null }>('SELECT rev, x FROM items WHERE at = ?', at)[0]
    return row ? { rev: row.rev, x: row.x === null ? null : JSON.parse(row.x) } : null
  }

  /** Why something can't be kept, or null. A list this version doesn't know yet, from a newer app, is taken as it is. */
  private against(at: unknown, x: unknown): string | null {
    const list = typeof at === 'string' ? at.match(AT)?.[1] : null
    if (!list) return 'That wasn’t saved.'
    if (x === null) return null
    if (typeof x !== 'object' || (x as Item).id !== (at as string).slice(list.length + 1)) return 'That wasn’t saved: its id is not valid.'
    if (JSON.stringify(x).length > MOST_ITEM) return 'That is too long to keep.'
    const problem = isList(list) ? problemWith[list](x) : null
    return problem && `That ${nameOfOne[list as List]} wasn’t saved: ${problem}.`
  }

  /** Takes what a device changed and tells it what it doesn't know yet. */
  sync({ since, changes }: { since?: unknown; changes?: unknown }): Omit<SyncAnswer, 'laptop'> {
    if (!Array.isArray(changes) || changes.length > 2000 || !Number.isInteger(since)) throw new No('That wasn’t saved.', 400)
    const refused: SyncAnswer['refused'] = []
    for (const [at, x, base] of changes as Change[]) {
      const why = this.against(at, x)
      if (why) { refused.push([String(at), why]); continue }
      this.take(at, x, Number(base) || 0)
    }
    const told = this.news(Number(since))
    // How each thing it sent stands now, also when somebody else's stood over it long ago.
    const [there, no] = [new Set(told.news.map(([at]) => at)), new Set(refused.map(([at]) => at))]
    for (const [at] of changes as Change[]) {
      const is = there.has(at) || no.has(at) ? null : this.one(at)
      if (is) told.news.push([at, is.x, is.rev])
    }
    return { vault: this.get('vault')!, ...told, refused }
  }
  private take(at: string, x: Item | null, base: number) {
    const is = this.one(at)
    // It is gone, and nobody ever had it here.
    if (!is && !x) return
    if (is && sameItem(is.x, x)) return
    // Somebody else changed it since this device last looked. Nothing wins over something: it was only taken away unaware.
    if (is && is.rev > base && stands(is.x, x) === 'a') {
      if (x) this.sql.run('INSERT INTO past (at, rev, x, gone) VALUES (?, ?, ?, ?)', at, base, JSON.stringify(x), this.now())
      return
    }
    this.put(at, x)
    this.single(at, x)
  }
  /** One a day: of two the better one stays. */
  private single(at: string, x: Item | null) {
    const list = listOf(at)
    if (!x || !ONE_A_DAY.has(list) || !('date' in x)) return
    for (const other of this.sql.run<{ at: string; x: string }>('SELECT at, x FROM items WHERE day = ? AND at != ?', `${list} ${x.date}`, at)) {
      if (stands(JSON.parse(other.x), x) === 'a') return this.put(at, null)
      this.put(other.at, null)
    }
  }
  private news(since: number): { rev: number; news: News[]; more: boolean } {
    const news: News[] = []
    let size = 0
    for (const row of this.sql.run<{ at: string; x: string | null; rev: number }>('SELECT at, x, rev FROM items WHERE rev > ? ORDER BY rev LIMIT 3000', since)) {
      size += (row.x?.length ?? 0) + 80
      if (news.length && size > MOST_TOLD) break
      news.push([row.at, row.x === null ? null : JSON.parse(row.x), row.rev])
    }
    const rev = news.at(-1)?.[2] ?? this.rev
    return { rev, news, more: rev < this.rev }
  }

  /** All of it in the form of the data file. What a newer app put in and this one can't read stays out. */
  saved(): Saved {
    const health = emptyLists() as Record<string, Item[]>
    for (const { at, x } of this.sql.run<{ at: string; x: string }>('SELECT at, x FROM items WHERE x IS NOT NULL ORDER BY rev')) (health[listOf(at)] ??= []).push(JSON.parse(x))
    return { app: 'personal-app', version: 1, health: health as unknown as Saved['health'] }
  }
  /** Makes everything as it is in `next`. */
  private become(next: Saved['health']) {
    const should = new Map<string, Item>(Object.entries(next).flatMap(([list, all]) => (Array.isArray(all) ? all.map((x): [string, Item] => [`${list}/${x.id}`, x]) : [])))
    // What only a newer app knows is left alone.
    for (const { at } of this.sql.run<{ at: string }>('SELECT at FROM items WHERE x IS NOT NULL')) if (!should.has(at) && isList(listOf(at))) this.put(at, null)
    for (const [at, x] of should) if (!sameItem(this.one(at)?.x ?? null, x)) this.put(at, x)
  }

  // Copies of everything, beside those on the laptop.

  backUp(kind: Backup['kind'], name = `${kind}-${new Date(this.now()).toISOString().replace(/\D/g, '').slice(0, 17)}.json`): string {
    const saved = this.saved()
    const text = JSON.stringify(saved)
    for (let n = 0; n * 500_000 < text.length; n++) this.sql.run('INSERT OR REPLACE INTO backups (name, n, text, counts, at) VALUES (?, ?, ?, ?, ?)', name, n, text.slice(n * 500_000, (n + 1) * 500_000), n ? null : JSON.stringify(countsOf(saved.health)), this.now())
    const keep = { daily: 14, 'before-restore': 5, manual: 40 }[kind]
    for (const old of this.backups().filter((b) => b.kind === kind).slice(keep)) this.sql.run('DELETE FROM backups WHERE name = ?', old.name)
    return name
  }
  backups(): Backup[] {
    return this.sql.run<{ name: string; counts: string; at: number }>('SELECT name, counts, at FROM backups WHERE n = 0 ORDER BY at DESC, name DESC')
      .map(({ name, counts, at }) => ({ name, kind: (/^(manual|daily|before-restore)-/.exec(name)?.[1] ?? 'manual') as Backup['kind'], at: this.iso(at)!, counts: JSON.parse(counts) }))
  }
  /** Once a day, and never of nothing. */
  daily() {
    const day = new Date(this.now()).toISOString().slice(0, 10)
    if (this.get('daily') === day || !this.sql.run('SELECT 1 FROM items WHERE x IS NOT NULL LIMIT 1').length) return
    this.set('daily', day)
    this.backUp('daily', `daily-${day}.json`)
    this.sql.run('DELETE FROM past WHERE gone < ?', this.now() - KEPT)
    this.sql.run('DELETE FROM jobs WHERE made < ?', this.now() - 14 * DAY)
    this.sweep()
  }
  restore(from: { name?: unknown; file?: unknown; empty?: unknown }): string {
    let next: Saved
    try {
      if (typeof from.name === 'string') {
        const parts = this.sql.run<{ text: string }>('SELECT text FROM backups WHERE name = ? ORDER BY n', from.name)
        if (!parts.length) throw new Error('That backup is no longer there.')
        next = readSaved(JSON.parse(parts.map((p) => p.text).join('')))
      } else next = readSaved(from.file)
    } catch (e) {
      throw new No(e instanceof SyntaxError ? 'That backup is damaged.' : (e as Error).message)
    }
    const undo = this.backUp('before-restore')
    this.become(Object.fromEntries(lists.map((l) => [l, next.health[l]])) as unknown as Saved['health'])
    return undo
  }
  startFresh(): string {
    const undo = this.backUp('manual')
    this.become(freshFrom(this.saved().health))
    return undo
  }

  // Pictures and files, in parts. A name always means the same bytes, so nothing is ever written over.

  missing(names: unknown): string[] {
    if (!Array.isArray(names) || names.length > 5000) throw new No('That wasn’t saved.', 400)
    return names.filter((n): n is string => typeof n === 'string' && NAME.test(n) && !this.file(n))
  }
  file(name: string): { size: number; parts: number } | null {
    return this.sql.run<{ size: number; parts: number }>('SELECT size, parts FROM files WHERE name = ? AND whole = 1', name)[0] ?? null
  }
  part(name: string, n: number): ArrayBuffer | null {
    return this.sql.run<{ bytes: ArrayBuffer }>('SELECT bytes FROM parts WHERE name = ? AND n = ?', name, n)[0]?.bytes ?? null
  }
  /** One part of a file. With the last one it is checked and whole. */
  async putPart(name: string, n: number, size: number, bytes: ArrayBuffer): Promise<{ whole: boolean }> {
    const parts = Math.ceil(size / PART)
    if (!NAME.test(name) || !(size > 0) || !Number.isInteger(n) || n < 0 || n >= parts || bytes.byteLength !== Math.min(PART, size - n * PART)) throw new No('It didn’t come through whole. Try it again.')
    if (this.file(name)) return { whole: true }
    if (size > MOST_FILE) throw new No('That file is over 100 MB, so it stays on the laptop.')
    const held = this.sql.run<{ sum: number }>('SELECT COALESCE(SUM(size), 0) AS sum FROM files WHERE name != ?', name)[0].sum
    if (held + size > MOST_ALL) throw new No('The free space online is full, so this file stays on the laptop.')
    this.sql.run('INSERT INTO files (name, size, parts, whole, at) VALUES (?, ?, ?, 0, ?) ON CONFLICT (name) DO UPDATE SET size = excluded.size, parts = excluded.parts, at = excluded.at', name, size, parts, this.now())
    this.sql.run('INSERT OR REPLACE INTO parts (name, n, bytes) VALUES (?, ?, ?)', name, n, bytes)
    if (this.sql.run<{ c: number }>('SELECT COUNT(*) AS c FROM parts WHERE name = ?', name)[0].c < parts) return { whole: false }
    const all = function* (this: Core) { for (let i = 0; i < parts; i++) yield this.part(name, i)! }.call(this)
    if (hex(await this.digest(all)).slice(0, 32) !== name.slice(0, 32)) {
      this.sql.run('DELETE FROM parts WHERE name = ?', name)
      this.sql.run('DELETE FROM files WHERE name = ?', name)
      throw new No('It didn’t come through whole. Try it again.')
    }
    this.sql.run('UPDATE files SET whole = 1 WHERE name = ?', name)
    return { whole: true }
  }
  /** What nothing names any more, neither now nor in a copy nor among what was taken away. */
  private sweep() {
    const named = new Set<string>()
    for (const from of ['SELECT x AS t FROM items WHERE x IS NOT NULL', 'SELECT x AS t FROM past WHERE x IS NOT NULL', 'SELECT text AS t FROM backups']) for (const { t } of this.sql.run<{ t: string }>(from)) for (const [name] of t.matchAll(/[0-9a-f]{32}\.[a-z0-9]{1,8}/g)) named.add(name)
    for (const { name } of this.sql.run<{ name: string }>('SELECT name FROM files WHERE at < ?', this.now() - 3 * DAY)) {
      if (named.has(name)) continue
      this.sql.run('DELETE FROM parts WHERE name = ?', name)
      this.sql.run('DELETE FROM files WHERE name = ?', name)
    }
  }

  // Who may come in.

  /** Sets the password. It is kept so that it can't be read back. */
  async password(text: unknown) {
    if (typeof text !== 'string' || text.length < 10 || text.length > 200) throw new No('Take at least 10 characters. Four words in a row are easy to remember.')
    const salt = secret(16)
    this.set('password', `${salt} ${await slow(text, salt)}`)
  }
  get hasPassword() { return this.get('password') !== null }
  async login(text: unknown, name: unknown, from: string): Promise<string> {
    this.sql.run('DELETE FROM tries WHERE at < ?', this.now() - 60 * 60_000)
    const [mine, all] = [this.sql.run('SELECT 1 FROM tries WHERE who = ? AND at > ?', from, this.now() - 15 * 60_000).length, this.sql.run('SELECT 1 FROM tries').length]
    if (mine >= 5 || all >= 50) throw new No('Too many tries. Wait a quarter of an hour, or scan the code on your laptop.', 429)
    // It counts before it is checked, so that many at once don't get more tries.
    this.sql.run('INSERT INTO tries (who, at) VALUES (?, ?)', from, this.now())
    const [salt, kept] = (this.get('password') ?? `none ${'0'.repeat(64)}`).split(' ')
    if (!same(await slow(typeof text === 'string' ? text.slice(0, 200) : '', salt), kept)) throw new No('That isn’t the password.', 401)
    this.sql.run('DELETE FROM tries WHERE who = ?', from)
    return this.admit(name)
  }
  /** A code for one device, for ten minutes. */
  async pair(): Promise<string> {
    const code = secret(16)
    this.sql.run('DELETE FROM pairs WHERE until < ?', this.now())
    this.sql.run('INSERT INTO pairs (hash, until) VALUES (?, ?)', await sha(code), this.now() + 10 * 60_000)
    return code
  }
  async join(code: unknown, name: unknown): Promise<string> {
    const hash = await sha(String(code))
    const fine = this.sql.run('SELECT 1 FROM pairs WHERE hash = ? AND until > ?', hash, this.now()).length
    this.sql.run('DELETE FROM pairs WHERE hash = ?', hash)
    if (!fine) throw new No('That code is used up. Your laptop shows a new one.', 401)
    return this.admit(name)
  }
  private async admit(name: unknown): Promise<string> {
    const key = secret(32)
    this.sql.run('INSERT INTO devices (id, name, hash, made, seen) VALUES (?, ?, ?, ?, ?)', secret(8), (typeof name === 'string' ? name.trim().slice(0, 60) : '') || 'A device', await sha(key), this.now(), this.now())
    return key
  }
  /** Whose key this is, or null. */
  async who(key: string): Promise<string | null> {
    const found = this.sql.run<{ id: string; seen: number }>('SELECT id, seen FROM devices WHERE hash = ?', await sha(key))[0]
    if (found && this.now() - found.seen > 60_000) this.sql.run('UPDATE devices SET seen = ? WHERE id = ?', this.now(), found.id)
    return found?.id ?? null
  }
  devices(me: string | null): Device[] {
    return this.sql.run<{ id: string; name: string; made: number; seen: number }>('SELECT id, name, made, seen FROM devices ORDER BY seen DESC')
      .map((d) => ({ id: d.id, name: d.name, made: this.iso(d.made)!, seen: this.iso(d.seen)!, ...(d.id === me ? { me: true } : {}) }))
  }
  out(id: string) { this.sql.run('DELETE FROM devices WHERE id = ?', id) }

  get laptop() { return this.iso(Number(this.get('laptop')) || null) }
  laptopSeen() { if (this.now() - Number(this.get('laptop') ?? 0) > 20_000) this.set('laptop', String(this.now())) }

  // What waits for the laptop, where Claude is: the numbers of meals kept while it was off.

  ask(what: unknown): string {
    const text = JSON.stringify(what)
    if (!text || text.length > 1_900_000) throw new No('That can’t be asked.', 400)
    const id = secret(8)
    this.sql.run('INSERT INTO jobs (id, ask, made) VALUES (?, ?, ?)', id, text, this.now())
    return id
  }
  jobs(): string[] { return this.sql.run<{ id: string }>('SELECT id FROM jobs ORDER BY made').map((j) => j.id) }
  job(id: string): unknown {
    const row = this.sql.run<{ ask: string }>('SELECT ask FROM jobs WHERE id = ?', id)[0]
    return row ? JSON.parse(row.ask) : null
  }
  /** It is done, or nobody needs it any more. What was asked is forgotten, photos above all. */
  drop(id: string) { this.sql.run('DELETE FROM jobs WHERE id = ?', id) }
}
