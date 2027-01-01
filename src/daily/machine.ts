import { reducedMotion } from '../motion'
import type { Box } from './places'

/* What the console draws: the clock of your night, the drum of the scale, the tank and the wheel. It is built once, and only numbers in it change, so that it can move at every frame without React. */

const NS = 'http://www.w3.org/2000/svg'
type Attrs = Record<string, string | number>
const set = (el: Element, a: Attrs) => { for (const k in a) { const v = a[k]; const s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : v; if (el.getAttribute(k) !== s) el.setAttribute(k, s) } return el as SVGElement }
const make = (to: Element, name: string, a: Attrs = {}, text?: string) => { const el = set(document.createElementNS(NS, name), a); if (text !== undefined) el.textContent = text; to.append(el); return el }
const say = (el: Element, text: string) => { if (el.textContent !== text) el.textContent = text }
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

export interface Circle { x: number; y: number; r: number }
export interface ConsolePlaces { w: number; h: number; clock: Circle; drum: Box; tank: Box; odo: Box; wheel: Circle }
/** What it shows. What is only offered, and nobody wrote down, is drawn in dashes. */
export interface Shown {
  night: { from: number; to: number } | null
  /** Where the two hands wait while there is no night. */
  wait: { from: number; to: number }
  /** Your usual night, as a fine line inside. */
  usual: { from: number; to: number } | null
  weight: number | null
  waitWeight: number
  unit: 'kg' | 'lb'
  /** The weigh-ins before, and a target. */
  before: number[]
  aimWeight: number | null
  ml: number
  holds: number
  usualMl: number | null
  aimMl: number | null
  steps: number
  /** What the counter says while there is nothing yet: your usual steps, faint. */
  usualSteps: number | null
}

/** Minutes after midnight, on a clock of twelve hours. */
export const spotOn = (c: Circle, minutes: number, r: number): [number, number] => {
  const a = ((minutes / 720) * 360 - 90) * (Math.PI / 180)
  return [c.x + Math.cos(a) * r, c.y + Math.sin(a) * r]
}
/** The minute of the clock a point is at, from 0 to 720. */
export const minuteAt = (c: Circle, x: number, y: number) => ((Math.atan2(y - c.y, x - c.x) * 360) / Math.PI + 180 + 720) % 720
/** The shorter way round, from one reading to the next. */
export const turned = (from: number, to: number, round: number) => ((((to - from) % round) + round * 1.5) % round) - round / 2
export const ringOf = (c: Circle) => c.r - c.r * 0.14
export const THICK = 0.16
/** How many units of the stage one kilo or pound is wide. */
export const wideOf = (unit: 'kg' | 'lb') => (unit === 'kg' ? 78 : 36)
/** Steps in one turn of the wheel. */
export const TURN_STEPS = 2500
/** What each digit of a counter shows, and how far it has rolled on to the next. A higher one only moves with the last step below it, so a whole number always stands straight. */
export const digits = (value: number, count: number) => Array.from({ length: count }, (_, i) => {
  const place = 10 ** (count - 1 - i)
  const v = Math.max(0, value)
  const low = Math.floor(v / place + 1e-9)
  return { digit: low % 10, roll: clamp(v - low * place - (place - 1), 0, 1) }
})

class Spring {
  v = 0
  constructor(public x: number, public to: number, private s: number, private c: number) {}
  step(dt: number) {
    for (let i = 0; i < 3; i++) { this.v += ((this.to - this.x) * this.s - this.v * this.c) * (dt / 3); this.x += this.v * (dt / 3) }
    const near = Math.max(1e-3, Math.abs(this.to) * 2e-5)
    if (Math.abs(this.to - this.x) > near || Math.abs(this.v) > near * 8) return true
    this.x = this.to
    this.v = 0
    return false
  }
  jump() { this.x = this.to; this.v = 0 }
}

