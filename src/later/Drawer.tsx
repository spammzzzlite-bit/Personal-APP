import { memo, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Slip } from '../data/format'
import { hold } from '../desk/kit'
import { clamp } from '../motion'
import { Peek, SIDES, wants, Whole } from './Card'
import { edges, NAMED, narrower, opened, strip, under } from './lay'
import { useLive, type Side } from './live'
import { nameOf, isNameless, siteName, whenKept } from './say'
import { Parts, SignOf } from './Slips'
import type { LaterState } from './useLater'

/** How high the front of a drawer is, and what stays free over the last slip, for one that is lifted. */
export const FRONT = 60
const OVER = 178
const TALLEST = 620
/** So far to the side, and it is on the other side. */
const FAR = 120

interface One { slip: Slip; today: string; y: number; seen: number; z: number; inset: number; back: number; near: boolean; fresh: boolean; tight: boolean; here: boolean; gone: boolean }
/** One edge. It only knows where it stands, so of three hundred only those that move are drawn again. */
const Edge = memo(function Edge({ slip, today, y, seen, z, inset, back, near, fresh, tight, here, gone }: One) {
  const named = seen >= NAMED && !gone
  const style: CSSProperties = { transform: `translateY(${y.toFixed(2)}px)`, zIndex: z, left: inset, right: inset, height: Math.min(seen, 64) + 16, '--back': `${back}%`, ...(named ? { fontSize: Math.min(18, 13 + ((seen - NAMED) / 36) * 4.5).toFixed(1) + 'px' } : {}) } as CSSProperties
  return (
    <div id={`lt-${slip.id}`} role="option" aria-selected={here} aria-label={gone ? undefined : nameOf(slip)} aria-hidden={gone || undefined} className="lt-slip" data-named={named || undefined} data-near={near || undefined} data-new={fresh || undefined} data-gone={gone || undefined} data-done={!!slip.done || undefined} style={style}>
      {named && <div style={{ height: Math.min(seen, 58) }}><SignOf slip={slip} /><b>{nameOf(slip)}</b><Parts slip={slip} most={tight ? 6 : 12} />{(!tight || (slip.parts?.length ?? 0) < 2) && <span>{slip.done ? 'done with' : isNameless(slip) ? whenKept(slip, today) : siteName(slip)}</span>}</div>}
    </div>
  )
})

