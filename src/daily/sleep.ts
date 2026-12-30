import type { Sleep } from '../data/format'
import { addDays } from '../data/dates'
import { clockText, minutesOf, parseDuration, timeOf } from '../health/workouts'

/** A night in minutes from midnight at the start of the day you got up on. Before midnight is below zero. */
export interface Night { from: number; to: number; rough?: boolean }

const DAY = 1440
const turned = (x: number) => ((x % DAY) + DAY) % DAY
/** The shorter way round the clock. */
const wrap = (x: number) => turned(x + DAY / 2) - DAY / 2
/** Getting up before this belongs to the day that is still going on. */
export const MORNING = 4 * 60
/** The latest a day can still end: just before that. */
export const LATEST = DAY + MORNING - 1
export const SHORTEST = 15

export const nightOf = (s: Pick<Sleep, 'bed' | 'up' | 'rough'>): Night => {
  const to = minutesOf(s.up)
  return { from: to - turned(to - minutesOf(s.bed)), to, rough: s.rough }
}
export const savedAs = ({ from, to, rough }: Night) => ({ bed: timeOf(turned(from)), up: timeOf(to), ...(rough ? { rough: true } : {}) })
export const longText = (minutes: number) => {
  const [h, m] = [Math.floor(minutes / 60), Math.round(minutes % 60)]
  return `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`
}
export const atText = (minutes: number) => clockText(timeOf(turned(minutes)))
/** "1:30" where the words around it say it is a night. */
export const shortAt = (minutes: number) => atText(minutes).replace(/\s*[AP]M$/i, '')
export const spanText = (n: Night) => `${n.rough ? '~' : ''}${atText(n.from)} to ${atText(n.to)}`

const middle = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b)
  const i = s.length >> 1
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2
}
const near = (x: number, by: number) => Math.round(x / by) * by

export interface Habit { from: number; to: number; /** Half of your nights are nearer to this than so many minutes. */ give: number; nights: number }
/** When you usually sleep, and how far a night typically is from that. One odd night, and nights that aren't written down, hardly change it. */
export function usualOf(nights: Night[]): Habit | null {
  if (!nights.length) return null
  const mid = nights.map((n) => (n.from + n.to) / 2)
  const centre = mid.reduce((best, m) => {
    const sum = mid.reduce((a, x) => a + Math.abs(wrap(x - m)), 0)
    return sum < best.sum ? { m, sum } : best
  }, { m: mid[0], sum: Infinity }).m
  const at = nights.map((n, i) => ({ from: wrap(mid[i] - centre) - (n.to - n.from) / 2, to: wrap(mid[i] - centre) + (n.to - n.from) / 2, rough: n.rough }))
  const [from, to] = [middle(at.map((a) => a.from)), middle(at.map((a) => a.to))]
  const give = middle(at.map((a) => Math.max(a.rough ? 30 : 0, (Math.abs(a.from - from) + Math.abs(a.to - to)) / 2)))
  return { from: near(centre + from, 5), to: near(centre + to, 5), give: Math.max(15, near(give, 5)), nights: nights.length }
}
/** The nights of the last days, up to one of them. */
export const nightsTo = (by: Map<string, Sleep>, date: string, days: number) =>
  Array.from({ length: days }, (_, i) => addDays(date, -i)).flatMap((d) => { const s = by.get(d); return s ? [{ date: d, ...nightOf(s) }] : [] })
/** From four nights on. Fewer don't say anything yet. */
export const steadyText = (u: Habit | null) => (u && u.nights >= 4 ? `Usually about ${shortAt(u.from)} to ${shortAt(u.to)}, give or take ${u.give < 60 ? `${u.give} min` : longText(u.give)}` : null)

/** A place on the day for something that begins and ends at these hours of the clock. `latest` is as far as the day has come. */
const placed = (from: number, to: number, latest: number): Night | null => {
  let end = turned(to)
  if (end < MORNING) end += DAY
  const long = turned(end - from)
  if (long < SHORTEST || end > latest) return null
  return { from: end - long, to: end }
}
/** The night offered: your usual one, a little rounded, unless it isn't over yet. */
export function offered(u: Habit | null, latest: number): Night | null {
  const n = u && placed(near(u.from, 15), near(u.to, 15), latest)
  return n && { ...n, rough: true }
}
/** Up before your usual hour: the usual beginning until now. You are here, so the night is over. */
export function untilNow(u: Habit | null, now: number): Night | null {
  const n = u && placed(near(u.from, 15), near(u.to, 15), Infinity)
  const to = Math.floor(now / 15) * 15
  return n && n.to > now && to - n.from >= 240 ? { from: n.from, to, rough: true } : null
}

