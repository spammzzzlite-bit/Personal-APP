import { Moving } from './canvas'

export interface Poured {
  /** The inside of the glass, from corner to corner. */
  x0: number
  x1: number
  top: number
  bottom: number
  /** How much narrower it is at the bottom, on each side. */
  taper: number
  /** How full it is: 0 is empty, 1 is up to the last mark. */
  share: number
  target: number | null
  marks: { share: number; name: string }[]
  ink: string
  edge: string
  mute: string
  light: string
  deep: string
  font: string
}
const COLUMNS = 46

/** Water in a glass. Its surface is a row of small springs that pull at each other, so it swings when it is poured, pulled or touched. */
export class Water extends Moving {
  private is: Poured | null = null
  private level = 0
  private rise = 0
  private up = new Float64Array(COLUMNS)
  private speed = new Float64Array(COLUMNS)
  private drops: { x: number; y: number; vx: number; vy: number; r: number }[] = []
  held = false

  set(next: Poured) {
    const was = this.is
    this.is = next
    if (!was) this.level = this.still ? next.share : 0
    else if (!this.still && next.share - was.share > 0.02 && !this.held) this.pour(next.share - was.share)
    this.wake()
  }
  /** Something falls in: a dent in the middle, and a few drops. */
  private pour(by: number) {
    const force = Math.min(1, 0.35 + by * 2.4)
    for (let i = 0; i < COLUMNS; i++) this.speed[i] -= Math.exp(-(((i - COLUMNS * 0.46) / 4.5) ** 2)) * 210 * force
    const { x0, x1 } = this.is!
    const y = this.surface(this.level)
    for (let i = 0; i < 7 * force; i++) this.drops.push({ x: x0 + (x1 - x0) * (0.46 + (Math.random() - 0.5) * 0.16), y, vx: (Math.random() - 0.5) * 120, vy: -110 - Math.random() * 150 * force, r: 1.6 + Math.random() * 2.2 })
  }
  /** Your hand goes through it. */
  touch(x: number, y: number, dx: number, dy: number) {
    const s = this.is
    if (!s || this.still || this.level < 0.01) return
    const at = this.surface(this.level)
    if (Math.abs(y - at) > 46 || x < s.x0 || x > s.x1) return
    const near = 1 - Math.abs(y - at) / 46
    const i = ((x - s.x0) / (s.x1 - s.x0)) * COLUMNS
    const force = Math.max(-34, Math.min(34, dy * 2.4 + Math.abs(dx) * 1.1)) * near
    for (let n = 0; n < COLUMNS; n++) this.speed[n] += Math.exp(-(((n - i) / 2.6) ** 2)) * force * 2.4
    this.wake()
  }
  private surface = (share: number) => this.is!.bottom - share * (this.is!.bottom - this.is!.top)
  /** The wall of the glass at a height, in from its upper corner. */
  private wall = (y: number) => this.is!.taper * Math.min(1, Math.max(0, (y - this.is!.top) / (this.is!.bottom - this.is!.top)))

