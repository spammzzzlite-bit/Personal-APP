import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, useReducedMotion, type MotionValue } from 'motion/react'
import type { Piece } from '../data/format'
import type { Stage } from '../layout'
import { clamp, useFrame } from '../motion'
import { cheer } from '../health/party'
import { PieceArt, Tack } from './PieceArt'
import { boxOf, inTurn, leanOf } from './pieces'
import { wallPlaces } from './places'
import type { WallState } from './useWall'

/** The room: the wall, the floor, and the light of the lamp on today's piece. */
export function Room({ stage, lamp }: { stage: Stage; lamp: MotionValue<number> }) {
  const p = wallPlaces(stage)
  const cone = useRef<SVGPathElement>(null)
  const cord = useRef<SVGPathElement>(null)
  const last = useRef('')
  useFrame(() => {
    const x = lamp.get()
    const box = document.querySelector<HTMLElement>('.piece[data-lit]')?.dataset.at ?? ''
    const key = `${x.toFixed(1)}|${box}|${stage.w}|${stage.h}`
    if (key === last.current) return
    last.current = key
    cord.current?.setAttribute('d', `M${x} ${p.rail}V${p.lamp.y - 34}M${x - 13} ${p.rail + 2}H${x + 13}`)
    if (!cone.current) return
    if (!box) return cone.current.setAttribute('d', '')
    const [bx, by, bw, bh] = box.split(',').map(Number)
    // Two edges of light that just take in the piece, and end on the floor or below it.
    const end = Math.min(p.floor - 8, by + bh + 46)
    cone.current.setAttribute('d', `M${x - 24} ${p.lamp.y + 8}L${bx - bw / 2 - 40} ${end}Q${bx} ${end + 34} ${bx + bw / 2 + 40} ${end}L${x + 24} ${p.lamp.y + 8}Z`)
  })
  return (
    <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
      <rect className="room" x={-60} width={stage.w + 120} height={stage.h} />
      <path ref={cone} className="cone" />
      <path className="skirting" d={`M-60 ${p.floor - 16}H${stage.w + 60}V${p.floor + 2}H-60Z`} />
      <rect className="boards" x={-60} y={p.floor} width={stage.w + 120} height={stage.h - p.floor} />
      <path className="rail" d={`M-60 ${p.rail}H${stage.w + 60}`} />
      <path ref={cord} className="cord" />
    </svg>
  )
}

/** The shade sits on the sun, so it is drawn after it. */
export function Shade({ stage, lamp }: { stage: Stage; lamp: MotionValue<number> }) {
  const { y } = wallPlaces(stage).lamp
  const shade = useRef<SVGGElement>(null)
  useFrame(() => shade.current?.setAttribute('transform', `translate(${lamp.get().toFixed(1)} ${y})`))
  return <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true"><g ref={shade}><circle className="bulb" r={30} /><path className="lampshade" d="M-13 -36H13L46 4Q0 -14 -46 4Z" /></g></svg>
}

interface Hung {
  /** Where the pin is, on the stage, and how the piece swings under it. */
  x: number
  y: number
  angle: number
  speed: number
  /** The pin's own speed, a moment ago. */
  pull: number
  size: number
}

