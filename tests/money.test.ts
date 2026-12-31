import { describe, expect, it } from 'vitest'
import { problemWith, type Bill, type Settle, type Spend } from '../src/data/format'
import { guessKind, kindFrom } from '../src/money/kinds'
import { namesFor } from '../src/money/flight'
import { aheadOf, dueSpots, evenOf, fitting, forDays, leftOf, stripOf, usualsOf } from '../src/money/now'
import { readAmount } from '../src/money/Num'
import { blank, readMoney, type Known, type Part } from '../src/money/read'
import { billOf, everyText, incomeOf, sayAll, settleOf, spendOf } from '../src/money/say'
import { addMonths, balancesOf, byDay, cents, climb, comingUp, daysIn, duesOf, evenPart, groupsOf, limitIn, marksTo, moneyText, nth, ownOf, placeKeys, takes, thingsOf, yearMonths } from '../src/money/sums'
import { seed } from './seed'

const today = '2026-12-17'
const stamp = { created: '2026-12-01T10:00:00.000Z', changed: '2026-12-01T10:00:00.000Z' }
const spend = (by: Partial<Spend>): Spend => ({ id: 's', date: today, time: null, what: 'Dinner', amount: 900, way: 'out', kind: 'food', ...stamp, ...by })
const settle = (by: Partial<Settle>): Settle => ({ id: 't', date: today, who: 'Raj', amount: 100, way: 'got', ...stamp, ...by })
const bill = (by: Partial<Bill>): Bill => ({ id: 'b', what: 'Rent', amount: 6000, kind: 'home', every: 'month', from: '2026-10-05', until: null, off: [], ...stamp, ...by })
/** You shared something with Raj (he owes you 450) and with Dev (you owe him 200). */
const known: Known = {
  ...blank(today), now: 14 * 60 + 5, people: ['raj', 'Dev'], bills: [bill({})],
  balances: balancesOf([spend({ split: [{ who: 'raj', part: 450 }] }), spend({ id: 'u', amount: 400, paidBy: 'Dev', split: [{ who: 'Dev', part: 200 }] })], []),
}
const read = (line: string, k = known) => readMoney(line, k)
const fresh = { ...blank(today), now: known.now }
/** The parts in short: what, how much, and what is special about it. */
const short = (p: Part) =>
  p.is === 'puzzle' ? `? ${p.words}` : p.is === 'settle' ? `${p.way} ${p.who} ${p.amount / 100}` : `${p.what} ${p.amount / 100}${p.is === 'spend' ? `${p.paidBy ? ` by ${p.paidBy}` : ''}${p.split.map((x) => ` ${x.who}:${x.part / 100}`).join('')}` : ` ${p.is}`}`
const line = (text: string, k = known) => read(text, k).map(short)

