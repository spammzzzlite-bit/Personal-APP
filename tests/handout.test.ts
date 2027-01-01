import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { compare, isTaken, readHandout, ofCode, yearOf, type Change, type Data, type Handout } from '../src/college/handout'
import { makeSeven } from '../src/college/seven'
import { readFile, wordsOf } from '../server/handout'

const now = '2027-01-08T10:00:00.000Z'
const today = '2027-01-08'
const made = makeSeven('s32', [], new Date('2027-01-01T10:00:00Z'))
const of = (short: string): Data => {
  const subject = made.subjects.find((s) => s.short === short)!
  return { subject, marks: made.marks.filter((m) => m.subject === subject.id), topics: made.topics.filter((t) => t.subject === subject.id), todos: [] }
}
const part = (name: string, percent: number, more = {}) => ({ name, percent, most: null, one: null, of: null, best: null, date: null, time: null, ...more })
const sheet = (parts: object[], more = {}): Handout => readHandout({ parts, total: null, year: '2026-27', code: null, note: null, topics: [], ...more })!
const all = (d: Data, list: Change[], only = (c: Change) => !c.hand) => list.filter(only).reduce((x, c) => c.put(x), d)
const back = (d: Data, list: Change[]) => list.reduceRight((x, c) => c.back(x), d)
const sort = (d: Data) => ({ ...d, marks: [...d.marks].sort((a, b) => a.id.localeCompare(b.id)).map((m) => ({ ...m, changed: '' })), subject: { ...d.subject, groups: [...(d.subject.groups ?? [])].sort((a, b) => a.id.localeCompare(b.id)) } })

describe('what comes back from reading a handout', () => {
  it('is nothing without a split', () => { for (const x of [null, 'x', {}, { parts: [] }, { parts: [{ name: '', percent: 20 }] }, { parts: [{ name: 'Quiz', percent: 'many' }] }]) expect(readHandout(x)).toBeNull() })
  it('keeps only what fits', () => {
    const h = sheet([part('Midsem', 35, { date: '2027-02-31x', time: '25:00', most: -4 }), part('Quizzes', 20, { of: 3, best: 3 }), part('Compre', 400)], { year: 'soon', topics: [{ text: 'A', for: 'mid' }, { text: 'a', for: 'x' }, { text: '  ' }] })
    expect(h.parts).toEqual([part('Midsem', 35), part('Quizzes', 20, { of: 3 })])
    expect([h.year, h.topics]).toEqual([null, [{ text: 'A', for: 'mid' }]])
  })
  it('belongs to the school year it is given out in', () => expect([yearOf('2027-01-08'), yearOf('2027-08-08'), yearOf('2026-12-31')]).toEqual(['2026-27', '2027-28', '2026-27']))
})

