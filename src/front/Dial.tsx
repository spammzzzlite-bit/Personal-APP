import { memo, useRef, type CSSProperties } from 'react'
import { clock, dayDate } from '../data/derive'
import { TURN } from '../data/dates'
import { leads } from './facts'
import type { Section } from './sections'
import type { Thing } from './things'
import { angleOf, band, cut, hourOf, PER_HOUR, placeAt, polar, TRACK, turnOf, type Shape } from './turn'
import type { Stop } from './wind'

const round = (v: number) => Math.round(v * 100) / 100
const line = (from: number, to: number, a: number) => `M${polar(from, a).map(round).join(' ')}L${polar(to, a).map(round).join(' ')}`
const lines = (count: number, r: (i: number) => [number, number] | null) => Array.from({ length: count }, (_, i) => {
  const at = r(i)
  return at ? line(at[0], at[1], (i * 360) / count) : ''
}).join('')
/** The one colour of a place, and what is written on it. */
export const inkOf = (id: Thing['place']) => ({ '--a': `var(--at-${id})`, '--on-a': `var(--on-at-${id})`, '--a-line': `var(--at-${id}-line)` }) as CSSProperties
const bare = (h: number) => clock(h).replace(/:00$/, '')

/** What is cut into the metal and is the same every day: the grip, the ticks and the hours. */
export const Engraved = memo(function Engraved({ shape: { R, ring }, hour, dawn }: { shape: Shape; hour: number; dawn: number | null }) {
  const t = R - TRACK.tick
  const middle = -(R - TRACK.numeral)
  const label = (day: number) => `${dayDate(day).toLocaleDateString(undefined, { weekday: 'short' })} ${dayDate(day).getDate()}`
  return (
    <>
      <circle r={R} className="dl-disc" />
      <path className="dl-grip" d={lines(960, () => [R + 2.5, R + 7.5])} />
      <circle r={R} className="dl-edge" />
      <circle r={t} className="dl-hair" />
      <path className="dl-tick" d={lines(288, (i) => (i % 3 ? [t, t - 6] : null))} />
      <path className="dl-tick" data-quarter d={lines(96, (i) => (i % 4 ? [t, t - 12] : null))} />
      <path className="dl-tick" data-hour d={lines(24, () => [t, t - 20])} />
      {Array.from({ length: 24 }, (_, h) => (h === TURN && dawn !== null ? null : <text key={h} className="dl-numeral" data-on={h === hour || undefined} transform={`rotate(${h * PER_HOUR})`} y={middle + 17}>{bare(h)}</text>))}
      {/* The day turns over at six, so there the two days meet. */}
      {dawn !== null && (
        <g transform={`rotate(${TURN * PER_HOUR})`}>
          <path className="dl-dawn" d={`M0 ${-t}V${-ring}`} />
          <text className="dl-day" data-before x={-14} y={middle + 9}>{label(dawn - 1)}</text>
          <text className="dl-day" x={14} y={middle + 9}>{label(dawn)}</text>
        </g>
      )}
    </>
  )
})

/** One index on the rim, lying at 0: up is the edge. The shapes are the ones watches have. */
function Index({ as, r }: { as: Thing['as']; r: number }) {
  const y = -r
  if (as === 'round') return <circle cy={y} r={7} />
  if (as === 'square') return <rect x={-5.500} y={y - 5.500} width={11} height={11} transform={`rotate(45 0 ${y})`} />
  if (as === 'capsule') return <rect x={-4} y={y - 9} width={8} height={18} rx={4} />
  if (as === 'triangle') return <path d={`M-7.500 ${y - 6}H7.500L0 ${y + 7.5}Z`} />
  if (as === 'letter') return <><rect x={-9} y={y - 6.500} width={18} height={13} /><path className="dl-fold" d={`M-9 ${y - 6}L0 ${y + 1}L9 ${y - 6}`} /></>
  return <rect x={-2.750} y={y - 10} width={5.500} height={20} />
}

