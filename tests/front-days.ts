import type { Todo } from '../src/data/format'
import type { Day } from '../src/calendar/days'

/** A day as the Calendar has it, with only classes and to-dos that have an hour. */
export function daysIn({ classes, todos }: { classes: [name: string, from: number, minutes: number][]; todos: Todo[] }, date: string): Day {
  return {
    date, off: 0, holiday: null, tasks: [], exams: [], meals: [], weight: null, steps: null, water: null, sleep: null, doses: [], note: null, gaps: [],
    slots: classes.map(([name, from, minutes]) => ({ lesson: { name } as never, from, to: from + minutes / 60, off: false })),
    blocks: todos.map((t) => { const from = Number(t.time!.slice(0, 2)) + Number(t.time!.slice(3)) / 60; return { id: t.id, title: t.text, kind: t.kind, area: 'college', plan: [from, from + 1], did: null, todo: t } }),
  }
}
