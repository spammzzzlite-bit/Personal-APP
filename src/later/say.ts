import { partOf } from '../day/parts'
import { dayText, daysBetween, fromKey } from '../data/dates'
import type { Slip, SlipPart } from '../data/format'
import { durationText, minutesOf } from '../health/workouts'
import { nameIn, siteOf } from './sites'

/** All the words about what is kept for later. */
export const partName = (p: SlipPart) => p.text || (p.link ? nameIn(p.link) ?? siteOf(p.link).what : '')
/** What it is called: as you or the paste said, or after its address, or after its parts. */
export function nameOf(s: Pick<Slip, 'name' | 'link' | 'parts'>): string {
  if (s.name) return s.name
  if (s.link) return nameIn(s.link) ?? siteOf(s.link).what
  const [first, ...more] = s.parts ?? []
  return first ? `${partName(first)}${more.length ? ` and ${more.length} more` : ''}` : 'Something'
}
/** Nothing said its name, so it helps to know when it was. */
export const isNameless = (s: Slip) => !s.name && !(s.link ? nameIn(s.link) : s.parts?.[0]?.text)
/** The site it is from, or null for words alone. */
export function siteName(s: Pick<Slip, 'link' | 'parts'>): string | null {
  const link = s.link ?? s.parts?.find((p) => p.link)?.link
  return link ? siteOf(link).name : null
}
/** "this evening", "Thursday evening", "Dec 3": the further back, the less exactly. */
export function whenKept({ date, time }: Pick<Slip, 'date' | 'time'>, today: string): string {
  const ago = daysBetween(date, today)
  const part = { morning: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'night', late: 'night' }[partOf(minutesOf(time) / 60)]
  if (ago <= 0) return part === 'night' ? 'tonight' : `this ${part}`
  if (ago === 1) return part === 'night' ? 'last night' : `yesterday ${part}`
  return ago < 7 ? `${fromKey(date).toLocaleDateString(undefined, { weekday: 'long' })} ${part}` : dayText(date, today).replace(/^\S+,? /, '')
}
/** What stands under its name. */
export function aboutOf(s: Slip, today: string, kept = 'kept '): string {
  const site = siteName(s)
  return [site, s.minutes && durationText(s.minutes), `${kept}${whenKept(s, today)}`].filter(Boolean).join(', ')
}
/** What sort of thing it is, for its sign. */
export type Sign = 'video' | 'sheet' | 'post' | 'page' | 'code' | 'sound' | 'words' | 'list'
export function signOf(s: Pick<Slip, 'link' | 'parts'>): Sign {
  if (!s.link) return s.parts?.length ? 'list' : 'words'
  const { name, what } = siteOf(s.link)
  if (name === 'YouTube' || name === 'TikTok' || what === 'A reel') return 'video'
  if (name.startsWith('GitHub')) return 'code'
  if (name === 'Spotify') return 'sound'
  if (name === 'Instagram' || name === 'X' || name === 'LinkedIn' || name === 'Reddit' || name === 'Threads') return 'post'
  return name.startsWith('Google') || name === 'Notion' || name === 'arXiv' || what.startsWith('A PDF') ? 'sheet' : 'page'
}
/** Everything it can be found by, in small letters. */
export const hayOf = (s: Slip) => [nameOf(s), siteName(s), s.link, s.note, s.must ? 'must learn' : 'maybe', ...(s.parts ?? []).flatMap((p) => [partName(p), p.link])].filter(Boolean).join(' ').toLowerCase()
export function fits(hay: string, text: string) { return text.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w)) }
/** The same page, whatever was put behind its address on the way. Only to tell whether it is there already. */
export function sameAddress(a: string, b: string) { return core(a) === core(b) }
function core(link: string) {
  try {
    const u = new URL(link)
    for (const k of [...u.searchParams.keys()]) if (/^(utm_.*|igsh(id)?|si|feature|fbclid|gclid|usp|ref|ref_src|s|t|share_id|source)$/i.test(k)) u.searchParams.delete(k)
    return `${u.hostname.replace(/^(www|m)\./, '').toLowerCase()}${u.pathname.replace(/\/(edit|view|preview)?$/, '')}?${u.searchParams}`
  } catch { return link }
}
/** The first part that is still open and can be opened. */
export const nextPart = (s: Slip) => s.parts?.find((p) => !p.done && p.link) ?? null
