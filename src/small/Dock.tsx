import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { stageFor } from '../layout'

/** Where what belongs under your thumb stands: right above the areas, on every page. */
export const DockAt = createContext<HTMLElement | null>(null)
export function Dock({ children }: { children: ReactNode }) {
  const at = useContext(DockAt)
  return at && createPortal(children, at)
}
/** The hooks and the small boxes know a stage. On a page without one they only pass it on. */
export const plainStage = () => stageFor(window.innerWidth, window.innerHeight)
