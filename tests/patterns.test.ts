import { describe, expect, it } from 'vitest'
import { answer, CLEAR, compareAmounts, compareShares, fits, FITS, mixed, NOTHING, OPEN, OTHER, spreadOf, UNKNOWN, type Question } from '../src/patterns/ask'
import { linesFor, middleOf, offersFor } from '../src/patterns/offers'
import { readOrder, stretchOf, writeOrder } from '../src/patterns/live'
import { lineDown, lineValue, patternPlaces, scaleOf } from '../src/patterns/places'
import { meant, readQuestion, readValue } from '../src/patterns/read'
import { stageFor } from '../src/layout'
import { dayNumber, gather, rowIds, type Logs } from '../src/patterns/rows'
import { dayValue, findingText, moreOrLess, nameOfQuestion, plain, sentence, silence, wallText, typicalText } from '../src/patterns/say'
import { longText } from '../src/daily/sleep'
import { addDays } from '../src/data/dates'
import { emptyLists, readSaved, type Lead, type Spend } from '../src/data/format'
import { seed } from './seed'

const today = '2026-12-17'
// Only the health lists of the seed: money and outreach start earlier, and would move every count here.
const saved = { ...readSaved(JSON.parse(JSON.stringify(seed(today)))).health, spends: [], settles: [], leads: [] }
const name = () => 'Push day'
const logs = (x: Partial<Logs>): Logs => ({ ...emptyLists(), ...x })
const stamp = { created: '2026-11-01T20:00:00.000Z', changed: '2026-11-01T20:00:00.000Z' }
const day = (i: number) => addDays('2026-12-01', i)
const steps = (list: (number | null)[]) => list.flatMap((count, i) => (count === null ? [] : [{ id: `s${i}`, date: day(i), count, ...stamp }]))
const spend = (i: number, amount: number, more: Partial<Spend> = {}): Spend => ({ id: `m${i}-${amount}`, date: day(i), time: null, what: 'chai', amount, way: 'out', kind: 'food', ...stamp, ...more })
const u = { unit: 'kg' as const, currency: '₹', today }
const ask = (row: string, from: number | null, to: number | null, after = false): Question => ({ rules: [{ row, from, to }], after })

describe('the rows', () => {
  const t = gather(saved, today, name)
  it('lines up what there is, in a fixed order', () => {
    expect([...t.rows.keys()]).toEqual(rowIds.filter((id) => t.rows.has(id)))
    expect([t.start, t.n, t.over]).toEqual([addDays(today, -39), 40, 39])
  })
  it('has no row for what was never used', () => expect([...gather(logs({ steps: steps([1, 2]) }), today, name).rows.keys()]).toEqual(['steps']))
  it('leaves a day without a number empty', () => {
    const v = gather(logs({ steps: steps([4000, null, 6000]) }), day(2), name).rows.get('steps')!.values
    expect([v[0], Number.isNaN(v[1]), v[2]]).toEqual([4000, true, 6000])
  })
  it('counts your own part of what was spent, and nothing written as nothing only between two days with something', () => {
    const t = gather(logs({
      steps: steps([1]), spends: [spend(2, 900, { split: [{ who: 'Raj', part: 450 }] }), spend(4, 600, { paidBy: 'Raj', split: [{ who: 'Raj', part: 300 }] }), spend(5, 5000, { way: 'in' }), spend(4, 20.5)],
    }), day(7), name)
    expect([...t.rows.get('spent')!.values]).toEqual([NaN, NaN, 450, 0, 320.5, NaN, NaN, NaN])
  })
  it('counts letters since the first, and keeps replies apart', () => {
    const lead = { id: 'l', name: 'A', kind: 'other', stage: 'talking', next: null, touches: [{ date: day(1), way: 'sent' }, { date: day(1), way: 'sent' }, { date: day(3), way: 'reply' }, { date: day(3), way: 'note' }], ...stamp } as Lead
    const t = gather(logs({ steps: steps([1]), leads: [lead] }), day(4), name)
    expect([...t.rows.get('letters')!.values]).toEqual([NaN, 2, 0, 0, 0])
    expect([...t.replies]).toEqual([0, 0, 0, 1, 0])
    expect(dayValue(t, 'letters', 3)).toBe('1 reply')
  })
  it('takes days off the gym from the first workout on', () => {
    const v = [...t.rows.get('gym')!.values]
    const first = v.findIndex((x) => !Number.isNaN(x))
    expect(v.slice(first).some(Number.isNaN)).toBe(false)
  })
  it('today counts once you said how it was', () => {
    expect(gather(logs({ steps: steps([1, 2, 3]) }), day(2), name).over).toBe(2)
    expect(gather(logs({ steps: steps([1, 2, 3]), days: [{ id: day(2), date: day(2), sky: 'gold', ...stamp }] }), day(2), name).over).toBe(3)
  })
  it('says of a guess that it is one', () => {
    const at = [...t.rows.get('sleep')!.rough].indexOf(1)
    expect(dayValue(t, 'sleep', at)).toMatch(/^~\d h/)
  })
  it('is empty without anything', () => expect(gather(logs({}), today, name)).toMatchObject({ n: 1, written: 0 }))
  it('one day in the wrong year doesn’t stretch everything', () => expect(gather(logs({ steps: [...steps([1]), { id: 'x', date: '2006-12-01', count: 5, ...stamp }] }), day(3), name).n).toBe(4))
})

