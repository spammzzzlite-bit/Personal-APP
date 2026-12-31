import { Moving } from './canvas'
import { COLUMNS, Pool, type Filled } from './pool'

export interface Hang { from: number; to: number; deep: number }
/** Everything the line runs through, in the units of the stage. */
export interface Drawn {
  /** The height the night hangs from, and where the line runs down to the glass. */
  peg: number
  gutter: number
  /** A night that isn't written down is no hang: the line is simply straight there. */
  night: Hang | null
  /** The nights before, and the one that is offered. */
  others: Hang[]
  offer: Hang | null
  /** The weight, from the oldest day to the one you look at. */
  trend: { left: number; right: number; ys: number[]; dots: { x: number; y: number }[]; bead: number; real: boolean; target: number | null; used: boolean; /** How many points at the old end are from before you first weighed yourself. */ before: number }
  /** The scale beside the bead: from its top down. */
  scale: { left: number; top: number; bottom: number; high: number; low: number; hand: number | null } | null
  /** `offer` is how full it usually is, as long as nothing is written down. */
  pool: Filled & { offer: number | null }
  /** The coil, one loop for so many steps. */
  coil: { left: number; y: number; high: number; turns: number; pitch: number; target: number | null; /** Where it would run, in dashes, as long as nothing is written down. */ offer: number | null }
  ink: string
  mute: string
  edge: string
  full: string
  water: string
  pale: string
  desk: string
  dark: boolean
  /** Nothing was ever written down: it is a day as it could be, in dashes, and no number of anyone. */
  sample?: boolean
}
type Part = 'night' | 'trend' | 'coil'

/** How many points each stretch of the line has. They stay the same, so that a wave can run through all of it. */
const TREND = 56
const OVER = 16
const HANG = 40
const DOWN = 46
const OUT = 34
const COIL = 620
const START = { over: TREND, hang: TREND + OVER, down: TREND + OVER + HANG, pool: TREND + OVER + HANG + DOWN, out: TREND + OVER + HANG + DOWN + COLUMNS, coil: TREND + OVER + HANG + DOWN + COLUMNS + OUT }
const ALL = START.coil + COIL
/** How far a loop leans, from a side. */
export const coilWide = (high: number) => Math.min(high * 0.72, 30)
const bezier = (a: number, b: number, c: number, d: number, t: number) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d }

/**
 * One line through the whole day. From the bead of your weight back along its trend, down and up again through the night, into the glass where it is the surface, over the rim and into the coil of your steps.
 * Where everything stands is on springs, and on top of that the line itself can swing: it is held at the pegs, the bead, the glass and its end, and free in between.
 */
export class Thread extends Moving {
  pool = new Pool()
  private is: Drawn | null = null
  /** What moves on springs: the night, the trend, the bead and the coil. */
  private now = new Float64Array(3 + TREND + 1 + 3)
  private speed = new Float64Array(this.now.length)
  private want = new Float64Array(this.now.length)
  private x = new Float64Array(ALL)
  private y = new Float64Array(ALL)
  private off = new Float64Array(ALL)
  private pace = new Float64Array(ALL)
  private nx = new Float64Array(ALL)
  private ny = new Float64Array(ALL)
  /** The part in your hand follows at once. */
  held: Part | null = null