interface Lying {
  shape: Shape
  things: Thing[]
  /** Where open places of the evening stand among them. */
  blanks: number[]
  /** What stands under the mark, and what is in your hand. */
  on: string | null
  held: string | null
  onPick: (t: Thing) => void
  onOver: (key: string | null) => void
}
const lasts = (t: Thing) => t.as === 'band' && t.lane !== null
/** Everything of these days, each at its hour. What lasts lies along the edge, in two lanes if it has to; what has only a moment stands under it, so neither ever covers the other. */
export const Rim = memo(function Rim({ shape: { R }, things, blanks, on, held, onPick, onOver }: Lying) {
  const wide = (hours: number, r: number) => ((angleOf(hours) * Math.PI) / 180) * r
  const marks = things.filter((t) => !lasts(t))
  return things.map((t) => {
    const [a, b] = [angleOf(t.at), angleOf(t.to)]
    const of = (inner: React.ReactNode) => (
      <g
        key={t.key} className="dl-thing" style={inkOf(t.place)} data-id={t.todo?.id} data-as={t.as} data-key={t.key} data-done={t.done || undefined} data-on={t.key === on || undefined} data-held={(!!held && t.todo?.id === held) || undefined} data-moves={(t.todo && !t.done) || undefined}
        role="button" tabIndex={-1} aria-label={`${t.title}${t.hour === null ? '' : `, ${clock(t.hour, true)}`}`} onClick={() => onPick(t)} onPointerEnter={(e) => { if (e.pointerType !== 'touch') onOver(t.key) }} onPointerLeave={() => onOver(null)}
      >{inner}</g>
    )
    if (lasts(t)) {
      const [lane, lanes] = t.lane!
      const high = (TRACK.band[1] - TRACK.band[0]) / lanes
      const outer = R - TRACK.band[0] - lane * high - (lane ? 1.5 : 0)
      const inner = outer - high + (lanes > 1 ? 1.5 : 0)
      const size = lanes > 1 ? 14 : 16
      const said = cut(t.title, wide(t.to - t.at, inner) - 18, size * 0.53)
      return of(
        <>
          <path d={band(inner, outer, a, b, 1.5)} />
          {said && <text className="dl-in" transform={`rotate(${(a + b) / 2})`} y={-(outer + inner) / 2 + size * 0.34} style={{ fontSize: size }}>{said}</text>}
        </>,
      )
    }
    const r = R - TRACK.mark
    const after = Math.min(...marks.filter((x) => x.at > t.at).map((x) => x.at), ...blanks.filter((x) => x > t.at + 0.05))
    const said = t.as === 'baton' || t.as === 'round' || t.as === 'band' ? cut(t.title, Math.min(230, wide(after - t.at, r) - 26), 7.6) : ''
    return of(
      <>
        {t.as === 'night' && <path className="dl-night" d={band(R - TRACK.tick - 1.5, R - TRACK.tick + 3, angleOf(Math.min(t.to, t.at)), angleOf(Math.max(t.to, t.at)))} />}
        <g transform={`rotate(${a})`}>
          <circle cy={-r} r={15} className="dl-touch" />
          <Index as={t.as === 'band' ? 'baton' : t.as === 'night' ? 'triangle' : t.as} r={r} />
          {said && <text className="dl-out" x={13} y={-r + 5.500}>{said}</text>}
        </g>
      </>,
    )
  })
})

/** The ring of the nine places. Only what can be seen of it is there. */
export const Ring = memo(function Ring({ shape: { ring, deep, slot: wide, slim }, low, sections, on, over, onOpen, onOver }: { shape: Shape; /** The foot of the window, from the middle of the dial. */ low: number; sections: Section[]; on: number; over: number | null; onOpen: (slot: number) => void; onOver: (slot: number | null) => void }) {
  return Array.from({ length: 11 }, (_, i) => {
    const slot = on - 5 + i
    const s = sections[placeAt(slot)]
    const { name, area } = leads[s.id]
    // Nine are there once: the two at the ends lie out of sight and only stand in while it turns.
    const twin = Math.abs(slot - on) > 4
    const long = s.value.length
    // What the foot of the window would cut isn't there at all.
    const a = ((slot - on) * wide * Math.PI) / 180
    const whole = (r: number, half: number) => -r * Math.cos(a) + half * Math.abs(Math.sin(a)) + 8 * Math.cos(a) < low - 6
    const lies = slim ? [0, 0, 92] : s.value ? [92, 116, 180] : [0, 62, 146]
    return (
      <g
        key={slot} transform={`rotate(${slot * wide})`} className="dl-place" style={inkOf(s.id)} data-on={slot === on || undefined} data-over={slot === over || undefined} data-place={s.id}
        data-cut={!whole(ring - 40, name.length * 5) ? 'name' : !slim && s.value && !whole(ring - lies[0], long * 11) ? 'value' : !slim && !whole(ring - lies[1], s.what.length * 3.6) ? 'what' : !whole(ring - lies[2], 44) ? 'art' : undefined}
        data-door={!twin && (area !== 'health' || s.id === 'gym') ? area : undefined} role="button" tabIndex={twin ? -1 : 0} aria-hidden={twin || undefined} aria-label={`${name}: ${[s.value, s.what].filter(Boolean).join(' ')}`}
        onClick={() => onOpen(slot)} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onOpen(slot) } }} onPointerEnter={(e) => { if (e.pointerType !== 'touch') onOver(slot) }} onPointerLeave={() => onOver(null)}
      >
        <path className="dl-slot" d={band(ring - deep, ring, -wide / 2, wide / 2)} />
        <path className="dl-cap" d={band(ring - 3.5, ring + 0.5, -wide / 2, wide / 2)} />
        <path className="dl-cutline" d={`${line(ring, ring - 14, -wide / 2)}${line(ring - deep + 14, ring - deep, -wide / 2)}`} />
        <text className="dl-name" y={-ring + 38}>{name}</text>
        {/* On a small dial the ring holds the names, and what stands there is said in the big words once you turn to it. */}
        {!slim && s.value && <text className="dl-value" y={-ring + 92} style={{ fontSize: long > 7 ? 34 : long > 5 ? 40 : 50 }}>{s.value}</text>}
        {!slim && <text className="dl-what" y={-ring + (s.value ? 116 : 62)}>{s.what}</text>}
        <g className="dl-art" transform={`translate(0 ${-ring + (slim ? 74 : s.value ? 164 : 130)})${slim ? ' scale(0.8)' : ''}`}>{s.art}</g>
      </g>
    )
  })
})

