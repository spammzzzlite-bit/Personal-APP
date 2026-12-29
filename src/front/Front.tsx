import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type Ref } from 'react'
import { animate, motionValue, type MotionValue } from 'motion/react'
import type { World } from '../anything/world'
import { clock, dayDate, type Snapshot } from '../data/derive'
import type { Page } from '../Header'
import type { Place } from '../health/sides'
import type { Stage } from '../layout'
import type { AreaId } from '../modules'
import { clamp, progress, useFrame } from '../motion'
import type { Asking } from './Ask'
import { listed, type Blank } from './evening'
import { homeOf, leads, useFacts, type Facts, type Said } from './facts'
import { Field, type FieldProps, type Now } from './Field'
import type { Held } from './pictures'
import { ASKING, beside, fieldIds, layout, pullOf, settle, swell, type Boxes, type FieldId, type Full, type Weights } from './plan'
import { roomAim, type Room } from './setting'
import { rowsFor, type Hand } from './Tools'
import './front.css'

/** What the keys do here that belong to the page: an arrow walks on to the next field, and in the evening Enter goes from question to question. */
export interface FrontKeys { walk: (key: string) => void; skip: () => boolean; key: (e: KeyboardEvent) => boolean }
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
  onAsk: () => void
  backups: boolean
  onBackups: () => void
  /** Daily shows its weeks. */
  laid: boolean
  keys: Ref<FrontKeys>
}
const fieldAt = (page: Page, place: Place): FieldId | null => (page === 'home' ? null : page === 'health' ? place : page)

/** Home: the whole app from above. The window is one surface of nine fields, each a part of the app with its own live drawing. */
export function Front(props: Props) {
  const it = useFacts(props.world, props.data)
  return <Mosaic {...props} it={it} />
}

/* ---------- What moves ---------- */

/** The spring every field is on. A little soft, so that it gives when you come and swings in. */
const [STIFF, DAMP] = [190, 22]
/** The one a field comes forward on. It doesn't swing. */
const [FORTH, CALM] = [150, 25]
const zero = () => Object.fromEntries(fieldIds.map((id) => [id, 0])) as Weights
const same = (a: Now, b: Now) =>
  a.box.x === b.box.x && a.box.y === b.box.y && a.box.w === b.box.w && a.box.h === b.box.h && a.by === b.by && a.over === b.over && a.still === b.still && a.away === b.away && a.asks === b.asks && a.aside === b.aside && a.room.line === b.room.line && a.room.tools === b.room.tools && a.room.tier === b.room.tier && a.room.rows === b.room.rows

/** Where every field is right now. Each field listens only for itself, so in every frame only those are drawn again that changed. */
class Places {
  now = {} as Record<FieldId | 'corner', Now>
  private heard = new Map<string, Set<() => void>>()
  put(id: FieldId | 'corner', next: Now) {
    if (this.now[id] && same(this.now[id], next)) return
    this.now[id] = next
    this.heard.get(id)?.forEach((f) => f())
  }
  listen = (id: string) => (f: () => void) => {
    const all = this.heard.get(id) ?? new Set()
    this.heard.set(id, all.add(f))
    return () => void all.delete(f)
  }
}
const useNow = (places: Places, id: FieldId | 'corner') => useSyncExternalStore(useMemo(() => places.listen(id), [places, id]), () => places.now[id])
const At = ({ places, ...of }: { places: Places } & Omit<FieldProps, 'now'>) => <Field {...of} now={useNow(places, of.id)} />

/** How the day stood when you last came here or wrote something down. Nothing moves by itself while you look at it. */
function useStanding(it: Facts, here: boolean) {
  const [standing, set] = useState({ weights: it.weights, loud: it.loud })
  const latest = useRef(it)
  latest.current = it
  const take = useCallback(() => set((was) => (was.weights === latest.current.weights && was.loud === latest.current.loud ? was : { weights: latest.current.weights, loud: latest.current.loud })), [])
  useLayoutEffect(take, [it.turn, here, take])
  useEffect(() => {
    let seen = Date.now()
    // Back at the laptop, or in this window again.
    const back = () => { if (document.visibilityState === 'visible') take() }
    const move = () => { if (Date.now() - seen > 90_000) take(); seen = Date.now() }
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', back)
    window.addEventListener('pointermove', move)
    return () => { window.removeEventListener('focus', back); document.removeEventListener('visibilitychange', back); window.removeEventListener('pointermove', move) }
  }, [take])
  return standing
}

