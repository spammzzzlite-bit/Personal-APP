import type { Taken } from '../health/useUndo'
import type { useCalendar } from '../calendar/useCalendar'
import type { College } from '../college/useCollege'
import type { Habits } from '../daily/useHabits'
import type { LaterState } from '../later/useLater'
import type { Links } from '../desk/module'
import type { FoodState } from '../food/useFood'
import type { Gym } from '../health/useGym'
import type { Money } from '../money/useMoney'
import type { Outreach } from '../outreach/useOutreach'
import type { Patterns } from '../patterns/usePatterns'
import type { TodoState } from '../todos/useTodos'
import type { WallState } from '../wall/useWall'

/** Everything the app knows and can do, for what reaches over all of its pages. */
export interface World {
  today: string
  hour: number
  gym: Gym
  food: FoodState
  daily: Habits
  wall: WallState
  todos: TodoState
  calendar: ReturnType<typeof useCalendar>
  college: College
  money: Money
  outreach: Outreach
  patterns: Patterns
  later: LaterState
  links: Links
  /** The day whose “What else did you do?” is being answered: what is said without a verb or an hour was done then. */
  asked?: string
  /** The day the words are about when they don't name one: the one the page shows they were typed on, or the one in front of the line. */
  on?: string
  openBackups: () => void
  /** The one history of the app. Both say what they did, and where. */
  history: {
    undo: () => string
    redo: () => string
    next: () => Taken | null
    again: () => Taken | null
  }
}
