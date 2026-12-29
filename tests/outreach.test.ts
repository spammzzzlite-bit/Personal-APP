import { describe, expect, it } from 'vitest'
import type { Lead, Todo, Touch } from '../src/data/format'
import { problemWith } from '../src/data/format'
import { dueOf, factLine, finds, happen, headline, ordered, perDay, plannedText, readLink, startOf, statusOf, todoFor, todoOf } from '../src/outreach/leads'
import { apply, isRead, read, stepFrom } from '../src/outreach/read'
import { seedOutreach } from './seed-outreach'

const today = '2026-12-17' // a Thursday
const now = 14 * 60
const stamp = '2026-12-01T10:00:00.000Z'
const lead = (id: string, name: string, more: Partial<Lead> = {}): Lead => ({ id, name, kind: 'internship', stage: 'written', next: null, touches: [], created: stamp, changed: stamp, ...more })
const leads = [lead('kite', 'Kite Labs', { person: 'Mira' }), lead('nova', 'Nova Studio', { stage: 'talking' }), lead('north', 'Northwind Paper'), lead('old', 'Kite & Sons', { stage: 'no' })]
const got = (t: string, of = leads) => {
  const r = read(t, of, today, now)
  if (!isRead(r)) throw new Error(`${t}: ${JSON.stringify(r)}`)
  return r
}
const why = (t: string, of = leads) => {
  const r = read(t, of, today, now)
  return r && !isRead(r) ? r.why : null
}
const saved = (t: string, of = leads) => apply(got(t, of), today, stamp, 'made')

describe('someone new', () => {
  it.each([
    ['orbit works growth intern', { name: 'Orbit Works', role: 'Growth intern', kind: 'internship' }],
    ['orbit works, landing page, 20k', { name: 'Orbit Works', role: 'Landing page', kind: 'client', pay: '20k' }],
    ['sam at orbit growth intern', { name: 'Orbit', person: 'Sam', role: 'Growth intern', kind: 'internship' }],
    ['growth intern at orbit works', { name: 'Orbit Works', role: 'Growth intern', kind: 'internship' }],
    ['Finish Line growth intern', { name: 'Finish Line', role: 'Growth intern', kind: 'internship' }],
    ['orbit works intern https://orbit.example/x 15k a month', { name: 'Orbit Works', role: 'Intern', kind: 'internship', link: 'https://orbit.example/x', pay: '15k a month' }],
    ['kite works growth intern', { name: 'Kite Works', role: 'Growth intern', kind: 'internship' }],
    ['new kite labs product intern', { name: 'Kite Labs', role: 'Product intern', kind: 'internship' }],
  ])('%s', (t, fresh) => expect(got(t)).toMatchObject({ lead: null, fresh }))
  it('is to be written to', () => expect(saved('orbit works growth intern')).toEqual({ id: 'made', name: 'Orbit Works', role: 'Growth intern', kind: 'internship', stage: 'write', next: null, touches: [], created: stamp, changed: stamp }))
  it('has a day only when one is said', () => {
    expect(saved('studio 54 content intern friday')).toMatchObject({ name: 'Studio 54', next: { date: '2026-12-18', what: 'Write to them' } })
    expect(saved('studio 54 content intern').next).toBeNull()
  })
  it('says that there is one with this name', () => expect(got('new kite labs product intern').says).toMatch(/^Another one/))
  it('begins with a letter that was sent', () => expect(saved('wrote to orbit about the pilot')).toMatchObject({ name: 'Orbit', stage: 'written', touches: [{ date: today, way: 'sent', text: 'The pilot' }] }))
})

