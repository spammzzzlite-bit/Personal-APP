import { clamp, smooth } from '../motion'

/**
 * The day as threads. Every meal is a bundle of them, one for 10 kcal, and they run to protein, carbs and fat. This is
 * only how they move and are drawn (food/Flow.tsx says what there is): each keeps to its own place, swings when you run over
 * it, and goes over into another meal when the day changes. It sleeps while nothing moves.
 */
export type End = 'protein' | 'carbs' | 'fat' | 'other'
export const ends: End[] = ['protein', 'carbs', 'fat', 'other']

/** Where threads come from: a meal, or one food of the meal you are writing down. */
export interface Source {
  key: string
  /** How many threads go to each end. */
  count: Record<End, number>
  /** The top of it, and from one of its threads to the next. */
  y: number
  gap: number
  /** Stands back, because something else is being written. */
  dim?: boolean
  /** Only being tried out. */
  ghost?: boolean
  /** It has no numbers yet: one thin grey thread that leads nowhere. */
  open?: boolean
  /** Its dashes don't run. */
  still?: boolean
}
export interface Scene {
  x0: number
  x1: number
  sources: Source[]
  /** The top of each end. */
  tops: Record<End, number>
  /** From one thread to the next where they end. They open out on the way there. */
  wide: number
  /** Claude is working: threads that look for where they belong, from this height on. */
  seeking: { y: number; tall: number } | null
}
export interface Paint {
  ink: string
  start: string
  ends: Record<End, string>
}

interface Thread {
  end: End
  source: string
  /** Its height on the left and on the right: now, and where it is going. */
  a: number
  b: number
  toA: number
  toB: number
  /** How far it has run, and how far its tail has followed once it goes. */
  front: number
  tail: number
  going: boolean
  wait: number
  /** Each is a little quicker or slower than the next, like cloth. */
  pace: number
  /** How far it was plucked, and how long ago. */
  pluck: number
  since: number
}
interface Look {
  alpha: number
  to: number
}
interface Bar {
  y: number
  tall: number
  toY: number
  toTall: number
}

/** How much of the way to the next one a thread is wide. On a very full day they close up into ribbons, so the colour stays. */
const wideAt = (gap: number) => 0.96 - 0.34 * clamp((gap - 1) / 1.1)
const SEEKERS = 16
const STEPS = 5
/** The height on the way from one side to the other, by how far across: level at both ends. */
const across = (t: number) => t * t * (3 - 2 * t)

export class Threads {
  private threads = new Map<string, Thread>()
  private looks = new Map<string, Look>()
  private bars = new Map<string, Bar>()
  private scene: Scene | null = null
  private lit: { source?: string | null; end?: End | null } = {}
  private frame = 0
  private last = 0
  private clock = 0
  private seek = 0
  private seekAt = { y: 0, tall: 0 }
  private canvas: HTMLCanvasElement
  private still: boolean
  private size = { w: 0, h: 0, k: 1 }
  paint: Paint

  constructor(canvas: HTMLCanvasElement, paint: Paint, still: boolean) {
    this.canvas = canvas
    this.paint = paint
    this.still = still
  }

  resize(w: number, h: number, k: number) {
    if (this.size.w === w && this.size.h === h && this.size.k === k) return
    this.size = { w, h, k }
    this.canvas.width = Math.round(w * k)
    this.canvas.height = Math.round(h * k)
    this.wake()
  }

