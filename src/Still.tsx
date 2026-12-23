import { memo, type ReactNode } from 'react'

/**
 * What is in it is only drawn again when something in `on` has changed. App holds what every page remembers, so without
 * this, moving the pointer over one page would draw all the others again too.
 */
export const Still = memo(
  ({ children }: { on: readonly unknown[]; children: ReactNode }) => children,
  (a, b) => a.on.length === b.on.length && a.on.every((x, i) => Object.is(x, b.on[i])),
)