  set(next: Drawn) {
    const was = this.is
    this.is = next
    const { night, trend, coil } = next
    const rest = next.offer ?? { from: this.now[0] || trend.left - 330, to: this.now[1] || trend.left - 170, deep: 0 }
    this.want.set([night?.from ?? rest.from, night?.to ?? rest.to, night?.deep ?? 0])
    trend.ys.forEach((y, i) => { this.want[3 + i] = y })
    this.want.set([trend.bead, coil.turns, coil.pitch, coil.high], 3 + TREND)
    if (!was) {
      this.now.set(this.want)
      // It comes in taut, and falls into place.
      if (!this.still) { this.now[2] = 0; this.now.fill(next.peg, 3, 4 + TREND); this.now[4 + TREND] = 0 }
    }
    this.pool.set(next.pool, this.still)
    this.wake()
  }
  /** A wave that starts at one of the parts. */
  pluck(part: Part, force: number) {
    if (this.still) return
    const at = part === 'night' ? START.hang + HANG / 2 : part === 'trend' ? 8 : START.coil + 40
    for (let i = -14; i <= 14; i++) if (this.pace[at + i] !== undefined) this.pace[at + i] += Math.exp(-((i / 5) ** 2)) * force
    this.wake()
  }
  touch(x: number, y: number, dx: number, dy: number) {
    if (!this.is || this.still) return
    let hit = this.pool.touch(x, y, dx, dy)
    const most = 46
    for (let i = 0; i < ALL; i++) {
      const [ax, ay] = [this.x[i] - x, this.y[i] - y]
      const d = ax * ax + ay * ay
      if (d > 900) continue
      hit = true
      const push = Math.max(-most, Math.min(most, dx * this.nx[i] + dy * this.ny[i]))
      this.pace[i] += push * Math.exp(-d / 220) * 7
    }
    if (hit) this.wake()
  }

  protected move(dt: number) {
    const s = this.is
    if (!s) return false
    let busy = this.pool.move(dt, this.still)
    if (this.still) {
      this.now.set(this.want)
      this.speed.fill(0)
      this.off.fill(0)
      this.pace.fill(0)
      this.lay()
      return false
    }
    const steps = Math.max(1, Math.ceil(dt / 0.0042))
    const h = dt / steps
    for (let i = 0; i < this.now.length; i++) {
      const part: Part = i < 3 ? 'night' : i < 4 + TREND ? 'trend' : 'coil'
      const [k, c] = this.held === part ? [1500, 74] : [130, 15.5]
      for (let n = 0; n < steps; n++) {
        this.speed[i] += ((this.want[i] - this.now[i]) * k - this.speed[i] * c) * h
        this.now[i] += this.speed[i] * h
      }
      if (Math.abs(this.want[i] - this.now[i]) > 0.02 || Math.abs(this.speed[i]) > 0.3) busy = true
    }
    // How far the peg, the trend and the coil run now is a pull on the line beside them.
    const deep = this.speed[2] * dt
    if (Math.abs(deep) > 0.2) for (let i = 0; i < 8; i++) { this.pace[START.hang - 1 - i] += deep * 1.1; this.pace[START.down + i] += deep * 1.1 }
    for (let n = 0; n < steps; n++) {
      for (let i = 1; i < ALL - 1; i++) this.pace[i] += ((this.off[i - 1] + this.off[i + 1] - 2 * this.off[i]) * 47_000 - this.off[i] * 60 - this.pace[i] * 3.4) * h
      for (let i = 0; i < ALL; i++) this.off[i] = Math.max(-24, Math.min(24, this.off[i] + this.pace[i] * h))
      for (const at of [0, START.hang, START.down - 1, ALL - 1]) this.off[at] = this.pace[at] = 0
      // In the glass the water does it.
      for (let i = START.pool - 14; i < START.out + 14; i++) this.off[i] = this.pace[i] = 0
    }
    if (!busy) for (let i = 0; i < ALL; i++) if (Math.abs(this.off[i]) > 0.12 || Math.abs(this.pace[i]) > 3) { busy = true; break }
    this.lay()
    return busy
  }

