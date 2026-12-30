import { describe, expect, it, vi } from 'vitest'
import type { Workout } from '../src/data/format'
import { isGyms, readTyped } from '../src/health/useGym'
import { nameFor } from '../src/health/workouts'
import { untilNow, usualOf } from '../src/daily/sleep'
import { isMorning } from '../src/daily/useHabits'

vi.hoisted(() => Object.assign(globalThis, { window: { location: { hash: '' }, addEventListener() {}, matchMedia: () => ({ matches: true }) }, document: { querySelector: () => null } }))
vi.mock('../src/data/store', () => ({ useStore: () => null, saveWorkout() {}, removeWorkout() {} }))
const today = '2026-12-17'
const at = { created: `${today}T01:00:00.000Z`, changed: `${today}T01:00:00.000Z` }
const push: Workout = { id: 'w1', date: '2026-12-14', start: '18:00', minutes: 60, muscles: ['shoulders', 'chest', 'triceps'], lifts: [{ name: 'Bench', weight: 75, unit: 'kg', reps: 8 }, { name: 'Dips', weight: null, unit: 'kg', reps: 12 }], ...at }
const legs: Workout = { ...push, id: 'w2', date: '2026-12-12', muscles: ['quads', 'glutes', 'hamstrings', 'calves'], lifts: [{ name: 'Squat', weight: 105, unit: 'kg', reps: 5 }] }
const read = (line: string, sure: string[] = [], workouts = [push, legs]) => readTyped(line, { workouts, unit: 'kg', today, pinned: null, sure })!
const said = (line: string, sure?: string[], workouts?: Workout[]) => {
  const t = read(line, sure, workouts)
  const p = !t.why && t.part
  return [p ? [nameFor(p.muscles), p.time ?? p.part, p.minutes, ...p.lifts.map((l) => `${l.name} ${l.weight ?? ''}x${l.reps ?? ''}`)].filter(Boolean).join(', ') : '-', ...t.bits.map((b) => `? ${line.slice(b.from, b.to)}${b.offer ? ` > ${b.offer.line}` : ''}`), ...(t.offer ? [`+ ${t.offer.line}`] : [])].join(' ')
}

describe('the line of the gym, piece by piece', () => {
  it.each([
    ['bench 700x8 push day', 'Push day ? bench 700x8 > bench 70x8 push day'],
    ['push day bench 70x8', 'Push day, Bench 70x8'],
    ['push day 1h evening bench 70x8 dips 12', 'Push day, evening, 60, Bench 70x8 ? dips 12'],
    ['push day bench 80x5 ohp 45x6', 'Push day, Bench 80x5, Ohp 45x6'],
    ['push day, bench 8x70', 'Push day ? bench 8x70 > push day, bench 70x8'],
    ['leg day squat 5x5 1h', 'Leg day, 60 ? squat 5x5 > leg day squat 105x5 1h'],
    ['legs squat 1050x5', 'Leg day ? squat 1050x5 > legs squat 105x5'],
    ['psh day 1h', '- ? psh > push day 1h'],
    ['push day 1h evenign', 'Push day, 60 ? evenign > push day 1h evening'],
    ['legs 45', 'Leg day ? 45 > legs 45 min'],
    ['push day with some weird words 1h', 'Push day, 60 ? with some weird words'],
    ['push day 1h evening ohp 45x6', 'Push day, evening, 60, Ohp 45x6'],
    ['legs with raj 1h', 'Leg day, 60 ? with raj'],
    ['bench 700x8', '- ? bench 700x8 > bench 70x8'],
    ['bench 80x5', '- + push day, bench 80x5'],
    ['leg press 200x10, legs 1h', 'Leg day, 60, Leg press 200x10'],
    ['deadlift 1200x5 pull day', 'Pull day ? deadlift 1200x5 > deadlift 120x5 pull day'],
    ['bench 60x8 push day', 'Push day, Bench 60x8'],
    ['kal push day bench 700x8', 'Push day ? bench 700x8 > kal push day bench 70x8'],
    ['push day 70x8', 'Push day ? 70x8'],
  ])('%s', (line, is) => expect(said(line)).toBe(is))
  it('what is right as it stands counts', () => expect(said('bench 700x8 push day', ['bench 700x8'])).toBe('Push day, Bench 700x8'))
  it('what is taken is clear', () => {
    for (const line of ['bench 700x8 push day', 'legs 45', 'psh day 1h', 'push day, bench 8x70', 'bench 80x5']) {
      const t = read(line)
      const next = read((t.offer ?? t.bits[0].offer)!.line)
      expect([line, next.bits, next.why]).toEqual([line, [], null])
    }
  })
  it('it is never another page’s', () => {
    for (const line of ['bench 700x8 push day', 'legs 45', 'push day weird thing', 'bench 80x5']) expect(isGyms(read(line))).toBe(true)
    for (const line of ['chai 20', '8200 steps', 'push day 1h, 8200 steps', 'leg day tomorrow 6pm', 'cardio 30 min', 'ran 5 km', 'when did i last train legs', 'call raj 5pm', 'push day 1h, chai 20']) expect([line, isGyms(read(line))]).toEqual([line, false])
  })
  it('a workout that is there takes a lift, and only what isn’t clear stays', () => {
    const t = read('bench 82x5, dips 8x70', [], [{ ...push, date: today }])
    expect([t.to?.id, t.part?.lifts.map((l) => l.name), t.bits.map((b) => b.words)]).toEqual(['w1', ['Bench'], ['dips 8x70']])
  })
})
it('alone on a day with a workout, it waits for its number', () => {
  const t = read('bench 700x8', [], [{ ...push, date: today }])
  expect([t.part, t.to, t.why, t.bits[0].offer?.name]).toEqual([null, null, '“bench 700x8”: Last time 75 kg × 8.', '70 × 8?'])
})
describe('the night in the morning', () => {
  const habit = usualOf([95, 100, 105, 110].map((from, i) => ({ from, to: from + 450, date: `2026-12-1${i}` })) as never)!
  it.each([[8 * 60 + 40, [105, 510]], [9 * 60 + 40, null], [5 * 60, null]])('up at %s', (now, is) => {
    const n = untilNow(habit, now)
    expect(n && [n.from, n.to]).toEqual(is)
  })
  it('is asked from six until noon', () => expect([359, 360, 719, 720, 1500].map(isMorning)).toEqual([false, true, true, false, false]))
})
