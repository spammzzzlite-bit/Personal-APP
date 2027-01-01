import type { Food } from '../data/format'

/** What the page and the server say to each other while Claude works out a meal. */
export interface Ask {
  text: string
  /** A small JPEG, in base64. */
  photo?: string
  /** An estimate to put right, and what is wrong with it. */
  before?: Food[]
  fix?: string
}

export type Trouble = 'missing' | 'old' | 'signed-out' | 'key' | 'limit' | 'busy' | 'offline' | 'slow' | 'nothing' | 'odd' | 'away'
/** One line of the answer. Foods arrive one by one; `done` has them all. */
export type Told =
  | { name: string }
  | { food: Food }
  | { done: { name: string; foods: Food[] } }
  | { trouble: Trouble; text: string }

/** What a meal is called that was only photographed, until Claude has seen it. */
export const PHOTO = 'Meal on a photo'
/** As many foods as fit on the plate. */
export const MOST_FOODS = 8