describe('one line', () => {
  it('several things at once', () => {
    expect(line('chai 20, auto 80, dinner 900 with raj, got 5000 from papa')).toEqual(['Chai 20', 'Auto 80', 'Dinner 900 raj:450', 'From papa 5000 income'])
    expect(line('chai 20 and samosa 30 and auto 80')).toEqual(['Chai 20', 'Samosa 30', 'Auto 80'])
    expect(line('chai 20\nauto 80;metro 40')).toEqual(['Chai 20', 'Auto 80', 'Metro 40'])
    expect(line('chai 20 auto 80')).toEqual(['Chai 20', 'Auto 80'])
    expect(line('chai 20,auto 80')).toEqual(['Chai 20', 'Auto 80'])
  })
  it.each([
    ['shoes 1,200', 1200], ['rent 1,20,000', 120000], ['petrol 1.2k', 1200], ['laptop 2 lakh', 200000], ['chai ₹20', 20], ['rs 20 chai', 20], ['chai 20/-', 20], ['20 chai', 20], ['chai 20.50', 20.5], ['chai 20+30', 50],
    ['2 chai 40', 40], ['3 samosa 20 each', 60], ['chai 2x20', 40], ['petrol 2l 210', 210], ['milk 1.5 l 90', 90], ['50% off shoes 1200', 1200], ['paid 300 for xerox', 300],
  ])('the amount in "%s"', (text, amount) => {
    const all = read(text)
    expect(all).toHaveLength(1)
    expect(all[0]).toMatchObject({ is: 'spend', amount: amount * 100 })
  })
  it('no word gets lost', () => {
    expect(line('rice and dal 120, auto 80 to college and back, 2 chai 40, coffee with milk 60')).toEqual(['Rice and dal 120', 'Auto to college and back 80', '2 chai 40', 'Coffee with milk 60'])
    expect(line('dinner 900 with raj at taj')).toEqual(['Dinner at taj 900 raj:450'])
  })
  it.each([
    'chai', '20', 'chai twenty', 'class 10 books 450', 'auto 80 at 9', 'medicine 12.345', 'chai 0', 'raj paid 600', 'raj 200', 'chai 20 dec 12', 'lunch 120 tomorrow', 'lunch 120 25 dec', 'chai 20 at 5pm', 'dinner $20',
    'chai 20 every day', 'wifi 500 every 3 months', 'rent every month', 'rent 12000 every month with raj', 'with raj 900',
  ])('is said and never guessed: %s', (text) => {
    const all = read(text)
    expect(all.map((p) => p.is)).toEqual(['puzzle'])
    expect((all[0] as { why: string }).why).toMatch(/[.?]$/)
  })
  it('what can’t be read leaves the rest as it is', () => expect(line('chai 20, blah, auto 80')).toEqual(['Chai 20', '? blah', 'Auto 80']))
})

describe('days', () => {
  const day = (text: string, k = known) => read(text, k).map((p) => ('date' in p ? p.date : p.is))
  it.each([
    ['chai 20', today], ['chai 20 yesterday', '2026-12-16'], ['last night drinks 700', '2026-12-16'], ['mon lunch 120', '2026-12-14'], ['lunch 120 thu', today], ['lunch 120 last thursday', '2026-12-10'], ['lunch 120 12 dec', '2026-12-12'],
    ['lunch 120 on dec 3', '2026-12-03'], ['lunch 120 on 3/12', '2026-12-03'], ['2 days ago movie 300', '2026-12-15'], ['lunch 100 on the 5th', '2026-12-05'], ['lunch 100 on the 25th', '2026-11-25'], ['sun cream 200', today],
  ])('%s', (text, date) => expect(day(text)).toEqual([date]))
  it('a day in front holds for what follows, one behind only for its own', () => {
    expect(day('yesterday chai 20, auto 80')).toEqual(['2026-12-16', '2026-12-16'])
    expect(day('yesterday: chai 20, auto 80')).toEqual(['2026-12-16', '2026-12-16'])
    expect(day('chai 20 yesterday, auto 80')).toEqual(['2026-12-16', today])
  })
  it('goes to the day you are on', () => expect(day('chai 20, auto 80 yesterday', { ...known, day: '2026-12-10' })).toEqual(['2026-12-10', '2026-12-16']))
  it('hours, with one at night on the day before', () => {
    expect(read('chai 20 1pm')[0]).toMatchObject({ time: '13:00', date: today })
    expect(read('chai 20 8:30')[0]).toMatchObject({ time: '08:30' })
    expect(read('auto 80 at 1am')[0]).toMatchObject({ time: '25:00', date: '2026-12-16' })
    expect(read('chai 20 9:15pm yesterday')[0]).toMatchObject({ time: '21:15', date: '2026-12-16' })
  })
})

