import type { Macro } from '../data/format'
import { macros, type Grams } from './meals'

/** A meal's share of the jars. Hollow beads are not logged yet. */
export interface Load {
  key: string
  grams: Grams
  hollow: boolean
}
interface Box {
  x: number
  w: number
  top: number
  bottom: number
}
interface Bead {
  key: string
  x: number
  y: number
  vx: number
  vy: number
  /** Where it belongs. */
  sx: number
  sy: number
  hollow: boolean
  falling: boolean
  /** Seconds until it shows. */
  wait: number
  /** Seconds until it turns solid, while a meal is being poured. */
  fill: number
}
interface Loose {
  jar: number
  x: number
  y: number
  vx: number
  vy: number
  left: number
}
interface Flyer {
  jar: number
  to: Bead
  from: { x: number; y: number }
  wait: number
  t: number
}

const FLIGHT = 0.5
/** Beyond this many beads in one jar, each stands for more than a gram. */
const MANY = 1100
const PAD = 7

/** Every gram is a bead. They fall into the jars, find their place, and give way to the pointer. */
export class Beads {
  private jars: Bead[][] = [[], [], []]
  private loose: Loose[] = []
  private flyers: Flyer[] = []
  private r = 4.8
  private boxes: Box[]
  constructor(boxes: Box[]) {
    this.boxes = boxes
  }

  /** Makes the jars hold this. `pour` is a meal whose beads turn solid as they land. */
  load(loads: Load[], { still = false, pour = '', from = [] as { x: number; y: number }[] } = {}) {
    const most = Math.max(...macros.map(({ id }) => loads.reduce((sum, l) => sum + Math.round(l.grams[id]), 0)), 1)
    const per = Math.max(1, Math.ceil(most / MANY))
    const { w, top, bottom } = this.boxes[0]
    const count = (l: Load, id: Macro) => Math.round(l.grams[id] / per)
    const tallest = Math.max(...macros.map(({ id }) => loads.reduce((sum, l) => sum + count(l, id), 0)))
    this.r = 4.8
    while (this.r > 1.2 && this.capacity(this.r, w, bottom - top) < tallest) this.r -= 0.05

    macros.forEach(({ id }, j) => {
      const box = this.boxes[j]
      const spare = new Map<string, Bead[]>()
      for (const b of this.jars[j]) spare.set(b.key, [...(spare.get(b.key) ?? []), b])
      const next: (Bead | null)[] = []
      const wanted = loads.flatMap((l) => {
        const own = spare.get(l.key) ?? []
        const n = count(l, id)
        const kept = own.splice(0, n)
        next.push(...kept, ...Array<null>(n - kept.length).fill(null))
        return Array<Load>(n).fill(l)
      })
      // Beads that lost their meal move over to one that needs them.
      const over = [...spare.values()].flat()
      let fresh = 0
      const list = wanted.map((l, i) => {
        const [sx, sy] = this.slot(i, box)
        const own = next[i] ?? over.pop()
        if (own) {
          // A bead that is being poured is left to land.
          if (l.key !== pour && !(own.fill > 0 && own.key === l.key)) {
            own.hollow = l.hollow
            own.fill = 0
          }
          own.key = l.key
          own.sx = sx
          own.sy = sy
          if (still) Object.assign(own, { x: sx, y: sy, vx: 0, vy: 0, falling: false, wait: 0, fill: 0, hollow: l.hollow })
          return own
        }
        const bead: Bead = { key: l.key, x: sx, y: sy, vx: 0, vy: 0, sx, sy, hollow: l.hollow, falling: false, wait: 0, fill: 0 }
        if (!still) {
          bead.x = box.x + box.w / 2 + (((fresh * 7) % 11) / 10 - 0.5) * 34
          bead.y = box.top + 4
          bead.vy = 60 + ((fresh * 13) % 50)
          bead.falling = true
          bead.wait = Math.min(0.75, fresh * 0.005) + (l.key === pour ? FLIGHT * 0.8 : 0)
          fresh++
        }
        return bead
      })
      if (!still) {
        for (const b of over) if (b.wait <= 0) this.loose.push({ jar: j, x: b.x, y: b.y, vx: (Math.random() - 0.5) * 150, vy: -240 - Math.random() * 260, left: 0.45 })
        if (pour && from.length) {
          const mine = list.filter((b) => b.key === pour)
          const each = Math.max(1, Math.ceil(mine.length / 46))
          mine.forEach((b, i) => {
            const wait = (i / mine.length) * 0.42
            if (b.hollow || !b.falling) {
              b.hollow = true
              b.fill = wait + FLIGHT
            }
            if (i % each === 0) this.flyers.push({ jar: j, to: b, from: from[(i / each) % from.length], wait, t: 0 })
          })
        }
      }
      this.jars[j] = list
    })
  }

  private capacity(r: number, w: number, h: number) {
    const a = Math.floor((w - 2 * PAD) / (2 * r))
    const rows = Math.floor((h - PAD - 10) / (r * 1.76))
    return Math.floor((rows * (2 * a - 1)) / 2)
  }
  private slot(i: number, box: Box): [number, number] {
    const a = Math.floor((box.w - 2 * PAD) / (2 * this.r))
    const pair = Math.floor(i / (2 * a - 1))
    const within = i % (2 * a - 1)
    const odd = within >= a
    const pitch = (box.w - 2 * PAD - 2 * this.r) / Math.max(1, a - 1)
    const x = box.x + PAD + this.r + (odd ? within - a + 0.5 : within) * pitch
    const y = box.bottom - PAD - this.r - (2 * pair + (odd ? 1 : 0)) * this.r * 1.76
    // Never quite in line.
    return [x + (((i * 37) % 9) / 8 - 0.5) * this.r * 0.3, y + (((i * 53) % 7) / 6 - 0.5) * this.r * 0.3]
  }

