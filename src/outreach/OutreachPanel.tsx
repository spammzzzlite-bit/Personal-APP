import type { PanelProps } from '../desk/module'
import type { Outreach } from './useOutreach'

export function OutreachPanel({ title }: PanelProps & { it: Outreach }) {
  return <div className="desk-column"><div className="desk-head"><h1 ref={title} tabIndex={-1}>Outreach</h1></div></div>
}