describe('people', () => {
  it('shares evenly, and the odd hundredth is yours', () => {
    expect(line('dinner 900 with raj and dev')).toEqual(['Dinner 900 raj:300 Dev:300'])
    expect(line('dinner with raj, dev and aman 900')).toEqual(['Dinner 900 raj:225 Dev:225 aman:225'])
    expect(line('dinner 100 with raj and dev')).toEqual(['Dinner 100 raj:33.33 Dev:33.33'])
    expect(evenPart(10000, 2)).toBe(3333)
  })
  it('their own parts', () => expect(line('dinner 900 with raj 300 and dev 200, chai 20')).toEqual(['Dinner 900 raj:300 Dev:200', 'Chai 20']))
  it('all of it for someone else', () => {
    expect(line('lunch 150 for raj')).toEqual(['Lunch 150 raj:150'])
    expect(line('for raj 200', fresh)).toEqual(['For Raj 200 raj:200'])
    expect(line('lunch 200 for me and raj')).toEqual(['Lunch 200 raj:100'])
    // Not everything after "for" is a person.
    expect(line('200 for books, ticket 400 for concert, gift 500 for mom', fresh)).toEqual(['Books 200', 'Ticket for concert 400', 'Gift for mom 500'])
  })
  it('someone else paid', () => {
    expect(line('raj paid 600 for cab')).toEqual(['Cab 600 by raj raj:300'])
    expect(line('dinner 600 paid by raj')).toEqual(['Dinner 600 by raj raj:300'])
    expect(line('raj paid 600 for dinner with dev')).toEqual(['Dinner 600 by raj raj:200 Dev:200'])
    expect(line('raj paid 200 for my cab')).toEqual(['Cab 200 by raj'])
  })
  it('paying back is neither spent nor earned', () => {
    expect(line('raj gave back 450')).toEqual(['got raj 450'])
    expect(line('got 450 from raj')).toEqual(['got raj 450'])
    expect(line('paid dev 200 back')).toEqual(['gave Dev 200'])
    expect(line('gave aman 300')).toEqual(['gave aman 300'])
    expect(line('settled with raj')).toEqual(['got raj 450'])
    expect(line('settled with dev')).toEqual(['gave Dev 200'])
    expect(line('paid electrician 300')).toEqual(['Electrician 300'])
  })
  it('finds the same person whatever the capitals', () => expect(line('Dinner 450 With RAJ')).toEqual(['Dinner 450 raj:225']))
  it('a word that looks like a name can be said to be none', () => {
    expect(line('auto 80 with luggage')).toEqual(['Auto 80 luggage:40'])
    expect(line('auto 80 with luggage', { ...known, things: new Set(['luggage']) })).toEqual(['Auto with luggage 80'])
  })
  it('cheese is no one, and friends without names are not split', () => {
    expect(line('pizza 400 with cheese')).toEqual(['Pizza with cheese 400'])
    const [p] = read('dinner 900 with 3 friends')
    expect(p).toMatchObject({ what: 'Dinner with 3 friends', split: [], nameless: '3 friends' })
  })
})

describe('coming in, and bills', () => {
  it.each([['got 5000', 'Came in', 'other'], ['salary 20000', 'Salary', 'work'], ['+500 from papa', 'From papa', 'family'], ['got pocket money 3000 from papa', 'Pocket money from papa', 'family'], ['received 300 for tutoring', 'Tutoring', 'work'], ['500 from papa', 'From papa', 'family']])('%s', (text, what, kind) =>
    expect(read(text)).toMatchObject([{ is: 'income', what, kind }]))
  it('"got shoes" were bought', () => expect(line('got shoes 1200')).toEqual(['Shoes 1200']))
  it.each([
    ['hostel 6000 every month on the 5th', 'month', '2027-01-05'], ['netflix 199 monthly', 'month', today], ['netflix 199/month on the 20th', 'month', '2026-12-20'], ['gym 12000 yearly on 12 jan', 'year', '2027-01-12'], ['maid 200 every monday', 'week', '2026-12-21'],
  ])('%s', (text, every, from) => expect(read(text)).toMatchObject([{ is: 'bill', every, from, next: from }]))
  it('a bill of the same name is changed, and paying it by its name pays it', () => {
    expect(read('rent 6500 every month')[0]).toMatchObject({ is: 'bill', instead: { id: 'b' }, from: '2026-10-05', next: '2027-01-05' })
    expect(read('rent 6000')[0]).toMatchObject({ is: 'spend', what: 'Rent', bill: { due: '2026-12-05' } })
  })
})