/** The surface of the water: a row of small springs that pull at each other. */
class Surface {
  private y = new Float32Array(26)
  private v = new Float32Array(26)
  kick(at: number, force: number) { for (let j = 0; j < 26; j++) this.v[j] += force * Math.exp(-((j - at * 25) ** 2) / 8) }
  step(dt: number) {
    const { y, v } = this
    let most = 0
    for (let r = 0; r < 4; r++) for (let j = 0; j < 26; j++) v[j] += ((y[Math.max(0, j - 1)] + y[Math.min(25, j + 1)] - 2 * y[j]) * 900 - y[j] * 38 - v[j] * 2.1) * (dt / 4)
    for (let j = 0; j < 26; j++) { y[j] = clamp(y[j] + v[j] * dt, -16, 16); most = Math.max(most, Math.abs(y[j]), Math.abs(v[j]) / 20) }
    if (most > 0.06) return true
    y.fill(0)
    v.fill(0)
    return false
  }
  path(x: number, w: number, top: number, k = 1) { let d = ''; for (let j = 0; j < 26; j++) d += `${j ? 'L' : 'M'}${(x + (w * j) / 25).toFixed(1)} ${(top + this.y[j] * k).toFixed(1)}`; return d }
}

const DIGITS = 5
export class Machine {
  private from = new Spring(60, 60, 170, 22)
  private to = new Spring(510, 510, 170, 22)
  private there = new Spring(0, 0, 170, 24)
  private kilos = new Spring(70, 70, 150, 20)
  private water = new Spring(0, 0, 80, 16)
  private walked = new Spring(0, 0, 90, 18)
  private sea = new Surface()
  private frame = 0
  private last = 0
  private first = true
  private shown!: Shown
  private draw!: (dt: number) => boolean
  constructor(private svg: SVGSVGElement) {}