  protected move(dt: number) {
    const s = this.is
    if (!s) return false
    if (this.still) {
      this.level = s.share
      this.up.fill(0)
      this.speed.fill(0)
      this.drops = []
      return false
    }
    let busy = false
    const before = this.level
    if (this.held) {
      this.level += (s.share - this.level) * Math.min(1, dt * 26)
      this.rise = 0
    } else {
      this.rise += ((s.share - this.level) * 90 - this.rise * 15) * dt
      this.level += this.rise * dt
    }
    if (Math.abs(s.share - this.level) > 0.0004 || Math.abs(this.rise) > 0.002) busy = true
    // Pulled up quickly, it lags at the sides.
    const jolt = (this.level - before) * (s.bottom - s.top)
    if (this.held && Math.abs(jolt) > 0.3) for (let i = 0; i < COLUMNS; i++) this.speed[i] += Math.sin((i / COLUMNS) * Math.PI * 3 + 0.6) * jolt * 5
    for (let step = 0; step < 3; step++) {
      const h = dt / 3
      for (let i = 0; i < COLUMNS; i++) {
        const [a, b] = [this.up[Math.max(0, i - 1)], this.up[Math.min(COLUMNS - 1, i + 1)]]
        this.speed[i] += ((a + b - 2 * this.up[i]) * 900 - this.up[i] * 34 - this.speed[i] * 2.1) * h
      }
      for (let i = 0; i < COLUMNS; i++) this.up[i] = Math.max(-26, Math.min(26, this.up[i] + this.speed[i] * h))
    }
    for (let i = 0; i < COLUMNS && !busy; i++) if (Math.abs(this.up[i]) > 0.12 || Math.abs(this.speed[i]) > 1.2) busy = true
    const y = this.surface(this.level)
    this.drops = this.drops.filter((d) => {
      d.vy += 900 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      return !(d.vy > 0 && d.y > y) && d.x > s.x0 && d.x < s.x1
    })
    return busy || this.drops.length > 0
  }
  protected draw() {
    const s = this.is
    if (!s) return
    const { ctx } = this
    const r = 20
    const base = this.wall(s.bottom)
    const inside = () => {
      ctx.beginPath()
      ctx.moveTo(s.x0, s.top - 40)
      ctx.lineTo(s.x0 + base, s.bottom - r)
      ctx.quadraticCurveTo(s.x0 + base + 1, s.bottom, s.x0 + base + r, s.bottom)
      ctx.lineTo(s.x1 - base - r, s.bottom)
      ctx.quadraticCurveTo(s.x1 - base - 1, s.bottom, s.x1 - base, s.bottom - r)
      ctx.lineTo(s.x1, s.top - 40)
    }
    const y = this.surface(this.level)
    const wave = (lift: number) => {
      const wide = (s.x1 - s.x0) / (COLUMNS - 1)
      ctx.beginPath()
      ctx.moveTo(s.x0, y - this.up[0] * lift)
      for (let i = 1; i < COLUMNS; i++) {
        const [px, py] = [s.x0 + (i - 1) * wide, y - this.up[i - 1] * lift]
        const [nx, ny] = [s.x0 + i * wide, y - this.up[i] * lift]
        ctx.quadraticCurveTo(px, py, (px + nx) / 2, (py + ny) / 2)
      }
      ctx.lineTo(s.x1, y - this.up[COLUMNS - 1] * lift)
    }
    if (this.level > 0.002) {
      ctx.save()
      inside()
      ctx.clip()
      const fill = ctx.createLinearGradient(0, y, 0, s.bottom)
      fill.addColorStop(0, s.light)
      fill.addColorStop(1, s.deep)
      // The far side of the surface, a little behind the near one.
      ctx.globalAlpha = 0.45
      ctx.fillStyle = s.light
      wave(-0.6)
      ctx.lineTo(s.x1, s.bottom + 2)
      ctx.lineTo(s.x0, s.bottom + 2)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.fillStyle = fill
      wave(1)
      ctx.lineTo(s.x1, s.bottom + 2)
      ctx.lineTo(s.x0, s.bottom + 2)
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = s.light
      for (const d of this.drops) {
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.lineCap = 'round'
    ctx.lineWidth = 1.2
    ctx.font = s.font
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    for (const m of s.marks) {
      const at = this.surface(m.share)
      const wall = s.x1 - this.wall(at)
      const under = m.share < this.level - 0.012
      ctx.strokeStyle = ctx.fillStyle = under ? s.ink : s.mute
      ctx.globalAlpha = under ? 0.75 : 0.9
      ctx.beginPath()
      ctx.moveTo(wall - 5, at)
      ctx.lineTo(wall - (m.name ? 17 : 12), at)
      ctx.stroke()
      if (m.name) ctx.fillText(m.name, wall - 23, at + 0.5)
    }
    ctx.globalAlpha = 1
    if (s.target !== null) {
      const at = this.surface(s.target)
      const wall = this.wall(at)
      ctx.strokeStyle = s.ink
      ctx.lineWidth = 1.6
      ctx.setLineDash([5, 5])
      ctx.beginPath()
      ctx.moveTo(s.x0 + wall - 9, at)
      ctx.lineTo(s.x1 - wall + 9, at)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.strokeStyle = s.edge
    ctx.lineWidth = 2
    inside()
    ctx.stroke()
  }
}
