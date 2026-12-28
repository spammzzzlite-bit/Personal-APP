import type { PanelProps } from '../desk/module'
import type { Patterns } from './usePatterns'

export function PatternsPanel({ title }: PanelProps & { it: Patterns }) {
  return <div className="desk-column"><div className="desk-head"><h1 ref={title} tabIndex={-1}>Patterns</h1></div></div>
}
