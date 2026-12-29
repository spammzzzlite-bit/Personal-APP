import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from 'react'
import { animate, motionValue, type MotionValue } from 'motion/react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import type { Snapshot } from '../data/derive'
import type { Page } from '../Header'
import type { Place } from '../health/sides'
import type { Stage } from '../layout'
import type { AreaId } from '../modules'
import { clamp, progress, smooth, useFrame } from '../motion'
import { AddLine } from '../todos/AddLine'
import { leads, useFacts, type Facts } from './facts'
import { glassOf, pictures } from './pictures'
import { beside, fieldIds, fit, layout, LEAD, lengthOf, pullOf, roomFor, settle, swell, type Box, type Boxes, type FieldId, type Weights } from './plan'
import { tools, type Hand } from './Tools'
import './front.css'

/** What the keys do here that belong to the page: an arrow walks on to the next field. */
export interface FrontKeys { walk: (key: string) => void; skip: () => boolean }
interface Props {
  world: World
  data: Snapshot
  stage: Stage
  page: Page
  place: Place
  open: Record<AreaId, MotionValue<number>>
  reduced: boolean
  go: (page: Page, place?: Place) => void
  onLog: Hand['onLog']
  /** What was just done from here, until its words make room again. */
  logged: { field: FieldId; said: string | null; undoable: number; undo: () => void } | null
  keys: Ref<FrontKeys>
}
type Shows = Record<FieldId, { line: number; tools: number }>
const showing = (boxes: Boxes) => Object.fromEntries(fieldIds.map((id) => { const r = roomFor(id, boxes[id]); return [id, { line: r.line ? 1 : 0, tools: r.tools ? 1 : 0 }] })) as Shows
/** The spring every field is on. A little soft, so that it gives when you come and swings in. */
const [STIFF, DAMP] = [190, 22]
const PAD = 22
const fieldAt = (page: Page, place: Place): FieldId | null => (page === 'home' ? null : page === 'health' ? place : page)

/**
 * The whole app from above. The window is one surface of nine fields, each a part of the app with its own live drawing. A field
 * swells under your hand and the others give way; clicked, it fills the window and is the page.
 */