describe('a handout against what stands there', () => {
  it('that says the same changes nothing', () => {
    expect(compare(of('FA'), sheet([part('Quizzes', 20, { one: 'Quiz', of: 3, best: 2, most: 20 }), part('Midsem', 35, { most: 70 }), part('Comprehensive exam', 45, { most: 90 })], { total: 200 }), today, now)).toEqual([])
    expect(compare(of('Highway'), sheet([part('Quiz', 15), part('Lab', 20), part('Mid semester exam', 25), part('Comprehensive examination', 40)]), today, now).map((c) => c.text)).toEqual([])
  })
  it('says each difference in one line, and everything can go back', () => {
    const d = of('FA')
    const list = compare(d, sheet([part('Quizzes', 30, { one: 'Quiz', of: 4, best: 3, most: 20 }), part('Midsem', 30, { most: 60, date: '2027-03-09', time: '14:00' }), part('Compre', 35, { most: 70, date: '2027-05-10' }), part('Attendance', 5)], { total: 200 }), today, now)
    expect(list.map((c) => c.text)).toEqual([
      'Quizzes: 30%, each out of 20, best 3 of 4, instead of 20%, each out of 20, best 2 of 3',
      'Midsem: 30%, out of 60, instead of 35%, out of 70',
      'Compre: 35%, out of 70, instead of 45%, out of 90',
      'New: Attendance, 5%, out of 5',
      'Midsem: Tue, Mar 9 at 2:00 PM, in your Calendar too',
      'Compre: Mon, May 10, in your Calendar too',
    ])
    expect(list.some((c) => c.hand)).toBe(false)
    const is = all(d, list)
    expect(is.marks.reduce((n, m) => n + m.weight, 0) + is.subject.groups![0].weight).toBe(100)
    expect(is.todos.map((t) => [t.text, t.date, t.time, t.mark, t.role])).toEqual([['FA midsem', '2027-03-09', '14:00', 's32-f341-mid', 'exam'], ['FA compre', '2027-05-10', null, 's32-f341-end', 'exam']])
    for (const c of list) expect([c.text, isTaken(c, is), isTaken(c, c.back(is))]).toEqual([c.text, true, false])
    expect(sort(back(is, list))).toEqual(sort(d))
  })
  it('leaves what you set yourself to your click', () => {
    const d = of('FA')
    const mine: Data = { ...d, marks: d.marks.map((m) => (m.name === 'Midsem' ? { ...m, weight: 40 } : m)) }
    const list = compare(mine, sheet([part('Quizzes', 20, { one: 'Quiz', of: 3, best: 2, most: 20 }), part('Midsem', 30, { most: 70 }), part('Compre', 50, { most: 90 })]), today, now)
    expect(list.map((c) => [c.id, c.hand])).toEqual([['s32-f341-mid', true], ['s32-f341-end', false]])
    expect(all(mine, list).marks.find((m) => m.name === 'Midsem')!.weight).toBe(40)
  })
  it('never changes what a mark you have is out of, and never takes it away', () => {
    const d = of('FA')
    const mine: Data = { ...d, marks: d.marks.map((m) => (m.name === 'Midsem' ? { ...m, got: 51 } : m)) }
    expect(compare(mine, sheet([part('Midsem', 30, { most: 60 })]), today, now).find((c) => c.id === 's32-f341-mid')!.put(mine).marks.find((m) => m.name === 'Midsem')).toMatchObject({ got: 51, most: 70, weight: 30 })
    expect(compare(mine, sheet([part('Compre', 45, { most: 90 })]), today, now).find((c) => c.id === 'no-s32-f341-mid')).toMatchObject({ hand: true })
  })
  it('a group that holds marks isn’t taken away by itself', () => {
    const d = of('FA')
    const mine: Data = { ...d, marks: [...d.marks, { id: 'q', subject: d.subject.id, group: 's32-f341-quiz', name: 'Quiz 1', got: 12, most: 20, weight: 10, created: now, changed: now }] }
    const c = compare(mine, sheet([part('Midsem', 35, { most: 70 }), part('Compre', 45, { most: 90 })]), today, now).find((x) => x.id === 'no-s32-f341-quiz')!
    expect([c.text, c.hand]).toEqual(['Quizzes, 20%, aren’t in the handout', true])
    expect(sort(c.back(c.put(mine)))).toEqual(sort(mine))
  })
  it('two groups of the same sort stay apart', () => expect(compare(of('DG'), sheet([part('Surprise quizzes', 10, { one: 'Surprise quiz', of: 3, best: 2 }), part('Quizzes', 15, { one: 'Quiz', of: 3, best: 2 }), part('Midsem', 30), part('Compre', 45)]), today, now)).toEqual([]))
  it('a day of another year is left out, and one you gave it is yours', () => {
    const d = of('CPT')
    const same = [part('Tutorials', 15, { one: 'Tutorial' }), part('Project', 20), part('Compre', 35)]
    expect(compare(d, sheet([...same, part('Midsem', 30, { date: '2025-03-09' })]), today, now).filter((c) => c.id.startsWith('day'))).toEqual([])
    const todo = { id: 't', date: '2027-03-10', time: '09:00', text: 'cpt midsem', kind: 'study', done: null, subject: d.subject.id, mark: 's32-f242-mid', created: now, changed: now } as Data['todos'][number]
    const c = compare({ ...d, todos: [todo] }, sheet([...same, part('Midsem', 30, { date: '2027-03-11' })]), today, now).find((x) => x.id.startsWith('day'))!
    expect([c.hand, c.text]).toEqual([true, 'Midsem: Thu, Mar 11 at 9:00 AM, instead of Wed, Mar 10 at 9:00 AM'])
    expect(c.back(c.put({ ...d, todos: [todo] })).todos).toEqual([todo])
  })
  it('its topics replace last year’s only while you touched none', () => {
    const d = of('PDE')
    const h = sheet([part('Class tests', 10, { one: 'Class test', of: 3, best: 2, most: 10 }), part('Surprise tests', 10, { one: 'Surprise test', of: 3, best: 2, most: 10 }), part('Midsem', 35), part('Compre', 45)], { topics: [{ text: 'Wave equation', for: 'mid' }, { text: 'Distributions', for: 'end' }] })
    const c = compare(d, h, today, now)[0]
    expect([c.text, c.hand]).toEqual(['2 topics from it, instead of last year’s 10', false])
    expect(c.put(d).topics.map((t) => [t.text, t.for])).toEqual([['Wave equation', 's32-f343-mid'], ['Distributions', 's32-f343-end']])
    expect(c.back(c.put(d)).topics).toEqual(d.topics)
    const mine: Data = { ...d, topics: d.topics.map((t, i) => (i ? t : { ...t, done: now, changed: now })) }
    const m = compare(mine, h, today, now)[0]
    expect([m.text, m.hand, m.put(mine).topics.length]).toEqual(['1 topic from it that isn’t in your list', true, 11])
  })
})

