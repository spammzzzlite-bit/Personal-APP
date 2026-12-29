import { useMemo, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { dateKey, dayText } from '../data/dates'
import type { Piece } from '../data/format'
import { pictureUrl } from '../data/store'
import { clamp } from '../motion'
import { View } from '../steps/Postcard'
import { PieceArt, posterOf } from '../wall/PieceArt'
import { boxOf } from '../wall/pieces'
import type { WallState } from '../wall/useWall'
import { WallPanel } from '../wall/WallPanel'
import { Back, bare, nameOf } from '../wall/WallWorld'
import { Crest } from './Crest'
import { Dock } from './Dock'
import { follow, pageWidth } from './touch'

/** The Wall in a narrow window: one piece at a time. Push it aside and the next one comes, tap it and it turns over. */
export function SmallWall({ world: { wall, today, openBackups } }: { world: World }) {
  const { pieces, front, lit, turned } = wall
  const n = pieces.length
  const width = pageWidth()
  const room = { w: width - 56, h: clamp(Math.min(window.innerHeight * 0.44, window.innerHeight - 330), 150, 460) }
  const [dx, setDx] = useState<number | null>(null)
  const speed = useRef({ x: 0, t: 0, v: 0 })
  const at = front ? pieces.indexOf(front) : 0
  /** The one before and the one after wait at the sides. */
  const near = front ? [front, ...(n > 1 ? [pieces[(at + 1) % n]] : []), ...(n > 2 ? [pieces[(at - 1 + n) % n]] : [])] : []
  const push = (e: React.PointerEvent) => {
    if (e.button || (e.target as Element).closest('input, button')) return
    speed.current = { x: e.clientX, t: e.timeStamp, v: 0 }
    follow(e, {
      move: (m) => {
        const now = performance.now()
        const s = speed.current
        speed.current = { x: m.x, t: now, v: (m.x - s.x) / Math.max(8, now - s.t) }
        setDx(n > 1 ? m.dx : m.dx * 0.3)
      },
      end: (m, moved, off) => {
        setDx(null)
        if (off) return
        if (!moved) return wall.turn()
        if (n > 1 && (Math.abs(m.dx) > width * 0.24 || Math.abs(speed.current.v) > 0.5)) wall.step(m.dx < 0 ? 1 : -1)
      },
    }, 6)
  }
  return (
    <div className="s-page headline desk-words wall s-wall">
      <Crest><WallPanel wall={wall} title={null} onBackups={openBackups} /></Crest>
      {front ? (
        <>
          <div className="s-room" data-own data-held={dx !== null || undefined} style={{ height: room.h }} onPointerDown={push}>
            {near.map((p, i) => <Hung key={p.id} piece={p} wall={wall} room={room} slot={i === 2 ? -1 : i} width={width} dx={dx ?? 0} />)}
          </div>
          <div className="s-label">
            {front.kind === 'picture' && front.text && !turned && <b>{front.text}</b>}
            <span>{lit?.id === front.id ? 'Today’s piece' : `Hung ${dayText(dateKey(new Date(front.created)), today)}`}{n > 1 && `, ${at + 1} of ${n}`}</span>
            <div className="acts">
              <button type="button" className="act" onClick={wall.turn}>{turned ? 'Turn back' : 'Turn over'}</button>
              {lit?.id !== front.id && front.kind !== 'postcard' && <button type="button" className="act" onClick={() => wall.light(front)}>Make it today’s</button>}
            </div>
          </div>
        </>
      ) : (
        <button type="button" className="s-hang" onClick={() => document.querySelector<HTMLElement>('[data-chooser]')?.click()}><b>Hang something here</b><span>Tap to choose a picture, or write a line above.</span></button>
      )}
      {n > 1 && <Dock><Riffle pieces={pieces} wall={wall} /></Dock>}
    </div>
  )
}

function Hung({ piece, wall, room, slot, width, dx }: { piece: Piece; wall: WallState; room: { w: number; h: number }; slot: number; width: number; dx: number }) {
  const one = useMemo(() => boxOf({ ...bare(piece), size: 1 }), [piece])
  const k = Math.min(room.w / one.w, room.h / one.h, 2.4)
  const [w, h] = [one.w * k, one.h * k]
  const front = slot === 0
  const back = front && wall.turned
  return (
    <div className="s-hung" data-front={front || undefined} inert={!front} style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform: `translateX(${(slot * width * 0.9 + dx).toFixed(1)}px)${front ? ` rotate(${(dx * 0.02).toFixed(2)}deg)` : ''}` }}>
      <div
        key={String(back)} className="s-card" role="button" tabIndex={front ? 0 : -1} aria-label={`${nameOf(piece)}. Turn it over`}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
          e.preventDefault()
          e.stopPropagation()
          wall.turn()
        }}
      >
        {back ? <div className="back"><Back key={piece.id + piece.text} piece={piece} wall={wall} /></div> : <PieceArt piece={{ ...bare(piece), size: k }} />}
      </div>
    </div>
  )
}

/** All of them, small, in the order they were hung. Run a finger along and they riffle past. */
function Riffle({ pieces, wall }: { pieces: Piece[]; wall: WallState }) {
  const el = useRef<HTMLDivElement>(null)
  const { front, lit } = wall
  const run = (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    const box = el.current!.getBoundingClientRect()
    const pick = (x: number) => wall.show(pieces[clamp(Math.floor(((x - box.left) / box.width) * pieces.length), 0, pieces.length - 1)].id)
    pick(e.clientX)
    follow(e, { move: ({ x }) => pick(x), end: () => undefined })
  }
  return (
    <div className="s-riffle" data-own>
      <div ref={el} onPointerDown={run} style={{ width: `min(100%, ${pieces.length * 52}px)` }}>
        {pieces.map((x) => (
          <span key={x.id} className="mini" data-today={lit?.id === x.id || undefined} data-front={front?.id === x.id || undefined} style={x.kind === 'line' ? posterOf(x.id) : undefined}>
            {x.kind === 'picture' ? <img src={pictureUrl(x.picture!)} alt="" draggable={false} /> : x.kind === 'postcard' ? <View id={x.card!} /> : <span>{x.text}</span>}
          </span>
        ))}
      </div>
    </div>
  )
}