/** One side of the drawer, `w` wide and `h` high. `k` is how many pixels a unit is. */
export function Drawer({ it, side, w, h, k, small = false }: { it: LaterState; side: Side; w: number; h: number; k: number; small?: boolean }) {
  const { live, all, standing, find, today } = it
  const text = useLive(live, (s) => s.text)
  const site = useLive(live, (s) => s.site)
  const over = useLive(live, (s) => s.over)
  const at = useLive(live, (s) => s.at)
  const out = useLive(live, (s) => s.out)
  const pulled = useLive(live, (s) => s.pulled)
  const fresh = useLive(live, (s) => s.kept?.id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(() => standing(side, text), [all, side, text, standing])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rest = useMemo(() => (text.trim() ? standing(side, '').filter((s) => !list.includes(s)) : []), [all, side, text, list, standing])
  const base = h - FRONT
  const room = Math.min(base - (small ? 128 : OVER), TALLEST)
  const deep = Math.max(standing('maybe', '').length, standing('must', '').length)
  const up = useMemo(() => edges(list.length, room), [list.length, room])
  /** Both sides go back as far as the fuller one needs. */
  const inner = useMemo(() => Math.min(room, Math.max(edges(deep, room).at(-1) ?? 0, 150)) + 30, [deep, room])
  const i = at ? list.findIndex((s) => s.id === at) : -1
  const lifted = i >= 0 ? list[i] : null
  const isOut = !!lifted && out === lifted.id
  const now = useMemo(() => opened(up, i >= 0 ? i : null), [up, i])
  const n = list.length
  const el = useRef<HTMLDivElement>(null)
  /** Pulled to the side, in units. */
  const [dx, setDx] = useState(0)
  /** What the wheel or the keys chose stays until the hand really moves. */
  const stays = useRef<{ x: number; y: number } | null>(null)
  const turned = useRef(0)

  const on = (e: { clientY: number }) => { const box = el.current!.getBoundingClientRect(); return under(up, (box.bottom - e.clientY) / k) }
  const go = (i: number | null) => { if (live.state.out) return; live.set({ at: i === null ? null : list[i].id, ...(i === null ? {} : { side }) }) }
  const point = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || e.buttons) return
    const s = stays.current
    if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 5) return
    stays.current = null
    go(on(e))
  }
  /** Along the drawer it leafs, and to the side it takes the one in your hand over to the other side. */
  const press = (e: React.PointerEvent, slip: Slip | null) => {
    if (e.button) return
    const free = !slip
    const first = slip ?? (() => { const i = on(e); return i === null ? null : list[i] })()
    if (free) { if (live.state.out) live.set({ out: null, pulled: false }); live.set({ at: first?.id ?? null, side }) }
    let way: 'along' | 'aside' | null = null
    const goes = (to: number) => (side === 'maybe' ? to > FAR : to < -FAR) || (small && Math.abs(to) > 84)
    const done = () => { setDx(0); live.set({ over: null }) }
    hold(e, k, {
      cursor: 'grab',
      move: (p) => {
        way ??= Math.abs(p.dx) > Math.abs(p.dy) ? 'aside' : free ? 'along' : null
        if (way === 'along') return go(under(up, (el.current!.getBoundingClientRect().bottom / k) - p.y))
        if (way !== 'aside') return
        setDx(p.dx)
        live.set({ over: goes(p.dx) ? (side === 'maybe' ? 'must' : 'maybe') : null })
      },
      end: (p) => { const s = first && find(first.id); if (way === 'aside' && s && goes(p.dx)) it.move(s, side === 'maybe' ? 'must' : 'maybe'); done() },
      cancel: done,
    })
  }
  const click = (e: React.MouseEvent) => { const i = on(e); if (i !== null) live.set({ at: list[i].id, out: list[i].id, side, pulled: false }) }
  const wheel = (e: React.WheelEvent) => {
    if (live.state.out || !n) return
    turned.current += e.deltaMode ? e.deltaY * 30 : e.deltaY
    const by = Math.trunc(turned.current / 36)
    if (!by) return
    turned.current -= by * 36
    stays.current = { x: e.clientX, y: e.clientY }
    const from = i < 0 ? on(e) ?? (by < 0 ? 0 : n - 1) : i
    go(clamp(from - by, 0, n - 1))
  }

  const lift = lifted ? Math.min(wants(lifted), base - up[i] - 8) : 0
  const inset = lifted ? narrower(up[i]) : 0
  /** About as high as it is when it is out: near its place, but whole. */
  const tall = lifted ? 196 + (small ? 46 : 0) + (lifted.parts?.length ?? 0) * 35 + (nameOf(lifted).length > (small ? 24 : 32) ? 31 : 0) + (lifted.note ? 24 : 0) : 0
  const top = lifted ? clamp(base - up[i] - 270, 10, Math.max(10, base + FRONT - 16 - tall)) : 0
  const sideways = dx ? `translate(${dx.toFixed(1)}px, ${(-Math.abs(dx) * 0.05).toFixed(1)}px) rotate(${(dx * 0.012).toFixed(2)}deg)` : undefined
  return (
    <section className="lt-drawer" data-over={over === side || undefined} data-moving={dx ? '' : undefined} style={{ width: w, height: h }} aria-label={SIDES.find((s) => s.id === side)!.name}>
      {/* The inside: how far back it goes. */}
      <svg className="lt-inside" width={w} height={base} viewBox={`0 0 ${w} ${base}`} aria-hidden="true"><path d={`M0 ${base}L${narrower(inner).toFixed(1)} ${base - inner}H${(w - narrower(inner)).toFixed(1)}L${w} ${base}Z`} /></svg>
      <div ref={el} className="lt-stack" style={{ height: base }}>
        <div
          className="lt-hold" role="listbox" tabIndex={n ? 0 : -1} aria-label={SIDES.find((s) => s.id === side)!.name} aria-activedescendant={lifted ? `lt-${lifted.id}` : undefined}
          onPointerMove={point} onPointerLeave={(e) => { if (e.pointerType !== 'touch' && !e.buttons) go(null) }} onPointerDown={(e) => press(e, null)} onClick={click} onWheel={wheel}
        >
          {list.map((s, j) => <Edge key={s.id} slip={s} today={today} y={base - now[j] - (site && siteName(s) === site ? 7 : 0)} seen={strip(now, j)} z={n - j} inset={narrower(up[j])} back={Math.round((up[j] / room) * 60)} near={!!site && siteName(s) === site} fresh={s.id === fresh} tight={small} here={j === i} gone={!!dx && j === i && !isOut} />)}
          {rest.map((s) => <Edge key={s.id} slip={s} today={today} y={base + 6} seen={8} z={0} inset={0} back={0} near={false} fresh={false} tight={small} here={false} gone />)}
          {lifted && !isOut && !dx && (
            <div key={lifted.id} className="lt-lift" style={{ top: base - up[i] - lift, left: inset, right: inset, height: lift + Math.min(60, strip(now, i)) + 14, zIndex: n - i }}>
              <Peek it={it} slip={lifted} room={lift + strip(now, i)} />
            </div>
          )}
        </div>
        {/* In your hand it is out of the drawer. */}
        {lifted && !isOut && !!dx && <div className="lt-lift lt-carried" style={{ top: base - up[i] - lift, left: inset, right: inset, height: lift + 46, transform: sideways }}><Peek it={it} slip={lifted} room={lift + 20} /></div>}
        {!n && <p className="lt-nothing">{text.trim() ? 'Nothing on this side fits.' : side === 'must' ? 'What you have to learn stands here. Pull something over, or press M on it.' : 'What you might learn stands here.'}</p>}
        {isOut && (
          <div className="lt-card" role="group" aria-label={nameOf(lifted)} data-pulled={pulled || undefined} key={lifted.id} style={{ top, maxHeight: base + FRONT - top - 8, transform: sideways }} onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('button, a, textarea, ol')) press(e, lifted) }}>
            <Whole key={`${nameOf(lifted)}/${lifted.note}`} it={it} slip={lifted} small={small} />
          </div>
        )}
      </div>
      <div className="lt-front" style={{ height: FRONT }}><b>{SIDES.find((s) => s.id === side)!.name}</b></div>
    </section>
  )
}
