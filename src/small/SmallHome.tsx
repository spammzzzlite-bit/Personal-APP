import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import type { MotionValue } from 'motion/react'
import type { World } from '../anything/world'
import { dayText } from '../data/dates'
import { derive } from '../data/derive'
import { leads, useFacts, type Facts, type Said } from '../front/facts'
import { useWalk } from '../front/walk'
import { pictures } from './pictures'
import { beside, fit, LEAD, lengthOf, type Box, type Boxes, type FieldId } from '../front/plan'
import { clamp, lerp, progress, smooth, useFrame } from '../motion'
import { isWide, mix, mosaic, smallWeights, tileAt, tileIds } from './mosaic'
import { Glass } from './signs'
import { TodaySheets } from './SmallToday'
import { doesOf, type Do } from './doing'
import { SmallWalk } from './SmallWalk'
import './fields.css'
import './home-small.css'

export interface HomeKeys { walk: (key: string) => void; let: () => boolean }
interface Props {
  world: World
  w: number
  h: number
  /** How far a field has grown to fill the window, and which one. */
  by: MotionValue<number>
  grown: FieldId
  /** There is a page under it, which comes into sight as the field fills the window. */
  over: boolean
  here: boolean
  reduced: boolean
  /** Goes into a field. The Calendar's is the day itself, with everything on it. */
  onOpen: (id: FieldId) => void
  onAsk: () => void
  keys: Ref<HomeKeys>
}
const isFinger = (e: { pointerType: string }) => e.pointerType === 'touch' || e.pointerType === 'pen'
const [STIFF, DAMP] = [230, 25]
const NOTHING = () => undefined

/**
 * Home in a narrow window: the whole app on one screen. Put a finger down and the field under it swells; slide on, and the
 * swelling goes along. What you let go on stays large, with the one or two things you can do right there, and another tap goes in.
 */
