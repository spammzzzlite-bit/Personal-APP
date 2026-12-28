import { skies, skyPath } from '../calendar/skies'
import { Moving } from '../daily/canvas'
import { themeAt } from '../day/theme'
import { clamp } from '../motion'
import { FITS, OPEN, type Answer } from './ask'
import { LABEL, downAt, type Places, type Scale } from './places'
import { rowOf, type RowId, type Table } from './rows'

/** The colours of the rows: each in the one of its area, strong for what counts and soft for what carries it. */
export function patternsAt(hour: number) {
  const t = themeAt(hour)
  const of = (id: RowId) => {
    const { area } = rowOf(id)
    return area === 'patterns' ? { strong: t['on-desk'], soft: t.mute, faint: t.edge } : { strong: t[`${area}-m0`], soft: t[`${area}-m2`], faint: t[`${area}-m4`] }
  }
  return { of, lit: t['patterns-lit'], slot: t.slot, rule: t.rule, edge: t.edge, mute: t.mute, ink: t['on-desk'], desk: t.desk }
}
export type Paint = ReturnType<typeof patternsAt>

/** How far apart the two marks beside a name stand for one step of the usual ups and downs. */
const APART = 15
export const TRACK = 80

/** The lines of the question on a row, as far down its body as they stand. What they passed over is out. */
export interface Out { id: RowId; from: number | null; to: number | null }
export interface Scene {
  table: Table
  places: Places
  rows: { id: RowId; scale: Scale }[]
  from: number
  n: number
  answer: Answer | null
  /** Which rows the question is about, and whether it is about the dates themselves. */
  asked: ReadonlySet<string>
  after: boolean
  out: Out[]
}

/** What isn't lit, and everything while nothing is asked. */
const DIM = 0.17
const REST = 0.8
/** The part of the page the canvas covers. */
export const canvasBox = (p: Places) => ({ x: p.left - 4, y: p.top - 14, w: p.right - p.left + 8, h: p.base - p.top + 48 })

