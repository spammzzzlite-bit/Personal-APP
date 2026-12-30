/** The second place for the copies, on folders of its own: never the real ones. */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { SecondPlace } from '../server/second'

const root = mkdtempSync(path.join(os.tmpdir(), 'personal-app-'))
const [home, stick] = [path.join(root, 'home'), path.join(root, 'stick')]
let files: typeof import('../server/files')
beforeAll(async () => {
  mkdirSync(home)
  mkdirSync(stick)
  process.env.PERSONAL_APP_DATA = home
  files = await import('../server/files')
})
afterAll(() => rmSync(root, { recursive: true, force: true }))
const put = (ml: number) => files.put('water', 'a', { id: 'a', date: '2026-12-17', ml, created: 'x', changed: 'x' } as never)

it('takes only a folder that is there, on this laptop, and not the app’s own', async () => {
  writeFileSync(path.join(root, 'file'), '')
  symlinkSync(home, path.join(root, 'link'))
  for (const [at, why] of [['copies', 'whole way'], ['\\\\server\\share', 'network'], ['//server/share', 'network'], ['https://drive.example.com/x', 'network'], [path.join(root, 'none'), 'no such folder'], [path.join(root, 'file'), 'a file'], [home, 'already'], [path.join(home, 'backups', '..'), 'already'], [path.join(root, 'link'), 'already'], [process.cwd(), 'app’s own'], ['', 'whole way'], [7, 'whole way']] as const) await expect(files.chooseSecond(at)).rejects.toThrow(why)
  expect(existsSync(path.join(root, 'none'))).toBe(false)
  expect((await files.read()).second).toBeNull()
})
it('gets a whole copy at once, one a day, and each made by hand', async () => {
  writeFileSync(path.join(stick, 'mine.json'), 'his own')
  await put(500)
  const { second } = await files.chooseSecond(`"${stick}"`)
  expect(second).toMatchObject({ at: stick, trouble: null, last: expect.any(String) })
  await put(750)
  await files.backUp()
  const there = readdirSync(stick).sort()
  expect(there.map((n) => n.replace(/-\d[\d-]+/, '#'))).toEqual(['mine.json', 'personal-app-daily#.json', 'personal-app-manual#.json'])
  expect(JSON.parse(readFileSync(path.join(stick, there[2]), 'utf8')).health.water[0].ml).toBe(750)
  // It is what "Restore from a file" reads.
  await expect(files.restore({ file: JSON.parse(readFileSync(path.join(stick, there[1]), 'utf8')) })).resolves.toMatchObject({ problem: null })
})
it('says calmly that the stick isn’t in, saves at home, and makes no folder', async () => {
  renameSync(stick, `${stick}-out`)
  const got = await files.backUp()
  expect(got.second!.trouble).toContain('isn’t there right now')
  expect(got.backups.filter((b) => b.kind === 'manual')).toHaveLength(2)
  expect(existsSync(stick)).toBe(false)
  renameSync(`${stick}-out`, stick)
  expect((await files.backUp()).second!.trouble).toBeNull()
})
it('stops, and leaves what is there', async () => {
  const before = readdirSync(stick).length
  expect((await files.chooseSecond(null)).second).toBeNull()
  await files.backUp()
  expect(readdirSync(stick)).toHaveLength(before)
})
it('keeps as many as at home, and only ever takes its own away', async () => {
  const [own, at] = [path.join(root, 'own'), path.join(root, 'other')]
  mkdirSync(own)
  mkdirSync(at)
  // It looks like one of the app's, and isn't on its list.
  for (const n of ['personal-app-daily-2020-01-01.json', 'letter.docx']) writeFileSync(path.join(at, n), 'his')
  let today = ''
  const place = new SecondPlace(own, 3, () => today)
  expect(await place.choose(at)).toBeNull()
  for (let i = 1; i <= 6; i++) {
    today = `2026-12-0${i}`
    ;(place as unknown as { tried: number }).tried = 0
    await place.write('daily', today, async () => today)
    await place.write('daily', today, async () => 'twice')
  }
  await place.write('manual', '2026-12-06-1', async () => 'm')
  expect(readdirSync(at).sort()).toEqual(['letter.docx', 'personal-app-daily-2020-01-01.json', 'personal-app-daily-2026-12-04.json', 'personal-app-daily-2026-12-05.json', 'personal-app-daily-2026-12-06.json', 'personal-app-manual-2026-12-06-1.json'])
  expect(readFileSync(path.join(at, 'personal-app-daily-2026-12-06.json'), 'utf8')).toBe('2026-12-06')
})
