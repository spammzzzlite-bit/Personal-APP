import type { Ref } from 'react'
import type { Page } from '../Header'
import type { Place } from '../health/sides'
import type { Stage } from '../layout'
import type { Store } from '../data/store'

/** The parts of a page you switch between at the top right, like Day, Week and Timetable. */
export interface Views {
  label: string
  at: string
  all: readonly { id: string; name: string }[]
  go: (id: string) => void
}
/** The ways from one page to a thing on another. */
export interface Links {
  go: (page: Page, place?: Place) => void
  /** A day in the Calendar. */
  day: (date: string) => void
  /** The timetable in the Calendar. */
  timetable: () => void
  /** A day in one of the places of Health. */
  health: (place: Place, date: string) => void
  /** A day in Money, and a subject in College. */
  money: (date: string) => void
  subject: (name: string) => void
}
/** What the hook of every page gives, besides its own things. App holds it, so nothing is lost when you go somewhere else. */
export interface Module {
  store: Store
  said: string | null
  undoable: number
  undo: () => void
  /** Goes up with every change. */
  turn: number
  /** You went somewhere else: let go of what you pointed at and what was half open. What was half written may stay. */
  leave: () => void
  /** After a restore: the old steps no longer fit. */
  forget: () => void
  /** A key while you are on the page. true when it was for this page. Inside a field only Enter, Escape and undo may be. */
  key: (e: KeyboardEvent) => boolean
  /** How it is going, in a few words, for the main page. */
  status: string
  views: Views | null
}
export interface PanelProps {
  stage: Stage
  title: Ref<HTMLHeadingElement>
  onBackups: () => void
  links: Links
}
