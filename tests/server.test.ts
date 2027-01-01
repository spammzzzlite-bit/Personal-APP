/** Saving, in a folder of its own: never the real one. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { seed } from './seed'

const folder = mkdtempSync(path.join(os.tmpdir(), 'personal-app-'))
const file = path.join(folder, 'data.json')
let files: typeof import('../server/files')
beforeAll(async () => {
  process.env.PERSONAL_APP_DATA = folder
  files = await import('../server/files')
})
afterAll(() => rmSync(folder, { recursive: true, force: true }))

const water = (id: string, ml: number) => ({ id, date: '2026-12-17', ml, created: 'x', changed: 'x' })

it('starts empty, adds, changes and takes away', async () => {
  expect((await files.read()).saved.health.water).toEqual([])
  await files.put('water', 'a', water('a', 500))
  await files.put('water', 'a', water('a', 750))
  expect(JSON.parse(readFileSync(file, 'utf8')).health.water).toEqual([water('a', 750)])
  await files.remove('water', 'a')
  expect((await files.read()).saved.health.water).toEqual([])
})
it('refuses what is not valid, and changes nothing', async () => {
  await files.put('water', 'b', water('b', 250))
  const before = readFileSync(file, 'utf8')
  await expect(files.put('water', 'c', water('c', -5))).rejects.toThrow('wasn’t saved')
  await expect(files.put('water', 'c', water('d', 5))).rejects.toThrow('id is not valid')
  expect(readFileSync(file, 'utf8')).toBe(before)
})
it('backs up, restores, and undoes the restore', async () => {
  writeFileSync(file, JSON.stringify(seed('2026-12-17')))
  const { slips } = (await files.read()).saved.health
  expect(slips.length).toBeGreaterThan(9)
  const { name } = await files.backUp()
  expect((await files.read()).backups.find((b) => b.name === name)!.counts.slips).toBe(slips.length)
  await files.restore({ empty: true })
  expect((await files.read()).saved.health.meals).toEqual([])
  const { undo } = await files.restore({ name })
  expect((await files.read()).saved.health.meals.length).toBeGreaterThan(100)
  expect((await files.read()).saved.health.slips).toEqual(slips)
  await files.restore({ name: undo! })
  expect((await files.read()).saved.health.meals).toEqual([])
  await expect(files.restore({ name: '../data.json' })).rejects.toThrow('no longer there')
})
it('never writes over a file it can’t read', async () => {
  writeFileSync(file, '{ damaged')
  expect((await files.read()).problem).toBe('Your data file is damaged.')
  await expect(files.put('water', 'a', water('a', 1))).rejects.toThrow()
  expect(readFileSync(file, 'utf8')).toBe('{ damaged')
})
it('two changes at once both arrive', async () => {
  rmSync(file)
  await Promise.all(Array.from({ length: 12 }, (_, i) => files.put('water', `w${i}`, water(`w${i}`, i))))
  expect((await files.read()).saved.health.water.length).toBe(12)
})

it('starts fresh: a copy first, then only what was asked to stay', async () => {
  const { codes, makeSeven, semesterFor } = await import('../src/college/seven')
  const all = seed('2026-12-17')
  const { id, fresh, ended } = semesterFor(all.health.semesters, 'x')
  const made = makeSeven(id, all.health.subjects, new Date('2026-12-17T10:00:00'))
  Object.assign(all.health, { subjects: [...all.health.subjects, ...made.subjects], marks: [...all.health.marks, ...made.marks.map((m, i) => (i ? m : { ...m, got: 20, avg: 15, date: '2027-02-02' }))], topics: [...all.health.topics, ...made.topics.map((t, i) => (i ? t : { ...t, done: '2026-12-16' }))], materials: made.materials, semesters: [...all.health.semesters.map((x) => (x.id === ended?.was.id ? ended.is : x)), ...(fresh ? [fresh] : [])] })
  writeFileSync(file, JSON.stringify(all))
  const was = (await files.read()).saved.health
  const { undo } = await files.startFresh()
  expect(undo).toMatch(/^manual-/)
  const now = (await files.read()).saved.health
  for (const list of ['workouts', 'meals', 'usuals', 'routines', 'bills', 'spends', 'targets', 'settings', 'classes', 'breaks', 'days', 'wall', 'terms'] as const) expect(now[list], list).toEqual([])
  expect(now.leads).toEqual(was.leads)
  expect(now.slips).toEqual(was.slips)
  expect(now.todos.length).toBeLessThanOrEqual(was.leads.length)
  expect(now.subjects.map((s) => s.code).sort()).toEqual([...codes].sort())
  expect(now.semesters).toHaveLength(1)
  expect(now.marks.length).toBe(made.marks.length)
  expect(now.marks.every((m) => m.got === null && !('avg' in m) && !('date' in m))).toBe(true)
  expect(now.topics.every((t) => t.done === null)).toBe(true)
  await files.restore({ name: undo })
  expect((await files.read()).saved.health).toEqual(was)
})
it('keeps a file you study from, opens it, and carries it in a copy', async () => {
  const { Readable } = await import('node:stream')
  const { file: name } = await files.addFile(Readable.from([Buffer.from('%PDF-'), Buffer.from('tutorial')]), 'Tut sheet 4.PDF')
  expect(name).toMatch(/^[0-9a-f]{32}\.pdf$/)
  expect(await files.openFile(name)).toMatchObject({ size: 13, type: 'application/pdf' })
  expect((await files.openFile((await files.addFile(Readable.from([Buffer.from('<script>')]), 'x.html')).file))!.type).toBeNull()
  expect(await files.openFile('../data.json')).toBeNull()
  await expect(files.addFile(Readable.from([]), 'x.pdf')).rejects.toThrow('empty')
  await files.put('materials', 'm', { id: 'm', subject: 's32-f343', name: 'Tut sheet 4', file: name, created: 'x', changed: 'x' })
  const copy = JSON.parse((await files.download()).text)
  expect(Buffer.from(copy.files[name], 'base64').toString()).toBe('%PDF-tutorial')
  rmSync(path.join(folder, 'files'), { recursive: true })
  await files.restore({ file: copy })
  expect((await files.openFile(name))!.size).toBe(13)
})
it('saves many at once, or none of them', async () => {
  await files.putMany([['water/m1', water('m1', 100)], ['water/m2', water('m2', 200)], ['water/m1', null]])
  expect((await files.read()).saved.health.water.map((w) => w.id)).toContain('m2')
  expect((await files.read()).saved.health.water.map((w) => w.id)).not.toContain('m1')
  const before = readFileSync(file, 'utf8')
  await expect(files.putMany([['water/m3', water('m3', 100)], ['water/m4', water('m4', -1)]])).rejects.toThrow('wasn’t saved')
  await expect(files.putMany([['nothing/m3', water('m3', 100)]])).rejects.toThrow('wasn’t saved')
  expect(readFileSync(file, 'utf8')).toBe(before)
})
