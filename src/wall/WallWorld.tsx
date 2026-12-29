import './wall.css'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useReducedMotion } from 'motion/react'
import { dateKey, fromKey } from '../data/dates'
import type { Piece } from '../data/format'
import { pictureUrl } from '../data/store'
import { Empty } from '../desk/kit'
import type { Stage } from '../layout'
import { clamp, lerp, progress, smooth, useFrame } from '../motion'
import { View } from '../steps/Postcard'
import { walkOf } from '../steps/walks'
import { useSwipe } from '../useSwipe'
import { PieceArt, posterOf } from './PieceArt'
import { boxOf, lettering } from './pieces'
import { wallPlaces } from './places'
import type { WallState } from './useWall'

/** How many can be seen at once. The ones further on come out of the wall as you walk along. */
const SEEN = 8
const mod = (a: number, n: number) => ((a % n) + n) % n
/** The words of a picture stand under it and on its back, not in its border. */
export const bare = (p: Piece): Piece => (p.kind === 'picture' ? { ...p, text: '' } : p)
const said = (key: string) => fromKey(key).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
export const nameOf = (p: Piece) => p.text || (p.kind === 'picture' ? 'Picture' : p.kind === 'line' ? 'Line' : 'Postcard')

/** How a piece stands at this moment. It is always a little on its way to where it should be. */
interface Now { x: number; y: number; s: number; o: number; fog: number; rx: number; ry: number; rz: number }
interface Hand { id: string; x: number; y: number; vx: number; vy: number; held: boolean }

/**
 * A room with your pieces in it, one behind the other. One stands in front; flick it away and the next comes forward.
 * Turn it over to write on its back. The light is in your hand: shadows fall away from the pointer.
 */
