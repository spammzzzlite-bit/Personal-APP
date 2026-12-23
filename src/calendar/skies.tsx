import { memo } from 'react'

/** How a day was, as its weather. The ids are saved, so they are permanent. */
export const skies = [
  { id: 'storm', name: 'A rough day' },
  { id: 'grey', name: 'A grey day' },
  { id: 'haze', name: 'An okay day' },
  { id: 'clear', name: 'A good day' },
  { id: 'gold', name: 'A golden day' },
] as const
export type SkyId = (typeof skies)[number]['id']
/** One this version doesn't know is a sky without weather in it. */
export const skyOf = (id: string): { id: string; name: string } => skies.find((s) => s.id === id) ?? { id, name: 'A day' }

/** What can be read on it. */
export const inkOn = (sky: string) => (sky === 'storm' ? 'var(--paper)' : skies.some((s) => s.id === sky) ? 'var(--on-paper)' : null)

const n = (v: number) => v.toFixed(1)
/** A bank of cloud hanging from the top. */
function cloud(x0: number, x1: number, y: number, s: number, first = 0): string {
  const radii = [44, 62, 36, 54, 70, 40]
  let d = `M${n(x1 + 40)} -20V${n(y)}`
  for (let x = x1 + 40, i = first; x > x0 - 60; i++) {
    const r = radii[i % radii.length] * s
    d += `a${n(r)} ${n(r * 0.62)} 0 0 1 ${n(-2 * r)} 0`
    x -= 2 * r
  }
  return `${d}V-20Z`
}
function rain(x0: number, x1: number, from: number, h: number, s: number): string {
  let d = ''
  const [step, drop] = [44 * s, 34 * s]
  for (let y = from, row = 0; y < h; y += drop * 1.7, row++) for (let x = x0 + (row % 2) * step * 0.5; x < x1 + 30; x += step) d += `M${n(x)} ${n(y)}l${n(-drop * 0.32)} ${n(drop)}`
  return d
}
/** Light from a sun at the top, all the way across. */
function rays(cx: number, cy: number, far: number, count: number): string {
  let d = ''
  for (let i = 0; i < count; i++) {
    const [a, b] = [((i * 2 + 0.5) / (count * 2)) * Math.PI, ((i * 2 + 1.5) / (count * 2)) * Math.PI]
    d += `M${n(cx)} ${n(cy)}L${n(cx + Math.cos(a) * far)} ${n(cy + Math.sin(a) * far)}L${n(cx + Math.cos(b) * far)} ${n(cy + Math.sin(b) * far)}Z`
  }
  return d
}

/** The weather in the windows of a day that has been looked back on, from x0 to x1. */
export const Weather = memo(function Weather({ sky, x0, x1, h }: { sky: string; x0: number; x1: number; h: number }) {
  const s = Math.min(1, Math.max(0.26, h / 250))
  const box = { x: x0, width: x1 - x0, y: -2, height: h + 60 }
  if (sky === 'storm') {
    const bolt = x0 + (x1 - x0) * 0.63
    return (
      <g className="weather">
        <rect {...box} fill="var(--day-storm)" opacity={0.84} />
        <path d={rain(x0, x1, h * 0.2, h + 40, s)} stroke="var(--rain)" strokeWidth={3 * s + 0.6} strokeLinecap="round" opacity={0.75} />
        <path transform={`translate(${n(bolt)} ${n(h * 0.16)}) scale(${n(s * 1.15)})`} d="M12 0L-20 58H-2L-14 108L30 40H8L24 0Z" fill="var(--day-gold)" />
        <path d={cloud(x0, x1, h * 0.17, s)} fill="var(--cloud-2)" />
      </g>
    )
  }
  if (sky === 'grey') {
    return (
      <g className="weather">
        <rect {...box} fill="var(--day-grey)" opacity={0.8} />
        <path d={cloud(x0, x1, h * 0.27, s * 1.15, 2)} fill="var(--cloud)" opacity={0.55} />
        <path d={cloud(x0, x1, h * 0.12, s)} fill="var(--cloud-2)" opacity={0.75} />
      </g>
    )
  }
  if (sky === 'haze') {
    return (
      <g className="weather">
        <rect {...box} fill="var(--day-haze)" opacity={0.72} />
        {[0.12, 0.3, 0.48].map((y, i) => <rect key={y} x={x0} width={x1 - x0} y={h * y} height={h * (0.09 - i * 0.02)} fill="var(--cloud)" opacity={0.7} />)}
      </g>
    )
  }
  if (sky === 'clear') {
    return (
      <g className="weather">
        <rect {...box} fill="var(--day-clear)" opacity={0.8} />
        <circle cx={x0 + (x1 - x0) * 0.79} cy={h * 0.3} r={34 * s} fill="var(--sun)" />
        <path transform={`translate(${n(x0 + (x1 - x0) * 0.3)} ${n(h * 0.26)}) scale(${n(s * 1.5)})`} d="M-34 12C-48 12 -48 -5 -35 -6C-34 -20 -15 -24 -7 -14C1 -26 23 -23 25 -8C42 -10 47 12 32 12Z" fill="var(--cloud)" opacity={0.9} />
      </g>
    )
  }
  if (sky === 'gold') {
    const cx = (x0 + x1) / 2
    return (
      <g className="weather">
        <rect {...box} fill="var(--day-gold)" />
        <path d={rays(cx, -4, x1 - x0, 13)} fill="var(--sun)" opacity={0.75} />
        <circle cx={cx} cy={-4} r={64 * s} fill="var(--paper)" />
      </g>
    )
  }
  return null
})

/** The same as a small round window, for choosing one. */
export function SkyWindow({ sky, r, on }: { sky: string; r: number; on: boolean }) {
  return (
    <svg className="sky-window" width={2 * r + 8} height={2 * r + 8} viewBox={`${-r - 4} ${-r - 4} ${2 * r + 8} ${2 * r + 8}`} aria-hidden="true">
      <clipPath id={`round-${sky}`}><circle r={r} /></clipPath>
      <g clipPath={`url(#round-${sky})`}>
        <circle r={r} fill="var(--day-haze)" />
        <g transform={`translate(${-r} ${-r})`}><Weather sky={sky} x0={0} x1={2 * r} h={2 * r} /></g>
      </g>
      <circle r={r} fill="none" stroke="var(--ink)" strokeWidth={on ? 6 : 3.4} />
    </svg>
  )
}
