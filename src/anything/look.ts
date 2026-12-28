import type { Step } from '../health/useUndo'
import type { Draft } from '../todos/when'
import type { Found } from './things'

/** What the pane beside the list shows of the chosen row. */
export type Look =
  /** What a day would be with these changes. `left` are the words that couldn't be read. */
  | { is: 'log'; date: string; changes: Step[]; left?: string[] }
  | { is: 'plan'; draft: Draft }
  | { is: 'thing'; found: Found }
  /** `note` is how it was, about to be kept. */
  | { is: 'day'; date: string; note?: { sky: string; text?: string } }
  /** A line for the Wall. */
  | { is: 'line'; text: string }
  | { is: 'body' }
  /** For anything else: a title, names with what they are, and if it is a number a day, the last days with the new one as the last. */
  | { is: 'words'; title: string; note?: string; lines?: [name: string, value: string][]; days?: number[] }
