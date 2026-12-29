import { describe, expect, it } from 'vitest'
import { keptBy } from '../src/data/derive'
import type { Todo, Workout } from '../src/data/format'
import { planOn, saidMuscles } from '../src/health/plans'
import { nameFor, picksInPlace } from '../src/health/workouts'
import { starters } from '../src/health/muscles'

const at = (h: number) => ({ created: `2026-12-17T0${h}:00:00.000Z`, changed: `2026-12-17T0${h}:00:00.000Z` })
const plan = (text: string, more: Partial<Todo> = {}) => ({ id: text, date: '2026-12-17', time: '19:30', minutes: 75, text, kind: 'gym', done: null, ...at(1), ...more }) as Todo
let n = 0
const did = (name: string, date = '2026-12-17', start = '18:00') => ({ id: `w${n++}`, date, start, minutes: 60, muscles: starters.find((s) => s.name === name)!.muscles, ...at(5) }) as Workout

describe('what a plan for the gym says', () => {
  it.each([['Push day', 'Push day'], ['push', 'Push day'], ['Leg day with Raj', 'Leg day'], ['chest day', 'Chest'], ['Gym: legs', 'Leg day'], ['Gym', null], ['Workout', null], ['train with Raj', null]])('%s', (text, name) => expect(saidMuscles(text) && nameFor(saidMuscles(text)!)).toBe(name))
})
describe('a plan and what was done', () => {
  const legs = did('Leg day'), push = did('Push day')
  it('is done by its own workout, or by any when it only says gym', () => {
    expect([...keptBy([plan('Push day')], [push])]).toEqual([['Push day', push.id]])
    expect([...keptBy([plan('Gym')], [legs])]).toEqual([['Gym', legs.id]])
  })
  it('a different workout leaves it open', () => {
    const todos = [plan('Push day')]
    expect([...keptBy(todos, [legs])]).toEqual([])
    expect(planOn(todos, keptBy(todos, [legs]), '2026-12-17')).toMatchObject({ time: '19:30', minutes: 75, muscles: ['chest', 'shoulders', 'triceps'].sort((a, b) => ['shoulders', 'chest', 'triceps'].indexOf(a) - ['shoulders', 'chest', 'triceps'].indexOf(b)) })
    expect(planOn(todos, keptBy(todos, [legs, push]), '2026-12-17')).toBeNull()
    expect(planOn(todos, new Map(), '2026-12-16')).toBeNull()
  })
})
it('the picks stay where they are, whatever you log', () => {
  const names = (list: Workout[]) => picksInPlace(list, '2026-12-17', 3).map((p) => p.name)
  const log = [did('Leg day', '2026-12-10'), did('Leg day', '2026-12-13')]
  expect([names([]), names(log), names([...log, did('Pull day', '2026-12-14'), did('Pull day'), did('Pull day')])]).toEqual(Array(3).fill(['Push day', 'Pull day', 'Leg day']))
})
