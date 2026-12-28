/** Invented patterns data for tests and screenshots, worked out from the day it is given. `stamp` gives created and changed. */
export function seedPatterns(_today: string, days: string[], stamp: (day: string) => { created: string; changed: string }) {
  return { finds: [{ id: 'f-nights', text: 'Days you slept 7 h 30 or more', rules: [{ row: 'sleep', from: 450, to: null }], ...stamp(days[30]) }] }
}
