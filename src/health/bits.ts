import { apart } from '../anything/match'
import { LONE, readGym, readLine, type Part } from '../daily/line'
import type { Unit, Workout } from '../data/format'
import { convert } from '../weight/trend'
import { SETS_ROW, historyOf, readLift, sameLift, setText, type History } from './lifts'
import { isMuscle } from './muscles'
import { nameFor } from './workouts'

/* The line of the gym, piece by piece: what is understood counts at once, and only what isn't clear is asked about. */

/** A piece that isn't clear. */
export interface Bit {
  words: string
  /** Where it stands in the line. */
  from: number
  to: number
  why: string
  /** The nearest that makes sense: what stands there after one click, and how the button says it. */
  offer: { line: string; name: string } | null
  /** It can be read as it is, and is only far from what it was so far. */
  sure: string | null
}
export interface Known { workouts: Workout[]; unit: Unit; day: string; latest: number; /** What you said was right as it stands. */ sure: readonly string[] }

const PAIR = /^(.*?)\s*(\d+(?:[.,]\d+)?)\s*(kg|lbs?)?\s*[x×*]\s*(\d+)(?:\s*(?:kg|lbs?|reps?))?$/i
const TIMES = /\d\s*(?:kg|lbs?)?\s*[x×*]\s*\d/i
/** Words that belong to the workout, and to no exercise. */
const WHEN = /\b(?:day|morning|afternoon|evening|night|tonight|today)\b/i
/** Little words go with what comes after them: "with raj". */
const LITTLE = /\s+(?:with|some|the|a|an|my|at|in|for|of|to|only|just|then)$/i
/** More than this many times the last one is a slip of a finger, and more than this in kg nobody lifts. */
const [FAR, MOST] = [2.5, 600]
/** What a slip can have been meant as. */
const NAMES = ['push day', 'pull day', 'leg day', 'push', 'pull', 'legs', 'chest', 'back', 'shoulders', 'arms', 'biceps', 'triceps', 'forearms', 'traps', 'abs', 'core', 'quads', 'hamstrings', 'glutes', 'calves', 'morning', 'afternoon', 'evening', 'night', 'upper body', 'lower body', 'full body']

interface Chunk { words: string; is: 'gym' | 'lift' | null }
/** One stretch of words, taken apart so that as few as possible stay unread. */
function cutUp(piece: string, k: Known, had: History[]): Chunk[] {
  const w = piece.split(/\s+/).filter(Boolean)
  if (w.length > 40) return [{ words: piece, is: null }]
  const best: { cost: number; from: number; is: Chunk['is'] }[] = [{ cost: 0, from: 0, is: null }]
  for (let to = 1; to <= w.length; to++) {
    best[to] = { cost: best[to - 1].cost + 1, from: to - 1, is: null }
    for (let from = Math.max(0, to - 9); from < to; from++) {
      const words = w.slice(from, to).join(' ')
      const lift = (TIMES.test(words) || SETS_ROW.test(words)) && !WHEN.test(words) ? readLift(words, k.unit) : null
      const cost = best[from].cost + (lift ? (had.some((h) => sameLift(h.name, lift.name)) ? 0.001 : 0.02) : readGym(words, k) ? 0.01 : 9)
      if (cost < best[to].cost) best[to] = { cost, from, is: lift ? 'lift' : 'gym' }
    }
  }
  const out: Chunk[] = []
  for (let to = w.length; to > 0; to = best[to].from) {
    const words = w.slice(best[to].from, to).join(' ')
    if (out[0] && !best[to].is && !out[0].is) out[0].words = `${words} ${out[0].words}`
    else out.unshift({ words, is: best[to].is })
  }
  for (const [i, c] of out.entries()) {
    const next = out[i + 1]
    if (c.is === 'gym' && next && !next.is) for (let m = c.words.match(LITTLE); m; m = c.words.match(LITTLE)) [c.words, next.words] = [c.words.slice(0, m.index), `${m[0].trim()} ${next.words}`]
  }
  return out
}

