import { describe, expect, it } from 'vitest'
import { emptyLists, type Meal, type Todo } from '../src/data/format'
import { daysIn } from './front-days'
import { homeLine, nextOn } from '../src/calendar/say'
import { themeAt } from '../src/day/theme'
import { blanksOf, endOf, listed, mealsLeft, NONE, nonesOn, untouched } from '../src/front/evening'
import { HEAD, PAD, roomAim, settingOf, SIZES } from '../src/front/setting'
import { boxOf, lettering } from '../src/wall/pieces'
import { beside, fieldIds, fit, layout, lengthOf, loudOf, pullOf, settle, share, swell, weightsFor, type Boxes, type FieldId } from '../src/front/plan'

const [W, H] = [1536, 875]
const calm = { hour: 14, soon: false, about: null, due: null, letters: 0, bill: null, hungry: false, blanks: [], trained: false, empty: false }
const rest = weightsFor(calm)
const all = [...fieldIds, 'corner'] as const
const area = (b: Boxes) => all.reduce((sum, id) => sum + b[id].w * b[id].h, 0)
/** Every point of the window is in exactly one field. */
const covers = (b: Boxes) => {
  for (let x = 3; x < W; x += 41) for (let y = 3; y < H; y += 37) expect(all.filter((id) => x >= b[id].x && x < b[id].x + b[id].w && y >= b[id].y && y < b[id].y + b[id].h)).toHaveLength(1)
}

describe('the window, divided', () => {
  it('has no gap and nothing over anything, at rest, swollen and on the way to a page', () => {
    for (const id of fieldIds) {
      const b = layout(W, H, rest)
      const pull = pullOf(b, { x: b[id].x + b[id].w / 2, y: b[id].y + b[id].h / 2 })
      expect(pull[id]).toBe(1)
      for (const full of [null, { id, by: 0.4 }, { id, by: 1 }]) {
        const now = layout(W, H, swell(rest, pull), full)
        covers(now)
        expect(area(now)).toBeCloseTo(W * H, 3)
      }
      expect(layout(W, H, rest, { id, by: 1 })[id]).toEqual({ x: 0, y: 0, w: W, h: H })
    }
  })
  it('gives a swollen field more room and every other one still enough for its name', () => {
    const b = layout(W, H, rest)
    for (const id of fieldIds) {
      const now = layout(W, H, swell(rest, pullOf(b, { x: b[id].x + b[id].w / 2, y: b[id].y + b[id].h / 2 })))
      expect(now[id].w * now[id].h).toBeGreaterThan(b[id].w * b[id].h * 1.05)
      for (const f of fieldIds) { expect(now[f].w).toBeGreaterThan(160); expect(now[f].h).toBeGreaterThan(110) }
    }
  })
  it('keeps the field you are on under your hand, but for a hand right at its edge', () => {
    const b = layout(W, H, rest)
    let gone = 0
    let all = 0
    for (let x = 10; x < W; x += 23) for (let y = 10; y < H; y += 19) {
      if (x > b.corner.x && y < b.corner.h) continue
      const at = settle(b, b, x, y)
      const now = layout(W, H, swell(rest, pullOf(b, at)))[at.id]
      const out = Math.max(now.x - x, x - now.x - now.w, now.y - y, y - now.y - now.h)
      expect(out).toBeLessThan(22)
      all++
      if (out > 0) gone++
    }
    expect(gone / all).toBeLessThan(0.02)
  })
  it('makes room for what matters now', () => {
    const of = (s: Partial<typeof calm> & { blanks?: never[] | ['food'] }) => layout(W, H, weightsFor({ ...calm, ...s } as Parameters<typeof weightsFor>[0]))
    const plain = of({})
    expect(of({ due: 1 as never }).college.w * of({ due: 1 as never }).college.h).toBeGreaterThan(plain.college.w * plain.college.h * 1.3)
    expect(of({ hour: 22, blanks: ['food'] }).food.h).toBeGreaterThan(plain.food.h)
  })
  it('brings one field forward as another leaves, and keeps all of them in sight', () => {
    for (const by of [0, 0.3, 0.5, 1]) {
      const b = layout(W, H, rest, [{ id: 'daily', by: 1 - by, most: 0.8 }, { id: 'food', by, most: 0.8 }])
      covers(b)
      for (const id of fieldIds) expect(Math.min(b[id].w, b[id].h)).toBeGreaterThan(24)
    }
    expect(layout(W, H, rest, { id: 'gym', by: 1, most: 0.8 }).gym.w).toBeCloseTo(W * 0.8)
  })
  it('makes the morning, a class, the gym, the evening and the day before an exam different pictures', () => {
    const days: [Partial<typeof calm>, FieldId][] = [[{ hour: 7.5 }, 'calendar'], [{ soon: true }, 'calendar'], [{ hour: 19, soon: true, about: 'gym' as never }, 'gym'], [{ hour: 22.5, blanks: ['food', 'daily', 'gym'] as never }, 'calendar'], [{ hour: 19, due: 1 as never }, 'college']]
    const boxes = days.map(([s, loud]) => { const of = { ...calm, ...s } as Parameters<typeof weightsFor>[0]; expect(loudOf(of)).toBe(loud); return layout(W, H, weightsFor(of)) })
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(fieldIds.reduce((sum, id) => sum + Math.abs(a[id].w * a[id].h - b[id].w * b[id].h), 0) / (W * H)).toBeGreaterThan(0.14)))
  })
  it('walks with the arrow keys to what lies beside', () => {
    const b = layout(W, H, rest)
    expect(beside(b, 'calendar', 'ArrowRight')).toBe('gym')
    expect(beside(b, 'calendar', 'ArrowDown')).toBe('money')
    expect(beside(b, 'calendar', 'ArrowUp')).toBe('calendar')
    expect(beside(b, 'patterns', 'ArrowLeft')).toBe('food')
  })
  it('shares out by weight, but nobody gets less than the least', () => {
    expect(share(100, [1, 1, 2], [0, 0, 0])).toEqual([25, 25, 50])
    expect(share(100, [0.1, 1, 1], [20, 10, 10])).toEqual([20, 40, 40])
  })
  it('keeps the words of a field off each other and in two sizes, however large it is', () => {
    const words: [string, string][] = [['4 days', 'Databases report due. SGPA 9.00 so far.'], ['₹1,11,329', 'in December, of ₹15,000. Hostel rent is due.'], ['Shoulders, biceps and 2 more', '3 days ago, 1 h 8 min.'], ['Nothing yet', '']]
    for (const [w, h] of [[W, H], [1536, 778], [1536, 1152], [1680, 778]]) for (const id of fieldIds) for (const [big, line] of words) for (const near of [false, true]) {
      const box = layout(w, h, near ? swell(rest, { ...rest, ...Object.fromEntries(fieldIds.map((f) => [f, f === id ? 1 : 0])) }) : rest)[id]
      const s = settingOf(id, box, { big, line }, roomAim(id, box, { big, line }, near, false, () => 2), false)
      expect(s.big.top).toBeGreaterThanOrEqual(HEAD - 5)
      expect(s.line.top + s.line.tall - 10 + s.tools.tall).toBeLessThanOrEqual(box.h - PAD + 14)
      if (big !== words[2][0]) expect(SIZES.some((size) => Math.abs(size - s.size) < 0.01) || s.size < SIZES[0]).toBe(true)
    }
  })
  it('sets big words as large as they go', () => {
    const one = fit('Study Physics until 11:00', 500, 200, 200)
    expect(one.lines.join(' ')).toBe('Study Physics until 11:00')
    expect(Math.max(...one.lines.map(lengthOf)) * one.size).toBeLessThanOrEqual(500.1)
  })
})