describe('someone who is there', () => {
  it.each([['kit', 'kite'], ['mira', 'kite'], ['north', 'north'], ['nova studio', 'nova'], ['kitelabs', 'kite']])('%s opens %s', (t, id) => expect(got(t)).toMatchObject({ lead: { id }, open: true }))
  it('asks when two fit', () => {
    const two = [...leads, lead('kw', 'Kite Works')]
    expect(why('kite', two)).toBe('Which one: Kite Labs or Kite Works?')
    expect(why('wrote to kite', two)).toBe('Which one: Kite Labs or Kite Works?')
    expect(got('kite works', two).lead!.id).toBe('kw')
  })
  it.each<[string, Partial<Touch>]>([
    ['wrote to kite labs', { way: 'sent', date: today }], ['sent my cv to nova yesterday', { way: 'sent', date: '2026-12-16', text: 'My cv' }],
    ['sent the samples to kite labs on monday', { way: 'sent', date: '2026-12-14', text: 'The samples' }], ['emailed nova studio about the pilot 3 days ago', { way: 'sent', date: '2026-12-14', text: 'The pilot' }],
    ['kite labs replied 12 dec: not before january', { way: 'reply', date: '2026-12-12', text: 'Not before january' }], ['nova replied on monday', { way: 'reply', date: '2026-12-14' }],
    ['talked with mira', { way: 'met', date: today }], ['mira called', { way: 'met', date: today }], ['nova: they moved offices', { way: 'note', text: 'They moved offices' }],
    ['mira said she liked the pilot', { way: 'reply', text: 'She liked the pilot' }],
  ])('%s', (t, touch) => expect(got(t).touch).toMatchObject(touch))
  it.each([
    ['follow up kite labs in 5 days', { date: '2026-12-22', what: 'Follow up' }], ['call with mira tomorrow 6pm', { date: '2026-12-18', what: 'Call at 6 PM' }], ['nova call friday 4:30pm', { date: '2026-12-18', what: 'Call at 4:30 PM' }],
    ['send the samples to nova monday', { date: '2026-12-21', what: 'Send the samples' }], ['nova interview 4 jan 11am', { date: '2027-01-04', what: 'Interview at 11 AM' }], ['write to northwind tomorrow', { date: '2026-12-18', what: 'Write to them' }],
  ])('%s', (t, next) => expect(got(t).next).toEqual(next))
  it('an answer, and the next step out of it', () => {
    const is = saved('kite labs replied, wants a call friday 4pm')
    expect(is).toMatchObject({ id: 'kite', stage: 'talking', next: { date: '2026-12-18', what: 'Call at 4 PM' }, touches: [{ way: 'reply', date: today, text: 'Wants a call friday 4pm' }] })
    expect(problemWith.leads(is)).toBeNull()
  })
  it('a whole letter, pasted', () => expect(got('kite labs replied: Hi Jo, thanks for this. Could we talk on Monday at 11? Best, Mira')).toMatchObject({ next: { date: '2026-12-21', what: 'Talk at 11 AM' } }))
  it('an offer, a yes, a no', () => {
    expect(saved('kite labs offer 15k a month')).toMatchObject({ stage: 'offer', pay: '15k a month', touches: [{ way: 'note', text: 'An offer, 15k a month' }] })
    expect(saved('offer from nova')).toMatchObject({ id: 'nova', stage: 'offer' })
    const planned = leads.map((l) => ({ ...l, next: { date: '2026-12-20', what: 'Follow up' } }))
    expect(saved('kite labs no', planned)).toMatchObject({ stage: 'no', next: null })
    expect(got('kite labs no', planned).says).toContain('Follow up goes')
    expect(saved('nova went quiet').stage).toBe('quiet')
  })
  it('what it pays, and its link', () => {
    expect(saved('nova pays $12 an hour').pay).toBe('$12 an hour')
    expect(saved('nova https://nova.example/jobs').link).toBe('https://nova.example/jobs')
  })
  it('says what a new step replaces', () => expect(got('call mira monday', [{ ...leads[0], next: { date: '2026-12-20', what: 'Follow up' } }]).says).toBe('Call, Mon, Dec 21. Instead of the follow-up on Sun, Dec 20.'))
})

describe('a day in an answer', () => {
  it.each([['Hello,\nlet us talk on Monday', { date: '2026-12-21', what: 'Talk' }], ['Can you do a call on tuesday?', { date: '2026-12-22', what: 'Call' }], ['Thanks, we will see.', null]])('%s', (t, next) => expect(stepFrom(t, today, now)).toEqual(next))
})

