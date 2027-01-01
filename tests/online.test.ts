/** The online copy: what two devices that were apart end up with, and who may come in. */
import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { stretch, tooWeak, type Change } from '../src/data/sync'
import { core } from './online'
import { seed } from './seed'

const water = (id: string, ml: number, changed = '2026-12-17T10:00:00Z', date = '2026-12-17') => ({ id, date, ml, created: 'x', changed })
const steps = (id: string, count: number, from?: 'phone', changed = '2026-12-17T10:00:00Z') => ({ id, date: '2026-12-17', count, created: 'x', changed, ...(from ? { from } : {}) })
const put = (at: string, x: object | null, base = 0) => [at, x, base] as unknown as Change

it('tells a device only what it doesn’t know', () => {
  const c = core()
  const first = c.sync({ since: 0, changes: [put('water/a', water('a', 500)), put('water/b', water('b', 250, 'x', '2026-12-16'))] })
  expect(first.news).toHaveLength(2)
  expect(c.sync({ since: first.rev, changes: [] }).news).toEqual([])
  const second = c.sync({ since: first.rev, changes: [put('water/b', null, 2)] })
  expect(second.news).toEqual([['water/b', null, 3]])
  expect(c.saved().health.water).toEqual([water('a', 500)])
})
it('the same thing again is no change', () => {
  const c = core()
  c.sync({ since: 0, changes: [put('water/a', water('a', 500))] })
  expect(c.sync({ since: 0, changes: [put('water/a', water('a', 500))] }).rev).toBe(1)
})
it('of two versions made apart the later one stays, and the other is kept aside', () => {
  const c = core()
  c.sync({ since: 0, changes: [put('water/a', water('a', 500))] })
  c.sync({ since: 1, changes: [put('water/a', water('a', 750, '2026-12-17T12:00:00Z'), 1)] })
  // This one was written earlier, by a phone without a net.
  const late = c.sync({ since: 1, changes: [put('water/a', water('a', 600, '2026-12-17T11:00:00Z'), 1)] })
  expect(late.news).toEqual([['water/a', water('a', 750, '2026-12-17T12:00:00Z'), 2]])
})
it('what was changed elsewhere isn’t taken away by a device that didn’t know', () => {
  const c = core()
  c.sync({ since: 0, changes: [put('water/a', water('a', 500))] })
  c.sync({ since: 1, changes: [put('water/a', water('a', 750, '2026-12-17T12:00:00Z'), 1)] })
  c.sync({ since: 1, changes: [put('water/a', null, 1)] })
  expect(c.saved().health.water[0].ml).toBe(750)
  // And what was taken away elsewhere comes back when it was changed meanwhile.
  c.sync({ since: 2, changes: [put('water/a', null, 2)] })
  expect(c.saved().health.water).toEqual([])
  c.sync({ since: 2, changes: [put('water/a', water('a', 900, '2026-12-17T13:00:00Z'), 2)] })
  expect(c.saved().health.water[0].ml).toBe(900)
})
it('keeps one number a day, and a typed one before a counted one', () => {
  const c = core()
  c.sync({ since: 0, changes: [put('steps/a', steps('a', 9000, 'phone', '2026-12-17T20:00:00Z'))] })
  c.sync({ since: 0, changes: [put('steps/b', steps('b', 8200))] })
  expect(c.saved().health.steps.map((s) => s.count)).toEqual([8200])
  c.sync({ since: 9, changes: [put('steps/c', steps('c', 9900, 'phone', '2026-12-17T23:00:00Z'))] })
  expect(c.saved().health.steps.map((s) => s.count)).toEqual([8200])
})
it('refuses what is not valid, and keeps the rest and what a newer app knows', () => {
  const c = core()
  const got = c.sync({ since: 0, changes: [put('water/a', water('a', -5)), put('water/b', water('x', 5)), put('../etc', {}), put('tides/a', { id: 'a', high: 3 }), put('water/c', water('c', 5))] })
  expect(got.refused.map(([at]) => at)).toEqual(['water/a', 'water/b', '../etc'])
  expect(got.news.map(([at]) => at)).toEqual(['tides/a', 'water/c'])
})
it('a whole life goes up in parts and comes down the same', () => {
  const c = core()
  const { health } = seed('2026-12-17')
  const all = Object.entries(health).flatMap(([list, items]) => (items as { id: string }[]).map((x) => put(`${list}/${x.id}`, x)))
  for (let i = 0; i < all.length; i += 1000) expect(c.sync({ since: 0, changes: all.slice(i, i + 1000) }).refused).toEqual([])
  const seen = new Map<string, unknown>()
  let since = 0
  for (let more = true, turns = 0; more; turns++) {
    const got = c.sync({ since, changes: [] })
    got.news.forEach(([at, x]) => seen.set(at, x))
    ;[since, more] = [got.rev, got.more]
    expect(turns).toBeLessThan(50)
  }
  expect(seen.size).toBe(all.length)
  for (const [at, x] of all) expect(seen.get(at)).toEqual(x)
})
it('backs up, starts fresh, and takes it back', () => {
  const c = core()
  const { health } = seed('2026-12-17')
  for (const [list, items] of Object.entries(health)) c.sync({ since: 0, changes: (items as { id: string }[]).slice(0, 2000).map((x) => put(`${list}/${x.id}`, x)) })
  const was = c.saved().health
  const undo = c.startFresh()
  expect(c.saved().health.meals).toEqual([])
  expect(c.saved().health.slips.length).toBe(was.slips.length)
  c.restore({ name: undo })
  const ids = (x: { id: string }[]) => x.map((y) => y.id).sort()
  for (const list of Object.keys(was) as (keyof typeof was)[]) expect(ids(c.saved().health[list])).toEqual(ids(was[list]))
  expect(c.backups().map((b) => b.kind).sort()).toEqual(['before-restore', 'manual'])
  expect(() => c.restore({ name: 'nope' })).toThrow('no longer there')
  expect(() => c.restore({ file: { app: 'else' } })).toThrow('not a Personal App backup')
})
it('keeps a file in parts, only when it is whole, and clears it once nothing names it', async () => {
  let now = Date.parse('2026-12-17T10:00:00Z')
  const c = core(() => now)
  const bytes = new Uint8Array(2_300_000).map((_, i) => i * 7)
  const name = `${createHash('sha256').update(bytes).digest('hex').slice(0, 32)}.pdf`
  const part = (n: number, of = bytes) => of.slice(n * 1_000_000, (n + 1) * 1_000_000).buffer
  const print = (b: ArrayBuffer) => createHash('sha256').update(new Uint8Array(b)).digest('hex')
  expect(c.missing([name, 'x'])).toEqual([name])
  expect(await c.putPart(name, 2, bytes.length, part(2), print(part(2)))).toEqual({ whole: false })
  await c.putPart(name, 0, bytes.length, part(0), print(part(0)))
  expect(c.file(name)).toBeNull()
  await expect(c.putPart(name, 1, bytes.length, part(1).slice(5), print(part(1).slice(5)))).rejects.toThrow('whole')
  expect(await c.putPart(name, 1, bytes.length, part(1), print(part(1)))).toEqual({ whole: true })
  expect(new Uint8Array(c.part(name, 1)!)).toEqual(bytes.slice(1_000_000, 2_000_000))
  const wrong = `${'0'.repeat(32)}.pdf`
  await expect(c.putPart(wrong, 0, 3, new Uint8Array([1, 2, 3]).buffer, '0'.repeat(64))).rejects.toThrow('whole')
  expect(c.missing([wrong, name])).toEqual([wrong])
  c.sync({ since: 0, changes: [put('water/a', water('a', 1))] })
  now += 5 * 86_400_000
  c.daily()
  expect(c.missing([name])).toEqual([name])
})
it('lets in who knows the password, and nobody after five tries', async () => {
  let now = Date.parse('2026-12-17T10:00:00Z')
  const c = core(() => now)
  await expect(c.login('', 'x', '1.1.1.1')).rejects.toThrow('isn’t the password')
  await expect(c.password('short')).rejects.toThrow('wasn’t saved')
  const mine = await stretch('four words in a row', 'a.workers.dev')
  expect(mine).not.toBe(await stretch('four words in a row', 'b.workers.dev'))
  expect([tooWeak('nine char'), tooWeak('four words in a row')]).toEqual([expect.stringContaining('at least 10'), null])
  await c.password(mine)
  const key = await c.login(mine, 'Phone', '1.1.1.1')
  const me = await c.who(key)
  expect(c.devices(me)).toMatchObject([{ name: 'Phone', me: true }])
  for (let i = 0; i < 5; i++) await expect(c.login('guess', 'x', '2.2.2.2')).rejects.toThrow('isn’t the password')
  await expect(c.login(mine, 'x', '2.2.2.2')).rejects.toThrow('Too many tries')
  now += 16 * 60_000
  await c.login(mine, 'x', '2.2.2.2')
  c.out(me!)
  expect(await c.who(key)).toBeNull()
  expect(await c.who('')).toBeNull()
})
it('a code from the laptop lets one device in, once and for ten minutes', async () => {
  let now = 1e12
  const c = core(() => now)
  const code = await c.pair()
  expect(await c.who(await c.join(code, 'Phone'))).toBeTruthy()
  await expect(c.join(code, 'Phone')).rejects.toThrow('used up')
  const late = await c.pair()
  now += 11 * 60_000
  await expect(c.join(late, 'Phone')).rejects.toThrow('used up')
})
