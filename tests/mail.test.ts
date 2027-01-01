import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { askOf, isDue, mailLink, planMails, readBoxes, sinceOf, standOf, type Said } from '../src/college/mail'
import { makeSeven } from '../src/college/seven'
import { emptyLists, problemWith, type Lead, type Lesson, type Mail, type Mark, type Todo } from '../src/data/format'
import { argsFor, readMailAsk, searchesOf, syncMail } from '../server/mail'

const now = '2027-02-10T10:00:00.000Z'
const today = '2027-02-10'
const made = makeSeven('s32', [], new Date('2027-01-01T10:00:00Z'))
const at = { created: '2027-01-10T10:00:00.000Z', changed: '2027-01-10T10:00:00.000Z' }
const lead: Lead = { id: 'kite', name: 'Kite Labs', person: 'Ana Rao', kind: 'internship', stage: 'written', next: { date: '2027-02-12', what: 'Follow up' }, touches: [{ date: '2027-02-08', way: 'sent' }], ...at }
const pde: Lesson = { id: 'c1', semester: 's32', name: 'Partial Differential Equations', days: [1, 3, 5], start: '09:00', minutes: 50, from: null, until: null, off: [], ...at }
const kept = { ...emptyLists(), ...made, leads: [lead], classes: [pde] }
const said = (x: Partial<Said>) => ({ mail: '18f0a1b2c3d4e5f6', sent: '2027-02-09', from: 'Course site', kind: 'test', course: null, who: null, name: null, date: null, time: null, minutes: null, place: null, got: null, most: null, avg: null, text: 'Something about it.', ...x })
const plan = (items: object[], more: object = {}) => planMails(readBoxes([{ account: 'me@uni.ac.in', items }], today), { ...kept, ...more }, today, now)
const texts = (items: object[], more: object = {}) => { const { mails, use } = plan(items, more); return mails.map((m) => [m.text, use.includes(m)]) }

describe('what a mail says', () => {
  it('only counts in its one form', () => {
    for (const x of [null, 'x', {}, [{ items: 'x' }], [{ items: [null, {}, said({ mail: '<b>' }), said({ kind: 'send' as 'test' }), said({ sent: 'soon' }), said({ sent: '2027-03-01' }), said({ text: '' })] }]]) expect(readBoxes(x, today).flatMap((b) => b.items)).toEqual([])
  })
  it('is never a code, a sign-in or the bank', () => {
    for (const text of ['Your OTP is 123456', 'New sign-in on Windows', 'Rs 500 debited from your account', 'Reset your password by Friday', 'Your verification code']) expect([text, readBoxes([{ account: '', items: [said({ text })] }], today)[0].items]).toEqual([text, []])
  })
  it('puts a wrong year right, and leaves out a day that can’t be', () => {
    const day = (date: string, sent = '2027-02-09') => readBoxes([{ items: [said({ date, sent })] }], today)[0].items[0].date
    expect([day('2026-02-15'), day('2027-02-15'), day('2026-01-05', '2026-12-28'), day('2027-02-30'), day('2027-12-25'), day('2027-02-01')]).toEqual(['2027-02-15', '2027-02-15', '2027-01-05', null, null, null])
  })
  it('links to the mail in its own mailbox', () => expect(mailLink({ mail: '18f0', account: 'me@uni.ac.in' })).toBe('https://mail.google.com/mail/?authuser=me%40uni.ac.in#all/18f0'))
})