it('says what it understood, with everything it supposed', () => {
  const said = (text: string, k = known) => sayAll(read(text, k), k).map((s) => s && `${s.what}: ${s.notes.join(' ')}`)
  expect(said('dinner 900 with raj, raj gave back 900')).toEqual(['Dinner: Split evenly: your part ₹450, Raj owes you ₹450.', 'From Raj: Neither spent nor earned. Then you and Raj are even.'])
  expect(said('raj paid 600 for cab', fresh)).toEqual(['Cab: Raj paid. Split evenly: your part ₹300, you owe Raj ₹300.'])
  expect(said('netflix 199 monthly')).toEqual(['Netflix: A bill, every month on the 17th. You named no day, so it is first due today.'])
  expect(said('dinner 900 with friends')).toEqual(['Dinner with friends: All of it counts as yours. Name them to split it.'])
  expect(said('chai 20 yesterday')).toEqual(['Chai: Yesterday.'])
})
it('what is read can be saved', () => {
  for (const p of read('chai 20.50 1pm, dinner 100 with raj and dev, raj paid 100 for cab, for raj 200, got 5000 from papa, raj gave back 450, netflix 199 monthly')) {
    const [list, x] = p.is === 'spend' ? (['spends', spendOf(p)] as const) : p.is === 'income' ? (['spends', incomeOf(p)] as const) : p.is === 'settle' ? (['settles', settleOf(p)] as const) : (['bills', p.is === 'bill' && billOf(p)] as const)
    expect(problemWith[list](JSON.parse(JSON.stringify(x)))).toBeNull()
  }
})

describe('kinds', () => {
  it.each([['chai', 'food'], ['Swiggy', 'food'], ['auto', 'travel'], ['xerox', 'study'], ['medicine', 'health'], ['recharge', 'phone'], ['rent', 'home'], ['cold drinks', 'food'], ['blood test', 'health'], ['blah', 'other'], ['bus to the movie', 'travel']])('%s is %s', (what, kind) => expect(guessKind(what)).toBe(kind))
  it('goes by what you put right before', () => {
    const from = kindFrom([spend({ what: 'Swiggy', kind: 'fun' }), spend({ id: 'x', what: 'chai', kind: 'food' })])
    expect([from('swiggy', 'out'), from('Swiggy biryani', 'out'), from('chai', 'out'), from('auto', 'out')]).toEqual(['fun', 'fun', 'food', 'travel'])
  })
})