  /** Puts every point where it belongs. */
  private lay() {
    const s = this.is!
    const { x, y, now } = this
    const { left, right } = s.trend
    for (let i = 0; i < TREND; i++) {
      x[i] = right - (i / (TREND - 1)) * (right - left)
      y[i] = now[3 + TREND - 1 - i]
    }
    const [from, to, deep] = now
    const [ex, ey] = [x[TREND - 1], y[TREND - 1]]
    for (let i = 0; i < OVER; i++) {
      const t = (i + 1) / OVER
      const mid = (ex - to) * 0.5
      x[START.over + i] = bezier(ex, ex - mid, to + mid, to, t)
      y[START.over + i] = bezier(ey, ey, s.peg, s.peg, t)
    }
    for (let i = 0; i < HANG; i++) {
      const t = i / (HANG - 1)
      x[START.hang + i] = to + (from - to) * t
      y[START.hang + i] = s.peg + deep * (4 * t * (1 - t)) ** 0.86
    }
    const p = this.pool
    const g = p.is!
    const surface = p.surface()
    /** The line runs along the inside of the glass, down to the water and up again. */
    const tall = g.bottom - g.top
    const wall = (at: number, side: 0 | 1) => { const w = g.taper * Math.min(1, Math.max(0, (at - g.top) / tall)) + 4; return side ? g.right - w : g.left + w }
    /** How round it goes into the water, and round the bottom of an empty glass. */
    const bend = 11 + Math.max(0, 1 - (g.bottom - surface) / 24) * 12
    const [inl, inr] = [wall(surface, 0) + bend, wall(surface, 1) - bend]
    const [ril, rir] = [wall(g.top + 12, 0), wall(g.top + 14, 1)]
    const r = 18
    const along = Math.max(1, from - s.gutter - r)
    const down = g.top - 46 - s.peg - r
    const dive = Math.max(1, surface - g.top - 12 - bend)
    const long = along + r * 1.57 + down + 70 + dive + bend * 1.57
    for (let i = 0; i < DOWN; i++) {
      let d = ((i + 1) / DOWN) * long
      const at = START.down + i
      if (d < along) { x[at] = from - d; y[at] = s.peg; continue }
      d -= along
      if (d < r * 1.57) { const a = d / r; x[at] = s.gutter + r - Math.sin(a) * r; y[at] = s.peg + r - Math.cos(a) * r; continue }
      d -= r * 1.57
      if (d < down) { x[at] = s.gutter; y[at] = s.peg + r + d; continue }
      d -= down
      const top = g.top - 46
      // Over the rim.
      if (d < 70) { const t = d / 70; x[at] = bezier(s.gutter, s.gutter, ril, ril, t); y[at] = bezier(top, top + 40, top + 14, g.top + 12, t); continue }
      d -= 70
      if (d < dive) { y[at] = g.top + 12 + d; x[at] = wall(y[at], 0); continue }
      const a = Math.min(1.57, (d - dive) / bend)
      x[at] = inl - Math.cos(a) * bend
      y[at] = surface - bend + Math.sin(a) * bend
    }
    for (let i = 0; i < COLUMNS; i++) {
      const t = i / (COLUMNS - 1)
      x[START.pool + i] = inl + (inr - inl) * t
      // At the glass it lies still.
      y[START.pool + i] = surface - p.lift(x[START.pool + i]) * Math.min(1, t * 9, (1 - t) * 9)
    }
    const { coil } = s
    const [turns, pitch, high] = [now[4 + TREND], now[5 + TREND], now[6 + TREND]]
    const enter = coil.y + high
    for (let i = 0; i < OUT; i++) {
      const t = (i + 1) / OUT
      const at = START.out + i
      if (t < 0.14) { const a = (t / 0.14) * 1.57; x[at] = inr + Math.sin(a) * bend; y[at] = surface - bend + Math.cos(a) * bend; continue }
      if (t < 0.36) { const u = (t - 0.14) / 0.22; y[at] = surface - bend + (g.top + 14 - surface + bend) * u; x[at] = wall(y[at], 1); continue }
      const u = (t - 0.36) / 0.64
      const [ax, ay] = [rir, g.top + 14]
      if (u < 0.5) { const v = u * 2; x[at] = bezier(ax, ax, g.right + 8, g.right + 15, v); y[at] = bezier(ay, g.top - 26, g.top - 24, g.top + 16, v); continue }
      const v = u * 2 - 1
      x[at] = bezier(g.right + 15, g.right + 26, coil.left - 26, coil.left, v)
      y[at] = bezier(g.top + 16, enter, enter, enter, v)
    }
    const wide = coilWide(high)
    for (let i = 0; i < COIL; i++) {
      const t = (i / (COIL - 1)) * Math.max(0, turns)
      // It comes in along the bottom and winds up from there. Its end goes round with every step you add.
      const a = (t - 0.25) * 2 * Math.PI
      x[START.coil + i] = coil.left + t * pitch + Math.cos(a) * wide * 0.5
      y[START.coil + i] = coil.y - Math.sin(a) * high
    }
    for (let i = 0; i < ALL; i++) {
      const [a, b] = [Math.max(0, i - 1), Math.min(ALL - 1, i + 1)]
      const [dx, dy] = [x[b] - x[a], y[b] - y[a]]
      const d = Math.hypot(dx, dy)
      this.nx[i] = d > 0.01 ? -dy / d : 0
      this.ny[i] = d > 0.01 ? dx / d : 1
    }
    for (let i = 0; i < ALL; i++) {
      x[i] += this.nx[i] * this.off[i]
      y[i] += this.ny[i] * this.off[i]
    }
  }
  /** The end of the coil, where the hand takes it. */
  get end() { return { x: this.x[ALL - 1], y: this.y[ALL - 1] } }

