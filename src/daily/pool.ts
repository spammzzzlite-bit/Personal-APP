import { layersOf, type Layer } from './pills'

/** One thing that floats in the water. */
export interface Floating {
  /** What it is. It is in there once. */
  id: string
  drawing: string
  /** Its own colour, worked out already. */
  tint: string
}
export interface Filled {
  /** The glass: its inside at the top, and how much narrower it is at the bottom, on each side. */
  left: number
  right: number
  top: number
  bottom: number
  taper: number
  /** How full it is: 0 is empty, 1 is as much as it holds. */
  share: number
  target: number | null
  marks: { share: number; name: string }[]
  pills: Floating[]
  /** The day it is about. Another one is no pouring. */
  day: string
  light: string
  deep: string
  ink: string
  mute: string
  edge: string
  pale: string
}
interface Body extends Floating {
  x: number; y: number; a: number
  vx: number; vy: number; va: number
  /** It is in the glass, and it has touched the water. */
  inside: boolean
  wet: boolean
  there: number
  leaving: boolean
}
interface Drop { x: number; y: number; vx: number; vy: number; r: number }

export const COLUMNS = 44
const SIZE = 15
export const GRAVITY = 1500
const CORNER = 22

/**
 * A glass of water with what you took floating in it. The surface is a row of small springs that pull at each other, so it swings when it is poured, pulled or touched.
 * The pills fall, splash, float and push each other away.
 */
export class Pool {
  is: Filled | null = null
  level = 0
  private rise = 0
  private up = new Float64Array(COLUMNS)
  private speed = new Float64Array(COLUMNS)
  private drops: Drop[] = []
  private bodies: Body[] = []
  private waiting: { of: Floating; in: number; from: Partial<Body> | null }[] = []
  /** What is thrown before the page knows that it is in. */
  private thrown = new Map<string, Partial<Body>>()
  private stream = 0
  held = false
  private paths = new Map<Layer, Path2D>()

