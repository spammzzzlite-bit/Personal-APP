import { addressOf, hasLink, readPaste, type Draft } from './read'

/*
 * A field makes one line of what is pasted into it and cuts it off. What it was before is remembered here for as long as it is the
 * same words (some fields put commas between the lines), so that five topics stay five topics wherever they are pasted.
 */
let last = ''
const flat = (t: string) => t.replace(/[\s,]+/g, '')
export const remember = (raw: string) => { last = raw }
/** The words of a field as they were pasted, or as they are. */
export function rawOf(text: string): string {
  if (!last || !last.includes('\n')) return text
  const [is, was] = [flat(text), flat(last)]
  return is === was || (is.length > 240 && was.startsWith(is)) ? last : text
}
/** With the name a browser gives beside an address, when what is pasted or dropped is only the address. Nothing in it is loaded. */
export function withTitle(draft: Draft, html: string): Draft {
  if (draft.name || !draft.link || !html || html.length > 200_000) return draft
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const same = [...doc.querySelectorAll('a[href]')].find((a) => addressOf(a.getAttribute('href') ?? '') === draft.link)
  const title = same?.textContent?.trim() ?? ''
  return title && !hasLink(title) ? { ...draft, name: readPaste(title)?.name ?? undefined } : draft
}