describe('sums', () => {
  it('your spending is always your own part', () => {
    expect(ownOf(spend({ split: [{ who: 'Raj', part: 450 }] }))).toBe(45000)
    expect(ownOf(spend({ amount: 0.3, split: [{ who: 'Raj', part: 0.1 }] }))).toBe(20)
    const days = byDay([spend({ split: [{ who: 'Raj', part: 450 }] }), spend({ id: 'i', way: 'in', amount: 5000 }), spend({ id: 'y', date: '2026-12-02', amount: 100 })])
    expect(climb(days, '2026-12').slice(0, 3)).toEqual([0, 10000, 10000])
    expect(climb(days, '2026-12').at(-1)).toBe(55000)
  })
  it('who owes whom', () => {
    const b = balancesOf([spend({ split: [{ who: 'Raj', part: 450 }] }), spend({ id: 'c', amount: 600, paidBy: 'raj', split: [{ who: 'raj', part: 300 }] })], [settle({ who: 'RAJ', amount: 100 })])
    expect(b.size).toBe(1)
    expect(b.get('raj')!.sum).toBe(5000)
  })
  it('money in words', () => expect([moneyText(1234000, '₹'), moneyText(12000000, '₹'), moneyText(3334, '₹'), moneyText(-500, '€'), moneyText(500, 'CHF')]).toEqual(['₹12,340', '₹1,20,000', '₹33.34', '−€5', 'CHF 5']))
  it('months', () => expect([daysIn('2026-02'), daysIn('2028-02'), addMonths('2026-12', 1), addMonths('2026-01', -1), nth(1), nth(12), nth(23)]).toEqual([28, 29, '2027-01', '2025-12', '1st', '12th', '23rd']))
  it('a limit holds from its month on', () => {
    const limits = [{ id: 'a', date: '2026-11-01', value: 10000, ...stamp }, { id: 'c', date: '2026-12-01', value: null, ...stamp }]
    expect([limitIn(limits, '2026-10'), limitIn(limits, '2026-11'), limitIn(limits, '2026-12')]).toEqual([null, 1000000, null])
  })
  it('lifting out takes nothing twice', () => {
    const things = thingsOf(byDay([spend({ id: '1', what: 'Swiggy', amount: 200 }), spend({ id: '2', what: 'Swiggy biryani', amount: 300 }), spend({ id: '3', what: 'Auto', kind: 'travel', amount: 80 })]), '2026-12')
    const place = placeKeys(things)
    expect(takes([{ by: 'name', id: 'swiggy' }, { by: 'kind', id: 'food' }, { by: 'day', id: today }], things, place).map((t) => t.sum)).toEqual([50000, 0, 8000])
    expect(groupsOf(things, (t) => place(t.what), (t) => t.what)[0]).toMatchObject({ name: 'Swiggy', times: 2, sum: 50000 })
  })
  it('the scale', () => {
    expect(marksTo(1234000, 5)).toEqual([500000, 1000000])
    expect(cents(0.1 + 0.2)).toBe(30)
  })
})

describe('bills', () => {
  it('the 31st is the last day of a shorter month', () => expect(duesOf(bill({ from: '2026-01-31' }), '2026-02-01', '2026-04-30')).toEqual(['2026-02-28', '2026-03-31', '2026-04-30']))
  it('weeks, years, an end and days off', () => {
    expect(duesOf(bill({ every: 'week', from: '2026-12-01', off: ['2026-12-08'], until: '2026-12-20' }), '2026-12-01', '2026-12-31')).toEqual(['2026-12-01', '2026-12-15'])
    expect(duesOf(bill({ every: 'year', from: '2024-02-29' }), '2026-01-01', '2028-12-31')).toEqual(['2026-02-28', '2027-02-28', '2028-02-29'])
  })
  it('each bill once, with the first day it is open, until it is paid', () => {
    const bills = [bill({}), bill({ id: 'n', what: 'Netflix', from: '2026-12-20' }), bill({ id: 'z', from: '2027-02-01' })]
    expect(comingUp(bills, [], today).map((d) => `${d.bill.id} ${d.date}`)).toEqual(['b 2026-12-05', 'n 2026-12-20'])
    expect(comingUp(bills, [spend({ bill: 'b', due: '2026-12-05' })], today).map((d) => `${d.bill.id} ${d.date}`)).toEqual(['n 2026-12-20', 'b 2027-01-05'])
  })
  it('in words', () => expect([everyText(bill({})), everyText(bill({ every: 'week', from: '2026-12-21' })), everyText(bill({ every: 'year' }))]).toEqual(['every month on the 5th', 'every Monday', 'every year on Oct 5']))
})

describe('drawing', () => {
  const plot = { left: 0, right: 900, base: 500 }
  const y = (c: number) => 500 - c / 100
  const block = (id: string, day: number, own: number) => ({ id, day, own, what: `Thing ${id}`, amount: '₹1' })
  it('names stand beside their step and never on each other', () => {
    const blocks = [block('a', 0, 4000), block('b', 5, 3000), block('c', 5, 300), block('d', 12, 2000), block('e', 12, 2000), block('f', 29, 5000)]
    const names = namesFor(blocks, plot, 30, y)
    expect(names.map((n) => n.id).sort()).toEqual(['a', 'b', 'd', 'e', 'f'])
    // On the first day there is no sky to the left.
    expect(names.find((n) => n.id === 'a')!.side).toBe('right')
    expect(names.find((n) => n.id === 'f')!.side).toBe('left')
  })
  it('what is reserved stays free', () => expect(namesFor([block('a', 20, 3000)], plot, 30, y, [{ x0: 0, x1: 900, y0: 0, y1: 500 }])).toEqual([]))
})
it.each([['1,200', 120000], ['₹450.50', 45050], ['1.2k', 120000], ['2 lakh', 20000000], ['0', 0], ['abc', null], ['1.234', null], ['', null]])('typed into a field: %s', (typed, c) => expect(readAmount(typed)).toBe(c))

