import { useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import type { Dose, Supplement } from '../data/format'
import { reducedMotion } from '../motion'
import { amountText } from '../supplements/kinds'
import { layersOf } from './pills'
import { glass } from './pull'
import type { Habits } from './useHabits'

export const Pill = ({ drawing, tint }: { drawing: string; tint: string }) => (
  <svg width="38" height="30" viewBox="-19 -15 38 30" aria-hidden="true" style={{ '--tint': `var(--food-${tint}, var(--food-gold))` } as React.CSSProperties}>
    {layersOf(drawing).map((l, i) => <path key={i} className={`pill-${l.ink}`} d={l.d} opacity={l.alpha} {...(l.line ? { fill: 'none', strokeWidth: l.line } : {})} data-stroke={l.line ? '' : undefined} />)}
  </svg>
)

/** What you take, as pills beside the glass. Click one, or pull it over and let go: it falls in and floats there. */
export function PillList({ habits }: { habits: Habits }) {
  const { list, dosesBy, day, on, editing } = habits
  const live = day === on
  const taken = dosesBy.get(day)
  const el = useRef<HTMLElement>(null)
  const [flying, setFlying] = useState<{ id: string; x: number; y: number } | null>(null)
  /** What is off your list now, but was taken that day. */
  const gone = [...(taken?.entries() ?? [])].filter(([id]) => !list.some((s) => s.id === id)).map(([, d]) => d[0])
  const rows = list.length + gone.length
  const count = taken?.size ?? 0
  const left = habits.untaken(on).length

  const stageOf = () => { const s = document.querySelector<HTMLElement>('.stage')!; const r = s.getBoundingClientRect(); return { r, k: r.width / s.offsetWidth } }
  const fly = (id: string, from?: Element | null) => {
    const { r, k } = stageOf()
    const b = (from ?? el.current?.querySelector(`[data-pill="${id}"] .seat`))?.getBoundingClientRect()
    if (b) glass.throwIn?.(id, (b.left + b.width / 2 - r.left) / k, (b.top + b.height / 2 - r.top) / k)
  }
  const toggle = (id: string, seat?: Element | null) => {
    if (!live) return
    const had = taken?.has(id)
    if (!had) fly(id, seat)
    habits.mark([{ id, date: on }], !had)
  }
  const grab = (e: React.PointerEvent, id: string) => {
    if (e.button || !live) return
    e.preventDefault()
    const had = taken?.has(id)
    const { r, k } = stageOf()
    const seat = e.currentTarget.querySelector('.seat')
    const from = { x: e.clientX, y: e.clientY }
    let moved = false
    const trail: { x: number; y: number; t: number }[] = []
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 6) return
      moved = true
      if (had) return
      const at = { x: (ev.clientX - r.left) / k, y: (ev.clientY - r.top) / k }
      trail.push({ ...at, t: ev.timeStamp })
      if (trail.length > 6) trail.shift()
      setFlying({ id, ...at })
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      setFlying(null)
      if (!moved) return toggle(id, seat)
      if (had) return
      const [a, b] = [trail[0], trail.at(-1)!]
      const t = Math.max(16, ev.timeStamp - a.t) / 1000
      const [vx, vy] = [(b.x - a.x) / t, (b.y - a.y) / t]
      const over = glass.over?.(b.x, b.y)
      // Let go over the glass it drops. Thrown towards it, it finds its way. Anywhere else it goes back.
      if (!over && !(vx > 260)) return
      glass.throwIn?.(id, b.x, over ? Math.min(b.y, b.y) : b.y, ...(over ? ([Math.max(-120, Math.min(120, vx * 0.2)), Math.min(300, Math.max(0, vy))] as const) : []))
      habits.mark([{ id, date: on }], true)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const all = () => {
    if (!reducedMotion()) for (const s of habits.untaken(on)) fly(s.id)
    habits.tookAll()
  }
  const row = (id: string, s: Supplement | Dose, own: Supplement | null) => {
    const had = taken?.has(id) ?? false
    return (
      <li key={id} data-pill={id} data-taken={had || undefined} data-held={flying?.id === id || undefined}>
        <button
          type="button" className="pill-take" aria-pressed={had} disabled={!live} aria-label={`${s.name}${amountText(s) ? `, ${amountText(s)}` : ''}${had ? ', taken' : ''}`}
          onPointerDown={(e) => grab(e, id)} onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) toggle(id, e.currentTarget.querySelector('.seat')) }}
        >
          <span className="seat"><Pill drawing={s.drawing} tint={s.tint} /></span>
          <b>{s.name}</b>
          <span>{had ? <>{amountText(had ? taken!.get(id)![0] : s)}<Tick /></> : amountText(s)}</span>
        </button>
        {own && <button type="button" className="pill-edit" aria-label={`Change ${s.name}`} title="Change it" {...still} onClick={() => habits.edit(own)}><Pencil /></button>}
      </li>
    )
  }
  const held = flying && list.find((s) => s.id === flying.id)
  return (
    <section ref={el} className="pill-list" aria-label="Supplements">
      <div className="pill-head">
        <h2>Supplements{list.length > 0 && <span>{count ? `${count} of ${Math.max(count, habits.listed(day))}` : `${habits.listed(day)} on your list`}</span>}</h2>
        {live && left > 0 && list.length > 0 && <button type="button" className="pour" data-took-all {...still} onClick={all}>Took all</button>}
        {list.length > 0 && <button type="button" className="pour add" aria-label="Add to your list" title="Add to your list" {...still} onClick={() => habits.edit(null)}>+</button>}
      </div>
      {editing ? <Editor habits={habits} /> : rows > 0 ? (
        <ul style={{ '--tall': `${Math.min(48, (rows > 6 ? 250 : 204) / rows)}px` } as React.CSSProperties}>{list.map((s) => row(s.id, s, s))}{gone.map((d) => row(d.supplement, d, null))}</ul>
      ) : <p className="line-note">What do you take? <button type="button" className="quiet" {...still} onClick={() => habits.edit(null)}>Make your list</button></p>}
      {held && <span className="pill-flying" style={{ left: flying.x - 48, top: flying.y - 82 }}><Pill drawing={held.drawing} tint={held.tint} /></span>}
    </section>
  )
}
const Tick = () => <svg className="pill-tick" width="14" height="12" viewBox="0 0 14 12" aria-hidden="true"><path d="M1.5 6.5L5 10L12.500 1.500" /></svg>
const Pencil = () => <svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true"><path d="M2 13L2.700 9.800L10.500 2L13 4.500L5.200 12.300Z" /></svg>