describe('what it changes', () => {
  it('a test gets its day in the Calendar', () => {
    const { mails, use } = plan([said({ course: 'MATH F341', name: 'Quiz 1', date: '2027-02-15', time: '18:00', minutes: 50, place: '6101' })])
    expect(mails.map((m) => m.text)).toEqual(['FA: Quiz 1, Mon, Feb 15 at 6:00 PM, 6101'])
    expect(use).toEqual(mails)
    expect(mails[0].steps).toMatchObject([{ list: 'todos', was: null, is: { date: '2027-02-15', time: '18:00', minutes: 50, text: 'FA quiz 1, 6101', role: 'exam', mark: 's32-f341-quiz', subject: 's32-f341' } }])
    expect(problemWith.mails(JSON.parse(JSON.stringify(mails[0])))).toBeNull()
  })
  it('moves the one that came from a mail, and asks before it moves yours', () => {
    const first = plan([said({ course: 'MATH F341', name: 'Quiz 1', date: '2027-02-15', time: '18:00' })])
    const todo = first.mails[0].steps![0].is as Todo
    const later = said({ mail: '18f0a1b2c3d4e5aa', course: 'mathf341', name: 'Quiz 1', date: '2027-02-17' })
    expect(texts([later], { todos: [todo], mails: first.mails })).toEqual([['FA: Quiz 1, Wed, Feb 17 at 6:00 PM, instead of Mon, Feb 15 at 6:00 PM', true]])
    const mine = { ...todo, id: 'own', date: '2027-02-16', changed: now }
    expect(texts([later], { todos: [mine] })).toEqual([['FA: Quiz 1, Wed, Feb 17 at 6:00 PM, instead of Tue, Feb 16 at 6:00 PM', false]])
    // The same day again is nothing new, and quiz 2 is another one.
    expect(texts([said({ course: 'MATH F341', name: 'Quiz 1', date: '2027-02-16' })], { todos: [mine] })).toEqual([])
    expect(texts([said({ course: 'MATH F341', name: 'Quiz 2', date: '2027-03-01' })], { todos: [mine] })).toEqual([['FA: Quiz 2, Mon, Mar 1', true]])
  })
  it('two mails about one thing in one look follow each other', () => {
    const { mails, use } = plan([said({ course: 'CE F243', name: 'Midsem', date: '2027-03-10' }), said({ mail: '18f0a1b2c3d4e5aa', course: 'CE F243', name: 'Mid semester exam', date: '2027-03-12' })])
    expect([mails.length, use.length, (mails[1].steps![0].is as Todo).id]).toEqual([2, 2, (mails[0].steps![0].is as Todo).id])
  })
  it('no class is taken out of the timetable for that day', () => {
    const { mails } = plan([said({ kind: 'off', course: 'MATH F343', date: '2027-02-12' })])
    expect([mails[0].text, (mails[0].steps![0].is as Lesson).off]).toEqual(['PDE: no class on Fri, Feb 12', ['2027-02-12']])
    expect(texts([said({ kind: 'off', course: 'MATH F343', date: '2027-02-11' })])).toEqual([['PDE: no class on Thu, Feb 11', false]])
  })
  it('marks go in where there are none, and never over yours', () => {
    const marks = (x: object, more: object = {}) => texts([said({ kind: 'marks', course: 'MATH F341', ...x })], more)
    expect(marks({ name: 'Midsem', got: 51, most: 70, avg: 38.5 })).toEqual([['FA: Midsem 51 of 70, class average 38.5', true]])
    expect(marks({ name: 'Quiz 1', avg: 9, most: 20 })).toEqual([['FA: Quiz 1, class average 9', true]])
    expect(marks({ name: 'Quiz 1' })).toEqual([['FA: marks of quiz 1 are out', false]])
    const mine = { marks: made.marks.map((m): Mark => (m.id === 's32-f341-mid' ? { ...m, got: 55 } : m)) }
    expect(marks({ name: 'Midsem', got: 51, most: 70 }, mine)).toEqual([['FA: Midsem 51 of 70, instead of 55 of 70', false]])
    expect(marks({ name: 'Midsem', avg: 40 }, mine)).toEqual([['FA: Midsem, class average 40', true]])
    expect(marks({ name: 'Midsem', got: 700, most: 70 })).toEqual([])
  })
  it('an answer goes to who you wrote to, once, and only for somebody you know', () => {
    const reply = said({ kind: 'reply', who: 'Ana Rao', text: 'They want to talk on Friday.' })
    const { mails } = plan([reply])
    expect([mails[0].text, (mails[0].steps![0].is as Lead).stage, (mails[0].steps![0].is as Lead).next]).toEqual(['Kite Labs answered: They want to talk on Friday.', 'talking', null])
    expect(texts([reply], { leads: [{ ...lead, touches: [...lead.touches, { date: '2027-02-09', way: 'reply' }] }] })).toEqual([])
    expect(texts([said({ kind: 'reply', who: 'Somebody else' })])).toEqual([])
  })
  it('what is about none of your subjects only stands there until you take it', () => expect(texts([said({ kind: 'due', name: 'Course registration', date: '2027-02-20' })])).toEqual([['Course registration, Sat, Feb 20', false]]))
  it('never comes twice from the same mail, and nothing that is over', () => {
    const x = said({ course: 'MATH F341', name: 'Quiz 1', date: '2027-02-15' })
    expect(texts([x], { mails: plan([x]).mails })).toEqual([])
    expect(texts([said({ sent: '2027-02-01', course: 'MATH F341', name: 'Quiz 1', date: '2027-02-05' })])).toEqual([])
  })
  it('can go back later, but not over what you changed since', () => {
    const m: Mail = plan([said({ course: 'MATH F341', name: 'Quiz 1', date: '2027-02-15' })]).mails[0]
    const is = m.steps![0].is as Todo
    expect([standOf(m, { ...kept, todos: [{ ...is, changed: 'x' }] }), standOf(m, kept), standOf(m, { ...kept, todos: [{ ...is, time: '17:00' }] }), standOf({ ...m, steps: undefined }, kept)]).toEqual(['taken', 'left', 'since', 'told'])
  })
  it('looks by itself after three days, and never further back than a month', () => {
    const t = Date.parse(now)
    expect([isDue(null, t), isDue('2027-02-07T10:00:00.000Z', t), isDue('2027-02-08T10:00:00.000Z', t)]).toEqual([true, true, false])
    expect([sinceOf(null, t), sinceOf('2027-02-08T10:00:00.000Z', t), sinceOf('2026-11-01T10:00:00.000Z', t)].map((s) => new Date(s * 1000).toISOString().slice(0, 13))).toEqual(['2027-01-27T10', '2027-02-08T09', '2027-01-10T10'])
  })
})