/** A Word file with one text in it, as small as one can be. */
function docx(xml: string) {
  const name = Buffer.from('word/document.xml')
  const raw = deflateRawSync(Buffer.from(xml))
  const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(8, 8); head.writeUInt32LE(raw.length, 18); head.writeUInt16LE(name.length, 26)
  const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(raw.length, 20); entry.writeUInt16LE(name.length, 28)
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + raw.length, 16)
  return Buffer.concat([head, name, raw, entry, name, end])
}

it('a handout goes to the subject whose course number it has', () => {
  const [fa, soil] = [of('FA').subject, of('Soil').subject]
  for (const [code, whose] of [['CE F243', soil], ['cef243', soil], ['BITS F999', fa], [null, fa], ['MATH F341', fa]] as const) expect([code, ofCode(code, fa, made.subjects).short]).toEqual([code, whose.short])
  expect(ofCode('CE F243', fa, made.subjects.map((s) => ({ ...s, semester: s.code === 'CE F243' ? 'old' : s.semester })))).toBe(fa)
})

describe('reading the file', () => {
  let folder = ''
  const kept = process.env.PERSONAL_APP_CLAUDE
  const answer = { parts: [part('Midsem', 30)], total: null, year: '2026-27', code: null, note: null, topics: [] }
  beforeAll(async () => {
    folder = await fs.mkdtemp(path.join(os.tmpdir(), 'handout-'))
    // Answers like Claude Code, and writes down how it was called.
    await fs.writeFile(path.join(folder, 'fake.cjs'), `let t='';process.stdin.on('data',d=>t+=d).on('end',()=>{require('fs').writeFileSync(${JSON.stringify(path.join(folder, 'seen.json'))},JSON.stringify({args:process.argv.slice(2),keys:Object.keys(process.env).filter(k=>/ANTHROPIC/.test(k)),said:JSON.parse(t)}));const say=x=>console.log(JSON.stringify(x));say({type:'system',subtype:'init',apiKeySource:'none'});if(t.includes('SIGNEDOUT'))return say({type:'result',is_error:true,result:'Not logged in · Please run /login'});say({type:'result',is_error:false,structured_output:t.includes('NOTHING')?{parts:[]}:${JSON.stringify(answer)}})})`)
    await fs.writeFile(path.join(folder, 'a.docx'), docx('<w:document><w:p><w:r><w:t>Mid &amp; end</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:t>Midsem</w:t></w:p></w:tc><w:tc><w:p><w:t>30%</w:t></w:p></w:tc></w:tr></w:tbl></w:document>'))
    await fs.writeFile(path.join(folder, 'a.pdf'), '%PDF-1.4 nothing in it')
    await fs.writeFile(path.join(folder, 'out.txt'), 'SIGNEDOUT')
    await fs.writeFile(path.join(folder, 'none.txt'), 'NOTHING')
    await fs.writeFile(path.join(folder, 'a.pptx'), 'x')
    process.env.PERSONAL_APP_CLAUDE = path.join(folder, 'fake.cjs')
  })
  afterAll(async () => { if (kept === undefined) delete process.env.PERSONAL_APP_CLAUDE; else process.env.PERSONAL_APP_CLAUDE = kept; await fs.rm(folder, { recursive: true }) })
  const read = (name: string) => new Promise<Handout | string>((done) => void readFile(path.join(folder, name), { name: 'Functional Analysis', code: 'MATH F341', parts: ['Quizzes', 'Midsem'] }, done, (_, words) => done(words)))

  it('finds the words of a Word file', () => {
    expect(wordsOf(docx('<w:p><w:t>a &lt; b</w:t></w:p><w:p><w:t>c</w:t></w:p>'))).toBe('a < b\nc')
    expect(wordsOf(Buffer.from('no zip'))).toBeNull()
  })
  it('hands over a PDF as it is, without tools and without a key', async () => {
    process.env.ANTHROPIC_API_KEY = 'x'
    expect(await read('a.pdf')).toMatchObject({ parts: [{ name: 'Midsem', percent: 30 }] })
    delete process.env.ANTHROPIC_API_KEY
    const seen = JSON.parse(await fs.readFile(path.join(folder, 'seen.json'), 'utf8'))
    expect(seen.keys).toEqual([])
    expect(seen.args[seen.args.indexOf('--tools') + 1]).toBe('')
    expect(seen.args).toContain('--strict-mcp-config')
    expect(seen.said.message.content[0]).toMatchObject({ type: 'document', source: { media_type: 'application/pdf' } })
    expect(seen.args.join(' ')).not.toContain('Functional Analysis')
  })
  it('hands over the words of a Word file', async () => {
    expect(await read('a.docx')).toMatchObject({ parts: [{ name: 'Midsem' }] })
    expect(JSON.parse(await fs.readFile(path.join(folder, 'seen.json'), 'utf8')).said.message.content[0].text).toContain('Mid & end')
  })
  it('says in plain words what went wrong', async () => {
    expect(await read('out.txt')).toMatch(/signed/i)
    expect(await read('none.txt')).toBe('No split of marks was found in that. You can type it in Edit.')
    expect(await read('a.pptx')).toMatch(/Only a PDF or a \.docx/)
  })
})
