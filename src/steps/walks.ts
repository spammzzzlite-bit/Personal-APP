import { LIMITS, type Steps } from '../data/format'

/** Metres in one step, about. */
const STEP = 0.75
export const kmOf = (steps: number) => (steps * STEP) / 1000

/** Famous walks, shortest first. Lengths are about right, which is all they need to be. The ids are permanent. */
export const walks = [
  { id: 'golden-gate', name: 'Golden Gate Bridge', where: 'San Francisco', km: 2.7 },
  { id: 'marine-drive', name: 'Marine Drive', where: 'Mumbai', km: 3.6 },
  { id: 'central-park', name: 'Central Park loop', where: 'New York', km: 9.8 },
  { id: 'inca-trail', name: 'Inca Trail', where: 'Machu Picchu', km: 43 },
  { id: 'hadrians-wall', name: 'Hadrian’s Wall Path', where: 'England', km: 135 },
  { id: 'mont-blanc', name: 'Tour du Mont Blanc', where: 'The Alps', km: 170 },
  { id: 'camino', name: 'Camino de Santiago', where: 'Spain', km: 770 },
] as const
export type Walk = (typeof walks)[number]
export const walkOf = (id: string | undefined): Walk | undefined => walks.find((w) => w.id === id)

export const total = (steps: Steps[]) => steps.reduce((sum, s) => sum + s.count, 0)

/** All your steps laid end to end: the walks they have finished, and the one you are on. */
export function journey(steps: Steps[]): { done: Walk[]; now: Walk | null; km: number; all: number } {
  const all = kmOf(total(steps))
  let left = all
  const done: Walk[] = []
  for (const w of walks) {
    if (left < w.km) return { done, now: w, km: left, all }
    left -= w.km
    done.push(w)
  }
  return { done, now: null, km: left, all }
}
export const kmText = (km: number) => (km < 10 ? (Math.round(km * 10) / 10).toString() : Math.round(km).toLocaleString())

/** Reads "6200", "6,200", "6.2k", and "+1500" on top of what is there. */
export function readSteps(text: string, now: number): number | null {
  const found = text.trim().match(/^(\+)?\s*(\d[\d.,\s]*)(k)?$/i)
  if (!found) return null
  const [, plus, digits, k] = found
  const count = Math.round(k ? Number(digits.replace(',', '.')) * 1000 : Number(digits.replace(/[.,\s]/g, '')))
  const sum = count + (plus ? now : 0)
  return Number.isFinite(sum) && sum >= 0 && sum <= LIMITS.steps ? sum : null
}