  set(next: Filled, still: boolean) {
    const was = this.is
    this.is = next
    const wanted = new Set(next.pills.map((p) => p.id))
    this.waiting = this.waiting.filter((w) => wanted.has(w.of.id))
    for (const b of this.bodies) if (!wanted.has(b.id) && !b.leaving) Object.assign(b, { leaving: true, vy: b.vy - 330 })
    let n = 0
    for (const p of next.pills) {
      const back = this.bodies.find((b) => b.id === p.id)
      if (back) Object.assign(back, p, { leaving: false, there: 1 })
      else if (!this.waiting.some((w) => w.of.id === p.id)) {
        const from = this.thrown.get(p.id) ?? null
        this.waiting.push({ of: p, in: still ? 0 : n++ * 0.08 + (was ? 0 : 0.5), from })
      }
    }
    this.thrown.clear()
    if (!was) this.level = still ? next.share : 0
    else if (!still && next.share - was.share > 0.02 && !this.held && was.day === next.day) this.stream = Math.min(0.75, 0.28 + (next.share - was.share) * 1.6)
  }
  /** The next one with this name comes flying from somewhere on the page. Without a speed it finds its way itself. */
  throwIn(id: string, x: number, y: number, vx?: number, vy?: number) {
    const s = this.is
    if (!s) return
    if (vx === undefined || vy === undefined) {
      const time = 0.46 + Math.min(0.2, Math.abs(s.left - x) / 3000)
      const [tx, ty] = [s.left + (s.right - s.left) * (0.3 + Math.random() * 0.35), s.top + 6]
      vx = (tx - x) / time
      vy = (ty - y - 0.5 * GRAVITY * time * time) / time
    }
    this.thrown.set(id, { x, y, vx, vy, va: vx / 60 })
  }
  touch(x: number, y: number, dx: number, dy: number): boolean {
    const s = this.is
    if (!s || x < s.left - 30 || x > s.right + 30 || y < s.top - 30 || y > s.bottom + 20) return false
    const at = this.surface()
    if (this.level > 0.01 && Math.abs(y - at) < 46) {
      const near = 1 - Math.abs(y - at) / 46
      const i = ((x - s.left) / (s.right - s.left)) * COLUMNS
      const force = Math.max(-34, Math.min(34, dy * 2.4 + Math.abs(dx) * 1.1)) * near
      for (let n = 0; n < COLUMNS; n++) this.speed[n] += Math.exp(-(((n - i) / 2.6) ** 2)) * force * 2.4
    }
    for (const b of this.bodies) {
      const [ax, ay] = [b.x - x, b.y - y]
      const d = Math.hypot(ax, ay)
      if (d > 34 || d < 0.01) continue
      b.vx += (ax / d) * 60 + dx * 9
      b.vy += (ay / d) * 40 + dy * 9
      b.va += dx * 0.12
    }
    return true
  }
  /** Not quite to the rim: a full glass still is one. */
  surface(share = this.level) {
    const s = this.is!
    return s.bottom - share * 0.9 * (s.bottom - s.top)
  }
  /** The walls at a height, a round bottom included. */
  walls(y: number): [number, number] {
    const s = this.is!
    const down = Math.min(1, Math.max(0, (y - s.top) / (s.bottom - s.top)))
    const into = Math.max(0, y - (s.bottom - CORNER))
    const round = into > 0 ? CORNER - Math.sqrt(Math.max(0, CORNER ** 2 - Math.min(CORNER, into) ** 2)) : 0
    const w = s.taper * down + round
    return [s.left + w, s.right - w]
  }
  /** How far the water stands above its middle here. */
  lift(x: number) {
    const s = this.is!
    const i = Math.min(COLUMNS - 1.001, Math.max(0, ((x - s.left) / (s.right - s.left)) * (COLUMNS - 1)))
    const n = Math.floor(i)
    return this.up[n] + (this.up[n + 1] - this.up[n]) * (i - n)
  }
  private dent(x: number, force: number, wide: number) {
    const s = this.is!
    const at = ((x - s.left) / (s.right - s.left)) * COLUMNS
    for (let i = 0; i < COLUMNS; i++) this.speed[i] += Math.exp(-(((i - at) / wide) ** 2)) * force
  }
  private spray(x: number, y: number, n: number, force: number) {
    for (let i = 0; i < n; i++) this.drops.push({ x: x + (Math.random() - 0.5) * 14, y: y - 2, vx: (Math.random() - 0.5) * 190 * force, vy: -(90 + Math.random() * 210) * force, r: 1.2 + Math.random() * 2.2 })
  }