export function Front({ world, data, stage, page, place, open, reduced, go, onLog, logged, keys }: Props) {
  const it = useFacts(world, data)
  const here = page === 'home'
  const rest = useMemo(() => layout(stage.w, stage.h, it.weights), [stage, it.weights])
  /** The hand, or the field the keyboard is on. */
  const at = useRef<{ x: number; y: number } | null>(null)
  const byKey = useRef(false)
  const [near, setNear] = useState<FieldId | null>(null)
  const size = useRef<{ x: Weights; v: Weights } | null>(null)
  size.current ??= { x: { ...it.weights }, v: Object.fromEntries(fieldIds.map((id) => [id, 0])) as Weights }
  /** The page you are in, or last were in. */
  const last = useRef<FieldId>(fieldAt(page, place) ?? 'calendar')
  const inside = fieldAt(page, place)
  if (inside) last.current = inside
  /** Opening the app: the first field fills the window, and the others push in. */
  const [arrive] = useState(() => motionValue(here && !reduced ? 1 : 0))
  useEffect(() => {
    if (!arrive.get()) return
    const run = animate(arrive, 0, { duration: 0.85, ease: [0.3, 0.05, 0.15, 1] })
    const skip = () => { run.stop(); arrive.jump(0) }
    window.addEventListener('pointerdown', skip)
    window.addEventListener('keydown', skip)
    return () => { run.stop(); window.removeEventListener('pointerdown', skip); window.removeEventListener('keydown', skip) }
  }, [arrive])
  const fullNow = useCallback(() => {
    const a = arrive.get()
    return a > 0 ? { id: 'calendar' as FieldId, by: a } : { id: last.current, by: clamp(open[leads[last.current].area].get()) }
  }, [arrive, open])
  /** How much of its line and of what you can do there each field shows. It goes by where the field is going, so it never stops halfway. */
  const shows = useRef<Shows | null>(null)
  shows.current ??= showing(rest)
  const [frame, setFrame] = useState<{ boxes: Boxes; id: FieldId; by: number; shows: Shows }>(() => { const f = fullNow(); return { ...f, boxes: layout(stage.w, stage.h, it.weights, f), shows: shows.current! } })

  /** While you write in a field it stays as large as it is, wherever the hand goes. */
  const typing = world.todos.text !== null
  const held = useCallback((): FieldId | null => {
    if (typing) return 'calendar'
    const el = document.activeElement
    return el?.tagName === 'INPUT' ? (el.closest<HTMLElement>('.front .field')?.dataset.field as FieldId | undefined) ?? null : null
  }, [typing])
  const middle = useCallback((id: FieldId) => ({ x: rest[id].x + rest[id].w / 2, y: rest[id].y + rest[id].h / 2 }), [rest])

  const latest = useRef(frame)
  latest.current = frame
  useEffect(() => {
    if (!here) { at.current = null; setNear(null); return }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      if ((e.target as Element).closest?.('.bubble, .any, .backups, [role="dialog"]')) return
      byKey.current = false
      const p = settle(latest.current.boxes, rest, e.clientX / stage.k, e.clientY / stage.k)
      at.current = p
      setNear(p.id)
    }
    const out = (e: PointerEvent) => { if (!e.relatedTarget) { at.current = null; setNear(null) } }
    window.addEventListener('pointermove', move)
    document.addEventListener('pointerout', out)
    return () => { window.removeEventListener('pointermove', move); document.removeEventListener('pointerout', out) }
  }, [here, rest, stage.k])

  const drawn = useRef('')
  const step = useCallback((dt: number) => {
    const full = fullNow()
    const lock = held()
    const want = swell(it.weights, pullOf(rest, here ? (lock ? middle(lock) : at.current) : null))
    const { x, v } = size.current!
    const aim = showing(layout(stage.w, stage.h, want))
    const s = shows.current!
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 13)
    for (const id of fieldIds) for (const k of ['line', 'tools'] as const) s[id][k] = Math.abs(aim[id][k] - s[id][k]) < 0.01 ? aim[id][k] : s[id][k] + (aim[id][k] - s[id][k]) * ease
    for (const id of fieldIds) {
      if (reduced) { x[id] = want[id]; v[id] = 0; continue }
      const n = Math.max(1, Math.ceil(dt / 0.008))
      for (let i = 0; i < n; i++) {
        v[id] += ((want[id] - x[id]) * STIFF - v[id] * DAMP) * (dt / n)
        x[id] = Math.max(0.05, x[id] + v[id] * (dt / n))
      }
      if (Math.abs(want[id] - x[id]) < 0.002 && Math.abs(v[id]) < 0.01) x[id] = want[id]
    }
    const key = `${full.id} ${full.by.toFixed(4)} ${stage.w} ${stage.h} ${fieldIds.map((id) => x[id].toFixed(3) + s[id].line.toFixed(2) + s[id].tools.toFixed(2)).join()}`
    if (key === drawn.current) return
    drawn.current = key
    setFrame({ ...full, boxes: layout(stage.w, stage.h, x, full), shows: Object.fromEntries(fieldIds.map((id) => [id, { ...s[id] }])) as Shows })
  }, [fullNow, held, it.weights, rest, here, middle, reduced, stage])
  useFrame(step)
  // A new size of the window is there at once.
  useLayoutEffect(() => step(0.016), [stage, step])

  const walkTo = useCallback((id: FieldId) => document.querySelector<HTMLElement>(`.front [data-field="${id}"] > .face`)?.focus({ preventScroll: true }), [])
  useImperativeHandle(keys, () => ({
    walk: (key) => {
      const now = (document.activeElement?.closest<HTMLElement>('.front .field')?.dataset.field as FieldId | undefined) ?? near
      walkTo(now ? beside(rest, now, key) : 'calendar')
    },
    skip: () => { if (!arrive.get()) return false; arrive.jump(0); return true },
  }), [near, rest, walkTo, arrive])

  const { boxes, id: grown, by } = frame
  if (!here && by > 0.998) return null
  const lit = here ? (held() ?? near) : null
  return (
    <div className="front" inert={!here} data-moving={by > 0.01 || undefined}>
      {fieldIds.map((id) => (
        <Field
          key={id} id={id} box={boxes[id]} room={frame.shows[id]} it={it} world={world} data={data} by={id === grown ? by : 0} away={id === grown ? 0 : by} near={lit === id}
          door={leads[id].place && leads[id].place !== place ? undefined : leads[id].area} logged={logged?.field === id ? logged : null} onLog={onLog}
          onGo={() => go(leads[id].area, leads[id].place)}
          onKey={() => { byKey.current = true; at.current = middle(id); setNear(id) }} onLeave={() => { if (byKey.current) { byKey.current = false; at.current = null; setNear(null) } }}
        />
      ))}
    </div>
  )
}

