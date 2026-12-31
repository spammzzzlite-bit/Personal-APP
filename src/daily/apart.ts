import type { Part } from './line'

export type MealPart = Extract<Part, { is: 'meal' }>
/** The line in two: what can be logged now, and what stays in it: the meals nobody knows yet, and what can't be read. */
export function apart(parts: Part[], known: (p: MealPart) => boolean): { now: Part[]; open: MealPart[]; words: string } {
  const open = parts.filter((p): p is MealPart => p.is === 'meal' && !known(p))
  const stays = parts.filter((p) => p.is === 'puzzle' || (open as Part[]).includes(p))
  return { now: parts.filter((p) => !stays.includes(p)), open, words: stays.map((p) => p.words).join(', ') }
}
/** What Enter does with it, said on the button: "Log the 7, estimate the meal". */
export function doesText(parts: Part[], open: number): string {
  const unclear = parts.filter((p) => p.is === 'puzzle').length
  const now = parts.length - open - unclear
  if (!open) return unclear && now ? `Log ${now > 1 ? `the ${now}` : 'the other'}` : now > 1 ? 'Log all of it' : 'Log it'
  const meals = open > 1 ? `${open} meals` : 'the meal'
  if (!now) return `Estimate ${meals}`
  return `Log ${now > 1 ? `the ${now}` : parts.find((p) => p.is !== 'meal') ? 'the other' : 'one'}, estimate ${meals}`
}
