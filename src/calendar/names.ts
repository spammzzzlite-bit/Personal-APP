/** A class with its name under it, on a step of its own where the next one begins before the name ends. */
export interface Named {
  key: string
  text: string
  /** Where its words begin, and how wide they are. */
  x: number
  w: number
  row: number
}
const LINKS = /^(?:and|of|the|to|for|in|&|-)$/i
/** One word less at the end, and never one that only links: "Design of Steel Structures", "Design of Steel", "Design". */
function shorter(text: string): string {
  const words = text.split(/\s+/).slice(0, -1)
  while (words.length > 1 && LINKS.test(words.at(-1)!)) words.pop()
  return words.join(' ')
}
/**
 * Names under what they belong to, each on a step so low that no line to a later one runs through it: the first of several in a row
 * stands lowest. With more steps than there is room for they begin again at the lowest one, and whoever is in the way of the next
 * there loses words at the end, but never the first. Of the ways to do that the one that keeps the most of the names.
 */
export function onSteps(all: { key: string; name: string; x: number }[], size: (text: string) => number, most: number, hi: number): Named[] {
  const sorted = [...all].sort((a, b) => a.x - b.x)
  const whole: Named[] = []
  for (let i = sorted.length - 1; i >= 0; i--) {
    const { key, name } = sorted[i]
    const w = size(name)
    const x = Math.min(sorted[i].x, hi - w)
    const under = whole.filter((o) => o.x < x + w + 6)
    whole.push({ key, text: name, x, w, row: under.length ? Math.max(...under.map((o) => o.row)) + 1 : 0 })
  }
  if (whole.every((o) => o.row < most)) return whole.reverse()
  let best = { kept: -Infinity, out: whole }
  for (let first = 0; first < most; first++) {
    let kept = 0
    const row = (i: number) => most - 1 - ((i + first) % most)
    const out = sorted.map(({ key, name, x }, i): Named => {
      // Down to its step nothing but the next line that comes as far stands in its way.
      const next = sorted.findIndex((_, j) => j > i && row(j) >= row(i))
      const room = Math.min(hi, next < 0 ? hi : sorted[next].x - 6) - x
      let text = name
      while (size(text) > room && /\s/.test(text)) text = shorter(text)
      const w = Math.max(0, Math.min(size(text), room))
      // Half a word says less than nothing.
      kept += w < size(text) ? w / size(text) - 3 : text.length / name.length
      return { key, text, x, w, row: row(i) }
    })
    if (kept > best.kept + 0.001) best = { kept, out }
  }
  return best.out
}