export function SmallHome({ world, w, h, by, grown, over, here, reduced, onOpen, onAsk, keys }: Props) {
  const { today, hour, gym, food, todos } = world
  const { workouts, store } = gym
  const data = useMemo(() => derive(hour, { workouts, meals: food.meals, weights: store.weights, doses: store.doses, todos: todos.list }, today), [hour, workouts, food.meals, store.weights, store.doses, todos.list, today])
  const facts = useFacts(world, data)
  // What was just done is said in the strip above the pages here.
  const { asking, says, begin, key: askKey } = useWalk({ world, it: facts, here, onLog: NOTHING })
  const it = useMemo(() => (says ? { ...facts, said: { ...facts.said, calendar: says } } : facts), [facts, says])
  const weights = useMemo(() => smallWeights(it.weights, isWide(w, h), h < 660), [it.weights, w, h])
  /** Every way the window can stand. What you see is always one of them or between them. */
  const ways = useMemo(() => {
    const rest = mosaic(w, h, weights)
    const of = (as: 'swollen' | 'full') => Object.fromEntries(tileIds.map((id) => [id, mosaic(w, h, weights, { id, as })])) as Record<FieldId, Boxes>
    return { rest, swollen: { ...of('swollen'), calendar: rest }, full: of('full') }
  }, [w, h, weights])

  /** The field that is large now. The Calendar is so by itself. */
  const [near, setNear] = useState<FieldId | null>(null)
  const lit = near === 'calendar' ? null : near
  const doing = useMemo(() => doesOf({ world, it, data }, (id) => onOpen(id), begin), [world, it, data, onOpen, begin])

  const pull = useRef<Record<string, { x: number; v: number }>>(null)
  pull.current ??= Object.fromEntries(tileIds.map((id) => [id, { x: 0, v: 0 }]))
  const [boxes, setBoxes] = useState<{ boxes: Boxes; by: number; near: Record<string, number> }>(() => ({ boxes: by.get() ? mix([{ boxes: ways.rest, by: 1 - by.get() }, { boxes: ways.full[grown], by: by.get() }]) : ways.rest, by: by.get(), near: {} }))
  const drawn = useRef('')
  const step = useCallback((dt: number) => {
    const all = pull.current!
    for (const id of tileIds) {
      const p = all[id]
      const to = id === lit ? 1 : 0
      if (reduced) { p.x = to; continue }
      const n = Math.max(1, Math.ceil(dt / 0.008))
      for (let i = 0; i < n; i++) { p.v += ((to - p.x) * STIFF - p.v * DAMP) * (dt / n); p.x += p.v * (dt / n) }
      if (Math.abs(to - p.x) < 0.001 && Math.abs(p.v) < 0.01) { p.x = to; p.v = 0 }
    }
    const full = clamp(by.get())
    const key = `${full.toFixed(4)} ${tileIds.map((id) => all[id].x.toFixed(4)).join()}`
    if (key === drawn.current) return
    drawn.current = key
    const some = tileIds.map((id) => ({ boxes: ways.swollen[id], by: Math.max(0, all[id].x) }))
    const sum = some.reduce((s, x) => s + x.by, 0)
    const now = mix([{ boxes: ways.rest, by: Math.max(0, 1 - sum) }, ...some.filter((x) => x.by > 0)])
    setBoxes({ boxes: full ? mix([{ boxes: now, by: 1 - full }, { boxes: ways.full[grown], by: full }]) : now, by: full, near: Object.fromEntries(tileIds.map((id) => [id, clamp(all[id].x)])) })
  }, [lit, by, grown, ways, reduced])
  useFrame(step)
  // A new size, or something new to say, is there at once.
  useLayoutEffect(() => { drawn.current = ''; step(0) }, [ways, step])
  // Back from a page, everything is as it was before you touched it.
  useEffect(() => { if (here) setNear(null) }, [here])

  const root = useRef<HTMLDivElement>(null)
  /** This press: whether its field was large before, and whether it went on to others. */
  const press = useRef<{ was: FieldId | null; moved: boolean } | null>(null)
  const latest = useRef({ near, ways })
  latest.current = { near, ways }
  const under = useCallback((e: { clientX: number; clientY: number }) => {
    const top = root.current!.getBoundingClientRect().top
    const { near, ways } = latest.current
    return tileAt(near ? ways.swollen[near] : ways.rest, e.clientX, e.clientY - top)
  }, [])
  const down = (e: React.PointerEvent) => {
    press.current = null
    if (!isFinger(e) || e.button || (e.target as Element).closest('[data-do]')) return
    const mine = { was: near, moved: false }
    press.current = mine
    const from = { x: e.clientX, y: e.clientY }
    ;(document.activeElement as HTMLElement | null)?.blur()
    setNear(under(e))
    const move = (ev: PointerEvent) => {
      if (!mine.moved && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 10) return
      mine.moved = true
      const id = under(ev)
      if (id && id !== latest.current.near) setNear(id)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const tap = (id: FieldId) => {
    const p = press.current
    press.current = null
    // A finger first makes it large. The Calendar is that already, unless another one is.
    if (p && (p.moved || (p.was !== id && !(id === 'calendar' && !p.was)))) return
    onOpen(id)
  }
  const hover = (e: React.PointerEvent) => {
    if (isFinger(e) || e.buttons || root.current!.querySelector('input:focus')) return
    const id = under(e)
    if (id && id !== near) setNear(id)
  }

  const walkTo = (id: FieldId) => root.current?.querySelector<HTMLElement>(`[data-tile="${id}"] > .sh-face`)?.focus({ preventScroll: true })
  useImperativeHandle(keys, () => ({
    walk: (key) => walkTo(near || document.activeElement?.closest('[data-tile]') ? beside(ways.rest, (document.activeElement?.closest<HTMLElement>('[data-tile]')?.dataset.tile as FieldId | undefined) ?? near!, key) : 'calendar'),
    let: () => { if (!near) return false; setNear(null); (document.activeElement as HTMLElement | null)?.blur(); return true },
  }), [near, ways])

  const full = boxes.by
  /** The pigment folds up into the head of the page that is under it. */
  const [foot, setFoot] = useState(120)
  useLayoutEffect(() => {
    const head = over && document.querySelector('.s-under .s-crest')
    if (head) setFoot(head.getBoundingClientRect().bottom - root.current!.getBoundingClientRect().top)
  }, [over, grown])
  return (
    <div
      ref={root} className="s-home" inert={!here} style={{ height: h, opacity: over ? 1 - progress(full, 0.82, 1) : 1 }}
      onPointerDown={down} onPointerMove={hover} onPointerLeave={(e) => { if (!isFinger(e) && !root.current!.querySelector('input:focus')) setNear(null) }}
    >
      {tileIds.map((id) => (
        <Tile
          key={id} id={id} box={boxes.boxes[id]} aim={ways.swollen[lit ?? 'calendar'][id]} on={id === 'calendar' ? 1 - Math.max(0, ...tileIds.map((x) => boxes.near[x] ?? 0)) : boxes.near[id] ?? 0}
          near={lit === id} calm={!lit} wide={w} it={it} world={world} does={doing[id]} by={id === grown ? full : 0} away={id === grown ? 0 : full} veiled={over} below={foot}
          onTap={() => tap(id)} onKey={() => setNear(id)}
        />
      ))}
      <button type="button" className="sh-ask" data-do data-loud={it.loud === 'calendar' || undefined} aria-label="Find or log anything" style={{ opacity: 1 - progress(full, 0.04, 0.3), left: boxes.boxes.calendar.x + boxes.boxes.calendar.w - 50 }} onClick={onAsk}><Glass /></button>
      {here && <TodaySheets world={world} />}
      {here && asking && <SmallWalk world={world} it={facts} asking={asking} onKey={askKey} />}
    </div>
  )
}

/** Where the words stand, in how many rows the big ones may break, and how much of the height they take. */
const SET: Record<FieldId, { foot?: true; rows: number; tall: number }> = {
  calendar: { rows: 3, tall: 0.42 }, gym: { foot: true, rows: 2, tall: 0.34 }, college: { rows: 1, tall: 0.44 }, food: { foot: true, rows: 2, tall: 0.4 }, daily: { foot: true, rows: 1, tall: 0.34 },
  outreach: { rows: 1, tall: 0.46 }, wall: { foot: true, rows: 5, tall: 1 }, patterns: { rows: 2, tall: 0.4 }, money: { rows: 1, tall: 0.24 },
}
const [NAME, LINE, ROW] = [20, 19, 50]

interface TileProps {
  id: FieldId
  box: Box
  /** Where its box is going. What there is room for goes by that, so nothing flickers on the way. */
  aim: Box
  /** How much of what can be done here shows. */
  on: number
  near: boolean
  calm: boolean
  /** The whole window. */
  wide: number
  it: Facts
  world: World
  does: Do
  by: number
  away: number
  veiled: boolean
  /** How far down the head of its page goes. */
  below: number
  onTap: () => void
  onKey: () => void
}
/** The words of a field in a box: how large, in which rows, and whether the small line has room under them. */
function set(id: FieldId, said: Said, name: boolean, box: Box, pad: number, wide: number, rows: number, broken?: string[]) {
  const { rows: most, tall } = SET[id]
  const calendar = id === 'calendar'
  const across = Math.max(40, box.w - pad * 2)
  const cap = clamp(wide * 0.155, 50, calendar ? 104 : 88)
  const doing = rows ? rows * ROW + 4 : 0
  // Under the words of the Calendar stand its hours.
  const foot = calendar ? Math.max(28, box.h * 0.13) + 38 + progress(box.w, 500, 540) * 16 - pad * 0.8 : 0
  const free = box.h - pad * 1.6 - (name ? NAME : 0) - doing - foot
  const high = id === 'wall' ? free : Math.max(30, Math.min(free, box.h * tall))
  const letters = broken ? { lines: broken, size: Math.max(1, Math.min(cap, across / Math.max(...broken.map(lengthOf)), high / (broken.length * LEAD))) } : fit(said.big, across, high, cap, most)
  const bigTall = letters.lines.length * letters.size * LEAD
  const lines = said.line ? Math.ceil((lengthOf(said.line) * 14.6) / across + (lengthOf(said.line) * 14.6 > across ? 0.3 : 0)) : 0
  const least = calendar || id === 'wall' ? 0 : 34
  const wholly = lines > 0 && lines <= (calendar ? 4 : rows ? 2 : 3) && across > 120 && free - bigTall - lines * LINE - 8 >= least
  // Where the line has no room, a word or two still say what the number is: under it, right after it, or beside the name.
  const { brief = '' } = said
  const under = !wholly && !!brief && lengthOf(brief) * 14.4 <= across && free - bigTall - LINE - 6 >= (rows ? 0 : 14)
  const after = !wholly && !under && brief && letters.lines.length < 2 && (lengthOf(said.big) * letters.size) + 10 + lengthOf(brief) * 14.4 <= across ? brief : ''
  return { letters, bigTall, lineTall: wholly ? lines * LINE + 6 : under ? LINE + 6 : 0, across, line: under ? brief : said.line, under, after, beside: !wholly && !under && !after ? brief : '' }
}

function Tile({ id, box, aim, on, near, calm, wide, it, world, does, by, away, veiled, below, onTap, onKey }: TileProps) {
  const x = Math.round(box.x)
  const y = Math.round(box.y)
  const w = Math.max(0, Math.round(box.x + box.w) - x)
  const h = Math.max(0, Math.round(box.y + box.h) - y)
  if (w < 2 || h < 2) return null
  const calendar = id === 'calendar'
  const { foot } = SET[id]
  const pad = wide < 500 ? 14 : 20
  const said = it.said[id]
  const named = said.big !== leads[id].name
  const room = calendar ? { x: 0, y: 0, w, h } : box
  const rows = does.rows
  const goal = set(id, said, named, aim, pad, wide, near || (calendar && calm) ? rows : 0)
  // They break where they will in the end, so that no word jumps on the way.
  const now = set(id, said, named, room, pad, wide, rows * on, goal.letters.lines)
  // Too small for its number, a field is only its name.
  const large = goal.letters.size >= 15 && aim.h >= 72
  const seen = Math.min(progress(h, 50, 70), progress(now.letters.size, 10, 15), large ? 1 : Math.max(progress(h, aim.h + 4, aim.h + 40), progress(w, aim.w + 4, aim.w + 40)))
  const bigTall = now.bigTall * seen
  const lineOn = goal.lineTall ? progress(now.across, goal.across - 40, goal.across - 4) : 0
  const lineTall = goal.lineTall * lineOn
  const doTall = rows ? (rows * ROW + 4) * on : 0
  const head = pad * 0.8
  const words = head + (named ? NAME : NAME * (1 - seen)) + bigTall + lineTall + doTall + pad * 0.8
  const top = foot ? h - words : 0
  const gone = (1 - smooth(progress(by, 0.04, 0.34))) * (1 - progress(away, 0.2, 0.55))
  const Pic = pictures[id]
  // In a low field the threads stand beside the number, and there are only so many as can be told apart.
  const aside = id === 'outreach' ? (1 - progress(h - words, 44, 84)) * progress(w, 170, 185) : 0
  const pic = { x: Math.round(aside * Math.max(w * 0.4, 92, pad * 2 + (named ? 0 : now.letters.size * lengthOf(said.big)), goal.after ? pad + now.letters.size * lengthOf(said.big) + 22 + lengthOf(goal.after) * 14.4 : 0)), words: words + (4 - words) * aside }
  const threads = id === 'outreach' ? it.threads.slice(0, Math.max(1, Math.floor((h - pic.words - 12) / 17))) : it.threads
  /** Too narrow for what is written in the drawing. */
  const slim = (id === 'college' && w < 230) || (calendar && w < 330)
  const late = !calendar && it.lacking.includes(id)
  /** What stands beside the name, if it has room there. */
  const next = late ? 'to write' : goal.beside
  const besides = !!next && lengthOf(leads[id].name) * 15.6 + 9 + lengthOf(next) * 14.4 < w - pad * 2 ? next : null
  const Big = calendar ? 'h1' : 'b'
  return (
    <section className={`sh-tile f-${id}`} data-tile={id} data-near={near || undefined} data-loud={it.loud === id || undefined} data-pale={late || undefined} style={{ left: x, top: y, width: w + 1, height: h + 1, ...(veiled && by > 0 ? { '--go': `${(100 * smooth(progress(by, 0.12, 0.8))).toFixed(1)}%` } : {}) } as React.CSSProperties} aria-label={leads[id].name} onFocus={(e) => { if (e.target.matches('.sh-face:focus-visible')) onKey() }}>
      <svg className="pic sh-pic" width={w + 1} height={h + 1} style={{ opacity: veiled ? 1 - progress(by, 0.3, 0.75) : 1 }} data-slim={slim || undefined} aria-hidden="true"><g transform={`translate(${pic.x} 0)`}><Pic world={world} it={threads === it.threads ? it : { ...it, threads }} w={w - pic.x} h={h} y0={foot ? 0 : pic.words} y1={foot ? h - pic.words : h} land={null} held={null} /></g></svg>
      <button type="button" className="sh-face" aria-label={`${leads[id].name}. ${said.big}${said.line ? `, ${said.line}` : ''}`} onClick={onTap} />
      <div className="sh-words" style={{ top, height: words, opacity: gone }}>
        {named && <span className="sh-name" style={{ top: head, left: pad }}>{leads[id].name}{calendar ? w > 250 && <small>{dayText(world.today, world.today)}</small> : besides && <small>{besides}</small>}</span>}
        {!named && seen < 1 && <span className="sh-name" style={{ top: head, left: pad, opacity: 1 - seen }}>{leads[id].name}</span>}
        <Big className="sh-big" tabIndex={calendar ? -1 : undefined} style={{ top: head + (named ? NAME : 0), left: pad, opacity: seen, fontSize: `${now.letters.size.toFixed(2)}px`, lineHeight: `${(now.letters.size * LEAD).toFixed(2)}px` }}>{now.letters.lines.map((l, i) => <span key={i}>{l}{goal.after && <small>{goal.after}</small>}</span>)}</Big>
        {goal.lineTall > 0 && <p className="sh-line" style={{ top: head + (named ? NAME : 0) + bigTall + 6, left: pad, width: Math.min(goal.across, 560), opacity: lineOn }}>{late && goal.under && !besides ? 'to write' : goal.line}</p>}
        {rows > 0 && on > 0.02 && <div className="sh-do" data-do inert={on < 0.6} style={{ top: words - pad * 0.8 - doTall + 4, left: pad, width: w - pad * 2, opacity: smooth(progress(on, 0.3, 1)) }}>{does.show(w - pad * 2)}</div>}
      </div>
      {veiled && by > 0 && <i className="sh-paper" style={{ top: lerp(h, below, smooth(progress(by, 0.25, 0.85))) }} />}
    </section>
  )
}