interface FieldProps {
  id: FieldId
  box: Box
  room: { line: number; tools: number }
  it: Facts
  world: World
  data: Snapshot
  /** How far it has grown to fill the window. */
  by: number
  /** How far another one has. */
  away: number
  near: boolean
  door: AreaId | undefined
  logged: Props['logged']
  onLog: Hand['onLog']
  onGo: () => void
  onKey: () => void
  onLeave: () => void
}
/** Where the words stand, how much of the height the big ones may take, and how large they get. */
const SET: Record<FieldId, { foot?: true; big: number; most: number; rows: number; side?: number; tools: number }> = {
  calendar: { big: 0.4, most: 118, rows: 3, tools: 0 }, gym: { foot: true, big: 0.17, most: 104, rows: 1, tools: 1 }, food: { foot: true, big: 0.24, most: 120, rows: 1, tools: 1 },
  daily: { foot: true, big: 0.27, most: 130, rows: 1, tools: 2 }, wall: { foot: true, big: 1, most: 128, rows: 5, tools: 0 }, college: { big: 0.32, most: 150, rows: 1, tools: 2 },
  money: { big: 0.3, most: 150, rows: 1, tools: 1 }, outreach: { big: 0.3, most: 190, rows: 1, tools: 3 }, patterns: { big: 0.36, most: 110, rows: 2, side: 0.42, tools: 3 },
}
const [NAME, LINE, ROW] = [26, 21, 42]

