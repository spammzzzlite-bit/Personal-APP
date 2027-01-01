import { lists, type List, type Lists } from './format'

/*
 * What the laptop, the phone and the online copy say to each other. Everything is told thing by thing ("meals/id"), never as a
 * whole file, so two devices that were apart both keep what they wrote. Only the online copy counts: each change there gets
 * the next number (`rev`), and a device asks for everything after the last number it knows.
 */
export type Item = Lists[List]
/** "meals/3f2a", the thing as it is now or null once it is gone, and the number it had when this device changed it. */
export type Change = [at: string, x: Item | null, base: number]
/** The same coming back, with the number it has now. */
export type News = [at: string, x: Item | null, rev: number]

/**
 * A password as it goes over the line: worked through so slowly that guessing isn't worth it, and never readable again. The device
 * does it, because the free plan gives the online copy only moments of work at a time. `host` makes it count at one address only.
 */
export async function stretch(password: string, host: string): Promise<string> {
  const of = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', of.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  return hexOf(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: of.encode(`personal-app ${host}`), iterations: 600_000 }, key, 256))
}
export const hexOf = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
export const shaOf = async (b: ArrayBuffer | Uint8Array) => hexOf(await crypto.subtle.digest('SHA-256', b as ArrayBuffer))
/** Why a password can't be taken, or null. */
export const tooWeak = (text: string) => (text.length < 10 || text.length > 200 ? 'Take at least 10 characters. Four words in a row are easy to remember.' : null)

export interface SyncAsk {
  since: number
  changes: Change[]
}
export interface SyncAnswer {
  /** Which copy this is. When it is another one than before, its numbers mean something else. */
  vault: string
  rev: number
  news: News[]
  /** There is more after this. */
  more: boolean
  /** What can't be kept, and why, as a sentence. */
  refused: [at: string, why: string][]
  /** When the laptop was last there, and whether it is there now. */
  laptop: { seen: string | null; here: boolean }
}

/** One device that may open the online copy. */
export interface Device {
  id: string
  name: string
  made: string
  seen: string
  /** It is the one asking. */
  me?: boolean
}

export const AT = /^([a-z]{1,20})\/([\w-]{1,64})$/
export const listOf = (at: string) => at.slice(0, at.indexOf('/'))
export const isList = (x: string): x is List => (lists as string[]).includes(x)

/** There is one of these a day at most. Two devices that were apart may each have written one. */
export const ONE_A_DAY = new Set(['weights', 'steps', 'water', 'sleeps'])

const changedAt = (x: Item) => ('changed' in x && typeof x.changed === 'string' ? x.changed : '')
/** The phone counted these steps by itself. */
export const isCounted = (x: Item | null) => !!x && (x as { from?: string }).from === 'phone'

/** Which of two versions stands. What you typed stands over what was only counted, something over nothing, then the later one. */
export function stands(a: Item | null, b: Item | null): 'a' | 'b' {
  if (!a || !b) return a ? 'a' : 'b'
  if (isCounted(a) !== isCounted(b)) return isCounted(a) ? 'b' : 'a'
  return changedAt(a) > changedAt(b) ? 'a' : 'b'
}

export const sameItem = (a: Item | null, b: Item | null) => a === b || JSON.stringify(a) === JSON.stringify(b)
