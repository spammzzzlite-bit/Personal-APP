import { memo, type CSSProperties } from 'react'
import { shape, type Pt } from './smooth'
import * as F from './figureShapes'
import type { Plate } from './figureShapes'
import type { Muscle } from '../health/muscles'

const cut = (list: Plate[], view: string) => list.map((p, i) => ({ ...p, d: shape(p.points), id: `cut-${view}-${i}` }))
const plates = { front: cut(F.front, 'front'), back: cut(F.back, 'back') }
const part = (points: Pt[]) => shape(points)
const d = {
  torso: part(F.torso), arm: part(F.arm), seat: part(F.seat), palm: part(F.palm), head: part(F.head), neck: part(F.neck),
  foot: { front: part(F.foot.front), back: part(F.foot.back) },
}

/** The outlines each muscle's light is cut to. Shared by every figure on the page. */
export const FigureCuts = memo(() => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    {[...plates.front, ...plates.back].map((p) => (
      <clipPath key={p.id} id={p.id}>
        <path d={p.d} />
      </clipPath>
    ))}
  </svg>
))

export type View = 'front' | 'back'
interface Props {
  view: View
  /** The colour class of each muscle: 'c0' (today, or most) to 'c4', or 'hot' while it is being picked. */
  tones: Partial<Record<Muscle, string>>
  /** Pointed at, here or in its label. */
  near?: Muscle | null
  onNear?: (muscle: Muscle | null) => void
  /** Pressed, and then every other one you go over without letting go. */
  onPress?: (muscle: Muscle) => void
  onStroke?: (muscle: Muscle) => void
  /** For tiny figures: flat colours, no light. */
  plain?: boolean
}

/** You, as an anatomy chart: 800 units tall, feet at y = 800, centred on x = 0. No face, so the muscles are all there is to see. */
export const Figure = memo(function Figure({ view, tones, near = null, onNear, onPress, onStroke, plain }: Props) {
  const draw = (arm: boolean) =>
    plates[view].map((p) => {
      if (!!p.arm !== arm) return null
      const muscle = p.group === 'none' ? null : p.group
      const live = muscle && onPress
      return (
        <g
          key={p.id}
          className={`plate ${muscle ? tones[muscle] ?? 'rest' : 'joint'}${live ? ' live' : ''}`}
          data-muscle={muscle ?? undefined}
          data-near={(muscle && muscle === near) || undefined}
          onPointerEnter={live ? (e) => { onNear?.(muscle); if (e.buttons & 1) onStroke?.(muscle) } : undefined}
          onPointerDown={live ? (e) => { if (!e.button) { e.preventDefault(); onPress(muscle) } } : undefined}
        >
          <path className="base" d={p.d} />
          {!plain && (
            <g clipPath={`url(#${p.id})`}>
              <path className="lit" d={p.d} />
            </g>
          )}
        </g>
      )
    })
  const both = (side: () => React.ReactNode) =>
    [1, -1].map((s) => (
      <g key={s} transform={`scale(${s} 1)`} style={{ '--side': s } as CSSProperties}>
        {side()}
      </g>
    ))

  return (
    <g className={plain ? 'figure plain' : 'figure'} data-near={near ? '' : undefined} onPointerLeave={onNear && (() => onNear(null))}>
      {both(() => (
        <>
          <path d={d.torso} />
          {view === 'back' && <path d={d.seat} />}
          {draw(false)}
          <path className="limb edge" d={d.foot[view]} />
          <g transform={`rotate(${F.shoulder.turn} ${F.shoulder.x} ${F.shoulder.y})`}>
            <path d={d.arm} />
            <path className="hand-line" d={F.fingers} />
            <path className="hand" d={F.fingers} />
            <path className="limb" d={d.palm} />
            {draw(true)}
          </g>
        </>
      ))}
      {view === 'back' && <path className="limb edge" d={d.neck} />}
      <path className="limb edge" d={d.head} />
    </g>
  )
})