  /** Builds it for this much room. */
  build(p: ConsolePlaces) {
    this.svg.replaceChildren()
    const all = this.svg
    const { clock: c, drum, tank, odo, wheel } = p
    const defs = make(all, 'defs')
    const shade = (id: string, stops: [number, string, number?][], across = false) => { const g = make(defs, 'linearGradient', { id: `console-${id}`, x1: 0, y1: 0, x2: across ? 1 : 0, y2: across ? 0 : 1 }); for (const [offset, colour, alpha = 1] of stops) make(g, 'stop', { offset, 'stop-opacity': alpha, style: `stop-color:${colour}` }) }
    shade('plate', [[0, 'var(--panel)'], [1, 'var(--slot)']])
    shade('dish', [[0, 'var(--slot)'], [1, 'var(--panel)']])
    shade('round', [[0, 'var(--edge)', 0.7], [0.16, 'var(--edge)', 0.12], [0.5, 'var(--panel)', 0], [0.84, 'var(--edge)', 0.12], [1, 'var(--edge)', 0.7]], true)
    shade('water', [[0, 'var(--water)'], [1, 'var(--water-deep)']])
    shade('roll', [[0, '#000', 0.36], [0.3, '#000', 0], [0.7, '#000', 0], [1, '#000', 0.36]])
    const clip = (id: string, b: Box, rx = 0) => void make(make(defs, 'clipPath', { id: `console-${id}` }), 'rect', { x: b.left, y: b.top, width: b.width, height: b.height, rx })
    const rect = (b: Box, a: Attrs) => ({ x: b.left, y: b.top, width: b.width, height: b.height, ...a })

    // The night.
    const ring = ringOf(c)
    const thick = c.r * THICK
    make(all, 'circle', { cx: c.x, cy: c.y + 7, r: c.r, class: 'c-shadow' })
    make(all, 'circle', { cx: c.x, cy: c.y, r: c.r, class: 'c-plate' })
    const line = (n: number, every: number, r0: number, r1: number) => Array.from({ length: n }, (_, i) => `M${spotOn(c, i * every, r0).map((v) => v.toFixed(1)).join(' ')}L${spotOn(c, i * every, r1).map((v) => v.toFixed(1)).join(' ')}`).join('')
    make(all, 'path', { d: line(180, 4, c.r - 2, c.r - 7), class: 'c-knurl' })
    make(all, 'circle', { cx: c.x, cy: c.y, r: ring, class: 'c-track', 'stroke-width': thick })
    const inner = ring - thick / 2
    make(all, 'circle', { cx: c.x, cy: c.y, r: inner - 1, class: 'c-dish' })
    make(all, 'path', { d: line(48, 15, inner - 6, inner - 12), class: 'c-minor' })
    make(all, 'path', { d: line(12, 60, inner - 6, inner - 18), class: 'c-major' })
    for (let h = 1; h <= 12; h++) { const [x, y] = spotOn(c, h * 60, inner - 33); make(all, 'text', { x, y: y + 5, class: 'c-word c-mid' }, String(h)) }
    const habit = make(all, 'path', { class: 'c-habit' })
    const wait = make(all, 'path', { class: 'c-wait' })
    const arc = make(all, 'path', { class: 'c-night', 'stroke-width': thick })
    const arcOf = (from: number, to: number, r: number) => {
      const [x0, y0] = spotOn(c, from, r)
      const long = Math.min(719.5, to - from)
      const [x1, y1] = spotOn(c, from + long, r)
      return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 ${long > 360 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
    }

    // The scale.
    clip('drum', drum, 16)
    make(all, 'rect', rect(drum, { rx: 16, class: 'c-dish c-edge' }))
    const on = make(all, 'g', { 'clip-path': 'url(#console-drum)' })
    const fine = make(on, 'path', { class: 'c-minor' })
    const bold = make(on, 'path', { class: 'c-major' })
    const names = Array.from({ length: 24 }, () => make(on, 'text', { class: 'c-number c-mid' }))
    const dots = Array.from({ length: 28 }, () => make(on, 'circle', { r: 3.4, cy: drum.top + drum.height - 12, class: 'c-dot' }))
    const aimW = make(on, 'path', { class: 'c-aim' })
    make(all, 'rect', rect(drum, { rx: 16, fill: 'url(#console-round)' }))
    const middle = drum.left + drum.width / 2
    const needle = make(all, 'path', { d: `M${middle} ${drum.top - 6}V${drum.top + drum.height * 0.6}`, class: 'c-needle' })

    // The water.
    clip('tank', tank, 18)
    make(all, 'rect', rect(tank, { rx: 18, class: 'c-well' }))
    const wet = make(all, 'g', { 'clip-path': 'url(#console-tank)' })
    const jet = make(wet, 'rect', { x: tank.left + tank.width * 0.3, y: tank.top, width: 0, height: 0, class: 'c-jet' })
    const back = make(wet, 'path', { class: 'c-jet', opacity: 0.6 })
    const body = make(wet, 'path', { fill: 'url(#console-water)' })
    const skin = make(wet, 'path', { class: 'c-skin' })
    const dash = make(wet, 'path', { class: 'c-wait' })
    const aimL = make(wet, 'path', { class: 'c-aim' })
    const marks = make(wet, 'path', { class: 'c-major' })
    const litres = Array.from({ length: 8 }, () => make(wet, 'text', { class: 'c-word c-end' }))
    make(all, 'rect', rect(tank, { rx: 18, class: 'c-glass' }))
    make(all, 'rect', { x: tank.left + 9, y: tank.top + 14, width: 6, height: tank.height * 0.66, rx: 3, class: 'c-shine' })

    // The steps.
    make(all, 'rect', rect(odo, { rx: 11, fill: '#16191d' }))
    const each = odo.width / DIGITS
    const counter = make(all, 'g')
    const rolls = Array.from({ length: DIGITS }, (_, i) => {
      clip(`digit-${i}`, { left: odo.left + i * each, top: odo.top + 2, width: each, height: odo.height - 4 })
      const g = make(counter, 'g', { 'clip-path': `url(#console-digit-${i})` })
      if (i) make(all, 'path', { d: `M${odo.left + i * each} ${odo.top + 4}v${odo.height - 8}`, stroke: '#3a4046' })
      return [0, 1].map(() => make(g, 'text', { x: odo.left + (i + 0.5) * each, class: 'c-digit c-mid' }))
    })
    make(all, 'rect', rect(odo, { rx: 11, fill: 'url(#console-roll)' }))
    make(all, 'circle', { cx: wheel.x, cy: wheel.y + 6, r: wheel.r, class: 'c-shadow' })
    make(all, 'circle', { cx: wheel.x, cy: wheel.y, r: wheel.r, class: 'c-plate' })
    const spin = make(all, 'g')
    make(spin, 'path', { d: Array.from({ length: 60 }, (_, i) => { const a = (i / 30) * Math.PI; const [x, y] = [Math.cos(a), Math.sin(a)]; return `M${(wheel.x + x * (wheel.r - 3)).toFixed(1)} ${(wheel.y + y * (wheel.r - 3)).toFixed(1)}L${(wheel.x + x * (wheel.r - 11)).toFixed(1)} ${(wheel.y + y * (wheel.r - 11)).toFixed(1)}` }).join(''), class: 'c-knurl' })
    make(spin, 'circle', { cx: wheel.x, cy: wheel.y - wheel.r * 0.56, r: wheel.r * 0.2, class: 'c-dish c-edge' })
    make(all, 'circle', { cx: wheel.x, cy: wheel.y, r: wheel.r * 0.27, class: 'c-dish c-edge' })

    this.draw = (dt) => {
      const s = this.shown
      const [a, b] = [this.from.x, this.to.x]
      const n = clamp(this.there.x, 0, 1)
      set(arc, { d: arcOf(a, b, ring), opacity: n })
      set(wait, { d: arcOf(a, b, ring), opacity: 1 - n })
      set(habit, s.usual ? { d: arcOf(s.usual.from, s.usual.to, inner - 3), opacity: 1 } : { opacity: 0 })

      const wide = wideOf(s.unit)
      const half = drum.width / 2
      const v = this.kilos.x
      const px = (w: number) => half * Math.sin(clamp(((w - v) * wide) / half, -1.55, 1.55))
      const reach = (half * 1.5) / wide
      const by = s.unit === 'kg' ? 10 : 5
      const every = s.unit === 'kg' ? 1 : 2
      let [d1, d2, k] = ['', '', 0]
      for (let i = Math.ceil((v - reach) * by); i <= (v + reach) * by; i++) {
        const x = (middle + px(i / by)).toFixed(1)
        if (i % by) d1 += `M${x} ${drum.top}V${(drum.top + drum.height * (i % 5 || by === 5 ? 0.17 : 0.26)).toFixed(1)}`
        else {
          d2 += `M${x} ${drum.top}V${(drum.top + drum.height * 0.36).toFixed(1)}`
          if ((i / by) % every === 0 && names[k]) { say(names[k], String(i / by)); set(names[k++], { x, y: drum.top + drum.height * 0.67, opacity: Math.cos(((i / by - v) * wide) / half) ** 1.5 }) }
        }
      }
      for (; k < names.length; k++) say(names[k], '')
      set(fine, { d: d1 || 'M0 0' })
      set(bold, { d: d2 || 'M0 0' })
      dots.forEach((el, i) => { const w = s.before[i]; set(el, w === undefined || Math.abs((w - v) * wide) > half * 1.45 ? { opacity: 0 } : { cx: middle + px(w), opacity: 0.75 }) })
      set(aimW, s.aimWeight === null || Math.abs((s.aimWeight - v) * wide) > half * 1.45 ? { opacity: 0 } : { d: `M${(middle + px(s.aimWeight)).toFixed(1)} ${drum.top}V${drum.top + drum.height}`, opacity: 1 })
      set(needle, { 'stroke-dasharray': s.weight === null ? '3 7' : 'none' })

      const floor = tank.top + tank.height
      const level = (ml: number) => floor - (ml / s.holds) * tank.height * 0.94
      const top = level(this.water.x)
      const flow = clamp(this.water.v / 900, 0, 1)
      if (flow > 0.05) this.sea.kick(0.34, flow * 9)
      const live = this.sea.step(dt)
      const low = `L${tank.left + tank.width} ${floor}H${tank.left}Z`
      set(back, { d: this.sea.path(tank.left, tank.width, top - 4, -0.7) + low, opacity: this.water.x > 20 ? 0.6 : 0 })
      set(body, { d: this.sea.path(tank.left, tank.width, top) + low, opacity: this.water.x > 4 ? 1 : 0 })
      set(skin, { d: this.sea.path(tank.left, tank.width, top), opacity: this.water.x > 20 ? 0.8 : 0 })
      set(jet, { width: 13 * flow, height: Math.max(0, top - tank.top) })
      const right = tank.left + tank.width
      const apart = s.holds > 6000 ? 2000 : 1000
      let d3 = ''
      for (let m = 500; m < s.holds; m += 500) if (m % apart === 0 || apart === 1000) d3 += `M${right} ${level(m).toFixed(1)}h${m % 1000 ? -9 : -18}`
      set(marks, { d: d3 })
      litres.forEach((el, i) => { const m = (i + 1) * apart; if (m > s.holds * 0.98) return say(el, ''); say(el, `${m / 1000} l`); set(el, { x: right - 24, y: level(m) + 5 }) })
      set(dash, !s.ml && s.usualMl ? { d: `M${tank.left + 6} ${level(s.usualMl).toFixed(1)}H${right - 6}`, opacity: 1 } : { opacity: 0 })
      set(aimL, s.aimMl && s.aimMl <= s.holds ? { d: `M${tank.left} ${level(s.aimMl).toFixed(1)}H${right}`, opacity: 1 } : { opacity: 0 })

      const w = this.walked.x
      set(counter, { opacity: s.steps || !s.usualSteps ? 1 : 0.42 })
      const size = odo.height * 0.86
      digits(w, DIGITS).forEach(({ digit, roll }, i) => { const y = odo.top + odo.height * 0.71; say(rolls[i][0], String(digit)); say(rolls[i][1], String((digit + 1) % 10)); set(rolls[i][0], { y: y - roll * size }); set(rolls[i][1], { y: y + (1 - roll) * size }) })
      set(spin, { transform: `rotate(${((w / TURN_STEPS) * 360).toFixed(2)} ${wheel.x} ${wheel.y})` })
      return live
    }
    if (this.shown) this.draw(0)
  }

  show(s: Shown) {
    this.shown = s
    const night = s.night ?? s.wait
    this.from.to = night.from
    this.to.to = night.to
    this.there.to = s.night ? 1 : 0
    this.kilos.to = s.weight ?? s.waitWeight
    this.water.to = s.ml
    this.walked.to = s.steps || s.usualSteps || 0
    if (this.first || reducedMotion()) {
      for (const x of this.all()) x.jump()
      this.first = false
      this.draw(0)
    } else this.wake()
  }
  /** The water answers the hand. `at` is a share of the width. */
  stir(at: number, force: number) { if (!reducedMotion()) { this.sea.kick(clamp(at, 0, 1), clamp(force, -70, 70)); this.wake() } }
  private all = () => [this.from, this.to, this.there, this.kilos, this.water, this.walked]
  private wake() {
    if (this.frame) return
    this.last = 0
    this.frame = requestAnimationFrame(this.tick)
  }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0 }
  private tick = (now: number) => {
    const dt = this.last ? Math.min(0.034, (now - this.last) / 1000) : 0.016
    this.last = now
    let moving = false
    for (const x of this.all()) moving = x.step(dt) || moving
    moving = this.draw(dt) || moving
    this.frame = moving ? requestAnimationFrame(this.tick) : 0
  }
}
