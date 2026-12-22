import type { AreaId } from './data/sample'

/** Every module, in menu order. How each one stands on the main page is in home/doors.ts. */
export const modules: { id: AreaId; name: string }[] = [
  { id: 'health', name: 'Health' },
  { id: 'college', name: 'College' },
  { id: 'calendar', name: 'Calendar' },
  { id: 'money', name: 'Money' },
]
