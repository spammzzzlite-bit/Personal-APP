import { memo, type CSSProperties } from 'react'
import { clock, dayDate } from '../data/derive'
import type { Section } from './sections'
import { areaOf, names, places, type Thing } from './things'
import { angleOf, band, PER_HOUR, polar, SLOT, type Shape } from './turn'

/** How deep each track of the rim lies under its edge. */
export const TRACK = { band: [12, 54], night: [60, 67], tick: 75, numeral: 140 } as const
const round = (v: number) => Math.round(v * 100) / 100
const line = (from: number, to: number, a: number) => `M${polar(from, a).map(round).join(' ')}L${polar(to, a).map(round).join(' ')}`
const lines = (count: number, r: (i: number) => [number, number] | null) => Array.from({ length: count }, (_, i) => {
  const at = r(i)
  return at ? line(at[0], at[1], (i * 360) / count) : ''
}).join('')
export const inkOf = (id: Thing['place']) => ({ '--a': `var(--${areaOf(id)}-full)`, '--on-a': `var(--on-${areaOf(id)}-full)`, '--a-line': `var(--${areaOf(id)}-line)` }) as CSSProperties
const bare = (h: number) => clock(h).replace(/:00$/, '')

/** What is cut into the metal and is the same every day: the grip, the ticks and the hours. */
export const Engraved = memo(function Engraved({ shape: { R, ring }, hour, dawn }: { shape: Shape; hour: number; dawn: number }) {
  const t = R - TRACK.tick
  const label = (day: number) => `${dayDate(day).toLocaleDateString(undefined, { weekday: 'short' })} ${dayDate(day).getDate()}`
  return (
    <>
      <circle r={R} className="f-disc" />
      <path className="f-grip" d={lines(900, () => [R + 1, R + 9])} />
      <circle r={R} className="f-edge" />
      <circle r={t} className="f-hair" />
      <path className="f-tick" d={lines(288, (i) => (i % 3 ? [t, t - 9] : null))} />
      <path className="f-tick" data-quarter d={lines(96, (i) => (i % 4 ? [t, t - 17] : null))} />
      <path className="f-tick" data-hour d={lines(24, () => [t, t - 26])} />
      {Array.from({ length: 24 }, (_, h) => (h === 6 ? null : <text key={h} className="f-numeral" data-on={h === hour || undefined} transform={`rotate(${h * PER_HOUR})`} y={-(R - TRACK.numeral) + 26}>{bare(h)}</text>))}
      {/* The day turns over at six, so there the two days meet. */}
      <g transform={`rotate(${6 * PER_HOUR})`}>
        <path className="f-dawn" d={`M0 ${-R}V${-ring}`} />
        <text className="f-day" x={-16} y={-(R - TRACK.numeral) + 12} textAnchor="end">{label(dawn - 1)}</text>
        <text className="f-day" x={16} y={-(R - TRACK.numeral) + 12}>{label(dawn)}</text>
      </g>
      <circle r={ring} className="f-edge" />
    </>
  )
})

/** One index on the rim, lying at 0: up is the edge. */
function Index({ as, r }: { as: Thing['as']; r: number }) {
  const y = -r
  if (as === 'round') return <circle cy={y} r={15} />
  if (as === 'square') return <rect x={-9} y={y - 9} width={18} height={18} rx={1.5} transform={`rotate(45 0 ${y})`} />
  if (as === 'capsule') return <rect x={-7} y={y - 15} width={14} height={30} rx={7} />
  if (as === 'triangle') return <path d={`M-13 ${y - 11}H13L0 ${y + 13}Z`} />
  if (as === 'letter') return <><rect x={-14} y={y - 10} width={28} height={20} rx={1.5} /><path className="f-fold" d={`M-14 ${y - 9}L0 ${y + 2}L14 ${y - 9}`} /></>
  return <rect x={-4.5} y={y - 21} width={9} height={42} rx={2} />
}