export function WallWorld({ stage, wall, active }: { stage: Stage; wall: WallState; active: boolean }) {
  const { pieces, front, turned, lit } = wall
  const p = useMemo(() => wallPlaces(stage), [stage])
  const reduced = useReducedMotion() ?? false
  const n = pieces.length
  const [over, setOver] = useState(false)
  const els = useRef(new Map<string, HTMLDivElement>())
  const thumbs = useRef(new Map<string, HTMLButtonElement>())
  const now = useRef(new Map<string, Now>())
  /** Which one is in front, as a number that runs on, also halfway between two. */
  const c = useRef({ at: 0, speed: 0, id: null as string | null })
  const light = useRef({ x: p.front.x, y: 60, tx: p.front.x, ty: 60, row: -1 })
  const hand = useRef<Hand | null>(null)
  /** Which way the last one went out. */
  const out = useRef({ x: -1, y: -0.25 })
  const flip = useRef({ at: 0, speed: 0 })

  /** How big each one is drawn: as it is in front. Behind it is made smaller, so it is always sharp. */
  const sizes = useMemo(() => new Map(pieces.map((x) => {
    const one = boxOf({ ...bare(x), size: 1 })
    const k = Math.min(p.front.w / one.w, p.front.h / one.h)
    return [x.id, { k, w: one.w * k, h: one.h * k }]
  })), [pieces, p])

  /** Where it hangs when it isn't in front: where you put it, but beside the one in front and not behind the words. */
  const spot = (x: Piece, half: number, tall: number) => {
    let [px, py] = [p.area.x + x.x * p.area.w, p.area.y + x.y * p.area.h]
    const clear = p.front.w * 0.5 + half * 0.6
    if (Math.abs(px - p.front.x) < clear) px = p.front.x + (px < p.front.x ? -clear : clear)
    if (px - half < p.words.right) py = Math.max(py, p.words.bottom + half * 0.5)
    return { x: clamp(px, 70, stage.w - 60), y: clamp(py, 84 + tall, Math.max(84 + tall, p.area.y + p.area.h + 40 - tall)) }
  }
  /**
   * Where each one hangs behind the front: at its own place, or as near to it as nothing covers it. Only the ones that can
   * be seen together have to share the room, so it holds with sixty as with six.
   */
  const spots = useMemo(() => {
    const out: { x: number; y: number; w: number; h: number; fit: number }[] = []
    const over = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => Math.max(0, (a.w + b.w) / 2 - Math.abs(a.x - b.x)) * Math.max(0, (a.h + b.h) / 2 - Math.abs(a.y - b.y))
    // With room for how far they move when you look around: the one in front never covers how another begins.
    const stand = { x: p.front.x, y: p.front.y, w: p.front.w + 48, h: p.front.h }
    pieces.forEach((x, i) => {
      const one = boxOf(bare(x))
      const [w, h] = [one.w * 0.86, one.h * 0.86]
      const own = spot(x, w / 2, h / 2)
      const near = [...out.slice(Math.max(0, i - SEEN)), ...(i > n - SEEN ? out.slice(0, i + SEEN - n) : [])]
      const [left, right] = [stand.x - stand.w / 2, stand.x + stand.w / 2]
      // Beside a wide one there may be less room than it takes: then it hangs there smaller.
      const fitAt = (px: number) => clamp((px > stand.x ? stage.w - 22 - right : left - 22) / w, 0.6, 1)
      const place = (px: number, py: number) => {
        const fit = fitAt(px)
        const half = (w * fit) / 2
        const x = clamp(px, px > stand.x ? Math.min(right + half, stage.w - 22 - half) : 22 + half, px > stand.x ? stage.w - 22 - half : Math.max(22 + half, left - half))
        const me = { x, y: py, w: w * fit + 26, h: h * fit + 26 }
        const worth = near.reduce((sum, o) => sum + over(me, o), over({ x, y: py, w: w * fit, h: h * fit }, stand) * 5) + Math.hypot(x - own.x, py - own.y) * 14 + (1 - fit) * 2400
        return { x, y: py, w: w * fit, h: h * fit, fit, worth }
      }
      let best = place(own.x, own.y)
      for (let px = 40; px <= stage.w - 40; px += 38) {
        for (let py = 92 + h / 2; py <= p.row.base - p.row.height - 24 - h / 2; py += 34) {
          const at = place(px, py)
          if (at.x - at.w / 2 < p.words.right && py - at.h / 2 < p.words.bottom) continue
          if (at.worth < best.worth) best = at
        }
      }
      out.push(best)
    })
    return new Map(pieces.map((x, i) => [x.id, out[i]]))
  }, [pieces, p, stage, n])
  const slot = useMemo(() => {
    const step = Math.min(56, (stage.w - 120) / Math.max(1, n))
    const x0 = clamp(p.front.x - ((n - 1) * step) / 2, 60 + step / 2, stage.w)
    return { step, x: (i: number) => Math.max(60 + step / 2, Math.min(x0, stage.w - 60 - (n - 1) * step)) + i * step }
  }, [stage, n, p])

  // One that is new or gone doesn't change what is in front, only its number.
  const ids = pieces.map((x) => x.id).join()
  const known = useRef('')
  if (known.current !== ids) {
    known.current = ids
    const at = pieces.findIndex((x) => x.id === c.current.id)
    if (at >= 0) c.current.at = at
    else c.current.at = Math.max(0, front ? pieces.indexOf(front) : 0)
    for (const id of [...now.current.keys()]) if (!pieces.some((x) => x.id === id)) now.current.delete(id)
  }

  useFrame((dt) => {
    if (!front) return
    // To the one that should be in front, the short way round.
    const s = c.current
    const goal = pieces.indexOf(front)
    let gap = goal - s.at
    gap -= Math.round(gap / n) * n
    if (reduced || (Math.abs(gap) < 0.0006 && Math.abs(s.speed) < 0.004)) [s.at, s.speed] = [goal, 0]
    else {
      s.speed += (gap * 95 - s.speed * 17.5) * dt
      s.at = mod(s.at + s.speed * dt, n)
    }
    s.id = front.id
    const l = light.current
    const soft = 1 - Math.exp(-dt * 9)
    l.x += (l.tx - l.x) * soft
    l.y += (l.ty - l.y) * soft
    const f = flip.current
    if (reduced) f.at = turned ? 1 : 0
    else {
      f.speed += (((turned ? 1 : 0) - f.at) * 120 - f.speed * 15) * dt
      f.at += f.speed * dt
    }
    const h = hand.current
    if (h && !h.held) {
      // Let go without a throw: it swings back.
      h.vx += (-h.x * 190 - h.vx * 15) * dt
      h.vy += (-h.y * 190 - h.vy * 15) * dt
      h.x += h.vx * dt
      h.y += h.vy * dt
      if (Math.hypot(h.x, h.y) < 0.3 && Math.hypot(h.vx, h.vy) < 4) hand.current = null
    }
    const [mx, my] = reduced ? [0, 0] : [(l.x - stage.w / 2) / (stage.w / 2), (l.y - stage.h / 2) / (stage.h / 2)]

    // With its back to you it stays nearly still, so that you can write on it and hit its button.
    const calm = 1 - clamp(f.at) * 0.85
    pieces.forEach((x, i) => {
      const el = els.current.get(x.id)
      const size = sizes.get(x.id)
      if (!el || !size) return
      let d = mod(i - s.at, n)
      if (d > n - 0.0005) d = 0
      let leaving = 0
      if (n > 1 && d > n - 1) {
        // On its way out: first it goes past you, then it is the last one again.
        leaving = n - d
        if (leaving >= 0.55) leaving = 0
      }
      const mine = hand.current?.id === x.id ? hand.current : null
      const to: Now = { x: p.front.x, y: p.front.y, s: 1, o: 1, fog: 0, rx: -my * 5 * calm, ry: mx * 9 * calm, rz: 0 }
      if (leaving) {
        const t = leaving / 0.55
        Object.assign(to, { x: to.x + out.current.x * t * stage.w * 0.55, y: to.y + out.current.y * t * stage.h * 0.6, s: 1 + t * 0.16, o: 1 - smooth(progress(t, 0.35, 1)), rz: out.current.x * t * 16, ry: out.current.x * t * 40 })
      } else if (d > 0) {
        const e = smooth(Math.min(1, d))
        const deep = Math.max(0, d - 1)
        const at = spots.get(x.id)!
        const small = (boxOf(bare(x)).w * 0.94 * at.fit) / size.w / (1 + deep * 0.085)
        // What is further away moves less when you look around.
        const away = 26 / (1 + deep * 0.3)
        const near = 1 - progress(Math.hypot(at.x - l.x, at.y - l.y), 60, 430)
        Object.assign(to, {
          x: lerp(to.x, at.x - mx * away, e), y: lerp(to.y, at.y - my * away * 0.6, e), s: lerp(1, small * (1 + near * 0.07), e),
          o: (1 - progress(d, SEEN - 0.6, SEEN + 0.4)) * (d > n - 1 ? 1 - progress(d, n - 0.45, n) : 1), fog: e * clamp(0.06 + deep * 0.09 - near * 0.6, 0, 0.7),
          rx: -my * 6, ry: lerp(to.ry, (at.x < p.front.x ? 15 : -15) + mx * 8, e),
        })
      }
      if (mine) {
        to.x += mine.x
        to.y += mine.y
        to.ry += clamp(mine.vx * 0.018, -32, 32)
        to.rx -= clamp(mine.vy * 0.018, -26, 26)
        to.rz += clamp(mine.x * 0.018, -9, 9)
        to.o = 1
        to.fog = 0
      }
      let was = now.current.get(x.id)
      // They are dealt out from the middle when you come in.
      if (!was) now.current.set(x.id, (was = reduced ? { ...to } : { ...to, x: p.front.x, y: p.front.y + 60, s: to.s * 0.6, o: 0, rz: (i % 2 ? 1 : -1) * 14 }))
      const quick = reduced ? 1 : 1 - Math.exp(-dt * (mine?.held ? 40 : 13))
      const turnBy = reduced ? 1 : 1 - Math.exp(-dt * 12)
      for (const k of ['x', 'y', 's', 'o', 'fog'] as const) was[k] += (to[k] - was[k]) * quick
      for (const k of ['rx', 'ry', 'rz'] as const) was[k] += (to[k] - was[k]) * turnBy
      const first = x.id === front.id
      const spin = first ? f.at * 180 : 0
      const lift = d < 1 ? 1 - d : 0
      const set = `translate(${was.x.toFixed(1)}px, ${was.y.toFixed(1)}px) scale(${was.s.toFixed(4)})`
      if (el.style.transform !== set) el.style.transform = set
      const o = clamp(was.o).toFixed(3)
      if (el.style.opacity !== o) {
        el.style.opacity = o
        el.style.visibility = +o < 0.01 ? 'hidden' : ''
      }
      const z = String(mine ? 900 : leaving ? 800 : 700 - Math.round(d * 10))
      if (el.style.zIndex !== z) el.style.zIndex = z
      const card = el.children[1] as HTMLElement
      if (first) (card.children[1] as HTMLElement).style.visibility = f.at > 0.01 ? '' : 'hidden'
      const tilt = `perspective(1300px) rotateX(${was.rx.toFixed(2)}deg) rotateY(${(was.ry + spin).toFixed(2)}deg) rotateZ(${was.rz.toFixed(2)}deg)`
      if (card.style.transform !== tilt) card.style.transform = tilt
      // The shadow falls away from the light, and further from what is further in front.
      const far = (mine?.held ? 0.1 : 0.03 + lift * 0.035) / was.s
      const shade = `translate(${clamp((was.x - l.x) * far, -90, 90).toFixed(1)}px, ${(clamp((was.y - l.y) * far, -50, 60) + 12).toFixed(1)}px)`
      const shadow = el.children[0] as HTMLElement
      if (shadow.style.transform !== shade) shadow.style.transform = shade
      // What is further back is paler, until the light comes near.
      const fog = clamp(was.fog).toFixed(3)
      const mist = card.lastElementChild as HTMLElement
      if (mist.style.opacity !== fog) {
        mist.style.opacity = fog
        shadow.style.opacity = String(0.34 * (1 - +fog))
      }
      // Along the row they make room for the pointer.
      const thumb = thumbs.current.get(x.id)
      if (thumb) {
        const close = l.row < 0 || reduced ? 0 : smooth(1 - clamp(Math.abs(slot.x(i) - l.row) / 130))
        const up = Math.max(close, first ? 0.55 : 0)
        const was = +(thumb.dataset.up ?? 0)
        const next = Math.abs(up - was) < 0.004 ? up : was + (up - was) * (reduced ? 1 : 1 - Math.exp(-dt * 16))
        if (next !== was || !thumb.style.transform) {
          thumb.dataset.up = String(next)
          thumb.style.transform = `translateX(${(slot.x(i) + (l.row < 0 ? 0 : clamp(slot.x(i) - l.row, -60, 60) * 0.22 * close)).toFixed(1)}px) scale(${(1 + next * 0.8).toFixed(3)})`
          thumb.style.zIndex = String(Math.round(next * 100))
        }
      }
    })
  })

  useEffect(() => {
    if (!active) return
    const move = (e: PointerEvent) => {
      const [x, y] = [e.clientX / stage.k, e.clientY / stage.k]
      Object.assign(light.current, { tx: x, ty: y, row: y > p.row.base - p.row.height - 14 ? x : -1 })
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [active, stage, p])
  useSwipe(active && n > 1 && !turned, (by) => {
    out.current = { x: -1, y: -0.2 }
    wall.step(by)
  })
  // Once it is turned over you can write on it.
  useEffect(() => {
    if (turned) document.querySelector<HTMLTextAreaElement>('[data-back]')?.focus({ preventScroll: true })
  }, [turned])

  // Pictures come in by dropping or pasting them anywhere.
  const { addPictures, addLine, setSaid } = wall
  useEffect(() => {
    if (!active) return
    const files = (from: DataTransfer | null) => [...(from?.files ?? [])].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|hei[cf]|bmp)$/i.test(f.name))
    const take = (from: DataTransfer | null, at?: { x: number; y: number }) => {
      const found = files(from)
      const text = from?.getData('text/plain').trim() ?? ''
      if (found.length) void addPictures(found, at)
      else if (from?.files.length) setSaid('That isn’t a picture.')
      else if (/^(https?:|data:|blob:)/i.test(text)) setSaid('That’s a link. Save the picture first, then drop the file here.')
      else if (text) addLine(text, at)
    }
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).matches('input, textarea') && !files(e.clipboardData).length) return
      e.preventDefault()
      take(e.clipboardData)
    }
    const onOver = (e: DragEvent) => {
      e.preventDefault()
      setOver(true)
    }
    const onLeave = (e: DragEvent) => !e.relatedTarget && setOver(false)
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      setOver(false)
      take(e.dataTransfer, { x: clamp((e.clientX / stage.k - p.area.x) / p.area.w), y: clamp((e.clientY / stage.k - p.area.y) / p.area.h) })
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [active, addPictures, addLine, setSaid, stage, p])

  const follow = (move: (e: PointerEvent) => void, end: (e: PointerEvent) => void) => {
    const stop = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      document.documentElement.classList.remove('grabbing')
      end(e)
    }
    document.documentElement.classList.add('grabbing')
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }
  const drag = (x: Piece) => (e: React.PointerEvent) => {
    if (e.button || (e.target as HTMLElement).closest('button, input, textarea')) return
    e.preventDefault()
    const first = x.id === front?.id
    const from = { x: e.clientX, y: e.clientY }
    let last = { ...from, t: e.timeStamp }
    let moved = false
    const h: Hand = { id: x.id, x: 0, y: 0, vx: 0, vy: 0, held: true }
    follow((ev) => {
      const [dx, dy] = [(ev.clientX - from.x) / stage.k, (ev.clientY - from.y) / stage.k]
      if (!moved && Math.hypot(dx, dy) < 5) return
      moved = true
      hand.current = h
      const t = Math.max(6, ev.timeStamp - last.t) / 1000
      h.vx = lerp(h.vx, (ev.clientX - last.x) / stage.k / t, 0.4)
      h.vy = lerp(h.vy, (ev.clientY - last.y) / stage.k / t, 0.4)
      last = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp }
      ;[h.x, h.y] = [dx, dy]
    }, (ev) => {
      if (!moved) return first ? wall.turn() : wall.show(x.id)
      // Held still before letting go isn't a throw.
      if (ev.timeStamp - last.t > 90) h.vx = h.vy = 0
      if (first) {
        const way = { x: h.x + h.vx * 0.18, y: h.y + h.vy * 0.18 }
        const far = Math.hypot(way.x, way.y)
        if (far > 190 && n > 1) {
          out.current = { x: way.x / far, y: way.y / far }
          hand.current = null
          wall.step(1)
        } else h.held = false
        return
      }
      hand.current = null
      const at = now.current.get(x.id)!
      wall.move(x, { x: clamp((at.x - p.area.x) / p.area.w), y: clamp((at.y - p.area.y) / p.area.h) })
    })
  }
  /** Run along the row with the button down and the pieces riffle past. */
  const run = (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    const pick = (px: number) => {
      const x = pieces[clamp(Math.round((px / stage.k - slot.x(0)) / slot.step), 0, n - 1)]
      out.current = { x: -1, y: -0.2 }
      if (x) wall.show(x.id)
    }
    pick(e.clientX)
    follow((ev) => pick(ev.clientX), () => undefined)
  }

  if (wall.store.problem) return null
  const size = front && sizes.get(front.id)
  return (
    <div className="wall-room on-desk" data-over={over || undefined}>
      {!front && (
        <div className="wall-empty" style={{ left: p.front.x, top: p.front.y, width: p.front.w, height: Math.min(p.front.h, p.front.w * 0.78) }}>
          <Empty title="Hang something here" tries={['One page.', 'Sleep first.', 'Again tomorrow.']} onTry={(line) => { wall.setText(line); document.querySelector<HTMLElement>('[data-line]')?.focus() }}>
            A line you want to see, or a picture: type it, drop it, paste it, or <button type="button" className="quiet" onClick={() => document.querySelector<HTMLElement>('[data-chooser]')?.click()}>choose one</button>. One stands in front each day, here and on Home.
          </Empty>
        </div>
      )}
      {wall.text.trim() && !turned && <Tryout text={wall.text.trim()} front={p.front} />}
      {pieces.map((x) => {
        const { k, w, h } = sizes.get(x.id)!
        const first = x.id === front?.id
        return (
          <div key={x.id} ref={(el) => void (el ? els.current.set(x.id, el) : els.current.delete(x.id))} className="piece" data-front={first || undefined}>
            <i className="piece-shadow" style={{ width: w, height: h, left: -w / 2, top: -h / 2 }} />
            <div
              className="piece-card" style={{ width: w, height: h, left: -w / 2, top: -h / 2 }} onPointerDown={drag(x)}
              role="button" tabIndex={first ? 0 : -1} aria-label={first ? `${nameOf(x)}. Turn it over` : nameOf(x)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
                e.preventDefault()
                e.stopPropagation()
                wall.turn()
              }}
            >
              <div className="face" inert={first && turned}><PieceArt piece={{ ...bare(x), size: k }} /></div>
              {first && <div className="face back" inert={!turned}><Back key={x.id + x.text} piece={x} wall={wall} /></div>}
              <i className="face mist" />
            </div>
          </div>
        )
      })}
      {front && size && (
        <div key={front.id} className="wall-label" data-away={turned || undefined} style={{ left: p.front.x, top: p.front.y + size.h / 2 + 20 }}>
          {front.kind === 'picture' && front.text && <b>{front.text}</b>}
          <span>{lit?.id === front.id ? 'Today’s piece' : `Hung ${said(dateKey(new Date(front.created)))}`}</span>
          {lit?.id !== front.id && front.kind !== 'postcard' && <button type="button" onClick={() => wall.light(front)}>Make it today’s</button>}
          <button type="button" onClick={wall.turn}>Turn over</button>
        </div>
      )}
      {n > 1 && (
        <div className="wall-row" style={{ top: p.row.base - p.row.height, height: p.row.height }} onPointerDown={run}>
          {pieces.map((x) => (
            <button
              key={x.id} ref={(el) => void (el ? thumbs.current.set(x.id, el) : thumbs.current.delete(x.id))} type="button" tabIndex={-1} className="mini"
              data-today={lit?.id === x.id || undefined} aria-pressed={front?.id === x.id} aria-label={nameOf(x)} style={{ width: slot.step - 6, left: -(slot.step - 6) / 2, ...(x.kind === 'line' ? posterOf(x.id) : {}) }}
            >
              {x.kind === 'picture' ? <img src={pictureUrl(x.picture!)} alt="" draggable={false} /> : x.kind === 'postcard' ? <View id={x.card!} /> : <span>{x.text}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** The line you are writing, as it will hang. */
function Tryout({ text, front }: { text: string; front: { x: number; y: number; w: number; h: number } }) {
  const one = boxOf({ kind: 'line', text, size: 1 })
  const k = Math.min(front.w / one.w, front.h / one.h)
  const { size, lines } = lettering(text)
  return (
    <div className="wall-try" aria-hidden="true" style={{ left: front.x - (one.w * k) / 2, top: front.y - (one.h * k) / 2 }}>
      <div className="sheet" style={{ width: one.w * k, height: one.h * k, '--k': k, fontSize: size * k } as CSSProperties}>{lines.map((l, i) => <span key={i}>{l || ' '}</span>)}</div>
    </div>
  )
}

/** The back of a piece: its words, to write over, and where it comes from. */
export function Back({ piece, wall }: { piece: Piece; wall: WallState }) {
  const walk = piece.kind === 'postcard' ? walkOf(piece.card) : null
  return (
    <>
      {piece.kind === 'postcard' ? <p className="back-words">{piece.text}{walk ? `, ${walk.where}` : ''}</p> : (
        <textarea
          rows={1}
          data-back className="back-words" data-long={piece.text.length > 60 || undefined} defaultValue={piece.text} maxLength={400} autoComplete="off" aria-label="Its words" placeholder="Write on the back"
          onBlur={(e) => wall.reword(piece, e.target.value)}
        />
      )}
      <div>
        <span>Hung {said(dateKey(new Date(piece.created)))}</span>
        <button type="button" onClick={() => wall.takeDown(piece)}>Take down</button>
      </div>
    </>
  )
}