/** "700x8" when it was 75 last time: 70. Only what one slip explains, and nearest to the last one. */
function slipOf(weight: number, last: number): number | null {
  const t = String(weight)
  const [whole, part = ''] = t.split('.')
  const tries = [...[...whole].map((_, i) => whole.slice(0, i) + whole.slice(i + 1) + (part && `.${part}`)), ...(part ? [] : [1, 2].map((n) => `${t.slice(0, -n)}.${t.slice(-n)}`)), `${t}0`]
    .map(Number).filter((n) => n > 0 && n >= last * 0.6 && n <= last * 1.6)
  return tries.sort((a, b) => Math.abs(Math.log(a / last)) - Math.abs(Math.log(b / last)))[0] ?? null
}
const near = (had: History[], name: string) => had.find((h) => sameLift(h.name, name.trim()))
/** Why a piece isn't clear, and what it may have been. */
function about(words: string, k: Known, had: History[]): { why: string; offer: { words: string; name: string } | null; sure: boolean } | null {
  const lift = readLift(words, k.unit)
  const m = words.match(PAIR)
  const was = near(had, lift?.name ?? m?.[1] ?? '')?.latest.lift
  const last = was?.weight ? convert(was.weight, was.unit, (lift?.unit ?? k.unit)) : null
  const swap = (weight: number, reps: number | null, name = m?.[1] ?? '') => ({ words: `${name} ${weight}${m?.[3] ?? ''}x${reps ?? 1}`.trim(), name: `${weight} × ${reps ?? 1}?` })
  if (lift) {
    const { weight, reps } = lift
    if (weight === null || !m || (last ? weight <= last * FAR : convert(weight, lift.unit, 'kg') <= MOST)) return null
    const to = slipOf(weight, last ?? weight / 10)
    return { why: was ? `Last time ${setText(was)}.` : `${weight} ${lift.unit} is a lot.`, offer: to ? swap(to, reps) : null, sure: true }
  }
  if (m) {
    const [a, b] = [Number(m[2].replace(',', '.')), Number(m[4])]
    if (!/\p{L}/u.test(m[1])) return { why: 'Which exercise?', offer: null, sure: false }
    if (b > a && a <= 15 && b > 30) return { why: 'The weight comes first.', offer: swap(b, a), sure: false }
    if (a <= 5 && last) return { why: 'That reads as sets. The weight comes first.', offer: swap(Math.round(last * 4) / 4, b), sure: false }
    return { why: 'Write weight x reps, like 70x8.', offer: null, sure: false }
  }
  if (/^\d{2,3}$/.test(words)) return { why: `${words} what?`, offer: { words: `${words} min`, name: `${words} min?` }, sure: false }
  const w = words.toLowerCase()
  const fits = w.length < 3 ? [] : NAMES.map((n) => ({ n, by: Math.abs(n.length - w.length) < 2 ? Math.max(apart(w, n, 2), Math.abs(n.length - w.length)) : 9 })).filter(({ by }) => by <= (w.length > 7 ? 2 : 1)).sort((a, b) => a.by - b.by)
  const one = fits[0] && fits[0].by !== fits[1]?.by ? fits[0].n : null
  return { why: 'This can’t be read.', offer: one ? { words: one, name: `${one[0].toUpperCase()}${one.slice(1)}?` } : null, sure: false }
}

/** The parts of a line that belong to no workout, or to another page: those are said the usual way. */
const foreign = (p: Part) => (p.is === 'puzzle' ? /belongs in|question|goes into/.test(p.why) : p.is !== 'gym' && p.is !== 'meal')
/**
 * What of a line can be read, as a line that can be, and what can't. null when nothing in it is about training, or nothing is unclear.
 * `rest` is the line without its day, and `line` the whole one, for where a piece stands.
 */
export function bitsOf(line: string, rest: string, k: Known, parts: Part[]): { clear: string; bits: Bit[] } | null {
  if (parts.some((p) => p.is !== 'puzzle' && foreign(p)) || parts.some((p) => p.is === 'puzzle' && /question/.test(p.why))) return null
  const had = historyOf(k.workouts, k.day)
  const chunks = rest.split(/(?<!\d),|,(?!\d)|[;\n]/).map((p) => p.trim()).filter(Boolean).flatMap((p) => cutUp(p, k, had))
  const clear: string[] = []
  const bits: Bit[] = []
  let at = 0
  for (const c of chunks) {
    const odd = c.is === 'gym' || k.sure.includes(c.words.toLowerCase()) ? null : about(c.words, k, had)
    if (!odd && c.is) {
      clear.push(c.words)
      continue
    }
    const words = c.words.replace(/^(?:and|then|plus|&|\+)\s+/i, '')
    const from = line.toLowerCase().indexOf(words.toLowerCase(), at)
    const to = from < 0 ? 0 : (at = from + words.length)
    const is = odd ?? { why: 'This can’t be read.', offer: null, sure: false }
    bits.push({ words, from: Math.max(0, from), to, why: is.why, offer: is.offer && to ? { line: line.slice(0, from) + is.offer.words + line.slice(to), name: is.offer.name } : null, sure: is.sure ? c.words.toLowerCase() : null })
  }
  const trains = chunks.some((c) => c.is === 'lift' || (c.is === 'gym' && !!readGym(c.words, k)?.muscles.length))
  if (!bits.length ? clear.length < 2 : !trains && !bits.some((b) => b.offer)) return null
  // What another page can read is that page's, "chai 20" too.
  const paid = (words: string) => /^\p{L}[\p{L}\s]*\s\d+$/u.test(words) && !near(had, words.replace(/\s\d+$/, ''))
  if (bits.some((b) => !b.offer && (paid(b.words) || readLine(b.words, { supplements: [], usuals: [], meals: [], workouts: [], unit: k.unit, usual: null, latest: 0, has: { steps: 0, water: 0 } }).some(foreign)))) return null
  return { clear: clear.join(', '), bits }
}
/** A lift without its workout: the day it went with last. */
export function dayFor(line: string, parts: Part[], k: Known): Bit['offer'] {
  const [first] = parts
  if (first?.is !== 'puzzle' || first.why !== LONE) return null
  const lift = readLift(first.words, k.unit)
  const muscles = lift && near(historyOf(k.workouts, k.day), lift.name)?.muscles.filter(isMuscle)
  if (!muscles?.length) return null
  const name = nameFor(muscles, 9)
  return { line: `${name.toLowerCase()}, ${line.trim()}`, name: `${name}?` }
}