it('the invented data is as it could be saved', () => {
  const { health } = seed(today) as { health: Record<string, unknown[]> }
  for (const list of ['spends', 'settles', 'bills', 'limits'] as const) {
    expect(health[list].length).toBeGreaterThan(0)
    for (const x of health[list]) expect(problemWith[list](JSON.parse(JSON.stringify(x)))).toBeNull()
  }
})

describe('what was typed in a hurry', () => {
  const said = (text: string) => { const parts = read(text); return sayAll(parts, known).map((s) => `${s?.what}: ${s?.notes.join(' ')}`) }
  const with2 = { ...known, bills: [bill({}), bill({ id: 'w', what: 'Wi-Fi', amount: 450, kind: 'phone', from: '2026-10-20' })] }
  it.each(['wifi 450', 'wi fi bill 450', 'paid wifi', 'wifi paid', 'paid the wi-fi bill'])('%s pays the bill', (text) => expect(read(text, with2)).toMatchObject([{ is: 'spend', what: 'Wi-Fi', amount: 45000, bill: { due: '2026-12-20' } }]))
  it('one that is paid already is said', () => {
    const paid = { ...with2, spends: [spend({ bill: 'w', due: '2026-12-20' }), spend({ id: 'x', bill: 'w', due: '2026-11-20' })] }
    expect(read('paid wifi', paid)).toMatchObject([{ is: 'puzzle', why: 'Wi-Fi is paid already. If you paid it again, write how much.' }])
  })
  it.each([
    ['dinner 900 split 3 ways', 300, []], ['dinner 900 split between 4 people', 225, []], ['cab 300 between 3 of us', 100, []], ['pizza 1000 split in 4', 250, []], ['dinner 100 split 3 ways', 33.34, []],
    ['dinner 900 split 3 ways with raj and dev', 900, [300, 300]], ['dinner 900 with raj and dev split 3 ways', 900, [300, 300]], ['dinner 900 split with raj', 900, [450]], ['split 900 dinner with raj', 900, [450]], ['dinner 900 split evenly with raj', 900, [450]],
  ])('%s', (text, amount, split) => {
    const [p] = read(text)
    expect(p.is === 'spend' && [p.amount / 100, p.split.map((x) => x.part / 100)]).toEqual([amount, split])
  })
  it('your part is all that is written down, and it says so', () => {
    expect(said('dinner 900 split 3 ways')).toEqual(['Dinner: Your part of ₹900, split 3 ways. Only that is written down. Say who, like with raj and dev, and what they owe you is kept too.'])
    expect(said('raj paid dinner 900 split 3 ways')).toEqual(['Dinner: Raj paid ₹900, split 3 ways: your part ₹300, you owe Raj ₹300.'])
  })
  it.each([
    ['dinner 900 split 3 ways with raj', 'Split 3 ways is you and 2 more. Who else was there?'], ['dinner 900 split 2 ways with raj and dev', 'That is 3 with you, not 2.'],
    ['1200 dinner i paid 400 raj paid rest', 'Two of you paid, so only you know who owes what. If 400 was your part, write dinner 400. If you still owe Raj something, add: owe raj 200.'],
    ['-50 chai', 'Did 50 come back to you? Then write refund 50 chai. If you paid it, leave the minus out.'], ['chai 20 31 feb', 'February has no 31st.'],
  ])('%s is said', (text, why) => expect(read(text)).toMatchObject([{ is: 'puzzle', why }]))
  it.each([['dinner 1200 with raj, dev i paid', 'Dinner 1200 raj:400 Dev:400'], ['dinner 1200 with raj i paid for all', 'Dinner 1200 raj:600'], ['lunch 200 paid by me', 'Lunch 200'], ['chai - 50', 'Chai 50'], ['lunch for 3 people 900', 'Lunch for 3 people 900'], ['2 way ticket 500', '2 way ticket 500'], ['refund 50 chai', 'Refund chai 50 income']])('%s', (text, is) => expect(line(text)).toEqual([is]))
})

