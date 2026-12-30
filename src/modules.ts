export type AreaId = 'health' | 'college' | 'calendar' | 'money' | 'outreach' | 'patterns' | 'later'

/** Every module, in menu order. How each one stands on Home is in front/plan.ts. */
export const modules: { id: AreaId; name: string }[] = [
  { id: 'health', name: 'Health' },
  { id: 'college', name: 'College' },
  { id: 'calendar', name: 'Calendar' },
  { id: 'money', name: 'Money' },
  { id: 'outreach', name: 'Outreach' },
  { id: 'patterns', name: 'Patterns' },
  { id: 'later', name: 'Later' },
]