type Ask = Blank['id']
function Mosaic({ world, data, it, stage, page, place, open, reduced, go, onLog, logged, onAsk, backups, onBackups, laid, keys }: Props & { it: Facts }) {
  const here = page === 'home'
  const { weights, loud } = useStanding(it, here)
  const rest = useMemo(() => layout(stage.w, stage.h, weights), [stage, weights])
  /** The hand, or the field the keyboard is on. */
  const at = useRef<{ x: number; y: number } | null>(null)
  const byKey = useRef(false)
  const [near, setNear] = useState<FieldId | null>(null)
  const [held, setHeld] = useState<Held | null>(null)
  /** The page you are in, or last were in. */
  const last = useRef<FieldId>(fieldAt(page, place) ?? 'calendar')
  const inside = fieldAt(page, place)
  if (inside) last.current = inside

  /* Writing the day down */
  const [walk, setWalk] = useState<{ list: Ask[]; at: number } | null>(null)
  const [says, setSays] = useState<Said | null>(null)
  const asked = walk ? walk.list[walk.at] : null
  const enter = useRef<(() => void) | null>(null)
  const unwritten = useRef(it.blanks)
  unwritten.current = it.blanks
  const isOpen = (what: Ask) => unwritten.current.some((b) => b.id === what)
  const stop = useCallback(() => {
    setWalk(null)
    const left = [...new Set(unwritten.current.map((b) => b.words))]
    setSays(left.length ? { big: 'That’s it for now', line: `Still pale: ${listed(left, 9)}.` } : { big: 'That’s the day', line: 'All of it is written down.' })
  }, [])
  const next = useCallback((by: 1 | -1 = 1) => setWalk((was) => {
    if (!was) return was
    // What is written down by now is passed over, on the way back as well.
    for (let i = was.at + by; i >= 0 && i < was.list.length; i += by) if (by < 0 || isOpen(was.list[i])) return { ...was, at: i }
    if (by > 0) queueMicrotask(stop)
    return was
  }), [stop])
  const begin = useCallback(() => {
    const list = [...new Set(unwritten.current.map((b) => b.id))]
    if (!list.length) return
    at.current = null
    setNear(null)
    setSays(null)
    setWalk({ list, at: 0 })
  }, [])
  useEffect(() => { if (!here) { setWalk(null); setSays(null) } }, [here])
  useEffect(() => { if (!says) return; const timer = setTimeout(() => setSays(null), 7000); return () => clearTimeout(timer) }, [says])
  // Taken back with Ctrl+Z: the question it answered comes again.
  const were = useRef(it.blanks)
  useEffect(() => {
    const came = it.blanks.find((b) => !were.current.some((w) => w.id === b.id))
    were.current = it.blanks
    if (came) setWalk((w) => (w && w.list.includes(came.id) ? { ...w, at: w.list.indexOf(came.id) } : w))
  }, [it.blanks])
  const asking = useMemo<Asking | null>(() => asked && { what: asked, enter, onDone: () => next(), onSkip: () => next(), onStop: stop, onLog }, [asked, next, stop, onLog])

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

  /** While you write in a field it stays as large as it is, wherever the hand goes. */
  const typing = world.todos.text !== null
  const locked = useCallback((): FieldId | null => {
    if (typing) return 'calendar'
    if (held) return held.what === 'water' ? 'daily' : 'calendar'
    const el = document.activeElement
    return el?.tagName === 'INPUT' ? (el.closest<HTMLElement>('.front .field')?.dataset.field as FieldId | undefined) ?? null : null
  }, [typing, held])
  const middle = useCallback((id: FieldId) => ({ x: rest[id].x + rest[id].w / 2, y: rest[id].y + rest[id].h / 2 }), [rest])

  const [places] = useState(() => new Places())
  const spring = useRef({ x: { ...weights }, v: zero(), room: null as Record<FieldId, Room> | null, forth: zero(), fv: zero(), boxes: rest as Boxes, by: 0, still: false })
  const saidIn = useCallback((id: FieldId) => (says && id === 'calendar' ? says : it.said[id]), [says, it.said])
  const step = useCallback((dt: number, now = false) => {
    const s = spring.current
    const jump = reduced || !s.room
    const n = Math.max(1, Math.ceil(dt / 0.008))
    const lock = here && !asked ? locked() : null
    const want = swell(weights, pullOf(rest, here && !asked ? (lock ? middle(lock) : at.current) : null))
    const toward = asked ? homeOf[asked] : null
    let moving = false
    for (const id of fieldIds) {
      const goal = id === toward ? 1 : 0
      if (jump) { s.x[id] = want[id]; s.v[id] = 0; s.forth[id] = goal; s.fv[id] = 0; continue }
      for (let i = 0; i < n; i++) {
        s.v[id] += ((want[id] - s.x[id]) * STIFF - s.v[id] * DAMP) * (dt / n)
        s.x[id] = Math.max(0.05, s.x[id] + s.v[id] * (dt / n))
        s.fv[id] += ((goal - s.forth[id]) * FORTH - s.fv[id] * CALM) * (dt / n)
        s.forth[id] = clamp(s.forth[id] + s.fv[id] * (dt / n))
      }
      if (Math.abs(want[id] - s.x[id]) < 0.002 && Math.abs(s.v[id]) < 0.01) s.x[id] = want[id]
      else moving = true
      if (Math.abs(goal - s.forth[id]) < 0.002 && Math.abs(s.fv[id]) < 0.02) s.forth[id] = goal
      else moving = true
    }
    const a = arrive.get()
    const grown = a > 0 ? 'calendar' : last.current
    // The others are out of the window before the words of the page come.
    const far = clamp(open[leads[grown].area].get())
    const by = a > 0 ? a : 1 - (1 - progress(far, 0, 0.74)) ** 1.4
    const over = a > 0 ? 0 : progress(far, 0.9, 0.99)
    // Nothing has changed since the last frame, so there is nothing to work out.
    if (!moving && !now && s.still && s.by === by + over) return
    s.by = by + over

    const fulls: Full[] = [...(by > 0 ? [{ id: grown, by }] : []), ...fieldIds.flatMap((id) => (s.forth[id] > 0 ? [{ id, by: s.forth[id] * (1 - by), most: ASKING }] : []))]
    const boxes = (s.boxes = layout(stage.w, stage.h, s.x, fulls))
    // What a field shows goes by where it is going, so it never stops halfway.
    const goal = layout(stage.w, stage.h, want)
    const ease = jump ? 1 : 1 - Math.exp(-dt * 12)
    s.room ??= {} as Record<FieldId, Room>
    let eased = true
    for (const id of fieldIds) {
      const aim = roomAim(id, goal[id], saidIn(id), here && !asked && want[id] > weights[id] * 1.02, loud === id, (spare) => rowsFor(id, { world, it, data }, spare))
      const was = s.room[id] ?? aim
      const to = (k: keyof Room) => { const d = aim[k] - was[k]; if (Math.abs(d) < 0.01) return aim[k]; eased = false; return was[k] + d * ease }
      s.room[id] = { line: to('line'), tools: to('tools'), tier: to('tier'), rows: aim.rows ? to('rows') : was.tools > 0.05 && !jump ? was.rows : 0 }
    }
    s.still = !moving && eased
    const forth = fieldIds.reduce((sum, id) => sum + s.forth[id], 0)
    for (const id of [...fieldIds, 'corner'] as const) {
      const b = boxes[id]
      const [x, y] = [Math.round(b.x), Math.round(b.y)]
      const asks = id === 'corner' ? 0 : s.forth[id]
      places.put(id, { box: { x, y, w: Math.max(0, Math.round(b.x + b.w) - x), h: Math.max(0, Math.round(b.y + b.h) - y) }, room: id === 'corner' ? NONE : s.room[id], by: id === grown ? by : 0, over: id === grown ? over : 0, still: s.still && (by === 0 || by === 1), away: id === grown ? 0 : by, asks, aside: Math.min(1, Math.max(0, forth - asks)) })
    }
  }, [reduced, here, asked, locked, weights, rest, middle, arrive, open, stage, saidIn, loud, world, it, data, places])
  if (!places.now.calendar) step(0, true)
  useFrame(step)
  // A new size of the window, or something written down, is there at once.
  useLayoutEffect(() => step(0.016, true), [step])

  useEffect(() => {
    if (!here || asked) { at.current = null; setNear(null); return }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      if ((e.target as Element).closest?.('.bubble, .any, .backups, [role="dialog"]')) return
      byKey.current = false
      const [x, y] = [e.clientX / stage.k, e.clientY / stage.k]
      const { corner } = spring.current.boxes
      // The clock is no field: over it nothing swells.
      if (x > corner.x && y < corner.y + corner.h) { at.current = null; return setNear(null) }
      const p = settle(spring.current.boxes, rest, x, y)
      at.current = p
      spring.current.still = false
      setNear(p.id)
    }
    const out = (e: PointerEvent) => { if (!e.relatedTarget) { at.current = null; spring.current.still = false; setNear(null) } }
    window.addEventListener('pointermove', move)
    document.addEventListener('pointerout', out)
    return () => { window.removeEventListener('pointermove', move); document.removeEventListener('pointerout', out) }
  }, [here, asked, rest, stage.k])

  const onNear = useCallback((id: FieldId | null) => {
    if (id) { byKey.current = true; at.current = middle(id) } else if (byKey.current) { byKey.current = false; at.current = null } else return
    spring.current.still = false
    setNear(id)
  }, [middle])
  const onOpen = useCallback((id: FieldId) => go(leads[id].area, leads[id].place), [go])
  const writes = it.blanks.length > 0 && !says
  const walking = useRef(walk)
  walking.current = walk
  const onGo = useCallback((id: FieldId) => {
    const w = walking.current
    if (!w) return id === 'calendar' && writes ? begin() : onOpen(id)
    // While you write, a click on a field at the edge brings its question, if there is one left.
    const i = w.list.findIndex((what) => homeOf[what] === id && isOpen(what))
    if (i < 0) stop()
    else setWalk({ ...w, at: i })
  }, [writes, begin, onOpen, stop])
  const walkTo = useCallback((id: FieldId) => document.querySelector<HTMLElement>(`.front [data-field="${id}"] > .f-face`)?.focus({ preventScroll: true }), [])
  useImperativeHandle(keys, () => ({
    walk: (key) => {
      const now = (document.activeElement?.closest<HTMLElement>('.front .field')?.dataset.field as FieldId | undefined) ?? near
      walkTo(now ? beside(rest, now, key) : 'calendar')
    },
    skip: () => { if (!arrive.get()) return false; arrive.jump(0); return true },
    key: (e) => {
      const el = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey) return false
      if (!walk) {
        // Enter with nothing in particular chosen begins the day.
        if (e.key !== 'Enter' || typing || !writes || el.closest('button, input, [tabindex="0"]')) return false
        e.preventDefault()
        begin()
        return true
      }
      const typed = el.tagName === 'INPUT'
      // What you type goes into the line, wherever you were.
      if (!typed && /^[\p{L}\p{N}]$/u.test(e.key)) document.querySelector<HTMLElement>('.ask input')?.focus({ preventScroll: true })
      if (e.key === 'Escape') stop()
      else if (e.key === 'Tab') { e.preventDefault(); next(e.shiftKey ? -1 : 1) }
      else if (e.key === 'Enter') { if (typed || !el.closest('.ask button:not([role="radio"])')) { e.preventDefault(); enter.current?.() } }
      else if (!typed && !el.closest('[data-arrows]') && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) next()
      else if (!typed && !el.closest('[data-arrows]') && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) next(-1)
      return true
    },
  }), [near, rest, walkTo, arrive, walk, writes, typing, begin, stop, next])
  const [gone, setGone] = useState(false)
  useFrame(() => { const now = !here && clamp(open[leads[last.current].area].get()) > 0.998; if (now !== gone) setGone(now) })
  if (!here && gone) return null
  const lit = here && !asked ? (locked() ?? near) : null
  return (
    <div className="front" inert={!here} data-asking={!!asked || undefined}>
      {fieldIds.map((id) => (
        <At
          key={id} places={places} id={id} laid={laid} it={it} world={world} data={data} stage={stage} near={lit === id} loud={!asked && !says && loud === id} pale={it.lacking.includes(id) && id !== 'calendar'}
          door={leads[id].place && leads[id].place !== place ? undefined : leads[id].area} logged={logged?.field === id && !asked ? logged : null} held={held && (held.what === 'water') === (id === 'daily') ? held : null} setHeld={setHeld}
          asking={asked && homeOf[asked] === id ? asking : null} says={id === 'calendar' ? says : null} onLog={onLog} onGo={onGo} onOpen={onOpen} onNear={onNear}
        />
      ))}
      <Corner places={places} hour={data.hour} waiting={world.gym.store.waiting} backups={backups} onAsk={onAsk} onBackups={onBackups} />
    </div>
  )
}
const NONE: Room = { line: 0, tools: 0, tier: 0, rows: 0 }

