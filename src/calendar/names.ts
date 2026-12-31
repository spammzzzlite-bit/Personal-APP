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
 * stands lowest. With more steps than there is room for, the longest lose a word at the end, but never their first one.
 */
export function onSteps(all: { key: string; name: string; x: number }[], size: (text: string) => number, most: number, hi: number): Named[] {
  const sorted = [...all].sort((a, b) => a.x - b.x)
  const names = sorted.map((a) => a.name)
  const lay = () => {
    const out: Named[] = []
    for (let i = sorted.length - 1; i >= 0; i--) {
      const w = size(names[i])
      const x = Math.min(sorted[i].x, hi - w)
      const under = out.filter((o) => o.x < x + w + 6)
      out.push({ key: sorted[i].key, text: names[i], x, w, row: under.length ? Math.max(...under.map((o) => o.row)) + 1 : 0 })
    }
    return out.reverse()
  }
  for (;;) {
    const out = lay()
    if (out.every((o) => o.row < most)) return out
    // Only what stands on the steps down to the lowest one, and not the last of them, whose end nothing waits for.
    const chain: number[] = []
    for (let i = out.findIndex((o) => o.row >= most); i >= 0 && out[i].row > 0;) {
      chain.push(i)
      const { x, w, row } = out[i]
      i = out.findIndex((o, j) => j > i && o.row === row - 1 && o.x < x + w + 6)
    }
    const long = chain.map((i) => ({ i, w: out[i].w })).filter(({ i }) => /\s/.test(names[i])).sort((a, b) => b.w - a.w)[0]
    if (!long) {
      // Only single words are left: they take turns, and end where the next one on their step begins.
      return out.map((o, i) => { const row = most - 1 - (i % most); const next = out[i + most]; return { ...o, row, w: next ? Math.min(o.w, next.x - o.x - 6) : o.w } })
    }
    names[long.i] = shorter(names[long.i])
  }
}
