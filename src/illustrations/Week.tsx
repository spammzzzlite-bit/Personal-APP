import { useId, useMemo, useRef } from 'react'
import { clamp, lerp, pick, progress, ramp, Spring, useFrame } from '../motion'
import type { IllustrationProps } from './types'

const PAPER = '#E9ECE8'
const INK = '#141A17'
const SUN = ramp('#E5482F', '#F2B51D', 24)
const LABEL = ramp(PAPER, INK, 24)
const DAYS = 7
/** How far each closed pane bends the sun towards its own centre, like reeded glass. */
const BEND = 0.42

function firstDayOfWeek(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }
      weekInfo?: { firstDay: number }
    }
    return (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1
  } catch {
    return 1
  }
}

function thisWeek() {
  const now = new Date()
  const back = (now.getDay() - (firstDayOfWeek() % 7) + 7) % 7
  return Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back + i)
    const name = (weekday: 'narrow' | 'short' | 'long') => date.toLocaleDateString(undefined, { weekday })
    return { narrow: name('narrow'), short: name('short'), long: name('long'), date: date.getDate(), today: i === back }
  })
}

export function Week({ read, pointer, active, reduced, lighten }: IllustrationProps) {
  const id = useId()
  const dayKey = new Date().toDateString()
  const days = useMemo(thisWeek, [dayKey])
  const today = days.findIndex((d) => d.today)

  const open = useRef(days.map((_, i) => new Spring(i === today ? 1 : 0, 150, 19)))
  const sun = useRef({ x: new Spring(0.5, 90, 17), y: new Spring(0.62, 90, 17) })
  const last = useRef('')
  const el = useRef<Record<string, SVGElement | null>>({})
  const ref = (key: string) => (node: SVGElement | null) => {
    el.current[key] = node
  }
  const set = (key: string, attributes: Record<string, string | number>) => {
    const node = el.current[key]
    if (node) for (const name in attributes) node.setAttribute(name, String(attributes[name]))
  }

  useFrame((dt) => {
    const { w, h, floor, upright, nameBottom } = read()
    // Fully covered by an open panel: nothing to draw, and nothing to divide by.
    if (w < 1) return
    const p = pointer()
    const pad = Math.min(20, w * 0.055)
    const gap = Math.min(5, w * 0.016)
    const inner = w - pad * 2 - gap * (DAYS - 1)
    // Weight of the open day: about three closed days once there is room.
    const extra = 2.4
    // Resting or wider, the panes run up behind the name and the glass bar.
    const top = lerp(floor - h, 0, upright)
    const tall = floor - top
    const horizon = floor - h * 0.24

    const total = open.current.reduce((sum, s) => sum + 1 + s.x * extra, 0)
    const edges: { x: number; w: number }[] = []
    let x = pad
    for (const s of open.current) {
      const width = Math.max(0, (inner * (1 + s.x * extra)) / total)
      edges.push({ x, w: width })
      x += width + gap
    }

    let hovered = today
    if (p) {
      // Hit test against the settled layout so a pane never slips from under the cursor.
      const current = open.current.findIndex((s) => s.target === 1)
      const unit = inner / (DAYS + extra)
      let at = pad
      hovered = DAYS - 1
      for (let i = 0; i < DAYS; i++) {
        at += unit * (i === current ? 1 + extra : 1) + gap
        if (p.x < at) {
          hovered = i
          break
        }
      }
    }

    open.current.forEach((s, i) => (s.target = i === hovered ? 1 : 0))
    const { x: sx, y: sy } = sun.current
    const focus = edges[hovered]
    sx.target = p ? clamp(p.x / w, 0, 1) : (focus.x + focus.w / 2) / w
    sy.target = p ? clamp((p.y - floor + h) / h, 0.3, 0.98) : active ? 0.5 : 0.62

    let moved = false
    for (const s of open.current) moved = s.step(dt, reduced) || moved
    moved = sx.step(dt, reduced) || moved
    moved = sy.step(dt, reduced) || moved
    const pose = `${w.toFixed(2)},${h.toFixed(2)},${dayKey}`
    if (!moved && pose === last.current) return
    last.current = pose

    const r = Math.min(h * 0.17, w * 0.2)
    const cx = sx.x * w
    const cy = Math.max(floor - h + sy.x * h, nameBottom + r + 8)
    // High sun is yellow; it reddens as it meets the horizon.
    const color = pick(SUN, (horizon - cy) / (r * 1.6))
    const dip = clamp((cy + r - horizon) / (2 * r))

    const labels = lerp(top + 12, nameBottom + 14, upright)
    const day = edges[hovered]
    lighten(day.x, day.x + day.w, top)
    edges.forEach((pane, i) => {
      const o = clamp(open.current[i].x)
      const visible = Math.max(0, pane.w)
      const radius = Math.min(6, visible / 3)
      set(`clip${i}`, { x: pane.x, y: top, width: visible, height: tall + 20, rx: radius })
      const middle = pane.x + pane.w / 2
      const bent = lerp(cx + (middle - cx) * BEND, cx, o)
      set(`sun${i}`, { cx: bent, cy, r, fill: color })
      set(`sky${i}`, { x: pane.x, y: top, width: visible, height: tall + 20, opacity: o })
      set(`sea${i}`, { x: pane.x, y: horizon, width: visible, height: h })
      // Reflection: bars that spread and lengthen as the sun drops.
      let d = ''
      for (let k = 0; k < 5; k++) {
        const y = horizon + h * (0.03 + k * 0.045)
        const half = r * (0.95 - k * 0.13) * (0.55 + 0.45 * dip) * (k % 2 ? 0.72 : 1)
        const drift = (k % 2 ? 1 : -1) * r * 0.1
        d += `M${bent - half + drift} ${y}H${bent + half + drift}`
      }
      set(`glint${i}`, { d, stroke: color, 'stroke-width': Math.max(1.5, h * 0.0125) })
      set(`glass${i}`, { x: pane.x, y: top, width: visible, height: tall + 20, rx: radius, opacity: 1 - o })
      set(`edge${i}`, {
        x: pane.x + 0.75,
        y: top + 0.75,
        width: Math.max(0, visible - 1.5),
        height: tall + 20,
        rx: radius,
        opacity: 1 - o,
      })

      const size = Math.min(visible * 0.6, h * 0.25)
      const shown = progress(visible, 19, 27)
      const left = pane.x + Math.min(18, visible * 0.13)
      const small = clamp(visible * 0.2, 13, 20)
      const ink = pick(LABEL, o)
      const label = el.current[`day${i}`]
      const text = visible > 170 ? days[i].long : visible > 52 ? days[i].short : days[i].narrow
      if (label && label.textContent !== text) label.textContent = text
      set(`day${i}`, { x: left + size * 0.02, y: labels + small, 'font-size': small, fill: ink, opacity: shown })
      set(`date${i}`, { x: left, y: labels + 4 + small + size * 0.86, 'font-size': size, fill: ink, opacity: shown })
    })
  })

  return (
    <>
      {days.map((day, i) => (
        <g key={i}>
          <clipPath id={`${id}${i}`}>
            <rect ref={ref(`clip${i}`)} />
          </clipPath>
          <g clipPath={`url(#${id}${i})`}>
            <rect ref={ref(`sky${i}`)} fill={PAPER} />
            <circle ref={ref(`sun${i}`)} />
            <rect ref={ref(`sea${i}`)} fill="#0A5E44" />
            <path ref={ref(`glint${i}`)} strokeLinecap="round" />
            <rect ref={ref(`glass${i}`)} fill="#FFFFFF" fillOpacity={0.16} />
          </g>
          <rect ref={ref(`edge${i}`)} fill="none" stroke="#FFFFFF" strokeOpacity={0.38} strokeWidth={1.5} />
          <text ref={ref(`day${i}`)} className="week-day" fontWeight={day.today ? 700 : 500} />
          <text ref={ref(`date${i}`)} className="week-date">
            {day.date}
          </text>
        </g>
      ))}
    </>
  )
}