/** The strip over the right column: the day, the line for everything, the backups and the time. */
function Corner({ places, hour, waiting, backups, onAsk, onBackups }: { places: Places; hour: number; waiting: number; backups: boolean; onAsk: () => void; onBackups: () => void } & Partial<ComponentProps<'div'>>) {
  const { box: { x, y, w, h } } = useNow(places, 'corner')
  if (w < 2 || h < 2) return null
  return (
    <div className="front-corner" style={{ left: x, top: y, width: w, height: h }}>
      <div className="corner-in" style={{ opacity: progress(w, 340, 420) * progress(h, 30, 50) }}>
      <span className="corner-day">{waiting ? <b role="status" title="The app was closed. Open start.bat again, and they are saved by themselves. Until then they are kept here.">{waiting === 1 ? 'One change waits' : `${waiting} changes wait`} for start.bat</b> : dayDate(0).toLocaleDateString(undefined, w > 520 ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' })}</span>
      <button type="button" className="corner-ask" onClick={onAsk} aria-label="Find or log anything" title="Find or log anything (Ctrl K)">
        <svg width="17" height="17" viewBox="0 0 17 17" aria-hidden="true"><circle cx="7.500" cy="7.500" r="5" /><path d="M11.300 11.300L15 15" /></svg><kbd>Ctrl K</kbd>
      </button>
      <button type="button" className="corner-backups" data-backups aria-expanded={backups} onClick={onBackups}>Backups</button>
      <time>{clock(hour, true)}</time>
      </div>
    </div>
  )
}
