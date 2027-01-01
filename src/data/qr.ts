/*
 * A QR code for an address, so that the phone finds the app without typing: bytes, error level M, as small as it fits.
 * After ISO 18004. Only what an address needs is in here.
 */
/** For each version from 1 to 10: how many blocks, and how many bytes of each are for putting errors right. */
const BLOCKS = [[1, 10], [1, 16], [1, 26], [2, 18], [2, 24], [4, 16], [4, 18], [4, 22], [5, 22], [5, 26]]
const ALIGNED = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]]
/** How many bytes a version has, all in all. */
function bytesIn(v: number) {
  const n = v * 4 + 17
  const a = ALIGNED[v - 1].length
  return ((n * n - 3 * 64 - (2 * 15 + 1) - 2 * (n - 16) - (a ? (a * a - 3) * 25 - (a - 2) * 2 * 5 : 0) - (v > 6 ? 36 : 0)) / 8) | 0
}
const times = (x: number, y: number) => {
  let z = 0
  for (let i = 7; i >= 0; i--) z = ((z << 1) ^ ((z >>> 7) * 0x11d)) ^ (((y >>> i) & 1) * x)
  return z
}
function rest(data: number[], degree: number): number[] {
  const by = Array<number>(degree).fill(0)
  by[degree - 1] = 1
  for (let i = 0, root = 1; i < degree; i++, root = times(root, 2)) for (let j = 0; j < degree; j++) by[j] = times(by[j], root) ^ (by[j + 1] ?? 0)
  return data.reduce((left, b) => {
    const f = b ^ left.shift()!
    left.push(0)
    return left.map((x, i) => x ^ times(by[i], f))
  }, Array<number>(degree).fill(0))
}
const MASKS = [(x: number, y: number) => (x + y) % 2, (_: number, y: number) => y % 2, (x: number) => x % 3, (x: number, y: number) => (x + y) % 3, (x: number, y: number) => (((x / 3) | 0) + ((y / 2) | 0)) % 2, (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3), (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2]

/** Rows of dark and light squares, or null when it is too long. */
export function qr(text: string): boolean[][] | null {
  const said = [...new TextEncoder().encode(text)]
  const version = BLOCKS.findIndex(([b, e], i) => bytesIn(i + 1) - b * e >= said.length + (i < 9 ? 2 : 3)) + 1
  if (!version) return null
  const [blocks, ecc] = BLOCKS[version - 1]
  const all = bytesIn(version)
  const room = all - blocks * ecc
  const bits = [0, 1, 0, 0]
  const add = (value: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1) }
  add(said.length, version < 10 ? 8 : 16)
  said.forEach((b) => add(b, 8))
  add(0, Math.min(4, room * 8 - bits.length))
  while (bits.length % 8) bits.push(0)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0))
  for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad)
  // The blocks go in by turns.
  const short = blocks - (all % blocks)
  const long = (all / blocks) | 0
  let from = 0
  const parts = Array.from({ length: blocks }, (_, i) => { const n = long - ecc + (i < short ? 0 : 1); const d = data.slice(from, (from += n)); return { d, e: rest(d, ecc) } })
  const out: number[] = []
  for (let i = 0; i <= long - ecc; i++) for (const { d } of parts) if (i < d.length) out.push(d[i])
  for (let i = 0; i < ecc; i++) for (const { e } of parts) out.push(e[i])

  const size = version * 4 + 17
  const on = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const fixed = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const set = (x: number, y: number, dark: boolean) => { if (x >= 0 && y >= 0 && x < size && y < size) { on[y][x] = dark; fixed[y][x] = true } }
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const r = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, r !== 2 && r !== 4) }
  const spots = ALIGNED[version - 1]
  spots.forEach((cx, i) => spots.forEach((cy, j) => {
    const last = spots.length - 1
    if ((!i && !j) || (!i && j === last) || (i === last && !j)) return
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
  }))
  if (version > 6) {
    let r = version
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25)
    const is = (version << 12) | r
    for (let i = 0; i < 18; i++) { const [a, b] = [size - 11 + (i % 3), (i / 3) | 0]; set(a, b, !!((is >>> i) & 1)); set(b, a, !!((is >>> i) & 1)) }
  }
  const form = (mask: number) => {
    let r = mask
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537)
    const is = ((mask << 10) | r) ^ 0x5412
    const bit = (i: number) => !!((is >>> i) & 1)
    for (let i = 0; i < 6; i++) set(8, i, bit(i))
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  form(0)
  let n = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j
      const y = (right + 1) & 2 ? v : size - 1 - v
      if (!fixed[y][x] && n < out.length * 8) { on[y][x] = !!((out[n >> 3] >>> (7 - (n & 7))) & 1); n++ }
    }
  }
  // Of the eight ways to scatter it, the one that looks least like something else.
  const turned = (m: number) => on.map((row, y) => row.map((v, x) => (fixed[y][x] ? v : v !== (MASKS[m](x, y) === 0))))
  const bad = (g: boolean[][]) => {
    let sum = 0
    for (const lines of [g, g[0].map((_, x) => g.map((r) => r[x]))]) for (const row of lines) {
      const s = row.map(Number).join('')
      for (const [run] of s.matchAll(/0{5,}|1{5,}/g)) sum += run.length - 2
      sum += 40 * [...s.matchAll(/(?=10111010000|00001011101)/g)].length
    }
    for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) if (g[y][x] === g[y - 1][x] && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x - 1]) sum += 3
    return sum + 10 * Math.floor(Math.abs(g.flat().filter(Boolean).length / size ** 2 - 0.5) * 20)
  }
  const best = MASKS.map((_, m) => bad(turned(m))).reduce((b, v, i, l) => (v < l[b] ? i : b), 0)
  const made = turned(best)
  form(best)
  return made.map((row, y) => row.map((v, x) => (fixed[y][x] ? on[y][x] : v)))
}