describe('which days fit', () => {
  const t = gather(logs({ steps: steps([4000, null, 6000, 9000, 9000, 2000]), days: [{ id: day(2), date: day(2), sky: 'gold', ...stamp }, { id: day(3), date: day(3), sky: 'grey', ...stamp }] }), day(5), name)
  const over = { from: 0, n: 6 }
  it('both ends are in, and a day without a number is neither', () => {
    expect([...answer(t, ask('steps', 6000, null), over, []).state]).toEqual([OTHER, UNKNOWN, FITS, FITS, FITS, OPEN])
    expect([...answer(t, ask('steps', 4000, 6000), over, []).state]).toEqual([FITS, UNKNOWN, FITS, OTHER, OTHER, OPEN])
  })
  it('questions about different rows add up, those about the same are answers beside each other', () => {
    const both = { rules: [...ask('steps', 6000, null).rules, ...ask('sky', 5, 5).rules], after: false }
    expect([...answer(t, both, over, []).state]).toEqual([OTHER, UNKNOWN, FITS, OTHER, UNKNOWN, OPEN])
    expect([...answer(t, { rules: [...ask('sky', 5, 5).rules, ...ask('sky', 2, 2).rules], after: false }, over, []).state].slice(2, 4)).toEqual([FITS, FITS])
  })
  it('weekdays and stretches', () => {
    // 1 December 2026 is a Tuesday.
    expect([0, 1, 2].map((i) => fits(t, ask('weekday', 2, 2).rules, i))).toEqual([FITS, OTHER, OTHER])
    expect([...answer(t, ask('dates', dayNumber(day(1)), dayNumber(day(2))), over, []).state]).toEqual([OTHER, FITS, FITS, OTHER, OTHER, OPEN])
  })
  it('the day after is the day behind the one that fits', () => {
    const a = answer(t, ask('steps', 9000, null, true), over, ['steps'])
    expect([...a.state]).toEqual([UNKNOWN, OTHER, UNKNOWN, OTHER, FITS, OPEN])
    expect([...a.asked]).toEqual([0, 0, 0, 1, 1, 0])
  })
  it('a row this version doesn’t know is not guessed', () => expect(fits(t, ask('mood', 1, null).rules, 2)).toBe(UNKNOWN))
})