  /** What there is now. Threads go over from what they belonged to into what needs them, like from one day into another. */
  set(scene: Scene) {
    const before = this.scene
    this.scene = scene
    const wanted = new Map<string, { source: Source; end: End; a: number; b: number; nth: number }>()
    const used: Record<End, number> = { protein: 0, carbs: 0, fat: 0, other: 0 }
    for (const source of scene.sources) {
      let n = 0
      for (const end of ends) {
        for (let i = 0; i < source.count[end]; i++) {
          wanted.set(`${source.key}|${end}|${i}`, { source, end, nth: n, a: source.y + (n++ + 0.5) * source.gap, b: scene.tops[end] + (used[end]++ + 0.5) * scene.wide })
        }
      }
      this.bar(`<${source.key}`, source.y, n * source.gap)
    }
    for (const end of ends) this.bar(`>${end}`, scene.tops[end], used[end] * scene.wide)
    for (const [key, bar] of this.bars) if (key[0] === '<' && !scene.sources.some((s) => `<${s.key}` === key)) bar.toTall = 0

    // Those that lose their meal go on into another one, as long as there is one that needs them.
    const loose: Record<End, [string, Thread][]> = { protein: [], carbs: [], fat: [], other: [] }
    for (const [key, t] of this.threads) if (!wanted.has(key) && !t.going) loose[t.end].push([key, t])
    let fresh = 0
    for (const [key, w] of wanted) {
      let t = this.threads.get(key)
      if (!t || t.going) {
        const [old, over] = loose[w.end].shift() ?? []
        if (over) {
          this.threads.delete(old!)
          t = over
        } else {
          const come = before && this.threads.size > 0
          t = { end: w.end, source: '', a: w.a, b: w.b, toA: w.a, toB: w.b, front: 0, tail: 0, going: false, wait: (come ? 0 : 0.12) + fresh++ * (come ? 0.004 : 0.0032), pace: 8 + ((w.nth * 0.618) % 1) * 5, pluck: 0, since: 9 }
        }
        this.threads.set(key, t)
      }
      t.source = w.source.key
      t.toA = w.a
      t.toB = w.b
      if (this.still) Object.assign(t, { a: w.a, b: w.b, front: 1, wait: 0 })
    }
    let n = 0
    for (const end of ends) {
      for (const [key, t] of loose[end]) {
        if (this.still) this.threads.delete(key)
        else Object.assign(t, { going: true, wait: n++ * 0.002 })
        // It may be needed again under its own name while it is still on its way out.
        if (this.threads.delete(key)) this.threads.set(`${key}|${this.clock}`, t)
      }
    }
    for (const source of scene.sources) this.looks.get(source.key) ?? this.looks.set(source.key, { alpha: 1, to: 1 })
    this.light(this.lit)
  }

  /** What is pointed at. The rest steps back. */
  light(lit: { source?: string | null; end?: End | null }) {
    this.lit = lit
    for (const [key, look] of this.looks) {
      const s = this.scene?.sources.find((x) => x.key === key)
      look.to = s?.ghost ? 0.85 : lit.source ? (key === lit.source ? 1 : 0.13) : s?.dim && !lit.end ? 0.22 : 1
    }
    this.wake()
  }

  private bar(key: string, y: number, tall: number) {
    const bar = this.bars.get(key)
    if (bar && !this.still) Object.assign(bar, { toY: y, toTall: tall })
    else this.bars.set(key, { y, tall: this.still ? tall : 0, toY: y, toTall: tall })
  }

  /** How far across the page x is, as the share of the way from the height on the left to the one on the right. */
  private share(x: number) {
    const { x0, x1 } = this.scene!
    const u = clamp((x - x0) / (x1 - x0))
    // Across, a thread is at 1.5t - 1.5t² + t³ after t.
    let t = u
    for (let i = 0; i < 5; i++) t -= (1.5 * t - 1.5 * t * t + t * t * t - u) / (1.5 - 3 * t + 3 * t * t)
    return across(clamp(t))
  }

  /** The bundle at a point, if there is one. */
  at(x: number, y: number): { source: string; end: End } | null {
    const s = this.scene
    if (!s || x < s.x0 - 8 || x > s.x1 + 8) return null
    const share = this.share(x)
    let best: Thread | null = null
    let near = Math.max(5, s.wide * 1.5)
    for (const t of this.threads.values()) {
      if (t.going) continue
      const off = Math.abs(t.a + (t.b - t.a) * share - y)
      if (off < near) [best, near] = [t, off]
    }
    return best && { source: best.source, end: best.end }
  }

  /** Running over the threads plucks each one you cross. */
  run(from: { x: number; y: number }, to: { x: number; y: number }) {
    const s = this.scene
    if (!s || this.still || to.x < s.x0 || to.x > s.x1) return
    const [was, now] = [this.share(from.x), this.share(to.x)]
    const push = clamp(Math.abs(to.y - from.y) * 0.5, 2.5, 13) * Math.sign(to.y - from.y || 1)
    // In the middle there is most give.
    const u = clamp((to.x - s.x0) / (s.x1 - s.x0))
    const give = 0.3 + 0.7 * Math.sin(Math.PI * u)
    for (const t of this.threads.values()) {
      const [p, q] = [t.a + (t.b - t.a) * was - from.y, t.a + (t.b - t.a) * now - to.y]
      if (p * q > 0 || (p === 0 && q === 0)) continue
      t.pluck = push * give * (0.75 + ((t.pace * 7.3) % 1) * 0.5)
      t.since = 0
    }
    this.wake()
  }

  wake() {
    if (this.frame) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }
  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  private tick = (now: number) => {
    const dt = Math.min(0.034, (now - this.last) / 1000)
    this.last = now
    this.clock += dt
    this.frame = this.move(dt) ? requestAnimationFrame(this.tick) : 0
    this.draw()
  }