function Field({ id, box, room, it, world, data, by, away, near, door, logged, onLog, onGo, onKey, onLeave }: FieldProps) {
  const x = Math.round(box.x)
  const y = Math.round(box.y)
  const w = Math.max(0, Math.round(box.x + box.w) - x)
  const h = Math.max(0, Math.round(box.y + box.h) - y)
  const set = SET[id]
  const { big, line } = it.said[id]
  const beside = set.side ? progress(w, 340, 362) : 0
  const wide = Math.max(60, (beside ? w - beside * (w - Math.min(w * set.side!, 250)) : w) - PAD * 2 + (beside ? 10 : 0))
  const wall = id === 'wall'
  /** The small line stays clear of the glass in Daily. */
  const across = id === 'daily' ? wide - glassOf(w) + 8 : wide
  const writing = id === 'calendar' && world.todos.text !== null && !world.todos.picked && !it.day.tasks.some((t) => t.id === world.todos.picked?.id)
  // An empty field has only its name, so it doesn't stand there twice.
  const named = big !== leads[id].name
  const top = PAD - 4 + (id === 'college' && !named ? NAME + 4 : 0)
  const letters = fit(big, wide, wall ? h - NAME - PAD * 2 - (room.tools ? ROW : 0) : Math.max(36, h * set.big), set.most, set.rows)
  const text = logged?.said ?? line
  const lines = text ? Math.min(id === 'calendar' || id === 'daily' ? 3 : 2, Math.ceil((lengthOf(text) * 16.8) / across)) : 0
  const bigTall = letters.lines.length * letters.size * LEAD
  const lineTall = room.line * lines * LINE + (lines ? 10 * room.line : 0)
  const spare = h - top - NAME - bigTall - lineTall
  // The Calendar has its list, as far as there is room above the hours.
  const rows = id === 'calendar' ? Math.max(0, Math.floor((spare - clamp(h * 0.13, 28, 92) - 78) / ROW)) : set.tools
  const shownTools = it.empty && !['calendar', 'money', 'daily'].includes(id) ? 0 : id === 'calendar' ? room.tools * (rows > 0 ? 1 : 0) : room.tools
  const many = id === 'outreach' ? Math.min(rows, world.outreach.due.length) : id === 'college' ? Math.min(rows, Math.max(0, world.college.coming.length - 1)) : id === 'patterns' ? Math.min(rows, world.patterns.offers.length) : id === 'food' ? Math.min(1, it.usual.length) : wall ? 1 : rows
  const toolTall = shownTools * (many * ROW + (many ? 10 : 0))
  const words = top + (named ? NAME : 0) + bigTall + lineTall + toolTall + PAD
  // Grown to a page, or pushed out by one, a field has no words.
  const gone = (1 - smooth(progress(by, 0.04, 0.34))) * (1 - progress(away, 0.2, 0.55)) * progress(h, 64, 112) * progress(w, 96, 150)
  const Pic = pictures[id]
  const Tool = tools[id]
  const style = { left: x, top: y, width: w + 1, height: h + 1 }
  if (w < 2 || h < 2) return null
  return (
    <section className={`field f-${id}`} data-field={id} data-near={near || undefined} data-foot={set.foot} style={style} aria-label={leads[id].name} onFocus={(e) => { if (e.target.matches('.face')) onKey() }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) onLeave() }}>
      <svg className="pic" width={w + 1} height={h + 1} aria-hidden="true"><Pic world={world} it={it} w={w} h={h} words={words} /></svg>
      <button type="button" className="face" data-door={door} aria-label={`${leads[id].name}. ${big}${line ? `, ${line}` : ''}`} onClick={onGo} />
      <div className="words" style={{ opacity: gone, ...(set.foot && !wall ? { top: h - words } : { top: 0 }), height: wall ? h : words, width: wide + PAD * 2 } as CSSProperties}>
        {named && <span className="name" style={{ top }}>{leads[id].name}</span>}
        {writing ? <div className="adding" style={{ top: top + NAME + 4 }}><AddLine todos={world.todos} onAdd={() => onLog('todos')} /></div> : (
          <>
            <b className="big" style={{ top: wall ? h - PAD - bigTall - toolTall : top + (named ? NAME : 0), fontSize: `${letters.size.toFixed(2)}px`, lineHeight: `${(letters.size * LEAD).toFixed(2)}px` }}>{letters.lines.map((l, i) => <span key={i}>{l}</span>)}</b>
            {lines > 0 && (
              <p className="line" style={{ top: top + (named ? NAME : 0) + bigTall + 10, opacity: room.line, width: across }}>
                {text}{logged?.said && logged.undoable > 0 && <button type="button" className="undo" {...still} onClick={logged.undo}>Undo</button>}
              </p>
            )}
            {shownTools > 0.02 && many > 0 && (
              <div className="tools" inert={shownTools < 0.6} style={{ opacity: smooth(shownTools), ...(wall ? { bottom: PAD - 8 } : { top: top + (named ? NAME : 0) + bigTall + lineTall + 12 }) }}><Tool world={world} it={it} data={data} rows={rows} onLog={onLog} /></div>
            )}
          </>
        )}
      </div>
      {by > 0.3 && <i className="veil" style={{ opacity: smooth(progress(by, 0.36, 0.74)) }} />}
    </section>
  )
}