const TIME = '(\\d{1,2})(?:[:.]([0-5]\\d))?\\s*(am|pm|a|p)?'
interface Said { minutes: number; sure: boolean }
const time = (h: string, m: string | undefined, half: string | undefined): Said | null => {
  const hour = Number(h)
  if (hour > 24 || (half && (hour > 12 || !hour))) return null
  const min = Number(m ?? 0)
  if (half) return { minutes: ((hour % 12) + (half[0] === 'p' ? 12 : 0)) * 60 + min, sure: true }
  return { minutes: (hour % 24) * 60 + min, sure: hour > 12 || hour === 0 || h.length === 2 && h[0] === '0' }
}
export type Read = { night: Night } | { why: string }
const HOW = 'From when to when? Like slept 1 to 9, or bed 1:30 up 9:15.'
/**
 * Reads "slept 1 to 9", "bed 1:30 up 9:15", "slept 7h", "at 2 for 7h", "up at 9 slept 6h". `bare` when nothing but a night can be meant, so it needn't say so.
 * Without AM or PM it is the reading that comes nearest to your usual night, or to one around five in the morning. Two that are both far off are asked about.
 */
export function readNight(text: string, { usual, latest, bare = false }: { usual: Habit | null; latest: number; bare?: boolean }): Read | null {
  let t = ` ${text.toLowerCase().replace(/[–—]/g, '-').replace(/(\d)\s*(?:a\.m\.|p\.m\.)/g, (x) => x.replace(/\./g, '')).replace(/\bmidnight\b/g, '12am').replace(/\bnoon\b/g, '12pm')} `
  if (/\bnap(?:ped|s)?\b/.test(t)) return { why: 'Naps aren’t kept yet, only the night.' }
  if (!bare && !/\b(?:slept|sleep|asleep|bed|woke|wake|woken|got up|up at)\b/.test(t)) return null
  if (!bare && !/\d|midnight/.test(t)) return /\b(?:slept|sleep|asleep|woke)\b/.test(t) ? { why: HOW } : null
  const rough = /~|\b(?:around|about|roughly|ish|maybe)\b|\dish\b/.test(t)
  t = t.replace(/~|\b(?:around|about|roughly|maybe|like|i|last night|night|the|went|got|fell|finally|and|then|hours? later)\b/g, ' ').replace(/(\d)\s*ish\b/g, '$1').replace(/\s+/g, ' ')

  let long: number | null = null
  t = t.replace(/\s(?:for\s+)?(\d+(?:[.,]\d+)?\s*h(?:ours?|rs?)?(?:\s*\d+\s*(?:m(?:in(?:ute)?s?)?)?)?|\d+\s*m(?:in(?:ute)?s?)?)(?=\s)/, (_, d) => {
    long = parseDuration(d)
    return ' '
  })
  const pick = (re: string) => {
    const m = t.match(new RegExp(re))
    return m ? time(m[1], m[2], m[3]) : null
  }
  const both = t.match(new RegExp(`${TIME}\\s*(?:-|to|till|til|until|,)\\s*(?:up\\s+at\\s+|up\\s+)?${TIME}(?![\\d:])`))
  let from = both ? time(both[1], both[2], both[3]) : pick(`(?:bed|sleep|slept|asleep)\\s*(?:at|by|:)?\\s*${TIME}(?![\\d:])`)
  let to = both ? time(both[4], both[5], both[6]) : pick(`(?:woke\\s*up|woken|woke|wake|up)\\s*(?:at|by|:)?\\s*${TIME}(?![\\d:])`)
  if (!from && !to && long === null) return { why: HOW }
  if (long !== null && (long < 60 || long > 20 * 60)) return { why: 'That is no night. How long did you sleep?' }
  let roughly = rough
  if (from && to) long = null
  else if (long === null) return { why: from ? 'And up when? Like bed 1:30 up 9:15.' : 'And to bed when? Like bed 1:30 up 9:15.' }
  else if (!from && !to) {
    if (!usual) return { why: HOW }
    // Only how long. It is put where your nights usually end.
    to = { minutes: turned(usual.to), sure: true }
    roughly = true
  }
  const ends = (s: Said) => (s.sure || s.minutes >= 13 * 60 ? [s.minutes] : [s.minutes, turned(s.minutes + 12 * 60)])
  const all: Night[] = []
  for (const a of from ? ends(from) : [null]) {
    for (const b of to ? ends(to) : [null]) {
      const n = placed(a ?? b! - long!, b ?? a! + long!, latest)
      if (n) all.push(n)
    }
  }
  const sure = (!from || from.sure) && (!to || to.sure)
  const fits = all.filter((n) => sure || (n.to - n.from >= 180 && n.to - n.from <= 14 * 60))
  if (!fits.length) return { why: all.length ? 'Morning or evening? Say it with AM or PM.' : 'That night isn’t over yet on this day.' }
  const aim = usual ? (usual.from + usual.to) / 2 : 5 * 60
  const off = (n: Night) => Math.abs(wrap((n.from + n.to) / 2 - aim))
  const [best] = fits.sort((a, b) => off(a) - off(b))
  if (!sure && off(best) > 270) return { why: 'Morning or evening? Say it with AM or PM.' }
  return { night: { ...best, ...(roughly ? { rough: true } : {}) } }
}