describe('how clear a difference is', () => {
  it('uses the middle and the usual ups and downs, so one odd day changes little', () => {
    expect(spreadOf([1, 2, 3], [2, 3, 4])).toBeCloseTo(1.4826 * Math.sqrt(6 / 4))
    const [a, b] = [[90, 92, 95, 91, 94], [60, 65, 61, 70, 66, 64]]
    const odd = compareAmounts([...a, 900], b)
    expect(compareAmounts(a, b).clear).toBeGreaterThan(CLEAR)
    expect(odd.clear).toBeGreaterThan(CLEAR)
    expect(odd.apart).toBeGreaterThan(0)
  })
  it('the same twice is no difference', () => expect(compareAmounts([1, 2, 3, 4], [1, 2, 3, 4])).toEqual({ apart: 0, clear: 0 }))
  it('without any ups and downs only the order counts', () => expect(compareAmounts([2, 2, 2, 2, 2], [1, 1, 1, 1, 1]).clear).toBeCloseTo(3))
  it('mixed is zero for an even mix and grows with the days', () => {
    expect(mixed([1, 4], [2, 3])).toBe(0)
    expect(mixed([5, 6, 7, 8], [1, 2, 3, 4])).toBeCloseTo(2.309, 2)
    expect(mixed([1, 2, 3, 4], [5, 6, 7, 8])).toBeCloseTo(-2.309, 2)
  })
  it('how often there was any', () => {
    expect(compareShares(10, 11, 4, 24).clear).toBeGreaterThan(CLEAR)
    expect(compareShares(3, 6, 8, 20).clear).toBeLessThan(CLEAR)
    expect(compareShares(5, 5, 9, 9)).toEqual({ apart: 0, clear: 0 })
  })
  it('hardly ever finds something in two groups picked blindly', () => {
    let s = 7
    const chance = () => ((s = (s * 48271) % 2147483647) / 2147483647)
    const even = () => Math.sqrt(-2 * Math.log(chance())) * Math.cos(2 * Math.PI * chance())
    const kinds = [even, () => Math.exp(even()), () => Math.floor(chance() * 5), () => (chance() < 0.4 ? 0 : Math.exp(even()))]
    for (const one of kinds) for (const [a, b] of [[5, 20], [10, 17], [40, 120]]) {
      let found = 0
      for (let i = 0; i < 1000; i++) if (compareAmounts(Array.from({ length: a }, one), Array.from({ length: b }, one)).clear >= CLEAR) found++
      expect(found / 1000).toBeLessThan(0.02)
    }
  })
  it('few days say nothing', () => {
    const t = gather(logs({ steps: steps([9000, 9100, 9200, 100, 200, 300, 400, 500, 600, 700]), water: Array.from({ length: 10 }, (_, i) => ({ id: `w${i}`, date: day(i), ml: i < 3 ? 3000 + i : 1000 + i, ...stamp })) }), day(12), name)
    const a = answer(t, ask('steps', 9000, null), { from: 0, n: 13 }, ['steps', 'water'])
    expect([a.lit, a.others, a.unknown, a.clear.length, a.rows.get('water')!.few]).toEqual([3, 7, 2, 0, true])
    expect(silence(a, ask('steps', 9000, null))).toBe('Only 3 days, too few to say anything.')
  })
})

