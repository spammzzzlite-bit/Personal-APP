import { addDays, minutesNow } from '../data/dates'
import { longText, nightsTo, offered, spanText, usualOf } from '../daily/sleep'
import { litres, mlText } from '../daily/useHabits'
import type { Part } from '../daily/line'
import { kcalText, mealsOn } from '../food/meals'
import { slotOf, slots } from '../food/slots'
import { minutesOf, timeOf } from '../health/workouts'
import { join } from '../calendar/say'
import type { Reading, Undoer } from './readers'
import type { World } from './world'

/** From this hour on the day is written down. */
const EVENING = 20
const GLUG = 500

/** What you probably want to write down right now: only what is usual for you at this hour and isn't there yet. Never more than a few, and nothing is ever asked twice in other words. */
export function likely(world: World): (Reading & { by: Undoer[] })[] {
  const { today, hour, daily, food } = world
  const out: (Reading & { by: Undoer[] })[] = []
  const log = (key: string, title: string, detail: string, said: string, parts: Part[]) => {
    const { changes } = daily.changesFor(parts, today)
    if (changes.length) out.push({ key, area: 'health', by: ['daily'], title, detail, sure: 1, look: { is: 'log', date: today, changes }, does: () => { daily.log(parts, today); return said } })
  }

  if (!daily.sleptBy.has(today)) {
    const night = offered(usualOf(nightsTo(daily.sleptBy, today, 14)), daily.latestOn(today))
    if (night) log('slept', 'Slept as usual', `${spanText(night)}, ${longText(night.to - night.from)}`, 'Logged your night.', [{ is: 'sleep', words: '', night }])
  }

  const now = timeOf(minutesNow())
  const slot = slotOf(now)
  const had = mealsOn(food.meals, today)
  const usual = (food.offers[slot] ?? []).find((o) => !had.some((m) => m.name === o.name))
  if (usual && !had.some((m) => slotOf(m.time) === slot)) {
    const name = slots.find((s) => s.id === slot)!.name.toLowerCase()
    log('meal', `Had ${usual.name}`, `${kcalText(usual.foods)}, usual for ${name}`, `Logged ${usual.name}.`, [{ is: 'meal', words: '', name: usual.name, slot, ready: usual }])
  }

  const left = daily.untaken(today)
  const times = [...daily.dosesBy].filter(([date]) => date < today && date >= addDays(today, -14)).flatMap(([, of]) => [...of.values()].flat().map((d) => minutesOf(d.time))).sort((a, b) => a - b)
  // Before the hour you usually take them there is nothing to say.
  if (left.length && (!times.length || minutesNow() >= times[times.length >> 1] - 60)) {
    const names = join(left.map((s) => s.name))
    const all = left.length === daily.list.length
    log('took', left.length === 1 ? `Took ${names}` : all ? 'Took all' : 'Took the rest', left.length === 1 ? '' : names, `Logged ${names}.`, left.map((of) => ({ is: 'dose', words: '', of, amount: of.amount })))
  }

  const ml = daily.waterBy.get(today)?.ml ?? 0
  if ([...daily.waterBy.keys()].some((d) => d >= addDays(today, -14))) {
    log('water', `Drank ${mlText(GLUG)}`, ml ? `${mlText(ml)}, then ${litres(ml + GLUG)}` : 'the first today', `Logged ${mlText(GLUG)} of water.`, [{ is: 'water', words: '', ml: ml + GLUG }])
  }
  return hour >= EVENING ? out : out.slice(0, 4)
}

/** Lines to begin with, for an app that knows nothing yet. */
export const TRIES = ['slept 1 to 9, 8200 steps', 'chai 20', 'push day 1h', 'pay rent 8pm', 'physics exam 14 jan 9am', 'wrote to kite labs']
