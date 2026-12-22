import type { AreaId } from './data/sample'

export interface Module {
  id: AreaId
  name: string
  /**
   * Its hill on the main page: where the top is (share of the width), how far it rises above
   * the ground, and how wide it is. The calendar is the ground itself, so it has none.
   */
  hill: { at: number; rise: number; spread: number } | null
}

/** Every module, in menu order. */
export const modules: Module[] = [
  { id: 'health', name: 'Health', hill: { at: 0.185, rise: 158, spread: 0.17 } },
  { id: 'college', name: 'College', hill: { at: 0.505, rise: 176, spread: 0.18 } },
  { id: 'calendar', name: 'Calendar', hill: null },
  { id: 'money', name: 'Money', hill: { at: 0.825, rise: 146, spread: 0.175 } },
]

/** Hills from the back of the landscape to the front. */
export const depth: AreaId[] = ['college', 'health', 'money']
export const nameOf = (id: AreaId) => modules.find((m) => m.id === id)!.name