/** Your pictures and lines. Drag one and it swings from its pin; pull its corner to resize it. */
export function WallWorld({ stage, wall, lamp, active }: { stage: Stage; wall: WallState; lamp: MotionValue<number>; active: boolean }) {
  const { lit, picked, burst } = wall
  const p = useMemo(() => wallPlaces(stage), [stage])
  const reduced = useReducedMotion() ?? false
  const els = useRef(new Map<string, HTMLDivElement>())
  const hung = useRef(new Map<string, Hung>())
  const held = useRef<string | null>(null)
  /** The piece the lamp points at while you drag it. */
  const [aim, setAim] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const shown = aim ?? lit?.id ?? null

  const pin = (x: Piece) => ({ x: p.area.x + x.x * p.area.w, y: p.area.y + x.y * p.area.h })
  const share = (x: number, y: number) => ({ x: clamp((x - p.area.x) / p.area.w), y: clamp((y - p.area.y) / p.area.h) })
  const pieces = useMemo(() => [...wall.wall].sort((a, b) => a.created.localeCompare(b.created)), [wall.wall])

  useLayoutEffect(() => {
    const there = new Set(pieces.map((x) => x.id))
    for (const id of [...hung.current.keys()]) if (!there.has(id)) hung.current.delete(id)
    for (const x of pieces) {
      const at = pin(x)
      const now = hung.current.get(x.id)
      if (!now) hung.current.set(x.id, { ...at, angle: leanOf(x.id) + (burst?.id === x.id && !reduced ? 24 : 0), speed: 0, pull: 0, size: x.size })
      else if (held.current !== x.id) Object.assign(now, at, { size: x.size })
    }
  })
  useFrame((dt) => {
    for (const x of pieces) {
      const h = hung.current.get(x.id)
      const el = els.current.get(x.id)
      if (!h || !el) continue
      const { h: tall, w: wide } = boxOf({ ...x, size: h.size })
      if (!reduced && (Math.abs(h.angle - leanOf(x.id)) > 0.02 || Math.abs(h.speed) > 0.02 || h.pull)) {
        // A pendulum: pulling the pin sideways throws it the other way.
        const rest = leanOf(x.id)
        h.speed += (-(h.angle - rest) * (9000 / (tall + 60)) - h.speed * 2.4) * dt + (h.pull * 46) / (tall + 90)
        h.angle = clamp(h.angle + h.speed * dt, -70, 70)
        h.pull = 0
      } else {
        h.angle = leanOf(x.id)
        h.speed = 0
      }
      const set = `translate(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px) rotate(${h.angle.toFixed(2)}deg)`
      if (el.style.transform !== set) el.style.transform = set
      const at = `${h.x.toFixed(0)},${h.y.toFixed(0)},${wide.toFixed(0)},${tall.toFixed(0)}`
      if (el.dataset.at !== at) el.dataset.at = at
    }
  })

  // The lamp goes to the piece of the day.
  const target = pieces.find((x) => x.id === shown)
  const to = target ? clamp(pin(target).x, p.lamp.from, p.lamp.to) : p.lamp.from + (p.lamp.to - p.lamp.from) * 0.4
  const settled = useRef(false)
  useLayoutEffect(() => {
    if (aim) return
    if (reduced || !settled.current) lamp.jump(to)
    else animate(lamp, to, { type: 'spring', stiffness: 55, damping: 12 })
    settled.current = true
  }, [to, aim, reduced, lamp])

  const seen = useRef(burst?.key)
  useEffect(() => {
    if (!burst || burst.key === seen.current) return
    seen.current = burst.key
    const h = hung.current.get(burst.id)
    if (h) cheer({ x: h.x, y: h.y + 6, size: 'puff' })
  }, [burst])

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
      if ((e.target as HTMLElement).tagName === 'INPUT' && !files(e.clipboardData).length) return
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
      take(e.dataTransfer, share(e.clientX / stage.k, e.clientY / stage.k - 40))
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

  const follow = (move: (e: PointerEvent) => void, end: (e: PointerEvent) => void, look: string) => {
    const stop = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      document.documentElement.classList.remove(look)
      end(e)
    }
    document.documentElement.classList.add(look)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }
  const drag = (x: Piece) => (e: React.PointerEvent) => {
    if (e.button || (e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    const h = hung.current.get(x.id)!
    const from = { x: h.x, y: h.y, px: e.clientX, py: e.clientY }
    let moved = false
    follow((ev) => {
      const [dx, dy] = [(ev.clientX - from.px) / stage.k, (ev.clientY - from.py) / stage.k]
      if (!moved && Math.hypot(dx, dy) < 4) return
      moved = true
      held.current = x.id
      const was = h.x
      h.x = clamp(from.x + dx, p.area.x, p.area.x + p.area.w)
      h.y = clamp(from.y + dy, p.area.y, p.area.y + p.area.h)
      h.pull += h.x - was
    }, () => {
      held.current = null
      if (moved) wall.move(x, share(h.x, h.y))
      else wall.setPicked(picked === x.id ? null : x.id)
    }, 'grabbing')
  }
  const resize = (x: Piece) => (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    e.stopPropagation()
    const h = hung.current.get(x.id)!
    const el = els.current.get(x.id)!
    const one = boxOf({ ...x, size: 1 })
    const full = Math.hypot(one.w / 2, one.h)
    const start = Math.hypot(e.clientX / stage.k - h.x, e.clientY / stage.k - h.y)
    held.current = x.id
    follow((ev) => {
      const now = Math.hypot(ev.clientX / stage.k - h.x, ev.clientY / stage.k - h.y)
      h.size = clamp(x.size + (now - start) / full, 0.45, 2.6)
      el.style.setProperty('--grow', String(h.size / x.size))
    }, () => {
      held.current = null
      el.style.removeProperty('--grow')
      if (Math.abs(h.size - x.size) > 0.01) wall.move(x, { size: h.size })
    }, 'resizing')
  }
  const swingLamp = (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    let now: string | null = null
    follow((ev) => {
      const [x, y] = [ev.clientX / stage.k, ev.clientY / stage.k]
      lamp.jump(clamp(x, p.lamp.from - 60, p.lamp.to))
      // The light falls on whatever is nearest to where you point.
      const near = inTurn(pieces).map((o) => {
        const h = hung.current.get(o.id)!
        return { id: o.id, d: Math.hypot(h.x - x, (h.y + boxOf(o).h / 2 - Math.max(y, 200)) * 0.5) }
      }).sort((a, b) => a.d - b.d)[0]
      now = near?.id ?? null
      setAim(now)
    }, () => {
      const chosen = pieces.find((o) => o.id === now)
      if (chosen) wall.light(chosen)
      setAim(null)
    }, 'grabbing')
  }
  const lampAt = useRef<HTMLButtonElement>(null)
  useFrame(() => {
    const set = `translateX(${lamp.get().toFixed(1)}px)`
    if (lampAt.current && lampAt.current.style.transform !== set) lampAt.current.style.transform = set
  })

  return (
    <div className="wall-room" data-over={over || undefined} onPointerDown={(e) => e.target === e.currentTarget && wall.setPicked(null)}>
      {pieces.map((x) => {
        const { h } = boxOf(x)
        const on = picked === x.id
        return (
          <div
            key={x.id} ref={(el) => void (el ? els.current.set(x.id, el) : els.current.delete(x.id))}
            className="piece" data-lit={shown === x.id || undefined} data-picked={on || undefined} style={{ zIndex: on ? 99_999 : Math.min(99_998, 1 + pieces.filter((o) => o.top < x.top).length) }}
            tabIndex={0} role="group" data-arrows aria-label={x.kind === 'picture' ? `Picture${x.text ? `: ${x.text}` : ''}` : x.text}
            onPointerDown={drag(x)}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return
              const by = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key]
              const grow = { '+': 0.1, '=': 0.1, '-': -0.1 }[e.key]
              if (by) wall.move(x, { x: clamp(x.x + by[0]), y: clamp(x.y + by[1]) })
              else if (grow) wall.move(x, { size: clamp(x.size + grow, 0.45, 2.6) })
              else if (e.key === 'Enter' || e.key === ' ') wall.setPicked(on ? null : x.id)
              else if (e.key === 'Delete') wall.takeDown(x)
              else return
              e.preventDefault()
              e.stopPropagation()
            }}
          >
            <div className="hangs">
              <PieceArt piece={x} />
              <Tack />
              <i className="corner" onPointerDown={resize(x)} />
            </div>
            {on && (
              <div className="piece-acts" style={{ top: Math.min(h + 10, p.floor - pin(x).y - 6) }}>
                {x.kind !== 'postcard' && x.id !== lit?.id && <button type="button" onClick={() => { wall.light(x); wall.setPicked(null) }}>Light it</button>}
                {x.kind !== 'postcard' && <button type="button" onClick={() => wall.rewrite(x)}>{x.kind === 'line' ? 'Change words' : x.text ? 'Change words' : 'Add words'}</button>}
                <button type="button" onClick={() => wall.takeDown(x)}>Take down</button>
              </div>
            )}
          </div>
        )
      })}
      {inTurn(pieces).length > 0 && <button ref={lampAt} type="button" className="lamp" style={{ top: p.lamp.y - 44 }} aria-label="Light another piece" onPointerDown={swingLamp} onClick={(e) => e.detail === 0 && wall.another()} />}
    </div>
  )
}
