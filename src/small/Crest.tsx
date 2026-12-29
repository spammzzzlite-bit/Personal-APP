import { useMemo, useRef, type ReactNode } from 'react'
import { useHeadline, type Head } from '../desk/headline'

/** The head of a page in a narrow window: the headline, what it is about and often the one line, on the pigment of its field on Home, edge to edge. */
export function Crest({ className = '', children }: { className?: string; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  const wide = Math.min(680, window.innerWidth) - 34
  useHeadline(el, useMemo((): Head => ({ tall: 200, wide, rows: 1, most: 46, least: 30 }), [wide]))
  return <div ref={el} className={`s-crest on-field ${className}`}>{children}</div>
}