/** All of the day you are on, as a small dial of its own: noon is on top, and the arc around it is what the large one shows. Press or pull it to be there. */
const SMALL = 74
export const Whole = memo(function Whole({ things, open, at, now, away, seen, onTurn }: { things: Thing[]; open: Stop[]; at: number; now: number; away: boolean; seen: [number, number]; onTurn: (to: number) => void }) {
  const el = useRef<SVGSVGElement>(null)
  const turn = turnOf(at)
  const base = turn * 24
  /** Around it once from noon on. */
  const a = (t: number) => (t - base - 12) * PER_HOUR
  const date = dayDate(turn)
  const pull = (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    e.stopPropagation()
    const to = (ev: { clientX: number; clientY: number }) => {
      const box = el.current!.getBoundingClientRect()
      const turned = (Math.atan2(ev.clientX - box.left - box.width / 2, box.top + box.height / 2 - ev.clientY) * 180) / Math.PI
      const hour = ((turned / PER_HOUR + 12 - TURN + 48) % 24) + TURN
      onTurn(base + Math.round(hour * 4) / 4)
    }
    to(e)
    const off = () => { window.removeEventListener('pointermove', to); window.removeEventListener('pointerup', off); window.removeEventListener('pointercancel', off) }
    window.addEventListener('pointermove', to)
    window.addEventListener('pointerup', off)
    window.addEventListener('pointercancel', off)
  }
  const day = things.filter((t) => turnOf(t.at) === turn)
  return (
    <div className="dl-whole">
      <svg ref={el} width={176} height={176} viewBox="-88 -88 176 176" role="slider" tabIndex={0} aria-label="All of the day" aria-valuemin={TURN} aria-valuemax={30} aria-valuenow={round(hourOf(at))} aria-valuetext={clock(hourOf(at), true)} onPointerDown={pull}>
        <circle r={86} className="dl-touch" />
        <circle r={SMALL} className="dl-face" />
        <path className="dl-tick" data-quarter d={lines(24, (i) => (i % 6 ? [SMALL, SMALL - 4] : null))} />
        <path className="dl-tick" data-hour d={lines(4, () => [SMALL, SMALL - 7])} />
        <path className="dl-seen" d={band(SMALL + 5.5, SMALL + 7, a(seen[0]), a(seen[1]))} />
        {day.map((t) => (
          <g key={t.key} className="dl-thing" style={inkOf(t.place)} data-as={t.as} data-done={t.done || undefined}>
            {t.as === 'band' ? <path d={band(SMALL - 20, SMALL - 12, a(t.at), Math.max(a(t.to), a(t.at) + 2))} /> : t.as === 'night' ? <path d={band(SMALL - 28, SMALL - 25, a(Math.max(t.to, base - 6)), a(t.at))} /> : <circle r={2.2} cx={polar(SMALL - 26, a(t.at))[0]} cy={polar(SMALL - 26, a(t.at))[1]} />}
          </g>
        ))}
        {turn === 0 && open.map((s) => <circle key={s.id} className="dl-blank" r={2.6} cx={polar(SMALL - 26, a(s.at))[0]} cy={polar(SMALL - 26, a(s.at))[1]} />)}
        {turn === 0 && away && <path className="dl-now" d={line(SMALL - 8, SMALL, a(now))} />}
        <path className="dl-hand" d={line(SMALL - 36, SMALL + 3, a(at))} />
        <text className="dl-week" y={-12}>{date.toLocaleDateString(undefined, { weekday: 'short' })}</text>
        <text className="dl-date" y={17}>{date.getDate()}</text>
      </svg>
      <button type="button" aria-label="The day before" title="The day before (Shift and the left arrow)" onClick={() => onTurn(at - 24)}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8L10 13" /></svg></button>
      <button type="button" aria-label="The day after" title="The day after (Shift and the right arrow)" onClick={() => onTurn(at + 24)}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3L11 8L6 13" /></svg></button>
    </div>
  )
})
