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