describe('words', () => {
  const t = gather(logs({
    steps: steps(Array.from({ length: 24 }, (_, i) => (i % 2 ? 9100 + (i % 5) * 60 : 6800 + (i % 5) * 60))), water: Array.from({ length: 24 }, (_, i) => ({ id: `w${i}`, date: day(i), ml: i % 2 ? 2500 : 1500, ...stamp })),
  }), day(24), name)
  const q = ask('steps', 9000, null)
  const a = answer(t, q, { from: 0, n: 25 }, ['steps', 'water'])
  it('what differs, with both numbers and both counts, and never why', () => {
    expect(a.clear.map((c) => c.id)).toEqual(['water'])
    expect([moreOrLess(a.clear[0]), findingText(a.clear[0], u)]).toEqual(['More water', { lit: '2.5 l', others: 'the others 1.5 l', from: 'from 12 and 12 days' }])
    expect(wallText(q, a, u)).toBe('On the 12 days I walked 9,000 steps or more: more water, 2.5 l, the others 1.5 l. (Dec 17)')
  })
  it('nothing to compare with is said', () => expect(silence(answer(t, ask('steps', 100, null), { from: 0, n: 25 }, ['water']), q)).toBe('That is all of them, so there is nothing to compare them with.'))
  const said = (text: string) => { const r = readQuestion(text, today, 'kg'); return r.puzzles.length ? r.puzzles.map((p) => `? ${p.words}: ${p.why}`).join() : nameOfQuestion(r, u) }
  it.each([
    ['slept over 7h', 'Days you slept 7 h or more'],
    ['slept 7h 20 or more', 'Days you slept 7 h 20 or more'],
    ['sleep under 6', 'Days you slept 6 h or less'],
    ['slept between 6 and 7.5 h', 'Days you slept 6 to 7 h 30'],
    ['slept 6 to 7 h, 8000 steps', 'Days you slept 6 to 7 h and you walked 8,000 steps or more'],
    ['in bed before 1:30', 'Days you went to bed at 1:30 AM or earlier'],
    ['in bed after 11', 'Days you went to bed at 11:00 PM or later'],
    ['bed by midnight', 'Days you went to bed at 12:00 AM or earlier'],
    ['over 10k steps', 'Days you walked 10,000 steps or more'],
    ['steps < 6,500', 'Days you walked 6,500 steps or less'],
    ['water over 2.5 l', 'Days you drank 2.5 l or more'],
    ['drank less than 1500 ml', 'Days you drank 1.5 l or less'],
    ['weight under 72', 'Days you weighed 72.0 kg or less'],
    ['protein 90', 'Days you ate 90 g of protein or more'],
    ['trained', 'Days you trained'],
    ['no gym', 'Days you didn’t train'],
    ['gym over 60 min', 'Days you trained 1 h or more'],
    ['studied over 2', 'Days you studied 2 h or more'],
    ['didn\'t study', 'Days you didn’t study'],
    ['more than 2 classes', 'Days you had 3 classes or more'],
    ['3 classes or more', 'Days you had 3 classes or more'],
    ['no classes', 'Days you had no classes'],
    ['spent under 200', 'Days you spent ₹200 or less'],
    ['wrote letters', 'Days you wrote letters'],
    ['gold days', 'Golden days'],
    ['good or gold days', 'Good or golden days'],
    ['good or better', 'Good or better days'],
    ['mondays', 'Mondays'],
    ['mon and wed', 'Mondays and Wednesdays'],
    ['weekends', 'Weekend days'],
    ['golden mondays, slept over 8 h', 'Golden Mondays you slept 8 h or more'],
    ['slept over 8 h happily', '? slept over 8 h happily: I don’t understand “happily”.'],
    ['gold days with raj', '? gold days with raj: I don’t understand “raj”.'],
    ['asleep before 1am', 'Days you went to bed at 1:00 AM or earlier'],
    ['the day after slept over 7 h', 'The day after you slept 7 h or more'],
    ['after gold days', 'The day after golden days'],
    ['1 dec to 12 dec', 'Days from Dec 1 to Dec 12'],
    ['1 to 12 dec', 'Days from Dec 1 to Dec 12'],
    ['november', 'Days from Nov 1 to Nov 30'],
    ['last week', 'Days from Dec 7 to Dec 13'],
    ['trained, dec 1 to dec 10', 'Days you trained, from Dec 1 to Dec 10'],
    ['blah', '? blah: I don’t know a row like that.'],
    ['slept', '? slept: How much? Like slept 7 h or more.'],
    ['slept over 7 and under 5', '? under 5: I don’t know a row like that.'],
  ])('%s', (typed, is) => expect(said(typed)).toBe(is))
  it('pounds are kept as kilos', () => expect(readQuestion('weight over 160', today, 'lb').rules[0].from).toBeCloseTo(72.6))
  it('sentences', () => {
    const s = (q: Question, n: number) => plain(sentence(q, n, u))
    expect(s(ask('sleep', 420, null), 11)).toBe('On the 11 days you slept 7 h or more')
    expect(s(ask('sleep', 420, null, true), 10)).toBe('On the 10 days after you slept 7 h or more')
    expect(s({ rules: [...ask('weekday', 1, 1).rules, ...ask('sky', 5, 5).rules, ...ask('gym', 1, null).rules, ...ask('steps', 8000, null).rules], after: false }, 3)).toBe('On the 3 golden Mondays you trained and you walked 8,000 steps or more')
    expect(s(ask('weekday', 1, 1), 1)).toBe('On the one Monday')
    expect(s(ask('steps', 90000, null), 0)).toBe('There were no days you walked 90,000 steps or more')
    expect(s(ask('weekday', 1, 1, true), 4)).toBe('On the 4 days after Mondays')
  })
  it('rounds no finer than is known', () => expect(typicalText('steps', { n: 9, some: 9, typical: 7234, rough: true }, u)).toBe('~7,200'))
})

