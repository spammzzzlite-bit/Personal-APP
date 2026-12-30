/*
 * Where the slips stand in a drawer that is seen from the front. Only numbers, no React. The newest stands in front, and every one behind it
 * shows its upper edge: the first ones enough to be read, the older ones closer and closer together. So three hundred take no more room than thirty.
 * `up` is how far an edge stands above the front of the drawer.
 */

/** The most and the least that is seen of one behind the other, and from where on its name fits. */
export const MOST = 58
export const NAMED = 19
const LEAST = 0.35
/** Even a few get closer the further back they are: that is what makes it a drawer and no list. */
const BACK = 0.91
const FEW = 20

/** How far each edge stands above the front, the newest first. */
export function edges(n: number, room: number, most = MOST): number[] {
  if (n < 1) return []
  const least = Math.min(LEAST, (room * 0.5) / n)
  const few = Math.min(FEW, most)
  // With room for all of them the last ones still have their names.
  const wide = Array.from({ length: n }, (_, i) => few + (most - few) * BACK ** i)
  if (wide.reduce((a, b) => a + b, 0) <= room) { let up = 0; return wide.map((g) => (up += g)) }
  const sum = (r: number) => least * n + (most - least) * (r === 1 ? n : (1 - r ** n) / (1 - r))
  let r = 1
  {
    let [low, high] = [0, 1]
    for (let i = 0; i < 40; i++) { r = (low + high) / 2; if (sum(r) > room) high = r; else low = r }
    r = low
  }
  let up = 0
  return Array.from({ length: n }, (_, i) => (up += least + (most - least) * r ** i))
}

/** What the ones in front of a lifted one show: they lean towards you, so that you see what comes next. */
const LEAN = [24, 46, 67, 87, 100]
const leans = (k: number) => LEAN[Math.min(k, LEAN.length) - 1]
/** The same while one is lifted. It stays where it is, and so does everything behind it. */
export function opened(up: readonly number[], at: number | null): readonly number[] {
  if (at === null || at < 1) return up
  const out = up.slice()
  // The ones in between get closer, but never change places.
  for (let i = at - 1; i >= 0; i--) out[i] = Math.max(Math.min(up[i], up[at] - leans(at - i), i + 1 < at ? out[i + 1] - 0.2 : Infinity), up[0] * ((i + 1) / (at + 1)))
  return out
}
/** Which one the hand is on. A little above the last one is still the last one. */
export function under(up: readonly number[], y: number): number | null {
  if (!up.length || y < 0 || y > up[up.length - 1] + 26) return null
  let [low, high] = [0, up.length - 1]
  while (low < high) { const mid = (low + high) >> 1; if (up[mid] >= y) high = mid; else low = mid + 1 }
  return low
}
/** How much narrower something this far back is, on each side. */
export const narrower = (up: number) => up * 0.062
/** How much of each is seen: down to the edge of the one in front of it. */
export const strip = (up: readonly number[], i: number) => up[i] - (i ? up[i - 1] : 0)

/** One by chance, but none of those that were shown last, as long as there are others. */
export function chance<T extends { id: string }>(all: T[], shown: readonly string[], random = Math.random): T | null {
  if (!all.length) return null
  const lately = shown.slice(0, Math.max(0, Math.min(shown.length, all.length - 1)))
  const left = all.filter((x) => !lately.includes(x.id))
  return left[Math.min(left.length - 1, Math.floor(random() * left.length))]
}
