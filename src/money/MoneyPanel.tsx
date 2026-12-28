import type { PanelProps } from '../desk/module'
import type { Money } from './useMoney'

export function MoneyPanel({ title }: PanelProps & { it: Money }) {
  return <div className="desk-column"><div className="desk-head"><h1 ref={title} tabIndex={-1}>Money</h1></div></div>
}
