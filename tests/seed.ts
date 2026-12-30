/**
 * Four weeks of an invented student's life, for tests and screenshots only. Nothing in the app reads this.
 * It is worked out from the day it is given, without chance, so it is the same every time.
 *
 *   node tests/seed.ts <empty folder> [day, like 2026-12-17]
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { seedCollege } from './seed-college.ts'
import { seedLater } from './seed-later.ts'
import { seedMoney } from './seed-money.ts'
import { seedOutreach } from './seed-outreach.ts'
import { seedPatterns } from './seed-patterns.ts'

const DAY = 86_400_000
const add = (key: string, by: number) => new Date(Date.parse(`${key}T00:00:00Z`) + by * DAY).toISOString().slice(0, 10)
const two = (n: number) => String(n).padStart(2, '0')
const time = (minutes: number) => `${two(Math.floor(minutes / 60))}:${two(Math.round(minutes) % 60)}`

export function seed(today: string) {
  const at = (day: string, hour = 20) => `${day}T${two(hour)}:00:00.000Z`
  const stamp = (day: string) => ({ created: at(day), changed: at(day) })
  const wobble = (i: number, by: number) => Math.round(Math.sin(i * 2.399 + 1) * by)
  const days = Array.from({ length: 40 }, (_, i) => add(today, i - 39))
  const weekday = (key: string) => new Date(`${key}T00:00:00Z`).getUTCDay()

  const splits = [
    { muscles: ['chest', 'shoulders', 'triceps'], lifts: (n: number) => [{ name: 'Bench', weight: 60 + n * 2.5, unit: 'kg', reps: 8 }, { name: 'Overhead press', weight: 35 + n * 1.25, unit: 'kg', reps: 6 }] },
    { muscles: ['traps', 'upper-back', 'biceps', 'forearms'], lifts: (n: number) => [{ name: 'Row', weight: 50 + n * 2.5, unit: 'kg', reps: 10 }] },
    { muscles: ['quads', 'glutes', 'hamstrings', 'calves'], lifts: (n: number) => [{ name: 'Squat', weight: 80 + n * 5, unit: 'kg', reps: 5 }] },
  ]
  const trained = days.filter((d, i) => [1, 2, 4, 6].includes(weekday(d)) && i % 11 !== 5 && d !== today)
  const workouts = trained.map((date, i) => {
    const split = splits[i % 3]
    return { id: `w${i}`, date, start: time(17 * 60 + 30 + wobble(i, 40)), minutes: 60 + wobble(i, 15), rough: i % 2 === 0 || undefined, muscles: split.muscles, lifts: split.lifts(Math.floor(i / 3)), ...stamp(date) }
  })

  const food = (name: string, amount: string, protein: number, carbs: number, fat: number, drawing: string, estimated: string[] = []) => ({ name, amount, protein, carbs, fat, estimated, drawing })
  const oats = [food('Oats with milk', '1 bowl', 14, 54, 9, 'bowl'), food('Banana', '1', 1, 27, 0, 'fruit')]
  const dal = [food('Dal', '1 bowl', 12, 30, 6, 'bowl'), food('Rice', '1 plate', 5, 53, 1, 'rice'), food('Curd', '1 cup', 8, 11, 8, 'bowl')]
  const roti = [food('Paneer sabzi', '1 bowl', 18, 10, 22, 'bowl'), food('Rotis', '3', 9, 54, 4, 'bread')]
  const snack = [food('Peanuts', '1 handful', 8, 5, 14, 'nuts', ['protein', 'carbs', 'fat'])]
  const usuals = [['oats', 'Oats and banana', oats], ['dal', 'Dal rice', dal], ['roti', 'Paneer and roti', roti]].map(([id, name, foods]) => ({ id: `u-${id}`, name, foods, ...stamp(days[2]) }))
  const meals = days.flatMap((date, i) => {
    const day = [
      { name: 'Oats and banana', foods: oats, usual: 'u-oats', time: 9 * 60 + 40 },
      { name: 'Dal rice', foods: dal, usual: 'u-dal', time: 13 * 60 + 20 },
      ...(i % 3 ? [{ name: 'Peanuts', foods: snack, usual: undefined, time: 17 * 60 }] : []),
      { name: 'Paneer and roti', foods: roti, usual: 'u-roti', time: 21 * 60 + 10 },
    ].filter((_, k) => (i * 7 + k * 3) % 13 !== 0)
    return day.filter((m) => date !== today || m.time < 14 * 60).map((m, k) => ({ id: `m${i}-${k}`, date, name: m.name, foods: m.foods, usual: m.usual, time: time(m.time + wobble(i + k, 25)), ...stamp(date) }))
  })

  const weights = days.filter((d, i) => i % 3 !== 1 && d !== today).map((date, i) => ({ id: `kg${i}`, date, time: '09:10', value: Math.round((71.2 + i * 0.05 + wobble(i, 4) / 10) * 10) / 10, unit: 'kg', ...stamp(date) }))
  const steps = days.filter((d) => d !== today).map((date, i) => ({ id: `s${i}`, date, count: 7200 + wobble(i, 3100), ...stamp(date) }))
  const water = days.map((date, i) => ({ id: `wa${i}`, date, ml: date === today ? 750 : 2000 + Math.round(wobble(i, 800) / 250) * 250, ...stamp(date) }))
  const sleeps = days.filter((_, i) => i % 9 !== 4).map((date, i) => ({ id: `n${i}`, date, bed: time(60 + 40 + wobble(i, 45)), up: time(9 * 60 + 10 + wobble(i + 3, 40)), rough: true, ...stamp(date) }))
  const list = [{ id: 'sup-cr', name: 'Creatine', amount: 5, unit: 'g', drawing: 'powder', tint: 'white' }, { id: 'sup-d3', name: 'Vitamin D3', amount: 1, unit: 'capsule', drawing: 'softgel', tint: 'gold' }]
  const supplements = list.map((s) => ({ ...s, ...stamp(days[0]) }))
  const doses = days.flatMap((date, i) => list.filter((_, k) => (i + k * 2) % 5 !== 0 && date !== today).map((s, k) => ({ id: `d${i}-${k}`, date, time: '10:00', supplement: s.id, name: s.name, amount: s.amount, unit: s.unit, drawing: s.drawing, tint: s.tint, ...stamp(date) })))
  const wall = [
    { text: 'Small steps still move you forward.', x: 0.3, y: 0.4 }, { text: 'Do it tired, do it badly, but do it.', x: 0.7, y: 0.35 }, { text: 'Future me is watching.', x: 0.5, y: 0.6 },
  ].map((p, i) => ({ id: `p${i}`, kind: 'line', size: 1, top: i + 1, ...p, ...stamp(days[i]) }))

  const semesters = [{ id: 'sem', from: add(today, -120), until: add(today, 60), ...stamp(days[0]) }]
  const lesson = (id: string, name: string, on: number[], start: string, minutes: number, place: string) => ({ id, semester: 'sem', name, place, days: on, start, minutes, from: null, until: null, off: [], ...stamp(days[0]) })
  const classes = [
    lesson('c-dsa', 'Data Structures', [1, 3, 5], '10:00', 60, 'Room 204'), lesson('c-math', 'Maths III', [1, 2, 4], '11:15', 60, 'Room 110'), lesson('c-phy', 'Physics', [2, 4], '14:00', 90, 'Lab 2'),
    lesson('c-dbms', 'Databases', [3, 5], '12:15', 60, 'Room 204'), lesson('c-eco', 'Economics', [4], '16:00', 60, 'Hall B'),
  ]
  const todo = (id: string, date: string, when: string | null, text: string, kind: string, more: object = {}) => ({ id, date, time: when, text, kind, done: null, ...more, ...stamp(add(date, -3)) })
  const subjects = ['Data Structures', 'Maths III', 'Physics', 'Databases']
  const studied = days.filter((d, i) => i % 7 !== 6 && d !== today).map((date, i) => todo(`st${i}`, date, time(18 * 60 + 30 + wobble(i, 90)), `Study ${subjects[(i * 3) % 4]}`, 'study', { minutes: 60 + (i % 4) * 30, rough: true, done: i % 6 === 5 ? null : { date, time: '23:00' } }))
  const todos = [
    ...studied,
    todo('ex-phy', add(today, 9), '09:30', 'Physics exam', 'study', { minutes: 180 }), todo('ex-math', add(today, 13), '14:00', 'Maths III exam', 'study', { minutes: 180 }),
    todo('due-db', add(today, 4), null, 'Databases report due', 'study'), todo('due-dsa', add(today, 6), null, 'Submit Data Structures assignment', 'study'),
    todo('st-ex', add(today, 1), '17:00', 'Study Physics', 'study', { minutes: 120, for: 'ex-phy' }),
    todo('t1', today, '19:30', 'Push day', 'gym', { minutes: 75 }), todo('t2', today, '21:30', 'Study Physics', 'study', { minutes: 90, for: 'ex-phy' }),
    todo('t3', today, null, 'Pay hostel fees', 'money'), todo('t4', today, null, 'Buy notebooks', 'shop', { done: { date: today, time: '12:10' } }), todo('t5', today, '16:00', 'Call home', 'call', { minutes: 20 }),
  ]
  const routines = [{ id: 'r1', text: 'Revise 20 cards', kind: 'study', time: null, days: [0, 1, 2, 3, 4, 5, 6], from: days[10], until: null, off: [], ...stamp(days[10]) }]
  const breaks = [{ id: 'b1', text: 'Winter break', from: add(today, 20), until: add(today, 30), ...stamp(days[0]) }]
  const skies = ['clear', 'haze', 'gold', 'grey', 'clear', 'storm', 'haze']
  const notes = days.filter((d, i) => d !== today && i % 8 !== 3).map((date, i) => ({ id: date, date, sky: skies[i % 7], ...(i % 5 === 0 ? { text: 'Long day, but the lab finally worked.' } : {}), ...stamp(date) }))
  const targets = [{ id: 'tg1', what: 'protein', date: days[5], value: 120, ...stamp(days[5]) }, { id: 'tg2', what: 'water', date: days[5], value: 2500, ...stamp(days[5]) }]

  return {
    app: 'personal-app', version: 1,
    health: { workouts, meals, usuals, weights, steps, water, sleeps, targets, supplements, doses, wall, todos, routines, semesters, classes, breaks, days: notes, ...seedCollege(today, days, stamp), ...seedMoney(today, days, stamp), ...seedOutreach(today, days, stamp), ...seedPatterns(today, days, stamp), ...seedLater(days, stamp), settings: [{ id: 'weight-unit', value: 'kg', changed: at(days[0]) }] },
  }
}

if (process.argv[1]?.endsWith('seed.ts')) {
  const [, , folder, day = '2026-12-17'] = process.argv
  if (!folder) throw new Error('Say which folder.')
  const file = path.join(folder, 'data.json')
  if (existsSync(file)) throw new Error(`${file} is there already, and is left alone.`)
  mkdirSync(folder, { recursive: true })
  writeFileSync(file, `${JSON.stringify(seed(day), null, 2)}\n`)
  console.log(file)
}
