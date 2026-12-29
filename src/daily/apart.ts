import type { Part } from './line'

export type MealPart = Extract<Part, { is: 'meal' }>
/** The line in two: what can be logged now, and the meals nobody knows yet, with the words that stay in the line for them. */
export function apart(parts: Part[], known: (p: MealPart) => boolean): { now: Part[]; open: MealPart[]; words: string } {
  const open = parts.filter((p): p is MealPart => p.is === 'meal' && !known(p))
  return { now: parts.filter((p) => !(open as Part[]).includes(p)), open, words: open.map((p) => p.words).join(', ') }
}
/** What Enter does with it, said on the button: "Log the 7, estimate the meal". */
export function doesText(parts: Part[], open: number): string {
  const now = parts.length - open
  if (!open) return now > 1 ? 'Log all of it' : 'Log it'
  const meals = open > 1 ? `${open} meals` : 'the meal'
  if (!now || parts.some((p) => p.is === 'puzzle')) return `Estimate ${meals}`
  return `Log ${now > 1 ? `the ${now}` : parts.find((p) => p.is !== 'meal') ? 'the other' : 'one'}, estimate ${meals}`
}
