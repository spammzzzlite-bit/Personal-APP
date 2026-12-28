import type { World } from '../anything/world'
import type { Page } from '../Header'
import type { Place } from '../health/sides'

/** Below this the pages are laid out one under the other instead of on a stage. */
export const isSmall = (width: number, height: number) => width < 720 || (width < 1000 && width / height < 0.95)

export interface SmallProps {
  world: World
  page: Page
  place: Place
  /** Opens the line for everything. */
  onAsk: () => void
}
export function Small(_props: SmallProps) {
  return null
}