  private run(from: number, to: number, dx = 0, dy = 0) {
    const { ctx, x, y } = this
    ctx.beginPath()
    ctx.moveTo(x[from] + dx, y[from] + dy)
    for (let i = from + 1; i < to; i++) ctx.lineTo(x[i] + dx, y[i] + dy)
  }
  /** Only the half of the coil that runs this way. */
  private half(front: boolean, dx = 0, dy = 0) {
    const { ctx, x, y } = this
    ctx.beginPath()
    let on = false
    for (let i = START.coil + 1; i < ALL; i++) {
      const forward = x[i] >= x[i - 1] - 0.001
      if (forward !== front) { on = false; continue }
      if (!on) ctx.moveTo(x[i - 1] + dx, y[i - 1] + dy)
      ctx.lineTo(x[i] + dx, y[i] + dy)
      on = true
    }
  }
  private hang(h: Hang) {
    const { ctx } = this
    const s = this.is!
    ctx.beginPath()
    for (let i = 0; i <= 24; i++) { const t = i / 24; ctx.lineTo(h.from + (h.to - h.from) * t, s.peg + h.deep * (4 * t * (1 - t)) ** 0.86) }
    ctx.stroke()
  }

  protected draw() {
    const s = this.is
    if (!s) return
    const { ctx } = this
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    if (s.sample) return this.soon(s)
    // The nights before. Where they lie on each other it gets darker by itself.
    ctx.strokeStyle = s.ink
    ctx.lineWidth = 1.3
    ctx.globalAlpha = s.dark ? 0.2 : 0.17
    for (const h of s.others) this.hang(h)
    if (s.offer) {
      ctx.globalAlpha = 0.6
      ctx.lineWidth = 2.4
      ctx.strokeStyle = s.full
      ctx.setLineDash([2, 8])
      this.hang(s.offer)
      ctx.setLineDash([])
    }
    ctx.globalAlpha = 1
    this.weigh(s)
    this.pool.draw(ctx)
    this.maybe(s)
    this.steps(s)

    const W = 4.6
    const down = ctx.createLinearGradient(0, s.pool.top - 130, 0, s.pool.top + 24)
    down.addColorStop(0, s.full)
    down.addColorStop(1, s.water)
    const out = ctx.createLinearGradient(s.pool.right - 10, 0, s.coil.left + 34, 0)
    out.addColorStop(0, s.water)
    out.addColorStop(1, s.full)
    // Its shadow on the page.
    ctx.strokeStyle = '#000'
    ctx.globalAlpha = s.dark ? 0.3 : 0.09
    ctx.lineWidth = W + 1
    this.run(s.trend.used ? 0 : TREND - 1, START.pool - 10, 2, 7)
    ctx.stroke()
    this.half(true, 2, 7)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.lineWidth = W - 1
    ctx.strokeStyle = s.full
    ctx.globalAlpha = 0.42
    this.half(false)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.lineWidth = W
    if (!s.trend.used) { ctx.globalAlpha = 0.3; this.run(0, TREND + 1); ctx.stroke(); ctx.globalAlpha = 1 }
    const known = s.trend.used ? TREND - Math.min(TREND - 2, s.trend.before) : 0
    if (s.trend.used && s.trend.before) {
      this.run(0, known)
      ctx.stroke()
      ctx.globalAlpha = 0.3
      this.run(known - 1, TREND + 1)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    this.run(s.trend.used && !s.trend.before ? 0 : TREND, START.down + 1)
    ctx.stroke()
    ctx.strokeStyle = down
    this.run(START.down, START.pool + 1)
    ctx.stroke()
    ctx.strokeStyle = s.water
    this.run(START.pool, START.out + 1)
    ctx.stroke()
    ctx.strokeStyle = out
    this.run(START.out, START.coil + 1)
    ctx.stroke()
    ctx.strokeStyle = s.full
    this.half(true)
    ctx.stroke()
    // The light on it.
    ctx.strokeStyle = '#fff'
    ctx.globalAlpha = s.dark ? 0.28 : 0.42
    ctx.lineWidth = 1.1
    this.run(s.trend.used ? 0 : TREND, START.coil + 1, -0.5, -1.3)
    ctx.stroke()
    this.half(true, -0.5, -1.3)
    ctx.stroke()
    ctx.globalAlpha = 1

    if (s.night) for (const at of [START.hang, START.down - 1]) this.knob(this.x[at], this.y[at], 8, true)
    const bead = this.now[3 + TREND]
    if (s.trend.used) {
      // The weigh-in hangs on the line where it ends.
      ctx.strokeStyle = s.full
      ctx.lineWidth = 1.6
      ctx.globalAlpha = 0.7
      ctx.beginPath()
      ctx.moveTo(s.trend.right, this.y[0])
      ctx.lineTo(s.trend.right, bead)
      ctx.stroke()
      ctx.globalAlpha = 1
      this.knob(s.trend.right, bead, 10, s.trend.real)
    }
    const { x, y } = s.coil.offer ? this.coilAt(s.coil, s.coil.offer) : this.end
    this.knob(x, y, 9, s.coil.turns > 0)
    this.pool.drawFlying(ctx)
  }
  private soon(s: Drawn) {
    const { ctx } = this
    ctx.strokeStyle = s.mute
    ctx.lineWidth = 2.2
    ctx.setLineDash([1, 7])
    ctx.globalAlpha = 0.85
    this.run(0, START.coil + 1)
    ctx.stroke()
    this.half(true)
    ctx.stroke()
    ctx.globalAlpha = 0.35
    this.half(false)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.lineWidth = 1.4
    ctx.globalAlpha = 0.6
    this.pool.edge(ctx)
    ctx.globalAlpha = 1
  }
  /** Something to take hold of. */
  private knob(x: number, y: number, r: number, full: boolean) {
    const { ctx } = this
    const s = this.is!
    ctx.beginPath()
    ctx.arc(x + 1, y + 3, r, 0, Math.PI * 2)
    ctx.fillStyle = '#000'
    ctx.globalAlpha = s.dark ? 0.35 : 0.13
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = full ? s.ink : s.desk
    ctx.fill()
    ctx.lineWidth = 2.4
    ctx.strokeStyle = full ? s.desk : s.mute
    ctx.stroke()
  }
  private weigh(s: Drawn) {
    const { ctx } = this
    const { trend, scale } = s
    if (trend.target !== null) {
      ctx.strokeStyle = s.ink
      ctx.lineWidth = 1.5
      ctx.setLineDash([5, 5])
      ctx.beginPath()
      ctx.moveTo(trend.left, trend.target)
      ctx.lineTo(trend.right + 18, trend.target)
      ctx.stroke()
      ctx.setLineDash([])
    }
    // Each weigh-in, on a thread to the line.
    ctx.strokeStyle = s.edge
    ctx.fillStyle = s.mute
    ctx.lineWidth = 1.2
    for (const d of trend.dots) {
      const i = Math.min(TREND - 1.01, Math.max(0, ((d.x - trend.left) / (trend.right - trend.left)) * (TREND - 1)))
      const n = Math.floor(i)
      const at = this.now[3 + n] + (this.now[4 + n] - this.now[3 + n]) * (i - n)
      ctx.beginPath()
      ctx.moveTo(d.x, at)
      ctx.lineTo(d.x, d.y)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(d.x, d.y, trend.dots.length > 60 ? 1.8 : 3, 0, Math.PI * 2)
      ctx.fill()
    }
    if (!scale) return
    const { top, bottom, high, low, left, hand } = scale
    const tall = (bottom - top) / (high - low)
    const fine = tall > 34 ? 1 : tall > 8 ? 5 : 10
    const names = tall > 60 ? 5 : tall > 17 ? 10 : tall > 8 ? 20 : 50
    ctx.font = "600 12px 'Instrument Sans Variable', sans-serif"
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let v = Math.ceil(low * 10); v <= high * 10 + 0.001; v++) {
      if (v % fine) continue
      const y = bottom - (v / 10 - low) * tall
      const near = hand === null ? 0 : Math.exp(-(((y - hand) / 20) ** 2))
      const long = (v % 10 === 0 ? 13 : v % 5 === 0 ? 9 : 5) + near * 11
      ctx.strokeStyle = near > 0.3 ? s.ink : s.mute
      ctx.globalAlpha = 0.4 + near * 0.6
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(left, y)
      ctx.lineTo(left + long, y)
      ctx.stroke()
      if (v % names || (hand !== null && Math.abs(y - hand) < 15)) continue
      ctx.globalAlpha = 1
      ctx.fillStyle = s.mute
      ctx.fillText(names === 5 && v % 10 ? (v / 10).toFixed(1) : String(v / 10), left + 27, y + 0.5)
    }
    ctx.globalAlpha = 1
  }
  private coilAt({ left, y, high, pitch }: Drawn['coil'], t: number) {
    const a = (t - 0.25) * 2 * Math.PI
    return { x: left + t * pitch + Math.cos(a) * coilWide(high) * 0.5, y: y - Math.sin(a) * high }
  }
  /** What is only offered: the water where it usually stands, and the coil as far as it usually runs. */
  private maybe(s: Drawn) {
    const { ctx } = this
    ctx.setLineDash([2, 8])
    ctx.lineWidth = 2.4
    ctx.globalAlpha = 0.75
    const { pool, coil } = s
    if (pool.offer) {
      const y = pool.bottom - pool.offer * 0.9 * (pool.bottom - pool.top)
      const lean = pool.taper * ((y - pool.top) / (pool.bottom - pool.top))
      ctx.strokeStyle = s.water
      ctx.beginPath()
      ctx.moveTo(pool.left + lean + 6, y)
      ctx.lineTo(pool.right - lean - 6, y)
      ctx.stroke()
    }
    if (coil.offer) {
      ctx.strokeStyle = s.full
      ctx.beginPath()
      const n = Math.ceil(coil.offer * 26)
      for (let i = 0; i <= n; i++) { const p = this.coilAt(coil, (i / n) * coil.offer); ctx.lineTo(p.x, p.y) }
      ctx.stroke()
    }
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }
  private steps(s: Drawn) {
    if (s.coil.target === null) return
    const { ctx } = this
    ctx.strokeStyle = s.ink
    ctx.lineWidth = 1.5
    ctx.setLineDash([5, 5])
    ctx.beginPath()
    ctx.moveTo(s.coil.target, s.coil.y - s.coil.high - 16)
    ctx.lineTo(s.coil.target, s.coil.y + s.coil.high + 12)
    ctx.stroke()
    ctx.setLineDash([])
  }
}
export const SAMPLES = TREND
