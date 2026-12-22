import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import type { Stage } from '../layout'

/** Something to be glad about, at a spot on the stage. */
export interface Cheer {
  x: number
  y: number
  /** 'puff' for every log, 'big' for a target. */
  size: 'puff' | 'big'
  /** Theme colours, by name. */
  colors?: string[]
}
const listeners = new Set<(c: Cheer) => void>()
export const cheer = (c: Cheer) => listeners.forEach((f) => f(c))

interface Bit {
  x: number; y: number; vx: number; vy: number; turn: number; spin: number; flip: number; w: number; h: number
  shape: 0 | 1 | 2; color: string; age: number; life: number; wait: number; float: number
}

/** Paper, thrown in the air. One canvas for every celebration; it never takes a click. */
export function Party({ stage }: { stage: Stage }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const now = useRef(stage)
  now.current = stage
  useEffect(() => {
    if (reduced) return
    let bits: Bit[] = []
    let frame = 0
    let last = 0
    const el = canvas.current!
    const pen = el.getContext('2d')!
    const tick = (time: number) => {
      const dt = last ? Math.min(0.033, Math.max(0, time - last) / 1000) : 0
      last = time
      const { w, h } = now.current
      pen.clearRect(0, 0, w, h)
      bits = bits.filter((b) => b.age < b.life && b.y < h + 30)
      for (const b of bits) {
        if ((b.wait -= dt) > 0) continue
        b.age += dt
        const drag = Math.exp(-dt * 2.4)
        b.vx *= drag
        b.vy = b.vy * drag + 520 * b.float * dt
        // Paper sways on its way down.
        b.x += (b.vx + Math.sin(b.age * 5 + b.spin) * 26 * b.float) * dt
        b.y += b.vy * dt
        b.turn += b.spin * dt
        b.flip += dt * 9
        pen.save()
        pen.translate(b.x, b.y)
        pen.rotate(b.turn)
        pen.globalAlpha = Math.min(1, (b.life - b.age) * 3)
        pen.fillStyle = b.color
        if (b.shape === 0) {
          pen.scale(1, Math.cos(b.flip))
          pen.fillRect(-b.w / 2, -b.h / 2, b.w, b.h)
        } else {
          pen.beginPath()
          if (b.shape === 1) pen.arc(0, 0, b.w / 2, 0, 7)
          else for (let i = 0; i < 8; i++) pen.lineTo(Math.cos((i * Math.PI) / 4) * b.w * (i % 2 ? 0.3 : 0.85), Math.sin((i * Math.PI) / 4) * b.w * (i % 2 ? 0.3 : 0.85))
          pen.fill()
        }
        pen.restore()
      }
      if (bits.length) frame = requestAnimationFrame(tick)
      else {
        frame = 0
        el.width = 0
      }
    }
    const on = ({ x, y, size, colors = ['c0', 'c1', 'c2', 'c3', 'paper'] }: Cheer) => {
      const css = getComputedStyle(document.documentElement)
      const paint = colors.map((n) => css.getPropertyValue(`--${n}`))
      const big = size === 'big'
      for (let i = 0; i < (big ? 210 : 26); i++) {
        const throwOf = big ? Math.floor(i / 70) : 0
        const a = big ? -Math.PI / 2 + (Math.random() - 0.5) * 2.1 + (throwOf - 1) * 0.35 : Math.random() * Math.PI * 2
        const v = big ? 420 + Math.random() * 1050 : 90 + Math.random() * 300
        bits.push({
          x, y, vx: Math.cos(a) * v * (big ? 1.25 : 1), vy: Math.sin(a) * v - (big ? 0 : 90), turn: Math.random() * 6, spin: (Math.random() - 0.5) * 9, flip: Math.random() * 6,
          w: big ? 8 + Math.random() * 9 : 5 + Math.random() * 6, h: big ? 5 + Math.random() * 6 : 4 + Math.random() * 3, shape: (i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as Bit['shape'],
          color: paint[i % paint.length], age: 0, life: big ? 2.6 + Math.random() * 1.6 : 0.6 + Math.random() * 0.5, wait: throwOf * 0.22, float: big ? 0.75 : 1,
        })
      }
      if (frame) return
      const { w, h, k } = now.current
      const sharp = Math.min(2, k * window.devicePixelRatio)
      el.width = w * sharp
      el.height = h * sharp
      pen.scale(sharp, sharp)
      last = 0
      frame = requestAnimationFrame(tick)
    }
    listeners.add(on)
    return () => {
      listeners.delete(on)
      cancelAnimationFrame(frame)
      el.width = 0
    }
  }, [reduced])
  return <canvas ref={canvas} className="party" style={{ width: stage.w, height: stage.h }} aria-hidden="true" />
}