describe('one thing against another', () => {
  const half = (id: string) => ({ sleep: 450, steps: 7000, spent: 300, study: 60, gym: 5, bed: 100, protein: 80 } as Record<string, number>)[id] ?? null
  const read = (text: string) => {
    const r = readQuestion(text, today, 'kg', half)
    return r.rules.length ? `${nameOfQuestion(r, u)}${r.look ? ` | ${r.look}` : ''}${r.half ? ' ~' : ''}` : `? ${r.puzzles[0]?.words}: ${r.puzzles[0]?.why}`
  }
  it.each([
    ['sleep vs spending', 'Days you slept 7 h 30 or more | spent ~'],
    ['steps versus sleep', 'Days you walked 7,000 steps or more | sleep ~'],
    ['sleep and spending', 'Days you slept 7 h 30 or more | spent ~'],
    ['gym and steps', 'Days you trained | steps'],
    ['do i sleep better when i train', 'Days you trained | sleep'],
    ['Do I sleep better when I train?', 'Days you trained | sleep'],
    ['how do i sleep after gym', 'The day after you trained | sleep'],
    ['when i sleep less do i spend more', 'Days you slept 7 h 30 or less | spent ~'],
    ['do i spend more when i sleep less than 6', 'Days you slept 6 h or less | spent'],
    ['are my days better when i train', 'Days you trained | sky'],
    ['does sleep affect my mood', 'Days you slept 7 h 30 or more | sky ~'],
    ['does study depend on sleep', 'Days you slept 7 h 30 or more | study ~'],
    ['do i eat more protein on days when i train', 'Days you trained | protein'],
    ['how much do i spend on days with no classes', 'Days you had no classes | spent'],
    // What was a question before still is the same one.
    ['gym and study', 'Days you trained and you studied'], ['slept under 7 and gym', 'Days you slept 7 h or less and you trained'], ['in bed after 1:30', 'Days you went to bed at 1:30 AM or later'], ['after gold days', 'The day after golden days'],
    ['do i sleep better when i juggle', '? i juggle: I don’t know a row like that.'], ['sleep vs weight', 'Days you slept 7 h 30 or more | weight ~'], ['letters vs letters', '? letters: That is the same row twice.'],
  ])('%s', (text, says) => expect(read(text)).toBe(says))
  it('a typed question is a new one, and "and" adds to the one there is', () => {
    const q = readQuestion('slept less than 7', today, 'kg')
    const then = (text: string) => nameOfQuestion(meant(readQuestion(text, today, 'kg', half), q), u)
    expect([then('gym days'), then('and gym'), then('and slept over 8'), then('also mondays'), then('+ no gym')]).toEqual(['Days you trained', 'Days you slept 7 h or less and you trained', 'Days you slept 8 h or more', 'Mondays you slept 7 h or less', 'Days you slept 7 h or less and you didn’t train'])
  })
  it('the lines that are shown all work with these days', () => {
    const t = gather(saved, today, name)
    const over = { from: 0, n: t.n }
    const lines = linesFor(t, over, rowIds)
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) expect(answer(t, readQuestion(line, today, 'kg', (id) => middleOf(t, over, id)), over, []).lit).toBeGreaterThanOrEqual(5)
    expect(linesFor(gather(logs({}), today, name), { from: 0, n: 1 }, rowIds)).toEqual([])
  })
})

describe('what is offered to begin with', () => {
  const t = gather(saved, today, name)
  it('comes from your own days, with enough on both sides', () => {
    const list = offersFor(t, { from: t.n - 28, n: 28 }, longText)
    expect(list.map((o) => o.name)).toMatchInlineSnapshot(`
      [
        "Your good and golden days",
        "Nights of 7 h 30 or more",
        "Days you trained",
      ]
    `)
    for (const o of list) expect(o.lit).toBeGreaterThanOrEqual(5)
  })
  it('is nothing without days', () => expect(offersFor(gather(logs({}), today, name), { from: 0, n: 1 }, longText)).toEqual([]))
  it('no question lights nothing up', () => expect(answer(t, NOTHING, { from: 0, n: 40 }, rowIds).lit).toBe(39))
})