  /** One step. Says whether anything still moves. */
  private move(dt: number) {
    let awake = false
    for (const [key, t] of this.threads) {
      const by = 1 - Math.exp(-dt * t.pace)
      const [da, db] = [t.toA - t.a, t.toB - t.b]
      if (Math.abs(da) + Math.abs(db) > 0.05) {
        t.a += da * by
        t.b += db * by
        awake = true
      } else [t.a, t.b] = [t.toA, t.toB]
      if (t.since < 1.4) {
        t.since += dt
        awake = true
      }
      if (t.going || t.front < 1) awake = true
      if (t.wait > 0) {
        t.wait -= dt
        continue
      }
      if (t.front < 1) t.front = Math.min(1, t.front + dt * 1.9)
      if (!t.going) continue
      t.tail += dt * 2.4
      if (t.tail >= 1) this.threads.delete(key)
    }
    for (const [key, look] of this.looks) {
      if (Math.abs(look.to - look.alpha) > 0.004) {
        look.alpha += (look.to - look.alpha) * (1 - Math.exp(-dt * 16))
        awake = true
      } else look.alpha = look.to
      if (this.looks.size > 60 && !this.scene?.sources.some((s) => s.key === key)) this.looks.delete(key)
    }
    for (const [key, bar] of this.bars) {
      const by = 1 - Math.exp(-dt * 11)
      if (Math.abs(bar.toY - bar.y) + Math.abs(bar.toTall - bar.tall) > 0.05) {
        bar.y += (bar.toY - bar.y) * by
        bar.tall += (bar.toTall - bar.tall) * by
        awake = true
      } else [bar.y, bar.tall] = [bar.toY, bar.toTall]
      if (!bar.toTall && bar.tall < 0.3 && key[0] === '<') this.bars.delete(key)
    }
    const seeking = this.scene?.seeking
    if (seeking) this.seekAt = seeking
    const want = seeking ? 1 : 0
    if (this.seek !== want) this.seek = clamp(this.seek + dt * (want ? 1.6 : -3))
    return awake || this.seek > 0 || (!this.still && !!this.scene?.sources.some((s) => s.ghost && !s.still))
  }