it('a year with a few months in it is drawn with those', () => {
  const of = (...dates: string[]) => byDay(dates.map((date, i) => spend({ id: `${i}`, date })))
  expect(yearMonths(of('2026-11-03', '2026-12-01'), '2026', today)).toEqual(['2026-11', '2026-12'])
  // One in between without anything stays, and so does the month it is.
  expect(yearMonths(of('2026-09-03', '2026-11-01'), '2026', today)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12'])
  expect(yearMonths(of('2025-03-03'), '2025', today)).toEqual(['2025-03'])
  expect([yearMonths(of('2026-03-03'), '2026', today).length, yearMonths(of(), '2026', today).length]).toEqual([12, 12])
})

describe('what it says first', () => {
  it('what is left of the limit, or of what came in, for the days after today', () => {
    expect(leftOf('2026-12', today, 1132900, 1500000, 1200000)).toEqual({ of: 'limit', pot: 1500000, sum: 367100, days: 14 })
    expect(leftOf('2026-12', today, 1132900, null, 1200000)).toEqual({ of: 'in', pot: 1200000, sum: 67100, days: 14 })
    // Nothing to measure by, or a month that is over.
    expect(leftOf('2026-12', today, 1132900, null, 0)).toBeNull()
    expect(leftOf('2026-11', today, 1132900, 1500000, 0)).toBeNull()
    expect([14, 1, 0].map(forDays)).toEqual(['left for 14 days', 'left for 1 day', 'left for today'])
  })
  it('evenly until the end, after the bills that are known. Only with a limit', () => {
    expect(evenOf(1500000, 1132900, 45000, 14)).toBeCloseTo(23007.14, 1)
    expect([evenOf(null, 100, 0, 14), evenOf(100, 100, 0, 14), evenOf(100, 0, 0, 0)]).toEqual([null, null, null])
  })
  it('the way there ends exactly on the limit, and is level without one', () => {
    const dues = [{ day: 21, amount: 45000 }]
    const { from, start, end } = aheadOf(dues, 1132900, 16, 31, evenOf(1500000, 1132900, 45000, 14))
    expect(end).toBeCloseTo(1500000)
    expect(start).toBe(1132900)
    expect(from[0]).toBeCloseTo(1132900 + 4 * 23007.14, 0)
    expect(aheadOf(dues, 1000, 16, 31, null)).toEqual({ from: [1000], start: 1000, end: 46000 })
    // What is due already stands on today, and the way begins above it.
    expect(aheadOf([{ day: 16, amount: 500 }, { day: 20, amount: 100 }], 1000, 16, 31, null)).toEqual({ from: [1000, 1500], start: 1500, end: 1600 })
  })
  it('bills stand under their step, and in a row above when the month is nearly over', () => {
    const plot = { right: 1400, base: 700, top: 270 }
    const [a, b] = dueSpots([{ x: 900, under: 400, over: 380, wide: 180 }, { x: 940, under: 390, over: 370, wide: 180 }], plot, 760)
    expect(a).toEqual({ x: 900, y: 407 })
    expect(b.y).toBeGreaterThanOrEqual(a.y + 30)
    const row = dueSpots([{ x: 1300, under: 400, over: 380, wide: 180 }, { x: 1300, under: 380, over: 370, wide: 150 }], plot, 1350)
    expect(row[0].y).toBe(row[1].y)
    expect(row[1].x + 150).toBeLessThan(row[0].x)
  })
})

describe('what you buy at this hour', () => {
  /** Written down on the day itself, at an hour of this laptop. */
  const bought = (date: string, what: string, amount: number, hour: number, by: Partial<Spend> = {}) => {
    const at = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8)), hour).toISOString()
    return spend({ id: `${date}${what}${hour}`, date, what, amount, created: at, changed: at, ...by })
  }
  const days = ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16']
  const all = days.flatMap((d) => [bought(d, 'Chai', 20, 15), bought(d, 'Breakfast', 60, 8), bought(d, 'Auto', d.endsWith('16') ? 90 : 80, 16)])
  const said = (list: Spend[], at: number | null, day = today) => usualsOf(list, day, at).map((u) => `${u.what} ${u.amount / 100}`)
  it('of this hour, for the amount it mostly is', () => {
    expect(said(all, 15 * 60)).toEqual(['Chai 20', 'Auto 80'])
    expect(said(all, 8 * 60)).toEqual(['Breakfast 60'])
    // On a day that is over no hour counts.
    expect(said(all, null, '2026-12-13')).toEqual([])
    expect(said(all, null).sort()).toEqual(['Auto 80', 'Breakfast 60', 'Chai 20'])
  })
  it('only from what is there: three days, not long ago, the same amount, nothing shared and no bill', () => {
    expect(said(all.filter((s) => s.date > '2026-12-14'), 900)).toEqual([])
    expect(usualsOf(all, '2027-01-10', 900)).toEqual([])
    expect(said(days.map((d, i) => bought(d, 'Lunch', 90 + i, 15)), 900)).toEqual([])
    expect(said(days.map((d) => bought(d, 'Dinner', 900, 15, { split: [{ who: 'Raj', part: 450 }] })), 900)).toEqual([])
    expect(said(days.map((d) => bought(d, 'Wi-Fi', 450, 15, { bill: 'b', due: d })), 900)).toEqual([])
  })
  it('what is there today as often as usual isn’t offered again', () => expect(said([...all, bought(today, 'chai', 20, 14)], 900)).toEqual(['Auto 80']))
})