describe('a letter, and what comes after it', () => {
  it.each<[string, Partial<Touch>, { date: string; what: string }]>([
    ['wrote to Splinter Unit about growth intern, follow up in 5 days', { way: 'sent', date: today, text: 'Growth intern' }, { date: '2026-12-22', what: 'Follow up' }],
    ['splinter unit wrote today follow up 5 jan', { way: 'sent', date: today }, { date: '2027-01-05', what: 'Follow up' }],
    ['wrote to nova yesterday and follow up on 5 jan', { way: 'sent', date: '2026-12-16' }, { date: '2027-01-05', what: 'Follow up' }],
    ['wrote to north will follow up again next week', { way: 'sent', date: today }, { date: '2026-12-21', what: 'Follow up' }],
    ['sent the samples to nova, call friday 4pm', { way: 'sent', text: 'The samples' }, { date: '2026-12-18', what: 'Call at 4 PM' }],
    ['nova replied, follow up monday', { way: 'reply', date: today }, { date: '2026-12-21', what: 'Follow up' }],
    ['wrote to nova, follow up if no reply in 4 days', { way: 'sent' }, { date: '2026-12-21', what: 'Follow up' }],
  ])('%s', (t, touch, next) => {
    const r = got(t)
    expect(r.touch).toMatchObject(touch)
    expect(r.next).toEqual(next)
    expect(r.says).toContain(`Next: ${next.what}`)
  })
  it('keeps the words that plan nothing', () => {
    expect(got('wrote to nova about the follow up plan')).toMatchObject({ touch: { text: 'The follow up plan' } })
    expect(got('wrote to nova about the follow up plan').next).toBeUndefined()
    expect(got('wrote to nova, follow up').says).toBe('You wrote today. Then it asks when to follow up.')
  })
  it('a part of the day is no exact hour', () => expect(got('nova call friday afternoon').next).toEqual({ date: '2026-12-18', what: 'Call in the afternoon' }))
})

describe('a sentence makes nobody new', () => {
  const some = [...leads, lead('moss', 'Moss & Tide'), lead('long', 'The Extraordinarily Long Named Lantern & Paper Company'), lead('fern', 'Fernway')]
  it.each<[string, string, object]>([
    ['moss followed up', 'moss', { touch: { way: 'sent', date: today } }], ['moss followed up yesterday about the issue', 'moss', { touch: { way: 'sent', date: '2026-12-16', text: 'About the issue' } }],
    ['lantern replied', 'long', { touch: { way: 'reply', date: today } }], ['fernwya replied', 'fern', { touch: { way: 'reply', date: today } }], ['moss no reply yet', 'moss', { touch: { way: 'note', text: 'No answer yet' } }],
    ['kite labs hasn’t replied', 'kite', { touch: { way: 'note', text: 'No answer yet' } }], ['nova busy until january', 'nova', { touch: { way: 'note', text: 'Busy until january' } }], ['lantern', 'long', { open: true }],
    ['moss follow up in 5 days', 'moss', { next: { date: '2026-12-22', what: 'Follow up' } }],
  ])('%s', (t, id, is) => expect(got(t, some)).toMatchObject({ lead: { id }, ...is }))
  it('says when it is only nearly the name', () => {
    expect(got('lantern replied', some).says).toContain('For someone new, begin with “new”.')
    expect(got('moss replied', some).says).not.toContain('begin with')
  })
  it.each([['SoeMind no reply', /called “SoeMind”.*“wrote to SoeMind”/], ['acme followed up', /called “Acme”/], ['paper crane is busy', /begin with “new”/]])('%s', (t, words) => expect(why(t, some)).toMatch(words))
  it('and a name still does', () => expect(['moss agency', 'atlas labs', 'kite works growth intern', 'new lantern'].map((t) => got(t, some).fresh?.name)).toEqual(['Moss Agency', 'Atlas Labs', 'Kite Works', 'Lantern']))
})