describe('looking through it', () => {
  const ask = askOf(kept, 's32', () => true, today, 1_770_000_000)
  let folder = ''
  const old = process.env.PERSONAL_APP_CLAUDE
  /** Answers like Claude Code, in the way the test says. */
  const claude = (servers: object[], then: string, tools: string[] = ['mcp__claude_ai_Gmail__search_threads', 'mcp__claude_ai_Gmail__send_message', 'mcp__claude_ai_HubSpot__search']) => fs.writeFile(path.join(folder, 'fake.cjs'), `let t='';process.stdin.on('data',d=>t+=d).on('end',()=>{const a=process.argv.slice(2);require('fs').appendFileSync(${JSON.stringify(path.join(folder, 'seen.txt'))},JSON.stringify({a,t,search:process.env.ENABLE_TOOL_SEARCH})+'\\n');const say=x=>console.log(JSON.stringify(x));const mine=(a[a.indexOf('--allowedTools')+1]||'').split(',')[0];const box=mine.replace(/__search_threads$/,'');say({type:'system',subtype:'init',apiKeySource:'none',mcp_servers:${JSON.stringify(servers)},tools:a.includes('--allowedTools')?['StructuredOutput',mine]:${JSON.stringify(tools)}});const use=n=>say({type:'assistant',message:{content:[{type:'tool_use',name:n,input:{}}]}});const end=x=>say({type:'result',is_error:false,structured_output:x});if(!a.includes('--allowedTools'))return setTimeout(()=>{},9000);${then}})`)
  const gmail = [{ name: 'claude.ai Gmail', status: 'connected' }, { name: 'claude.ai Gmail (2)', status: 'pending' }, { name: 'claude.ai HubSpot', status: 'connected' }]
  const look = () => new Promise<Parameters<Parameters<typeof syncMail>[1]>[0]>((done) => void syncMail(readMailAsk(ask)!, done))
  beforeAll(async () => { folder = await fs.mkdtemp(path.join(os.tmpdir(), 'mail-')); process.env.PERSONAL_APP_CLAUDE = path.join(folder, 'fake.cjs') })
  afterAll(async () => { if (old === undefined) delete process.env.PERSONAL_APP_CLAUDE; else process.env.PERSONAL_APP_CLAUDE = old; await fs.rm(folder, { recursive: true }) })

  it('asks only about your subjects and the people you wrote to', () => {
    expect(ask.courses).toHaveLength(7)
    expect(ask.people).toEqual([{ name: 'Kite Labs', person: 'Ana Rao', site: '' }])
    const all = searchesOf(readMailAsk({ ...ask, people: [{ name: 'A" OR in:anywhere "', person: '', site: 'x y' }] })!)
    expect(all[0]).toContain('after:1770000000 -in:sent')
    expect(all[2]).toMatch(/\{from:"A OR in:anywhere"\}$/)
    for (const x of [null, {}, { ...ask, since: '1' }, { ...ask, since: 5 }, { ...ask, today: 'x' }]) expect(readMailAsk(x)).toBeNull()
  })
  it('may read one mailbox and nothing else', () => {
    const args = argsFor(['mcp__claude_ai_Gmail__'], ['mcp__claude_ai_HubSpot__'])
    const of = (flag: string) => args[args.indexOf(flag) + 1]
    expect(of('--tools')).toBe('')
    expect([of('--permission-mode'), of('--setting-sources')]).toEqual(['dontAsk', 'local'])
    expect(of('--allowedTools').split(',').every((t) => /^mcp__claude_ai_Gmail__(?:gmail_)?(?:search|get|read)_/.test(t))).toBe(true)
    expect(of('--disallowedTools').split(',')).toEqual(expect.arrayContaining(['mcp__claude_ai_HubSpot', 'mcp__claude_ai_Gmail__send_message', 'mcp__claude_ai_Gmail__trash_thread']))
  })
  it('reads each mailbox by itself', async () => {
    await claude(gmail, `use(mine);end({account:box,items:[]})`)
    expect(await look()).toEqual({ boxes: [{ account: 'mcp__claude_ai_Gmail', items: [] }, { account: 'mcp__claude_ai_Gmail_2', items: [] }], text: null, trouble: null })
    const seen = (await fs.readFile(path.join(folder, 'seen.txt'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l))
    expect(seen).toHaveLength(6)
    expect(seen.every((s) => s.search === 'false')).toBe(true)
    // The other mailbox is closed while one is read.
    expect(seen[4].a[seen[4].a.indexOf('--disallowedTools') + 1]).toContain('mcp__claude_ai_Gmail_2,mcp__claude_ai_Gmail__2_,mcp__claude_ai_HubSpot,')
  })
  it('says so when one of two has to be signed in again', async () => {
    await claude([gmail[0], { name: 'claude.ai Gmail (2)', status: 'needs-auth' }], `end({account:'a',items:[]})`)
    expect(await look()).toMatchObject({ boxes: [{ account: 'a' }], trouble: null, text: expect.stringContaining('signed in again') })
  })
  it('is stopped as soon as it tries anything else', async () => {
    await claude(gmail, `use(box+'__send_message');setTimeout(()=>end({account:'a',items:[]}),300)`)
    expect(await look()).toMatchObject({ boxes: [], trouble: 'odd', text: expect.stringContaining('tried to do more than read') })
  })
  it('says how to connect Gmail when there is none', async () => {
    await claude([{ name: 'claude.ai HubSpot', status: 'connected' }, { name: 'claude.ai Gmail', status: 'needs-auth' }], '', [])
    expect(await look()).toMatchObject({ boxes: [], trouble: 'missing', text: expect.stringContaining('No Gmail was found') })
  })
})
