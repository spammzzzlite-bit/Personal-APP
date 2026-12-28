import type { Course, Ifs } from '../college/sums'
import type { Bill, Lead } from '../data/format'
import type { Step } from '../health/useUndo'
import type { Part } from '../money/read'
import type { Said } from '../money/say'
import type { AreaId } from '../modules'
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
  /** Money as it would be written down. `left` couldn't be read. */
  | { is: 'money'; parts: Part[]; reads: Said[]; left?: string[] }
  | { is: 'bill'; bill: Bill }
  /** A subject as it would be. `was` is how it is now, `lit` the mark it is about, and `ifs` what is only supposed. */
  | { is: 'beam'; course: Course; was?: Course; lit?: string; ifs?: Ifs; topics?: string[] }
  /** Someone in Outreach as they would be. `news` when something was just said or written. */
  | { is: 'lead'; lead: Lead; was: Lead | null; news: boolean }
  /** Several things for several pages. */
  | { is: 'several'; all: { title: string; detail: string; area: AreaId | null }[] }
  | { is: 'body' }
  /** For anything else: a title, names with what they are, and if it is a number a day, the last days with the new one as the last. */
  | { is: 'words'; title: string; note?: string; lines?: [name: string, value: string][]; days?: number[] }