describe('a line in a row', () => {
  const t = gather(saved, today, name)
  it.each([['steps', 'from', 7000], ['steps', 'to', 6250], ['sleep', 'from', 450], ['bed', 'to', 90], ['classes', 'from', 2], ['classes', 'to', 0], ['sky', 'from', 4], ['gym', 'from', 60]] as const)('%s, %s %s: what it stands at is what it says', (id, edge, v) => {
    const s = scaleOf(id, t.rows.get(id)!, 0, t.n)
    expect(lineValue(id, s, edge, lineDown(id, s, edge, v))).toBe(v)
  })
  it('back at the edge it came from it is gone', () => {
    const [up, down] = [scaleOf('steps', t.rows.get('steps')!, 0, t.n), scaleOf('sleep', t.rows.get('sleep')!, 0, t.n)]
    expect([lineValue('steps', up, 'from', 1), lineValue('steps', up, 'to', 0), lineValue('sleep', down, 'from', 0), lineValue('sleep', down, 'to', 1)]).toEqual([null, null, null, null])
  })
  it('one big payment doesn’t flatten the others', () => {
    const t = gather(logs({ spends: [...Array.from({ length: 12 }, (_, i) => spend(i, 100 + i)), spend(5, 6000)] }), day(12), name)
    expect(scaleOf('spent', t.rows.get('spent')!, 0, t.n)).toMatchObject({ lo: 0, cut: true })
    expect(scaleOf('spent', t.rows.get('spent')!, 0, t.n).hi).toBeLessThan(200)
  })
  it('all rows fit between the top and the dates in every window, also with lines in some', () => {
    for (const [w, h] of [[1280, 593], [1366, 641], [1440, 820], [1920, 953], [1024, 768]]) for (const lines of [0, 1, 4, 15]) {
      const p = patternPlaces(stageFor(w, h), rowIds.map((_, i) => i < lines))
      expect(p.lanes[0].top).toBeGreaterThanOrEqual(117.9)
      expect(p.lanes.at(-1)!.top + p.lanes.at(-1)!.high).toBeCloseTo(p.base)
      expect(Math.min(...p.lanes.map((l) => l.high))).toBeGreaterThan(35)
    }
  })
  it('a number is read the way it is written', () => {
    expect([readValue('7 h 20', 'sleep', 'kg'), readValue('1:30 AM', 'bed', 'kg'), readValue('11:15 pm', 'bed', 'kg'), readValue('2.5 l', 'water', 'kg'), readValue('8,000', 'steps', 'kg'), readValue('₹1,20,000', 'spent', 'kg'), readValue('?', 'steps', 'kg')]).toEqual([440, 90, -45, 2500, 8000, 120000, null])
  })
})

describe('the order of the rows', () => {
  it('is kept, with what was put away', () => {
    const { shown, away } = readOrder('steps sky -water')
    expect([shown.indexOf('steps') < shown.indexOf('sky'), shown.includes('water'), away]).toEqual([true, false, ['water']])
    expect(readOrder(writeOrder(shown, away))).toEqual({ shown, away })
    expect(writeOrder(rowIds.slice(1), rowIds.slice(0, 1)).length).toBeLessThan(200)
  })
  it('forgets what this version doesn’t know, and by itself is the usual one', () => {
    expect(readOrder('mood steps').shown).toHaveLength(rowIds.length)
    expect(readOrder(undefined)).toEqual({ shown: rowIds, away: [] })
  })
  it('shows four weeks at least, and never more days than there are', () => {
    const t = gather(saved, today, name)
    expect([stretchOf(t, '28', 0), stretchOf(t, '365', 0), stretchOf({ ...t, n: 9 }, '91', 0)]).toEqual([{ from: 12, n: 28 }, { from: 0, n: 40 }, { from: -19, n: 28 }])
  })
})