describe('the strip', () => {
  const g = (key: string, sum: number) => ({ key, name: key, sum, times: 1 })
  const text = (c: number) => `₹${c}`
  const list = [g('Home', 4500), g('Food', 3035), g('Shopping', 1850), g('Travel', 1030), g('Phone', 299), g('Fun', 280), g('Health', 185), g('Study', 150)]
  it('is as wide as it is much, and the small ones stand together', () => {
    const { all, small } = stripOf(list, 1400, text)
    expect(all.map((s) => s.group?.name ?? '*')).toEqual(['Home', 'Food', 'Shopping', 'Travel', '*'])
    expect(all.reduce((sum, s) => sum + s.wide, 0)).toBeCloseTo(1400)
    expect(all.at(-1)!.sum).toBe(914)
    // Opened, they have the whole strip.
    expect(stripOf(list, 1400, text, small).all.map((s) => s.group?.name)).toEqual(['Phone', 'Fun', 'Health', 'Study'])
  })
  it('never opens into itself, and one alone stands with its name', () => {
    const many = Array.from({ length: 60 }, (_, i) => g(`Something ${i}`, 100))
    let [from, rounds] = [0, 0]
    for (; rounds < 70; rounds++) {
      const { all, small } = stripOf(many, 358, text, from, true)
      if (all.every((s) => s.group)) break
      expect(small).toBeGreaterThan(from)
      from = small
    }
    expect(rounds).toBeLessThan(60)
    expect(stripOf([g('Home', 9000), g('Study', 1)], 1400, text).all.map((s) => s.group?.name)).toEqual(['Home', 'Study'])
    expect(stripOf([], 1400, text)).toEqual({ all: [], small: 0 })
  })
  it('a row holds as many as fit, with room for the way to the others', () => {
    expect([fitting([200, 200], 440, 34), fitting([200, 200, 200], 620, 34), fitting([200, 200, 200], 500, 34), fitting([900], 500, 34)]).toEqual([2, 2, 1, 0])
  })
})
