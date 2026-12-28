import type { PanelProps } from '../desk/module'
import type { College } from './useCollege'

export function CollegePanel({ title }: PanelProps & { it: College }) {
  return <div className="desk-column"><div className="desk-head"><h1 ref={title} tabIndex={-1}>College</h1></div></div>
}