interface Lying {
  shape: Shape
  things: Thing[]
  /** What stands under the mark, and what is in your hand. */
  on: string | null
  held: string | null
  onPick: (t: Thing) => void
  onOver: (key: string | null) => void
}
/** Everything of these days, each at its hour. */
export const Rim = memo(function Rim({ shape: { R }, things, on, held, onPick, onOver }: Lying) {
  const mid = R - (TRACK.band[0] + TRACK.band[1]) / 2
  const wide = (hours: number) => ((angleOf(hours) * Math.PI) / 180) * mid
  // What is longer lies underneath.
  const order = [...things].sort((a, b) => Number(b.as === 'band') - Number(a.as === 'band'))
  return order.map((t) => {
    const i = things.indexOf(t)
    const [a, b] = [angleOf(t.at), angleOf(t.to)]
    const [lane, of] = t.lane ?? [0, 1]
    const high = (TRACK.band[1] - TRACK.band[0]) / of
    const outer = R - TRACK.band[0] - lane * high
    const covered = t.as !== 'band' && t.as !== 'night' && things.some((x) => x.as === 'band' && x.at < t.at + 0.08 && x.to > t.at - 0.08)
    const rest = things.slice(i + 1).find((x) => x.as !== 'night')
    const after = covered ? 0 : rest ? wide(rest.at - t.at) - 40 : 300
    const said = t.title.length * 8.6
    return (
      <g
        key={t.key} className="f-thing" style={inkOf(t.place)} data-as={t.as} data-done={t.done || undefined} data-on={t.key === on || undefined} data-held={t.key === held || undefined}
        role="button" tabIndex={-1} aria-label={t.title} onClick={() => onPick(t)} onPointerEnter={() => onOver(t.key)} onPointerLeave={() => onOver(null)}
      >
        {t.as === 'night' ? <path d={band(R - TRACK.night[1], R - TRACK.night[0], angleOf(Math.min(t.to, t.at)), angleOf(Math.max(t.to, t.at)))} />
          : t.as === 'band' ? (
            <>
              <path d={band(outer - high + (of > 1 ? 2 : 0), outer, a, b, 2)} />
              {said < wide(t.to - t.at) - 24 && <text className="f-in" transform={`rotate(${(a + b) / 2})`} y={-(outer - high / 2) + 6} style={of > 1 ? { fontSize: 14.5 } : undefined}>{t.title}</text>}
            </>
          ) : (
            <g transform={`rotate(${a})`}>
              <circle cy={-mid} r={24} className="f-touch" />
              {covered && <g className="f-over"><Index as={t.as} r={mid} /></g>}
              <Index as={t.as} r={mid} />
              {(t.as === 'baton' || t.as === 'round') && said < after && <text className="f-out" x={t.as === 'baton' ? 13 : 23} y={-mid + 6}>{t.title}</text>}
            </g>
          )}
      </g>
    )
  })
})

/** The inner ring: the nine places, twice round. */
export const Ring = memo(function Ring({ shape: { ring }, deep, sections, on, over, onOpen, onOver }: { shape: Shape; deep: number; sections: Section[]; on: number; over: number | null; onOpen: (slot: number, e: { clientX: number; clientY: number }) => void; onOver: (slot: number | null) => void }) {
  return Array.from({ length: places.length * 2 }, (_, slot) => {
    const s = sections[slot % places.length]
    const area = areaOf(s.id)
    return (
      <g
        key={slot} transform={`rotate(${slot * SLOT})`} className="f-place" style={inkOf(s.id)} data-on={slot === on || undefined} data-over={slot === over || undefined}
        data-door={slot === on || (slot < 9 && s.id !== 'food' && s.id !== 'daily' && s.id !== 'wall') ? area : undefined} role="button" tabIndex={slot < 9 ? 0 : -1} aria-label={`${names[s.id]}: ${[s.value, s.what].filter(Boolean).join(' ') || s.about}`}
        onClick={(e) => onOpen(slot, e)} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); const b = e.currentTarget.getBoundingClientRect(); onOpen(slot, { clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }) } }} onPointerEnter={() => onOver(slot)} onPointerLeave={() => onOver(null)}
      >
        <path className="f-slot" d={band(ring - deep, ring - 9, -SLOT / 2, SLOT / 2, 4)} />
        <text className="f-name" y={-ring + 42}>{names[s.id]}</text>
        <text className="f-value" y={-ring + 104} style={{ fontSize: s.value.length > 7 ? 42 : s.value.length > 5 ? 54 : 66 }}>{s.value}</text>
        <text className="f-what" y={-ring + (s.value ? 130 : 68)}>{s.what}</text>
        <g className="f-art" transform={`translate(0 ${-ring + 178}) scale(1.4)`}>{s.art}</g>
      </g>
    )
  })
})