describe('a step is moved', () => {
  const some = [lead('kite', 'Kite Labs', { person: 'Mira', next: { date: '2026-12-18', what: 'Call at 4 PM' } }), lead('nova', 'Nova Studio'), lead('north', 'Northwind Paper', { next: { date: '2026-12-14', what: 'Follow up' } })]
  it.each<[string, { date: string; what: string }]>([
    ['call with kite moved to sat 5pm', { date: '2026-12-19', what: 'Call at 5 PM' }], ['kite call moved to monday', { date: '2026-12-21', what: 'Call at 4 PM' }], ['move kite to monday', { date: '2026-12-21', what: 'Call at 4 PM' }],
    ['push kite by a week', { date: '2026-12-25', what: 'Call at 4 PM' }], ['kite rescheduled to 6pm', { date: '2026-12-18', what: 'Call at 6 PM' }], ['postpone the call with mira to 5 jan', { date: '2027-01-05', what: 'Call at 4 PM' }],
    ['north moved to 22 dec', { date: '2026-12-22', what: 'Follow up' }], ['call moved to sat', { date: '2026-12-19', what: 'Call at 4 PM' }], ['nova meeting moved to sat 5pm', { date: '2026-12-19', what: 'Meeting at 5 PM' }],
  ])('%s', (t, next) => expect(got(t, some).next).toEqual(next))
  it('says where it was', () => expect(got('call with kite moved to sat 5pm', some).says).toBe('Call at 5 PM, Sat, Dec 19. It was tomorrow at 4 PM.'))
  it('and what is missing', () => expect(['nova moved to monday', 'kite moved', 'call with acme moved to friday', 'interview moved to friday'].map((t) => why(t, some))).toEqual([
    'Nothing is planned with Nova Studio yet. Write what it is behind the name, like “call friday 4pm”.', 'To when? Add a day, like “to friday 5pm”.', 'Nobody here is called “Acme”. Write “wrote to Acme” to begin with them.', 'With whom?',
  ]))
  it('somebody else’s move is a note', () => expect(got('kite moved offices to berlin', some)).toMatchObject({ touch: { way: 'note', text: 'Moved offices to berlin' } }))
})

describe('what can’t be read is said', () => {
  it.each([['call with mira', /^When\?/], ['follow up', /^With whom/], ['wrote to', /^To whom/], ['call mom tomorrow', /called “mom”/]])('%s', (t, words) => expect(why(t)).toMatch(words))
  it('nothing yet', () => expect([read('', leads, today, now), read('k', leads, today, now)]).toEqual([null, null]))
})

describe('what follows from what happens', () => {
  const l = lead('a', 'A', { stage: 'write' })
  it('a letter, then an answer', () => {
    const sent = happen(l, { way: 'sent', date: today }, today).is
    expect(sent.stage).toBe('written')
    expect(happen(sent, { way: 'reply', date: today }, today).is.stage).toBe('talking')
    expect(happen({ ...sent, stage: 'offer' }, { way: 'sent', date: today }, today).is.stage).toBe('offer')
    expect(happen({ ...sent, stage: 'quiet' }, { way: 'reply', date: today }, today).is.stage).toBe('talking')
  })
  it('a plan ends when it was done, or when nobody has to be asked again', () => {
    const later = { ...l, stage: 'written', next: { date: '2026-12-20', what: 'Follow up' } }
    expect(happen(later, { way: 'reply', date: today }, today)).toMatchObject({ is: { next: null }, off: later.next })
    expect(happen(later, { way: 'note', date: today }, today).is.next).toEqual(later.next)
    const call = { ...later, next: { date: '2026-12-20', what: 'Call' } }
    expect(happen(call, { way: 'reply', date: today }, today).is.next).toEqual(call.next)
    expect(happen({ ...call, next: { date: today, what: 'Call' } }, { way: 'met', date: today }, today)).toMatchObject({ is: { next: null }, off: null })
  })
})

