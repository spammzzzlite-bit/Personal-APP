import { Moving } from './canvas'
import type { Spot } from './places'

export interface Walked {
  spots: Spot[]
  /** How many of the strokes are walked. The last may be half. */
  count: number
  /** Where the target is, counted the same way. */
  target: number | null
  ink: string
  quiet: string
  full: string
  /** Half the height of a stroke, at rest and walked. */
  low: number
  high: number
}

/** The way you walked: a stroke across the path for every hundred steps. Those you have walked stand up, one after the other, and all of them lean up to your hand. */
export class Strides extends Moving {
  private is: Walked | null = null
  private front = 0
  private size: number[] = []
  private speed: number[] = []
  private red: number[] = []
  private hand: { x: number; y: number } | null = null
  /** In your hand it doesn't run after you. */
  held = false

  set(next: Walked) {
    if (!this.is) this.front = this.still ? next.count : 0
    while (this.size.length < next.spots.length) {
      this.size.push(next.low)
      this.speed.push(0)
      this.red.push(0)
    }
    this.is = next
    this.wake()
  }
  point(at: { x: number; y: number } | null) {
    if (at === this.hand) return
    this.hand = at
    this.wake()
  }
  protected move(dt: number) {
    const s = this.is
    if (!s) return false
    let busy = false
    const gap = s.count - this.front
    if (this.still || this.held || Math.abs(gap) < 0.02) this.front = s.count
    else {
      // It runs, faster when there is a long way to go.
      const by = Math.sign(gap) * Math.max(14, Math.abs(gap) * 5.5) * dt
      this.front = Math.abs(by) >= Math.abs(gap) ? s.count : this.front + by
      busy = true
    }
    s.spots.forEach((p, i) => {
      const done = Math.min(1, Math.max(0, this.front - i))
      const pull = this.hand ? Math.exp(-((p.x - this.hand.x) ** 2 + (p.y - this.hand.y) ** 2) / 620) : 0
      const to = s.low + (s.high - s.low) * done + pull * 7
      if (this.still) {
        this.size[i] = to
        this.red[i] = done
        return
      }
      this.speed[i] += ((to - this.size[i]) * 420 - this.speed[i] * 24) * dt
      this.size[i] += this.speed[i] * dt
      this.red[i] += (done - this.red[i]) * Math.min(1, dt * 16)
      if (Math.abs(this.speed[i]) > 0.4 || Math.abs(to - this.size[i]) > 0.05 || Math.abs(done - this.red[i]) > 0.01) busy = true
    })
    return busy
  }
  protected draw() {
    const s = this.is
    if (!s) return
    const { ctx } = this
    ctx.lineCap = 'round'
    const line = (p: Spot, half: number) => {
      ctx.beginPath()
      ctx.moveTo(p.x - p.dy * half, p.y + p.dx * half)
      ctx.lineTo(p.x + p.dy * half, p.y - p.dx * half)
      ctx.stroke()
    }
    s.spots.forEach((p, i) => {
      const red = this.red[i]
      const half = Math.max(1, this.size[i])
      if (red < 0.99) {
        ctx.globalAlpha = 1 - red
        ctx.strokeStyle = s.quiet
        ctx.lineWidth = 2.2
        line(p, half)
      }
      if (red > 0.01) {
        ctx.globalAlpha = red
        ctx.strokeStyle = s.full
        ctx.lineWidth = 3.4
        line(p, half)
      }
    })
    ctx.globalAlpha = 1
    if (s.target !== null) {
      const p = s.spots[Math.min(s.spots.length - 1, Math.max(0, Math.round(s.target) - 1))]
      ctx.strokeStyle = s.ink
      ctx.lineWidth = 3
      // In a low window the numbers of the row above stand right over it.
      line(p, s.high + (s.high > 15 ? 7 : 1))
    }
  }
}