  private draw() {
    const ctx = this.canvas.getContext('2d')!
    const s = this.scene
    const { w, h, k } = this.size
    ctx.setTransform(k, 0, 0, k, 0, 0)
    ctx.clearRect(0, 0, w, h)
    if (!s) return
    const lines = new Map(s.sources.map((x) => [x.key, Math.min(1.5, Math.max(0.3, x.gap * wideAt(x.gap)))]))
    const line = Math.min(1.5, ...lines.values())
    const wide = s.x1 - s.x0
    const middle = s.x0 + wide / 2
    ctx.lineCap = 'round'

    if (this.seek) this.drawSeekers(ctx, s, line)

    for (const x of s.sources.filter((x) => x.open)) {
      const g = ctx.createLinearGradient(s.x0, 0, s.x0 + wide * 0.8, 0)
      g.addColorStop(0, this.paint.start)
      g.addColorStop(0.5, this.paint.start)
      g.addColorStop(1, 'transparent')
      ctx.globalAlpha = this.looks.get(x.key)?.alpha ?? 1
      ctx.strokeStyle = g
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(s.x0 - 6, x.y)
      ctx.bezierCurveTo(s.x0 + wide * 0.26, x.y, s.x0 + wide * 0.5, x.y + 5, s.x0 + wide * 0.8, x.y + 13)
      ctx.stroke()
    }
    // Everything of one meal that goes to one end is a single stroke, so hundreds of threads cost next to nothing.
    const groups = new Map<string, Thread[]>()
    for (const t of this.threads.values()) {
      const key = `${t.source}|${t.end}`
      groups.get(key)?.push(t) ?? groups.set(key, [t])
    }
    const inks = Object.fromEntries(ends.map((end) => {
      const g = ctx.createLinearGradient(s.x0, 0, s.x1, 0)
      g.addColorStop(0, this.paint.start)
      g.addColorStop(0.42, this.paint.ends[end])
      return [end, g]
    })) as Record<End, CanvasGradient>
    const heads: [number, number, End][] = []
    for (const list of groups.values()) {
      const { source, end } = list[0]
      const alpha = (this.looks.get(source)?.alpha ?? 1) * (this.lit.end && this.lit.end !== end ? 0.1 : 1)
      const ghost = s.sources.some((x) => x.ghost && x.key === source)
      ctx.globalAlpha = alpha
      ctx.strokeStyle = inks[end]
      ctx.lineWidth = lines.get(source) ?? line
      // What is only being tried out runs in short pieces, each thread out of step with the next.
      for (let step = 0; step < (ghost ? STEPS : 1); step++) {
        ctx.setLineDash(ghost ? [13, 9] : [])
        ctx.lineDashOffset = -this.clock * 34 - step * 22 * 0.618
        ctx.beginPath()
        for (let i = step; i < list.length; i += ghost ? STEPS : 1) {
          const t = list[i]
          const swing = t.since < 1.4 ? t.pluck * Math.exp(-t.since * 3.6) * Math.cos(t.since * 34) * Math.min(1, t.since * 40) : 0
          const [ya, yb] = [t.a, t.b]
          const [c1, c2] = [ya + swing * 1.33, yb + swing * 1.33]
          if (t.front >= 1 && !t.tail) {
            ctx.moveTo(s.x0, ya)
            ctx.bezierCurveTo(middle, c1, middle, c2, s.x1, yb)
            continue
          }
          const [from, to] = [smooth(clamp(t.tail)), smooth(t.front)]
          if (to <= from) continue
          const p = piece([s.x0, ya], [middle, c1], [middle, c2], [s.x1, yb], from, to)
          ctx.moveTo(p[0][0], p[0][1])
          ctx.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1])
          if (t.front < 1 && !ghost && alpha > 0.5) heads.push([p[3][0], p[3][1], end])
        }
        ctx.stroke()
      }
    }
    ctx.setLineDash([])
    // The light that runs ahead of a thread.
    for (const [x, y, end] of heads) {
      ctx.globalAlpha = 0.9
      ctx.fillStyle = this.paint.ends[end]
      ctx.beginPath()
      ctx.arc(x, y, line * 1.25, 0, 7)
      ctx.fill()
    }
    for (const [key, bar] of this.bars) {
      if (bar.tall < 0.4) continue
      const left = key[0] === '<'
      const name = key.slice(1)
      ctx.globalAlpha = left ? this.looks.get(name)?.alpha ?? 1 : this.lit.end && this.lit.end !== name ? 0.2 : 1
      ctx.fillStyle = left ? this.paint.ink : this.paint.ends[name as End]
      ctx.beginPath()
      ctx.roundRect(left ? s.x0 - 9 : s.x1 + 3, bar.y, 6, bar.tall, Math.min(3, bar.tall / 2))
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  /** Threads that don't know yet where they belong: held on the left, and the rest of them wavers. */
  private drawSeekers(ctx: CanvasRenderingContext2D, s: Scene, line: number) {
    const { y, tall } = this.seekAt
    const g = ctx.createLinearGradient(s.x0, 0, s.x0 + (s.x1 - s.x0) * 0.72, 0)
    g.addColorStop(0, this.paint.start)
    g.addColorStop(0.6, this.paint.start)
    g.addColorStop(1, 'transparent')
    ctx.strokeStyle = g
    ctx.lineWidth = Math.max(1, line)
    ctx.globalAlpha = smooth(this.seek)
    ctx.beginPath()
    for (let i = 0; i < SEEKERS; i++) {
      const from = y + ((i + 0.5) / SEEKERS) * tall
      const spread = (i - SEEKERS / 2 + 0.5) * 9
      const far = 0.42 + 0.3 * smooth(this.seek) * (0.72 + 0.28 * Math.sin(this.clock * 1.9 + i * 1.7))
      for (let n = 0; n <= 22; n++) {
        const u = (n / 22) * far
        const grow = u * u * 2.4
        const py = from + spread * grow + Math.sin(this.clock * 2.6 - u * 9 + i * 0.42) * 26 * grow
        const px = s.x0 + u * (s.x1 - s.x0)
        if (n) ctx.lineTo(px, py)
        else ctx.moveTo(px, py)
      }
    }
    ctx.stroke()
  }
}

type P = readonly [number, number]
/** The stretch of a curve from one share of it to another. */
function piece(a: P, b: P, c: P, d: P, from: number, to: number): [P, P, P, P] {
  const mid = (p: P, q: P, t: number): P => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  const split = (p: [P, P, P, P], t: number): [[P, P, P, P], [P, P, P, P]] => {
    const [ab, bc, cd] = [mid(p[0], p[1], t), mid(p[1], p[2], t), mid(p[2], p[3], t)]
    const [abc, bcd] = [mid(ab, bc, t), mid(bc, cd, t)]
    const at = mid(abc, bcd, t)
    return [[p[0], ab, abc, at], [at, bcd, cd, p[3]]]
  }
  const first = to < 1 ? split([a, b, c, d], to)[0] : ([a, b, c, d] as [P, P, P, P])
  return from > 0 ? split(first, from / to)[1] : first
}