describe('the order and the words', () => {
  const some = [lead('q', 'Quiet', { touches: [{ date: '2026-12-10', way: 'sent' }] }), lead('w', 'Write', { stage: 'write' }), lead('p', 'Past', { next: { date: '2026-12-14', what: 'Follow up' } }), lead('f', 'Friday', { next: { date: '2026-12-18', what: 'Call' } }), lead('t', 'Today', { next: { date: today, what: 'Follow up' } })]
  it('first what waits for you', () => expect(ordered(some, today).map((l) => l.id)).toEqual(['p', 't', 'w', 'f', 'q']))
  it('due', () => expect(some.map((l) => dueOf(l, today)?.what ?? null)).toEqual([null, 'Write to them', 'Follow up', null, 'Follow up']))
  it('says it', () => {
    expect(headline(some, today)).toBe('3 to write to today')
    expect(headline([some[0]], today)).toBe('No one waits for you')
    expect(factLine(some, today)).toBe('5 open, no answers in 4 weeks.')
    expect([statusOf([], today), statusOf(some, today), statusOf([some[0]], today), statusOf([lead('x', 'X', { stage: 'no' })], today)]).toEqual(['No one yet', '3 to write to', '1 open', 'None open'])
    expect([plannedText('2026-12-14', today), plannedText('2026-12-16', today), plannedText('2026-12-02', today), plannedText(today, today)]).toEqual(['planned for Monday', 'planned for yesterday', 'planned for Wed, Dec 2', 'for today'])
  })
  it('finds by everything that is known', () => {
    const l = lead('a', 'Kite Labs', { person: 'Mira', role: 'Growth intern', touches: [{ date: today, way: 'reply', text: 'Wants a call' }] })
    expect(['mira', 'GROWTH', 'kite call', 'nova'].map((w) => finds(l, w))).toEqual([true, true, true, false])
  })
  it('begins on the first day', () => expect([startOf(some[0]), startOf(lead('a', 'A', { touches: [{ date: '2026-11-02', way: 'sent' }] }))]).toEqual(['2026-12-01', '2026-11-02']))
})

describe('links', () => {
  it.each([['orbit.example/jobs', 'https://orbit.example/jobs'], ['http://orbit.example', 'http://orbit.example'], ['javascript:alert(1)', null], ['mailto:a@b.example', null], ['ftp://a.example', null], ['https://user:pw@a.example', null], ['orbit', null], ['two words.example', null]])('%s', (t, is) => expect(readLink(t)).toBe(is))
})

describe('in the Calendar', () => {
  it('a call has its hour', () => expect(todoFor(lead('a', 'Kite Labs', { person: 'Mira', next: { date: '2026-12-18', what: 'Call at 4 PM' } }))).toEqual({ date: '2026-12-18', time: '16:00', text: 'Call with Mira, Kite Labs', kind: 'call', done: null }))
  it('a letter has none', () => expect(todoFor(lead('a', 'Kite Labs', { next: { date: '2026-12-18', what: 'Follow up' } }))).toEqual({ date: '2026-12-18', time: null, text: 'Follow up with Kite Labs', kind: 'plain', done: null }))
  it('is a to-do the app can save, and is found again', () => {
    const l = lead('a', 'Kite Labs', { next: { date: '2026-12-18', what: 'Submit the test' } })
    const todo = { ...todoFor(l)!, id: 't', created: stamp, changed: stamp } as Todo
    expect(problemWith.todos(todo)).toBeNull()
    expect(todo.role).toBe('plain')
    expect(todoOf([todo], l)?.id).toBe('t')
    expect(todoOf([{ ...todo, done: { date: today, time: '10:00' } }], l)).toBeNull()
  })
})

describe('invented data', () => {
  const days = Array.from({ length: 40 }, (_, i) => new Date(Date.parse(`${today}T00:00:00Z`) + (i - 39) * 86_400_000).toISOString().slice(0, 10))
  const { leads: seeded = [] } = seedOutreach(today, days, (d) => ({ created: `${d}T20:00:00.000Z`, changed: `${d}T20:00:00.000Z` })) as { leads?: Lead[] }
  it('can be saved', () => expect(seeded.map((l) => problemWith.leads(l)).filter(Boolean)).toEqual([]))
  it('has everything', () => {
    expect(seeded.length).toBe(9)
    expect(new Set(seeded.map((l) => l.stage)).size).toBe(6)
    expect(perDay(seeded).size).toBeGreaterThan(12)
  })
})