const today = '2026-12-17'
const at = { created: `${today}T04:00:00.000Z`, changed: `${today}T04:00:00.000Z` }
const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`
const meal = (date: string, time: string): Meal => ({ id: `${date}-${time}`.replace(':', ''), date, time, name: 'Dal', foods: [], ...at })
const todo = (id: string, time: string | null, more: Partial<Todo> = {}): Todo => ({ id, date: today, time, text: `Something ${id}`, kind: 'study', done: null, ...at, ...more })

describe('what comes next', () => {
  const day = daysIn({ classes: [['Physics', 14, 90], ['Economics', 16, 60]], todos: [todo('a', '16:00'), todo('b', '19:30')] }, today)
  const none = daysIn({ classes: [], todos: [] }, '2026-12-18')
  it('is a class as well as a to-do, and not what is spoken of already', () => {
    expect(nextOn(day, 14.1)?.title).toBe('Economics')
    expect(nextOn(day, 16.5)?.title).toBe('Something b')
    expect(nextOn(day, 16.5, 'b')).toBe(null)
  })
  it('is said on Home as in the Calendar, with AM and PM', () => {
    for (const [note, hour, focus, line] of [
      ['1 of 5 done today. Then Something a at 4:00.', 14.1, 'x', '1 of 5 done today. Then Economics at 4:00 PM.'], ['Then Something a at 4:00.', 14.1, 'x', 'Then Economics at 4:00 PM.'],
      ['1 of 5 done today.', 16.5, 'b', '1 of 5 done today.'], ['3 of 3 done today. Tomorrow starts with Rent at 9:00.', 21, null, '3 of 3 done today. Tomorrow starts with Physics at 2:00 PM.'],
    ] as const) expect(homeLine(note, day, day, hour, focus).replace(/\s/g, ' ')).toBe(line)
    expect(homeLine('2 of 2 done today.', none, none, 21, null)).toBe('2 of 2 done today.')
  })
})

describe('the evening', () => {
  it('takes no for an answer, for that day only', () => {
    const of = emptyLists()
    of.meals = [10, 11, 12, 13].flatMap((n) => [meal(day(n), '13:00'), meal(day(n), '20:30')])
    of.water = [{ id: 'w', date: day(15), ml: 500, ...at }]
    of.settings = [{ id: NONE, value: `${today} lunch water`, changed: at.changed }]
    expect(nonesOn(of.settings, today)).toEqual(['lunch', 'water'])
    expect(nonesOn(of.settings, '2026-12-18')).toEqual([])
    expect(nonesOn([], today)).toEqual([])
    expect(mealsLeft(of.meals, today, ['lunch'])).toEqual(['dinner'])
    expect(blanksOf(of, today, nonesOn(of.settings, today)).map((b) => b.words)).toEqual(['dinner'])
    expect(untouched({ ...emptyLists(), settings: of.settings, problem: null } as never)).toBe(true)
  })
  it('says at the end what is still open', () => {
    expect(endOf([]).big).toBe('That’s the day')
    expect(endOf([{ id: 'sky', words: 'how it was' }]).line).toBe('Still pale: how it was.')
  })
  it('has no field at night that looks like one still to be written', () => {
    const light = (c: string) => c.match(/\d+/g)!.map(Number).reduce((a, b) => a + b, 0) / 3
    const t = themeAt(22)
    for (const id of ['calendar', 'college', 'outreach', 'patterns', 'wall']) for (const pale of ['gym', 'food', 'daily', 'money']) expect(light(t[`f-${pale}-pale`]) - light(t[`f-${id}-g`])).toBeGreaterThan(35)
  })
  it('asks for nothing you never wrote down', () => expect(blanksOf(emptyLists(), today)).toEqual([]))
  it('names what you usually write down and today isn’t there', () => {
    const of = emptyLists()
    of.meals = [10, 11, 12, 13].flatMap((n) => [meal(day(n), '13:00'), meal(day(n), '20:30')])
    of.meals.push(meal(today, '13:10'))
    of.steps = [{ id: 's', date: day(15), count: 5000, ...at }]
    of.water = [{ id: 'w', date: day(15), ml: 500, ...at }, { id: 'x', date: today, ml: 500, ...at }]
    expect(blanksOf(of, today).map((b) => b.words)).toEqual(['steps', 'dinner'])
  })
  it('asks for the gym only on a day you go, and for money only if you write it down often', () => {
    const of = emptyLists()
    const workout = (date: string) => ({ id: date, date, start: '18:00', minutes: 60, muscles: ['chest'], ...at }) as never
    of.workouts = [workout(day(9))]
    expect(blanksOf(of, today)).toEqual([])
    of.workouts = [workout(day(10))]
    expect(blanksOf(of, today).map((b) => b.id)).toEqual(['gym'])
    of.spends = [12, 13, 14].map((n) => ({ id: `${n}`, date: day(n), what: 'chai', amount: 20, kind: 'food', ...at }) as never)
    expect(blanksOf(of, today).map((b) => b.id)).toEqual(['gym'])
    of.spends.push({ ...of.spends[0], id: '15', date: day(15) })
    expect(blanksOf(of, today).map((b) => b.id)).toEqual(['gym', 'spent'])
  })
  it('forgets what you gave up', () => {
    const of = emptyLists()
    of.steps = [{ id: 's', date: '2026-11-20', count: 5000, ...at }]
    expect(blanksOf(of, today)).toEqual([])
  })
})

describe('at a glance', () => {
  it('knows an untouched app, also after a choice', () => {
    const of = { ...emptyLists(), problem: null }
    expect(untouched({ ...of, settings: [{ id: 'unit', value: 'lb', changed: at.changed }] })).toBe(true)
    expect(untouched({ ...of, todos: [todo('a', null)] })).toBe(false)
    expect(untouched({ ...of, problem: 'It can’t be read.' })).toBe(false)
  })
  it('lists a few and counts the rest', () => expect(listed(['a', 'b', 'c', 'd'])).toBe('a, b and 2 more'))
})

describe('a poster', () => {
  it('leaves no word alone if it can', () => expect(lettering('Future me is watching.').lines).toEqual(['Future me is', 'watching.']))
  it('keeps every word and every row of its own', () => {
    const text = 'What would this look like if it were easy?\nThen do that, and only that.'
    expect(lettering(text).lines.join(' ')).toBe(text.replace('\n', ' '))
    expect(lettering('Donaudampfschifffahrtsgesellschaft now').lines).toEqual(['Donaudampfschifffahrtsgesellschaft', 'now'])
  })
  it('is never a strip', () => { const b = boxOf({ kind: 'line', text: 'One page.', size: 1 }); expect(b.h / b.w).toBeGreaterThan(0.7) })
})