export function Editor({ habits }: { habits: Habits }) {
  const { editing } = habits
  if (!editing) return null
  const { of } = editing
  return (
    <div className="row-editor" role="group" aria-label={of ? `Change ${of.name}` : 'Add to your list'}>
      <input className="room-field wide" data-supplement value={editing.name} maxLength={80} autoComplete="off" spellCheck={false} placeholder={of ? 'Name' : 'Creatine 3 g'} aria-label={of ? 'Name' : 'What you take, and how much'} onChange={(e) => habits.adjust({ name: e.target.value })} />
      {of && <>
        <input className="room-field" value={editing.amount} inputMode="decimal" autoComplete="off" placeholder="3" aria-label="How much" onChange={(e) => habits.adjust({ amount: e.target.value })} />
        <input className="room-field" value={editing.unit} maxLength={20} autoComplete="off" placeholder="g" aria-label="Unit" onChange={(e) => habits.adjust({ unit: e.target.value })} />
      </>}
      <div className="acts">
        <button type="button" className="solid" {...still} onClick={habits.keep}>{of ? 'Save' : 'Add'}</button>
        {of && <button type="button" className="act" {...still} onClick={() => habits.drop(of)}>Take off the list</button>}
        <button type="button" className="act" {...still} onClick={() => habits.setEditing(null)}>Cancel</button>
      </div>
    </div>
  )
}
