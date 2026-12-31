/** What small things are called: a class name belongs to one area, an address to the link, and a first step to its block. */
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { blockName } from '../src/calendar/days'
import { subjectIn, readLine } from '../src/college/read'
import { problemWith, type Todo } from '../src/data/format'
import { toLater } from '../src/later/day'
import { blank, readMoney } from '../src/money/read'
import { readTodo } from '../src/todos/words'

const today = '2026-12-17'
/** What small.css says about each area stands under the area's name. */
const SECTIONS: [RegExp, string][] = [[/^The gym|What is being written stands where/, 'health'], [/^Food|numbers of a food/, 'food'], [/^Daily|^The line comes down|^What is usual/, 'daily'], [/^The Wall/, 'wall'], [/^The Calendar|^The day as a strip|^A week|^The timetable|^Three beside/, 'calendar'], [/^The frame|^Backups|^A page that|^Low windows|^Very narrow|^College has|^Home lies/, 'small']]
function namesIn(file: string, text: string): { name: string; area: string }[] {
  const out: { name: string; area: string }[] = []
  let area = file.split('/').at(-2) === 'small' ? file.match(/(\w+)-small/)?.[1] ?? 'small' : file.split('/').at(-2)!
  let [depth, words] = [0, '']
  for (const bit of text.split(/(\/\*[\s\S]*?\*\/|[{};])/)) {
    if (bit.startsWith('/*')) { if (file.endsWith('/small.css') && !depth) area = SECTIONS.find(([is]) => is.test(bit.slice(2).trim()))?.[1] ?? area }
    else if (bit === '{') { if (!depth++ && /^\.[\w-]+$/.test(words.trim())) out.push({ name: words.trim(), area }); words = '' }
    else if (bit === '}') { depth--; words = '' }
    else if (bit === ';') words = ''
    else words += bit
  }
  return out
}
it('no plain class name is defined by two areas', () => {
  // On purpose: what all pages share, and one page says a little more about. Anything else needs a name of its own.
  const MEANT = ['.write', '.of-outreach', '.places', '.hot']
  const files = readdirSync('src', { recursive: true }).map(String).filter((f) => f.endsWith('.css')).map((f) => `src/${f}`)
  const by = new Map<string, Set<string>>()
  for (const { name, area } of files.flatMap((f) => namesIn(f, readFileSync(f, 'utf8')))) by.set(name, (by.get(name) ?? new Set()).add(area))
  expect([...by].filter(([, areas]) => areas.size > 1).map(([name, areas]) => `${name}: ${[...areas].join(', ')}`).filter((x) => !MEANT.includes(x.split(':')[0]))).toEqual([])
  expect(namesIn('src/small/small.css', '/* Food */.s-a {x}/* The Calendar */.s-a {y}')).toEqual([{ name: '.s-a', area: 'food' }, { name: '.s-a', area: 'calendar' }])
})

const todo = (more: Partial<Todo>): Todo => ({ id: 't', date: today, time: null, text: 'Finish the club deck', kind: 'plain', done: null, created: `${today}T01:00:00.000Z`, changed: `${today}T01:00:00.000Z`, ...more })
describe('an address in a to-do', () => {
  it.each<[string, object]>([
    ['watch https://youtu.be/ab12cd3?t=90 friday 5pm', { text: 'Watch', link: 'https://youtu.be/ab12cd3?t=90', date: '2026-12-18', time: '17:00' }],
    ['read (https://a.example/x_(y)) tomorrow', { text: 'Read', link: 'https://a.example/x_(y)', date: '2026-12-18' }],
    ['study physics 2h', { text: 'Study physics', minutes: 120 }],
    ['pay 12.50 rs javascript:alert(1).x', {}],
  ])('%s', (t, is) => { const r = readTodo(t, today, 840)!; expect(r).toMatchObject(is); if (!('link' in is)) expect(r.link).toBeUndefined() })
  it.each<[string, object]>([
    ['AI PM doc https://docs.google.com/document/d/abc/edit', { name: 'AI PM doc', link: 'https://docs.google.com/document/d/abc/edit' }],
    ['https://youtu.be/ab12cd3', { link: 'https://youtu.be/ab12cd3' }],
    ['Buy milk', { name: 'Buy milk' }],
  ])('goes to Later with it: %s', (text, is) => {
    const [, made] = toLater(todo({ text }), [], { date: today, time: '14:05', at: `${today}T08:35:00.000Z` })
    expect(made.is).toMatchObject(is)
    expect(problemWith.slips(made.is as never)).toBeNull()
  })
})
it('a first step stands in the day by its own name', () => {
  const steps = [{ text: 'Collect the numbers', done: false }, { text: 'Draw the charts', done: false }]
  expect(blockName(todo({ steps, time: '15:30', minutes: 15 }))).toBe('Collect the numbers, of Finish the club deck')
  expect([todo({ steps, time: '15:30', minutes: 60 }), todo({ time: '15:30', minutes: 15 }), todo({ steps, time: '15:30', minutes: 15, done: { date: today, time: '16:00' } })].map(blockName)).toEqual(Array(3).fill('Finish the club deck'))
})
describe('the limit', () => {
  const read = (t: string) => readMoney(t, { ...blank(today), limit: 400000 }).map((p) => (p.is === 'puzzle' ? p.why : `${p.is} ${p.is === 'limit' ? p.amount / 100 : ''}`.trim()))
  it.each<[string, string[]]>([['limit 5000', ['limit 5000']], ['my limit is ₹5,000 a month', ['limit 5000']], ['set limit to 5k', ['limit 5000']], ['monthly budget 6000', ['limit 6000']], ['limit -500', ['A limit is more than nothing. Like limit 5000.']], ['limit 0', ['A limit is more than nothing. Like limit 5000.']], ['chai 20', ['spend']], ['speed limit fine 500', ['spend']], ['budget airlines 5000', ['spend']]])('%s', (t, is) => expect(read(t)).toEqual(is))
})
describe('a subject', () => {
  const course = (key: string, name: string) => ({ key, name, marks: [], cuts: [90, 80], credits: null }) as never
  const of = { courses: [course('data structures', 'Data Structures'), course('physics', 'Physics')], open: null, scale: [{ name: 'A', points: 10, from: 90 }, { name: 'B', points: 8, from: 0 }], terms: [], ifs: {}, today } as never
  it.each([['endsem 60/80 ds 40%', 'Data Structures'], ['endsem 60/80 ds', 'Data Structures'], ['quiz 1 8/10 in physics', 'Physics']])('at the end: %s', (t, name) => expect(readLine(t, of)!.read).toMatchObject({ course: { name } }))
  it.each<[string, object]>([['Chemistry 3 credits', { name: 'Chemistry', credits: 3 }], ['Chemistry, credits 4', { name: 'Chemistry', credits: 4 }], ['Maths 3', { name: 'Maths 3', credits: null }]])('in the box: %s', (t, is) => expect(subjectIn(t)).toEqual(is))
})
