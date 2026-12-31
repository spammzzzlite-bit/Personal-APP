import { TURN } from '../data/dates'

/* What Daily says in its headline: the one thing it asks now, and once it asks nothing, the day in a few words. Only numbers and words, with tests. */

/** The parts of a day, in the order the line runs through them. */
export const PARTS = ['sleep', 'weight', 'water', 'steps', 'supplements'] as const
export type Ask = (typeof PARTS)[number]
/** The four with a number of their own. */
export type Num = Exclude<Ask, 'supplements'>

export interface Usual { middle: number; /** Half of the days are nearer to it than this. */ give: number; days: number }
const middle = (all: number[]) => { const s = [...all].sort((a, b) => a - b); const i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2 }
/** Fewer days than this say nothing about what is usual. */
export const ENOUGH = 4
/** What is usual among some days, and how far a day typically is from it. */
export function usualIn(values: number[], by: number): Usual | null {
  if (values.length < ENOUGH) return null
  const m = middle(values)
  const round = (x: number) => Math.round(Math.round(x / by) * by * 100) / 100
  return { middle: round(m), give: Math.max(by, round(middle(values.map((v) => Math.abs(v - m))))), days: values.length }
}
/** The same words for all four, and shorter where there is little room. */
export const usualText = (u: Usual | null, say: (n: number) => string, brief = false) => (u ? `Usually ${say(u.middle)}${brief ? ' ±' : ', give or take'} ${say(u.give)}` : null)

export interface Open {
  /** The clock, in hours. A day that is over is asked about as in the evening. */
  hour: number
  /** What is there already, what you write down at all these days, and what there was none of or you said not now to. */
  has: ReadonlySet<Ask>
  uses: ReadonlySet<Ask>
  not: ReadonlySet<Ask>
}
/** What a day adds up to is known when it is over. */
export const EVENING = 20
/** What can only be measured or counted. A bare Enter never saves one: it says there was none, in these words, on Home as well. */
export const NONE_OF: Partial<Record<Ask, string>> = { weight: 'Didn’t weigh', steps: 'Not counted', water: 'None today' }
/** What is open now, in order. The night and the scale belong to the morning, the rest to the evening. */
export const openNow = ({ hour, has, uses, not }: Open): Ask[] => PARTS.filter((a) => uses.has(a) && !has.has(a) && !not.has(a) && (a === 'sleep' || a === 'weight' || hour >= EVENING || hour < TURN))

export const asleep = 'How did you sleep?'
/** The question, in as few words as it takes. */
export function questionOf(ask: Ask, left: string[] = []): string {
  if (ask === 'sleep') return asleep
  if (ask === 'weight') return 'What did you weigh?'
  if (ask === 'water') return 'How much did you drink?'
  if (ask === 'steps') return 'How far did you walk?'
  if (left.length === 1 && left[0].length < 17) return `Did you take ${left[0]}?`
  const names = left.length > 1 ? `${left.slice(0, -1).join(', ')} and ${left.at(-1)}` : left[0] ?? ''
  return names && names.length < 30 ? `${names}?` : 'What did you take?'
}

export type Told = Partial<Record<'sleep' | 'steps' | 'water', { is: number; usual: Usual | null }>>
/** The day in a few words, against your own days and never against a goal. Less than usual is never held against you. null when there is too little to say anything. */
export function inWords(told: Told): string | null {
  const all = Object.values(told).filter((t) => t.usual)
  if (!all.length) return null
  const found: { by: number; words: string }[] = []
  const { sleep, steps, water } = told
  if (sleep?.usual) {
    const by = sleep.is - sleep.usual.middle
    if (Math.abs(by) >= 45) found.push({ by: Math.abs(by) / 60, words: by > 0 ? 'a long night' : 'a short night' })
  }
  const times = (t: Told['steps'], more: string, less: string | null) => {
    if (!t?.usual) return
    const r = t.is / t.usual.middle
    const words = r >= 1.4 ? more : r <= 0.6 ? less : null
    if (words) found.push({ by: Math.abs(Math.log2(r)) * 1.5, words })
  }
  times(steps, 'a long walk', 'a quiet day')
  times(water, 'a lot of water', null)
  const words = found.sort((a, b) => b.by - a.by).slice(0, 2).map((f) => f.words)
  // The night came first.
  if (words[1]?.endsWith('night')) words.reverse()
  if (!words.length) return all.length > 1 ? 'Much like most days' : sleep ? 'A night like most' : 'A day like most'
  return `${words[0][0].toUpperCase()}${words[0].slice(1)}${words[1] ? `, ${words[1]}` : ''}`
}
/** One step up or down in each of them, as the arrows take it, and the far one with Shift. */
export const STEPS_BY: Record<Num, [number, number]> = { sleep: [15, 60], weight: [0.1, 1], water: [250, 50], steps: [500, 100] }
