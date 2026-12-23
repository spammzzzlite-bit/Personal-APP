import type { BarsProps } from '../health/Bars'
import type { Stage } from '../layout'
import { mlText } from './useHabits'
import type { Habits } from './useHabits'

/** What the 28 bars are in Daily: your steps, your water, or how much of your list you took. */
export function useDailyBars(stage: Stage, habits: Habits): BarsProps {
  const { show, today, pinned, back, day, burst, list, dosesBy, first } = habits
  const number = show === 'supplements' ? null : show
  return {
    stage, today, back, day, pinned, burst: burst?.what === show ? burst : null, label: 'The last 28 days',
    floor: show === 'steps' ? 6000 : show === 'water' ? 2000 : Math.max(2, list.length),
    bar: (date) => {
      if (number) {
        const value = habits.amount(number, date)
        return { value, tone: number === 'water' ? 'wet' : undefined, words: value ? (number === 'steps' ? `${value.toLocaleString()} steps` : mlText(value)) : '' }
      }
      const kinds = dosesBy.get(date)?.size ?? 0
      return { value: kinds, words: kinds ? [...dosesBy.get(date)!.values()].map((d) => d[0].name).join(', ').replace(/^(.{52}).+$/, '$1…') : '' }
    },
    line: number ? {
      on: (date) => habits.aimOn(number, date), step: number === 'steps' ? 250 : 100, least: number === 'steps' ? 500 : 250, most: number === 'steps' ? 60_000 : 10_000,
      words: (value) => `Target ${number === 'steps' ? value.toLocaleString() : mlText(value)}`, onPull: (value, done) => habits.aim(number, value, done),
    } : null,
    onHover: habits.setHovered,
    onChoose: habits.choose,
    onRun: habits.look,
    onBack: (to) => habits.setBack((b) => Math.min(to(b), Math.max(b, first))),
  }
}
