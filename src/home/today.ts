import { clock, dayDate, isMoment, type Live, type Snapshot } from '../data/derive'
import { daysBetween } from '../data/dates'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { minutesOf } from '../health/workouts'
import type { Read } from '../todos/words'
import { floorAxis, floorX } from './doors'

/** Something of today, standing on the floor. */
export interface Standing {
  id: string
  x: number
  /** Large in the light, solid when it is done, a dashed outline while it is still to come. */
  as: 'lit' | 'done' | 'open' | 'moment' | 'ghost'
  /** How much of the floor it may take, its name included. */
  room: number
  live?: Live
  draft?: Read
  title: string
  when: string
  /** Its hour, when it has one. */
  at?: number
}
const LEAST = { lit: 120, open: 42, ghost: 90, done: 40, moment: 40 }
/** With less room than this a name can't be read, so only its hour is there. The name comes when you point at it. */
export const NAMED = 70

/** On a very full day things stand far from their hour. Then the hours along the floor would lie. */
export const crowded = (list: Standing[], stage: Stage) => list.some((s) => s.live && !s.live.loose && s.at !== undefined && Math.abs(s.x - floorX(stage, s.at)) > 170)

/** Stands at now on a day without a to-do: the place of the first one. */
export const ADD = 'add'

/** Moves what stands too close apart, each as little as it can: both ways, not only on to later. Sorted by x. */
function apart(list: { x: number; room: number }[]): number[] {
  const groups: { sum: number; n: number; from: number }[] = []
  const before: number[] = []
  let all = 0
  list.forEach((s, i) => {
    before.push(all + s.room / 2)
    all += s.room
    groups.push({ sum: s.x - before[i], n: 1, from: i })
    while (groups.length > 1 && groups.at(-2)!.sum / groups.at(-2)!.n > groups.at(-1)!.sum / groups.at(-1)!.n) {
      const last = groups.pop()!
      groups.at(-1)!.sum += last.sum
      groups.at(-1)!.n += last.n
    }
  })
  return list.map((_, i) => {
    const g = groups.filter((g) => g.from <= i).at(-1)!
    return g.sum / g.n + before[i]
  })
}

/** Places the day along the floor by the hour. What would stand on something else steps aside. */
export function standingOf(stage: Stage, data: Snapshot, lit: string | null, draft: Read | null, today: string, add = false): Standing[] {
  const list: (Standing & { at: number })[] = data.today.map((x, i) => {
    const as = x.id === lit ? 'lit' : isMoment(x) ? 'moment' : x.state === 'done' || x.workout ? 'done' : 'open'
    // Without a time it waits right behind now.
    const at = x.loose ? data.hour + 0.25 + i * 0.001 : (x.plan && x.todo ? x.plan : x.did ?? x.plan)![0]
    const width = x.title.length * (as === 'lit' ? 9.4 : 7.7) + 18
    const room = as === 'lit' ? clamp(width, 124, 216) : as === 'open' ? clamp(width, 82, 132) : as === 'done' ? 56 : 42
    const when = x.loose ? 'Any time' : x.todo?.minutes && data.hour >= x.plan![0] && as === 'lit' ? `until ${clock(x.plan![1])}` : clock(at)
    return { id: x.id, x: floorX(stage, at), at, as, room, live: x, title: x.title, when }
  })
  if (draft) {
    const same = draft.date === today
    const at = draft.time ? minutesOf(draft.time) / 60 : data.hour + 0.5
    const day = daysBetween(today, draft.date)
    const time = draft.time ? clock(at) : same ? 'Any time' : ''
    list.push({
      id: 'ghost', at: same ? at : 99, x: same ? floorX(stage, at) : stage.w, as: 'ghost', room: clamp(draft.text.length * 7.7 + 18, 96, 150), draft, title: draft.text,
      when: same ? time : day === 1 ? 'Tomorrow' : dayDate(day).toLocaleDateString(undefined, { weekday: 'long' }),
    })
  }
  else if (add && !data.today.some((x) => x.todo)) list.push({ id: ADD, at: data.hour, x: floorX(stage, data.hour), as: 'ghost', room: 150, title: 'Add a to-do', when: 'Just start typing' })
  list.sort((a, b) => a.at - b.at)

  // On a very full day things move closer together, what is done first, and what you ate and took is left to the cabinet.
  const left = floorAxis(stage).x0 - 34
  const right = stage.w - 22
  if (list.reduce((sum, s) => sum + LEAST[s.as], 0) > right - left) list.splice(0, list.length, ...list.filter((s) => s.as !== 'moment'))
  for (const group of [['done', 'moment'], ['open', 'ghost', 'lit']]) {
    const over = list.reduce((sum, s) => sum + s.room, 0) - (right - left)
    const give = list.filter((s) => group.includes(s.as)).reduce((sum, s) => sum + s.room - LEAST[s.as], 0)
    if (over <= 0 || give <= 0) continue
    const by = Math.min(1, over / give)
    for (const s of list) if (group.includes(s.as)) s.room -= (s.room - LEAST[s.as]) * by
  }
  // More than fits even then: everything gives the same share, but what is in the light keeps its room.
  const rest = list.filter((s) => s.as !== 'lit')
  const over = list.reduce((sum, s) => sum + s.room, 0) - (right - left)
  const all = rest.reduce((sum, s) => sum + s.room, 0)
  if (over > 0) for (const s of rest) s.room *= Math.max(0.2, 1 - over / all)
  // What has no hour looks for room after now, so that what has one can stand at its own.
  const fixed = list.filter((s) => !(s.live?.loose && s.as === 'open'))
  for (const s of list.filter((s) => !fixed.includes(s))) {
    let free = floorX(stage, data.hour)
    for (const f of fixed) {
      if (f.x - f.room / 2 >= free + s.room) break
      free = Math.max(free, Math.max(f.x, free + (f.x < free ? -f.room / 2 : f.room / 2)) + f.room / 2)
    }
    if (free + s.room > right) continue
    s.x = free + s.room / 2
    fixed.push(s)
    fixed.sort((a, b) => a.x - b.x)
  }
  list.sort((a, b) => a.x - b.x)
  for (const [i, x] of apart(list).entries()) list[i].x = x
  let edge = left
  for (const s of list) {
    s.x = Math.max(s.x, edge + s.room / 2)
    edge = s.x + s.room / 2
  }
  edge = right
  for (const s of [...list].reverse()) {
    s.x = Math.min(s.x, edge - s.room / 2)
    edge = s.x - s.room / 2
  }
  return list
}
