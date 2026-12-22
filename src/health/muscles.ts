/**
 * The muscles you can log. The ids are written into the saved file, so never rename or reuse
 * one: add new ones, and a log keeps whatever it was saved with.
 */
export const muscles = [
  { id: 'shoulders', name: 'Shoulders' },
  { id: 'chest', name: 'Chest' },
  { id: 'biceps', name: 'Biceps' },
  { id: 'forearms', name: 'Forearms' },
  { id: 'abs', name: 'Abs' },
  { id: 'obliques', name: 'Obliques' },
  { id: 'quads', name: 'Quads' },
  { id: 'traps', name: 'Traps' },
  { id: 'upper-back', name: 'Upper back' },
  { id: 'triceps', name: 'Triceps' },
  { id: 'lower-back', name: 'Lower back' },
  { id: 'glutes', name: 'Glutes' },
  { id: 'hamstrings', name: 'Hamstrings' },
  { id: 'calves', name: 'Calves' },
] as const

export type Muscle = (typeof muscles)[number]['id']

export const muscleName = (id: Muscle) => muscles.find((m) => m.id === id)!.name
export const isMuscle = (id: string): id is Muscle => muscles.some((m) => m.id === id)

/** Where the quick picks start, before your own combinations take over. */
export const starters: { name: string; muscles: Muscle[] }[] = [
  { name: 'Push day', muscles: ['chest', 'shoulders', 'triceps'] },
  { name: 'Pull day', muscles: ['traps', 'upper-back', 'biceps', 'forearms'] },
  { name: 'Leg day', muscles: ['quads', 'glutes', 'hamstrings', 'calves'] },
]