  /** Moves everything on. Returns false once it has come to rest. */
  step(dt: number, pointer: { x: number; y: number } | null): boolean {
    let awake = this.loose.length > 0 || this.flyers.length > 0
    for (const list of this.jars) {
      for (const b of list) {
        if (b.fill > 0 && (b.fill -= dt) <= 0) {
          b.hollow = false
          b.vy -= 70
        }
        if (b.fill > 0) awake = true
        if (b.wait > 0) {
          b.wait -= dt
          awake = true
          continue
        }
        if (b.falling) {
          awake = true
          b.vy += 2300 * dt
          b.y += b.vy * dt
          b.x += (b.sx - b.x) * Math.min(1, dt * 9)
          if (b.y >= b.sy) {
            b.y = b.sy
            if (b.vy > 260) b.vy *= -0.2
            else {
              b.falling = false
              b.vy = 0
            }
          }
          continue
        }
        let [ax, ay] = [(b.sx - b.x) * 210 - b.vx * 17, (b.sy - b.y) * 210 - b.vy * 17]
        if (pointer) {
          const [dx, dy] = [b.x - pointer.x, b.y - pointer.y]
          const d = Math.hypot(dx, dy)
          if (d < 30) {
            const push = ((30 - d) / (d + 1)) * 420
            ax += dx * push
            ay += dy * push
          }
        }
        b.vx += ax * dt
        b.vy += ay * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        if (Math.abs(b.vx) + Math.abs(b.vy) > 1.5 || Math.abs(b.sx - b.x) + Math.abs(b.sy - b.y) > 0.4) awake = true
      }
    }
    for (const l of this.loose) {
      l.vy += 500 * dt
      l.x += l.vx * dt
      l.y += l.vy * dt
      l.left -= dt
    }
    this.loose = this.loose.filter((l) => l.left > 0)
    for (const f of this.flyers) {
      if (f.wait > 0) f.wait -= dt
      else f.t += dt / FLIGHT
    }
    this.flyers = this.flyers.filter((f) => f.t < 1)
    return awake
  }

  draw(pen: CanvasRenderingContext2D, colors: string[], near: string | null) {
    const r = this.r * 0.93
    const line = Math.max(1, this.r * 0.36)
    this.jars.forEach((list, j) => {
      const box = this.boxes[j]
      pen.fillStyle = pen.strokeStyle = colors[j]
      pen.lineWidth = line
      const known = near !== null && list.some((b) => b.key === near)
      for (const dim of known ? [true, false] : [false]) {
        pen.globalAlpha = dim ? 0.24 : 1
        for (const hollow of [false, true]) {
          pen.beginPath()
          for (const b of list) {
            if (b.wait > 0 || b.hollow !== hollow || (known && (b.key !== near) !== dim)) continue
            // Nothing leaves the jar through the glass.
            const x = Math.min(box.x + box.w - PAD - r + 2, Math.max(box.x + PAD + r - 2, b.x))
            const y = Math.min(box.bottom - PAD - r + 2, b.y)
            const size = hollow ? r - line / 2 : r
            pen.moveTo(x + size, y)
            pen.arc(x, y, size, 0, 7)
          }
          if (hollow) pen.stroke()
          else pen.fill()
        }
      }
    })
    for (const l of this.loose) {
      pen.globalAlpha = Math.min(1, l.left * 4)
      pen.fillStyle = colors[l.jar]
      pen.beginPath()
      pen.arc(l.x, l.y, r, 0, 7)
      pen.fill()
    }
    pen.globalAlpha = 1
    for (const f of this.flyers) {
      if (f.wait > 0) continue
      const at = (t: number): [number, number] => {
        // Up over the rim and down into the jar.
        const box = this.boxes[f.jar]
        const high = Math.min(f.from.y, box.top) - 70
        const [mx, u] = [box.x + box.w / 2, 1 - t]
        return [
          u ** 3 * f.from.x + 3 * u * u * t * (f.from.x + (mx - f.from.x) * 0.45) + 3 * u * t * t * mx + t ** 3 * f.to.sx,
          u ** 3 * f.from.y + 3 * u * u * t * high + 3 * u * t * t * high + t ** 3 * f.to.sy,
        ]
      }
      const [x, y] = at(f.t)
      const [px, py] = at(Math.max(0, f.t - 0.03))
      pen.strokeStyle = colors[f.jar]
      pen.lineWidth = this.r * 1.9
      pen.lineCap = 'round'
      pen.beginPath()
      pen.moveTo(px, py)
      pen.lineTo(x, y)
      pen.stroke()
    }
  }

  /** The meal whose beads are here. */
  at(x: number, y: number): string | null {
    const j = this.boxes.findIndex((b) => x > b.x && x < b.x + b.w)
    let best: { key: string; d: number } | null = null
    for (const b of this.jars[j] ?? []) {
      const d = Math.hypot(b.sx - x, b.sy - y)
      if (d < this.r * 2.4 && (!best || d < best.d)) best = { key: b.key, d }
    }
    return best?.key ?? null
  }
}