  /** One frame. Says whether anything still moves. */
  move(dt: number, still: boolean): boolean {
    const s = this.is
    if (!s) return false
    if (still) {
      this.level = s.share
      this.up.fill(0)
      this.speed.fill(0)
      this.drops = []
      this.stream = 0
      this.waiting = []
      this.bodies = s.pills.map((p, i) => this.resting(p, i, s.pills.length))
      return false
    }
    let busy = false
    const before = this.level
    if (this.held) {
      this.level += (s.share - this.level) * Math.min(1, dt * 26)
      this.rise = 0
    } else {
      this.rise += ((s.share - this.level) * (this.stream > 0 ? 26 : 70) - this.rise * 13) * dt
      this.level = Math.max(0, this.level + this.rise * dt)
    }
    if (Math.abs(s.share - this.level) > 0.0005 || Math.abs(this.rise) > 0.003) busy = true
    const jolt = (this.level - before) * (s.bottom - s.top)
    if (this.held && Math.abs(jolt) > 0.3) for (let i = 0; i < COLUMNS; i++) this.speed[i] += Math.sin((i / COLUMNS) * Math.PI * 3 + 0.6) * jolt * 4
    if (this.stream > 0) {
      this.stream -= dt
      busy = true
      const x = this.pours()
      this.dent(x, -2400 * dt, 2.2)
      if (Math.random() < dt * 40) this.spray(x, this.surface() - this.lift(x), 1, 0.8)
    }
    const steps = Math.ceil(dt / 0.0056)
    for (let step = 0; step < steps; step++) {
      const h = dt / steps
      for (let i = 0; i < COLUMNS; i++) {
        const [a, b] = [this.up[Math.max(0, i - 1)], this.up[Math.min(COLUMNS - 1, i + 1)]]
        this.speed[i] += ((a + b - 2 * this.up[i]) * 900 - this.up[i] * 30 - this.speed[i] * 2) * h
      }
      // It never swings through the bottom, nor over the rim.
      const [most, least] = [Math.max(0, this.surface() - s.top - 4), Math.max(0, s.bottom - this.surface())]
      for (let i = 0; i < COLUMNS; i++) this.up[i] = Math.max(-Math.min(26, least), Math.min(26, most, this.up[i] + this.speed[i] * h))
      this.swim(h)
    }
    const mean = this.up.reduce((a, b) => a + b, 0) / COLUMNS
    for (let i = 0; i < COLUMNS; i++) this.up[i] -= mean * Math.min(1, dt * 9)
    for (let i = 0; i < COLUMNS && !busy; i++) if (Math.abs(this.up[i]) > 0.14 || Math.abs(this.speed[i]) > 1.4) busy = true

    for (const w of this.waiting) w.in -= dt
    for (const w of this.waiting) {
      if (w.in > 0) continue
      const from = { x: (s.left + s.right) / 2 + (Math.random() - 0.5) * (s.right - s.left) * 0.6, y: s.top - 60, vx: (Math.random() - 0.5) * 60, vy: 120, va: (Math.random() - 0.5) * 9, ...w.from }
      this.bodies.push({ ...w.of, a: Math.random() * 6, inside: false, wet: false, there: 1, leaving: false, ...from })
    }
    this.waiting = this.waiting.filter((x) => x.in > 0)
    for (const b of this.bodies) if (b.leaving) b.there -= dt * 3.4
    this.bodies = this.bodies.filter((b) => b.there > 0)
    if (this.waiting.length || this.bodies.some((b) => b.leaving || Math.hypot(b.vx, b.vy) > 2.4 || Math.abs(b.va) > 0.07)) busy = true
    this.drops = this.drops.filter((d) => {
      d.vy += 900 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      return !(d.vy > 0 && d.y > this.surface() - this.lift(d.x)) && d.x > s.left && d.x < s.right
    })
    return busy || this.drops.length > 0
  }
  private pours = () => this.is!.left + (this.is!.right - this.is!.left) * 0.56 + Math.sin(this.stream * 30) * 2
  /** Where one lies when nothing moves. */
  private resting(p: Floating, i: number, n: number): Body {
    const s = this.is!
    const y = s.share < 0.1 ? s.bottom - SIZE * 0.8 : this.surface(s.share)
    const [a, b] = this.walls(y)
    const gap = Math.min(SIZE * 2.4, (b - a - SIZE * 2) / Math.max(1, n - 1))
    return { ...p, x: (a + b) / 2 + (i - (n - 1) / 2) * gap, y, a: ((i * 2.4) % 1.2) - 0.6, vx: 0, vy: 0, va: 0, inside: true, wet: true, there: 1, leaving: false }
  }
  private swim(h: number) {
    const s = this.is!
    for (const b of this.bodies) {
      const top = this.surface() - this.lift(b.x)
      const under = this.level > 0.004 && b.inside ? Math.min(1, Math.max(0, (b.y + SIZE * 0.8 - top) / (SIZE * 1.6))) : 0
      if (under > 0 && !b.wet) {
        b.wet = true
        const force = Math.min(1, Math.abs(b.vy) / 700)
        this.dent(b.x, -330 * force, 2.6)
        this.spray(b.x, top, Math.round(9 * force), 0.6 + force * 0.6)
        b.vy *= 0.45
      }
      // A little lighter than water, so it lies in the surface and not on it.
      b.vy += (GRAVITY - under * GRAVITY * 1.75) * h
      const drag = under > 0 ? 5.2 : b.inside ? 0.25 : 0
      b.vx -= b.vx * drag * h
      b.vy -= b.vy * drag * h
      b.va -= b.va * (under > 0 ? 3.4 : 0.4) * h
      if (under > 0) {
        // It leans with the surface.
        const slope = Math.atan2(this.lift(b.x - 9) - this.lift(b.x + 9), 18)
        b.va += (Math.atan2(Math.sin(2 * (slope - b.a)), Math.cos(2 * (slope - b.a))) / 2) * 16 * h
        b.vx += slope * 220 * h
      }
      b.x += b.vx * h
      b.y += b.vy * h
      b.a += b.va * h
      if (!b.inside && b.y > s.top + 4) {
        // What would miss the glass still ends up in it.
        const [l, r] = this.walls(b.y)
        if (b.x < l || b.x > r) Object.assign(b, { x: (l + r) / 2, y: s.top - 30, vx: 0, vy: 60 })
        else b.inside = true
      }
    }
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i]
      if (!b.inside || b.leaving) continue
      for (let j = i + 1; j < this.bodies.length; j++) {
        const o = this.bodies[j]
        if (!o.inside || o.leaving) continue
        const [dx, dy] = [o.x - b.x, o.y - b.y]
        const d = Math.hypot(dx, dy) || 0.01
        const over = SIZE * 1.9 - d
        if (over <= 0) continue
        const [nx, ny] = [dx / d, dy / d]
        b.x -= nx * over * 0.5
        b.y -= ny * over * 0.5
        o.x += nx * over * 0.5
        o.y += ny * over * 0.5
        const hit = (o.vx - b.vx) * nx + (o.vy - b.vy) * ny
        if (hit >= 0) continue
        b.vx += nx * hit * 0.65
        b.vy += ny * hit * 0.65
        o.vx -= nx * hit * 0.65
        o.vy -= ny * hit * 0.65
        b.va -= hit * 0.006
        o.va += hit * 0.006
      }
      const [l, r] = this.walls(b.y)
      const half = SIZE * 0.92
      if (b.x < l + half) { b.x = l + half; b.vx = Math.abs(b.vx) * 0.35 }
      if (b.x > r - half) { b.x = r - half; b.vx = -Math.abs(b.vx) * 0.35 }
      if (b.y > s.bottom - SIZE * 0.72) {
        b.y = s.bottom - SIZE * 0.72
        b.vy = -Math.abs(b.vy) * 0.28
        if (Math.abs(b.vy) < 26) b.vy = 0
        b.vx *= 1 - 5 * h
        b.va *= 1 - 7 * h
      }
    }
  }

  private outline(ctx: CanvasRenderingContext2D) {
    const s = this.is!
    const { left: l, right: r, top, bottom, taper: t } = s
    ctx.moveTo(l, top)
    ctx.lineTo(l + t, bottom - CORNER)
    ctx.quadraticCurveTo(l + t + 1, bottom, l + t + CORNER, bottom)
    ctx.lineTo(r - t - CORNER, bottom)
    ctx.quadraticCurveTo(r - t - 1, bottom, r - t, bottom - CORNER)
    ctx.lineTo(r, top)
  }
  /** Only the glass. */
  edge(ctx: CanvasRenderingContext2D) {
    ctx.beginPath()
    this.outline(ctx)
    ctx.stroke()
  }
  draw(ctx: CanvasRenderingContext2D) {
    const s = this.is
    if (!s) return
    const y = this.surface()
    const wide = (s.right - s.left) / (COLUMNS - 1)
    const wave = (k: number) => {
      ctx.beginPath()
      ctx.moveTo(s.left, y - this.up[0] * k)
      for (let i = 1; i < COLUMNS; i++) ctx.lineTo(s.left + i * wide, y - this.up[i] * k)
      ctx.lineTo(s.right, s.bottom + 2)
      ctx.lineTo(s.left, s.bottom + 2)
      ctx.closePath()
    }
    ctx.save()
    ctx.beginPath()
    this.outline(ctx)
    // What splashes may leave through the top.
    ctx.lineTo(s.right, s.top - 120)
    ctx.lineTo(s.left, s.top - 120)
    ctx.closePath()
    ctx.clip()
    const filled = this.level > 0.002
    if (this.stream > 0) {
      const x = this.pours()
      ctx.strokeStyle = s.light
      ctx.lineCap = 'round'
      ctx.lineWidth = Math.min(1, this.stream * 6) * 9
      ctx.beginPath()
      ctx.moveTo(x - 3, s.top - 54)
      ctx.quadraticCurveTo(x + 2, (s.top + y) / 2, x, y + 6)
      ctx.stroke()
    }
    if (filled) {
      ctx.globalAlpha = 0.42
      ctx.fillStyle = s.light
      wave(-0.7)
      ctx.fill()
      ctx.globalAlpha = 1
    }
    for (const b of this.bodies) if (b.inside) this.pill(ctx, b)
    if (filled) {
      const fill = ctx.createLinearGradient(0, y, 0, s.bottom)
      fill.addColorStop(0, s.light)
      fill.addColorStop(1, s.deep)
      ctx.fillStyle = fill
      // What is in it shows through.
      ctx.globalAlpha = 0.62
      wave(1)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.fillStyle = s.light
      for (const d of this.drops) {
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
    ctx.lineCap = 'round'
    ctx.strokeStyle = s.edge
    ctx.lineWidth = 2
    ctx.beginPath()
    this.outline(ctx)
    ctx.stroke()
    ctx.font = "600 12px 'Instrument Sans Variable', sans-serif"
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'right'
    ctx.fillStyle = ctx.strokeStyle = s.mute
    ctx.lineWidth = 1.4
    for (const m of s.marks) {
      const at = this.surface(m.share)
      const [, r] = this.walls(at)
      ctx.beginPath()
      ctx.moveTo(r - 1, at)
      ctx.lineTo(r - (m.name ? 11 : 7), at)
      ctx.stroke()
      if (m.name) ctx.fillText(m.name, r - 17, at + 0.5)
    }
    if (s.target !== null) {
      const at = this.surface(s.target)
      const [l, r] = this.walls(at)
      ctx.strokeStyle = s.ink
      ctx.lineWidth = 1.6
      ctx.setLineDash([5, 5])
      ctx.beginPath()
      ctx.moveTo(l + 4, at)
      ctx.lineTo(r - 4, at)
      ctx.stroke()
      ctx.setLineDash([])
    }
  }
  /** On its way in it is in front of everything. */
  drawFlying(ctx: CanvasRenderingContext2D) {
    for (const b of this.bodies) if (!b.inside) this.pill(ctx, b)
  }
  private pill(ctx: CanvasRenderingContext2D, b: Body) {
    const s = this.is!
    ctx.save()
    ctx.translate(b.x, b.y)
    ctx.rotate(b.a)
    ctx.scale(1.12, 1.12)
    ctx.lineCap = 'round'
    for (const l of layersOf(b.drawing)) {
      let path = this.paths.get(l)
      if (!path) this.paths.set(l, (path = new Path2D(l.d)))
      ctx.globalAlpha = (l.alpha ?? 1) * Math.min(1, Math.max(0, b.there))
      const ink = l.ink === 'tint' ? b.tint : l.ink === 'pale' ? s.pale : l.ink === 'dark' ? '#000' : '#fff'
      if (l.line) {
        ctx.strokeStyle = ink
        ctx.lineWidth = l.line
        ctx.stroke(path)
      } else {
        ctx.fillStyle = ink
        ctx.fill(path)
        if (l.ink === 'tint') { ctx.strokeStyle = s.mute; ctx.globalAlpha *= 0.4; ctx.lineWidth = 1; ctx.stroke(path) }
      }
    }
    ctx.restore()
  }
}