/** All rows on one canvas. A line that is pulled over a year only changes which columns are lit, and those ease over. */
export class Lanes extends Moving {
  private scene: Scene | null = null
  /** How lit each column is, and how much each day fits the question itself. */
  private lit = new Float32Array(0)
  private fits = new Float32Array(0)
  /** Whether anything is asked at all, and how far the columns have stepped on to the day after. */
  private asking = 0
  private stepped = 0
  /** They come in from left to right. */
  private come = 0
  private y = new Map<RowId, number>()
  private marks = new Map<RowId, { lit: number; others: number; there: number }>()
  private signs = skies.map((s) => new Path2D(skyPath(s.id)))
  /** Where a row stands now, for its name, which isn't on the canvas. */
  onPlace: (id: RowId, y: number) => void = () => undefined
  constructor(canvas: HTMLCanvasElement, public paint: Paint, still: boolean) {
    super(canvas)
    this.still = still
    if (still) this.come = 2
  }
  set(scene: Scene) {
    const was = this.scene
    this.scene = scene
    if (!was || was.from !== scene.from || was.n !== scene.n || was.table !== scene.table) {
      this.lit = Float32Array.from({ length: scene.n }, (_, c) => (scene.answer?.state[c] === FITS ? 1 : 0))
      this.fits = Float32Array.from({ length: scene.n }, (_, c) => scene.answer?.asked[c] ?? 0)
    }
    if (!was || was.places.each !== scene.places.each || was.places.top !== scene.places.top) this.y.clear()
    this.wake()
  }
  protected move(dt: number) {
    const s = this.scene
    if (!s) return false
    let moving = false
    const quick = this.still ? 1 : 1 - Math.exp(-dt * 20)
    const calm = this.still ? 1 : 1 - Math.exp(-dt * 13)
    const go = (now: number, to: number, by: number, near = 0.004) => {
      if (Math.abs(to - now) < near) return to
      moving = true
      return now + (to - now) * by
    }
    this.asking = go(this.asking, s.answer ? 1 : 0, calm)
    this.stepped = go(this.stepped, s.after ? 1 : 0, calm)
    for (let c = 0; c < s.n; c++) {
      // Without a question the columns only fade, they don't all go out first.
      if (s.answer) {
        this.lit[c] = go(this.lit[c], s.answer.state[c] === FITS ? 1 : 0, quick)
        this.fits[c] = go(this.fits[c], s.answer.asked[c], quick)
      }
    }
    if (this.come < 2) {
      this.come = Math.min(2, this.come + dt * 2.6)
      moving = true
    }
    s.rows.forEach(({ id }, i) => {
      const to = s.places.top + i * s.places.each
      this.y.set(id, go(this.y.get(id) ?? to, to, calm, 0.2))
      const c = s.answer?.rows.get(id)
      const there = c && !c.asked && !c.few
      const all = there ? c.lit.n + c.others.n : 1
      const m = this.marks.get(id) ?? { lit: 0, others: 0, there: 0 }
      const reach = (x: number) => clamp(x * APART, 4 - TRACK / 2, TRACK / 2 - 4)
      this.marks.set(id, {
        lit: go(m.lit, there ? reach((c.apart * c.others.n) / all) : 0, calm, 0.1), others: go(m.others, there ? reach((-c.apart * c.lit.n) / all) : 0, calm, 0.1), there: go(m.there, there ? 1 : 0, calm),
      })
    })
    return moving
  }
  protected draw() {
    const s = this.scene
    if (!s) return
    const { ctx, paint } = this
    const { places: p, n } = s
    const w = p.wide / n
    ctx.translate(-canvasBox(p).x, -canvasBox(p).y)
    this.columns(s, w)
    ctx.globalAlpha = 0.55
    ctx.fillStyle = paint.slot
    for (const { id, from, to } of s.out) {
      const at = s.rows.find((r) => r.id === id)!
      const top = this.y.get(id)!
      for (const [edge, down] of [['from', from], ['to', to]] as const) {
        if (down === null) continue
        const y = top + p.pad + down * p.body
        const up = (edge === 'from') === at.scale.hangs
        ctx.fillRect(p.lane, up ? top + 1 : y, p.wide, up ? y - top - 1 : top + p.each - y)
      }
    }
    ctx.globalAlpha = 1
    ctx.lineWidth = 1
    ctx.strokeStyle = paint.rule
    ctx.beginPath()
    for (let i = 1; i < s.rows.length; i++) {
      const y = Math.round(p.top + i * p.each) + 0.5
      ctx.moveTo(p.left, y)
      ctx.lineTo(p.right, y)
    }
    ctx.stroke()
    ctx.strokeStyle = paint.edge
    ctx.beginPath()
    ctx.moveTo(p.lane, p.base + 0.5)
    ctx.lineTo(p.right, p.base + 0.5)
    ctx.stroke()
    for (const { id, scale } of s.rows) {
      const y = this.y.get(id)!
      this.onPlace(id, y)
      this.row(s, id, scale, y, w)
      this.mark(id, y, p)
    }
    ctx.globalAlpha = 1
  }
  /** The lit columns run through everything. For the day after, they stand on the day that fits in the rows of the question, and step on to the next everywhere else. */
  private columns(s: Scene, w: number) {
    if (this.asking < 0.01) return
    const { ctx } = this
    const { places: p } = s
    const gap = w > 14 ? 1.5 : w > 5 ? 0.75 : -0.15
    const bend = Math.min(9, p.each * 0.2)
    const bands = [...s.rows].map(({ id }) => ({ y: this.y.get(id)!, on: s.asked.has(id) })).sort((a, b) => a.y - b.y)
    const dated = s.asked.has('dates') || s.asked.has('weekday')
    const plain = this.stepped < 0.004
    ctx.fillStyle = this.paint.lit
    const foot = p.base + 31
    ctx.save()
    ctx.beginPath()
    ctx.rect(p.lane, p.top - 6, p.wide, foot - p.top + 6)
    ctx.clip()
    for (let c = 0; c < s.n; c++) {
      const on = this.lit[c]
      // The last day that fits may have no day after it yet. It is lit where the question is, and nowhere else.
      if (!plain && this.fits[c] > 0.01 && (c === s.n - 1 || s.answer?.state[c + 1] === OPEN)) {
        ctx.globalAlpha = this.fits[c] * this.asking * this.stepped
        bands.forEach((b, i) => b.on && ctx.fillRect(p.lane + c * w + gap, b.y + 2, w - 2 * gap, (bands[i + 1]?.y ?? p.base) - b.y - 4))
      }
      if (on < 0.01) continue
      ctx.globalAlpha = on * this.asking
      const x = p.lane + c * w
      if (plain) {
        ctx.beginPath()
        if (w > 5) ctx.roundRect(x + gap, p.top - 5, w - 2 * gap, foot - p.top + 5, Math.min(6, w / 4))
        else ctx.rect(x + gap, p.top - 5, w - 2 * gap, foot - p.top + 5)
        ctx.fill()
        continue
      }
      const at = (asks: boolean) => x - (asks ? this.stepped * w : 0)
      const edge: [number, number][] = []
      bands.forEach((b, i) => {
        edge.push([at(b.on), i ? b.y + bend : p.top - 5], [at(b.on), (bands[i + 1]?.y ?? p.base) - (i === bands.length - 1 ? 2 : bend)])
      })
      edge.push([at(dated), p.base + 6], [at(dated), foot])
      ctx.beginPath()
      edge.forEach(([ex, ey], i) => (i ? ctx.lineTo(ex + gap, ey) : ctx.moveTo(ex + gap, ey)))
      for (const [ex, ey] of [...edge].reverse()) ctx.lineTo(ex + w - gap, ey)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }
  private row(s: Scene, id: RowId, scale: Scale, top: number, w: number) {
    const { ctx } = this
    const { places: p, table, n } = s
    const { drawn } = rowOf(id)
    const row = table.rows.get(id)!
    const colour = this.paint.of(id)
    const strength = s.asked.has(id) ? this.fits : this.lit
    const [y0, body, foot] = [top + p.pad, p.body, top + p.pad + p.body]
    const thick = w > 14 ? w - 10 : w > 5 ? w - 2.4 : Math.max(1, w - 0.5)
    const wideDays = w > 14
    const alphaOf = (c: number) => {
      const came = clamp(this.come * 1.7 - (c / n) * 1.4)
      // Today isn't over yet, so it stands there lighter and isn't lit.
      const open = s.from + c >= table.over ? 0.5 : 1
      return came * open * (REST + this.asking * ((1 - DIM) * strength[c] + DIM - REST))
    }
    if (drawn === 'line' && table.trend) {
      ctx.strokeStyle = colour.soft
      ctx.lineWidth = w > 5 ? 2 : 1.6
      ctx.lineJoin = 'round'
      ctx.globalAlpha = clamp(this.come * 1.7 - 1.2) * (1 - this.asking * 0.55)
      ctx.beginPath()
      let on = false
      for (let c = 0; c < n; c++) {
        const v = table.trend[s.from + c] ?? NaN
        if (Number.isNaN(v)) { on = false; continue }
        const [x, y] = [p.lane + (c + 0.5) * w, y0 + downAt(scale, v) * body]
        if (on) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
        on = true
      }
      ctx.stroke()
    }
    for (let c = 0; c < n; c++) {
      const i = s.from + c
      const v = i < 0 ? NaN : row.values[i]
      if (Number.isNaN(v)) continue
      const alpha = alphaOf(c)
      if (alpha < 0.01) continue
      ctx.globalAlpha = alpha
      const mid = p.lane + (c + 0.5) * w
      const x = mid - thick / 2
      const y = y0 + downAt(scale, v) * body
      ctx.fillStyle = colour.strong
      // Known to be none is a hair on the ground. Not known is nothing at all.
      if (!v && drawn !== 'beads' && drawn !== 'signs') {
        ctx.fillStyle = colour.soft
        if (w > 5) ctx.fillRect(mid - Math.min(4, thick / 2), foot - 1.5, Math.min(8, thick), 1.5)
        if (id === 'letters' && table.replies[i]) this.dot(mid, foot - 7, Math.min(3, w * 0.36), colour.strong)
        continue
      }
      switch (drawn) {
        case 'bars': {
          ctx.beginPath()
          ctx.roundRect(x, y, thick, foot - y, wideDays ? [3, 3, 0, 0] : 0)
          ctx.fill()
          if (scale.cut && v > scale.hi && w > 5) {
            // Cut off: two strokes across it.
            ctx.strokeStyle = this.paint.desk
            ctx.lineWidth = 1.5
            ctx.beginPath()
            for (const d of [5, 9]) { ctx.moveTo(x - 1, y0 + d + 2); ctx.lineTo(x + thick + 1, y0 + d - 2) }
            ctx.stroke()
          }
          break
        }
        case 'hang':
          ctx.beginPath()
          ctx.roundRect(x, y0, thick, y - y0, wideDays ? [0, 0, 4, 4] : 0)
          ctx.fill()
          break
        case 'beads':
          ctx.fillStyle = colour.soft
          ctx.fillRect(mid - (w > 5 ? 0.75 : 0.5), top + 1, w > 5 ? 1.5 : 1, y - top - 1)
          this.dot(mid, y, w > 5 ? Math.min(4.2, w * 0.3) : 1.2, colour.strong)
          break
        case 'line': this.dot(mid, y, w > 5 ? Math.min(3.6, w * 0.3) : 1.3, colour.strong); break
        case 'level':
          ctx.fillStyle = colour.faint
          ctx.fillRect(x, y, thick, foot - y)
          ctx.fillStyle = colour.strong
          ctx.fillRect(x, y - 0.5, thick, w > 5 ? 2.5 : 1.5)
          break
        case 'stems':
          ctx.fillStyle = colour.soft
          ctx.fillRect(mid - (w > 14 ? 1 : w > 5 ? 0.75 : 0.5), y, w > 14 ? 2 : w > 5 ? 1.5 : 1, foot - y)
          this.dot(mid, y, w > 5 ? Math.min(4, w * 0.3) : 1.2, colour.strong)
          break
        case 'discs': this.dot(mid, clamp(y, y0 + 4, foot - 4), w > 5 ? Math.min(6, w * 0.38) : 1.6, colour.strong); break
        case 'share':
          ctx.fillStyle = colour.faint
          ctx.beginPath()
          ctx.roundRect(x, y0, thick, body, wideDays ? 3 : 0)
          ctx.fill()
          ctx.fillStyle = colour.strong
          ctx.beginPath()
          ctx.roundRect(x, y, thick, foot - y, wideDays ? (v >= 99 ? 3 : [0, 0, 3, 3]) : 0)
          ctx.fill()
          break
        case 'squares': case 'dots': case 'ticks': {
          const many = Math.max(1, scale.hi / 1.04)
          const pitch = Math.min(drawn === 'ticks' ? 6 : 9, body / many)
          if (w < 5 || pitch < 3.2) { ctx.fillRect(x, y, thick, foot - y); break }
          if (drawn === 'squares') ctx.fillStyle = colour.soft
          for (let k = 0; k < Math.round(v); k++) {
            const at = foot - (k + 0.5) * pitch
            if (drawn === 'dots') this.dot(mid, at, Math.min(3.6, w * 0.34, pitch / 2 - 0.4), colour.strong)
            else {
              const [bw, bh] = drawn === 'squares' ? [Math.min(12, thick), Math.max(2, pitch - 1.6)] : [Math.min(14, thick), 2.5]
              ctx.fillRect(mid - bw / 2, at - bh / 2, bw, bh)
            }
          }
          break
        }
        case 'signs': {
          const level = Math.round(v)
          ctx.globalAlpha = alpha * (0.55 + 0.09 * level)
          if (wideDays) {
            const size = Math.min(20, w - 7, p.each * 0.46)
            ctx.save()
            ctx.translate(mid - size / 2, y - size / 2)
            ctx.scale(size / 24, size / 24)
            ctx.strokeStyle = colour.strong
            ctx.lineWidth = 2.1
            ctx.lineCap = ctx.lineJoin = 'round'
            ctx.stroke(this.signs[level - 1])
            ctx.restore()
          } else this.dot(mid, y, w > 5 ? 2.7 : 1.4, colour.strong)
        }
      }
      if (id === 'letters' && table.replies[i]) this.dot(mid, Math.max(y0 + 1, y - 6), Math.min(3, w * 0.36), colour.strong)
    }
  }
  private dot(x: number, y: number, r: number, colour: string) {
    this.ctx.fillStyle = colour
    this.ctx.beginPath()
    this.ctx.arc(x, y, r, 0, 7)
    this.ctx.fill()
  }
  /** Beside the name: where the lit days typically are and where the others are, in steps of how much the row varies anyway. */
  private mark(id: RowId, top: number, p: Places) {
    const m = this.marks.get(id)!
    if (m.there < 0.01) return
    const { ctx, paint } = this
    const [mid, y] = [p.left + LABEL - TRACK / 2, top + p.each / 2 - 8.5]
    const clear = this.scene!.answer?.clear.some((c) => c.id === id)
    ctx.globalAlpha = m.there
    ctx.strokeStyle = paint.edge
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(mid - TRACK / 2, y)
    ctx.lineTo(mid + TRACK / 2, y)
    ctx.stroke()
    const { strong } = paint.of(id)
    if (clear) {
      ctx.strokeStyle = strong
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(mid + m.others, y)
      ctx.lineTo(mid + m.lit, y)
      ctx.stroke()
    }
    this.dot(mid + m.others, y, 4, paint.desk)
    ctx.strokeStyle = paint.mute
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(mid + m.others, y, 3.4, 0, 7)
    ctx.stroke()
    this.dot(mid + m.lit, y, 4.6, strong)
  }
}
