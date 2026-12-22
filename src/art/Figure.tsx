import { memo, type CSSProperties, type Ref } from 'react'
import { shape, type Pt } from './smooth'
import * as F from './figureShapes'
import type { Plate } from './figureShapes'
import type { Muscle } from '../health/muscles'

const cut = (list: Plate[], view: string) => list.map((p, i) => ({ ...p, d: shape(p.points), id: `cut-${view}-${i}` }))
const plates = { front: cut(F.front, 'front'), back: cut(F.back, 'back') }
const part = (points: Pt[]) => shape(points)
const d = {
  torso: part(F.torso), arm: part(F.arm), seat: part(F.seat), palm: part(F.palm),
  skull: part(F.skull), face: part(F.face), cheek: part(F.cheek), ears: part(F.ears), hair: part(F.hair),
  brow: part(F.brow), eye: part(F.eye), nape: part(F.nape), neck: part(F.neck),
  shoe: { front: part(F.shoe.front), back: part(F.shoe.back) },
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
  /** The colour class of each muscle: 'c0' (today) to 'c4', or 'hot' while it is being picked. */
  tones: Partial<Record<Muscle, string>>
  /** Pointed at, here or in its label. */
  near?: Muscle | null
  onNear?: (muscle: Muscle | null) => void
  onPick?: (muscle: Muscle) => void
  /** The features that turn towards the pointer. */
  gaze?: Ref<SVGGElement>
  /** For tiny figures: flat colours, no light. */
  plain?: boolean
}

/** 800 units tall, feet at y = 800, centred on x = 0. */
export const Figure = memo(function Figure({ view, tones, near = null, onNear, onPick, gaze, plain }: Props) {
  const draw = (arm: boolean) =>
    plates[view].map((p) => {
      if (!!p.arm !== arm) return null
      const muscle = p.group === 'none' ? null : p.group
      const live = muscle && onPick
      return (
        <g
          key={p.id}
          className={`plate ${(muscle && tones[muscle]) ?? 'rest'}${live ? ' live' : ''}`}
          data-near={(muscle && muscle === near) || undefined}
          onPointerEnter={live ? () => onNear?.(muscle) : undefined}
          onClick={live ? () => onPick(muscle) : undefined}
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
    <g className={plain ? 'figure plain' : 'figure'} onPointerLeave={onNear && (() => onNear(null))}>
      {both(() => (
        <>
          <path d={d.torso} />
          {view === 'back' && <path d={d.seat} />}
          {draw(false)}
          <path className="shoe" d={d.shoe[view]} />
          <path className="sole" d={view === 'front' ? F.shoe.sole : F.shoe.heel} />
          <path className="lace" d={view === 'front' ? F.shoe.lace : F.shoe.tab} />
          <g transform={`rotate(${F.shoulder.turn} ${F.shoulder.x} ${F.shoulder.y})`}>
            <path d={d.arm} />
            <path className="hand-line" d={F.fingers} />
            <path className="hand" d={F.fingers} />
            <path className="skin" d={d.palm} />
            {draw(true)}
          </g>
        </>
      ))}
      {view === 'front' ? (
        <>
          <path d={d.skull} />
          <path className="skin-shade" d={d.ears} />
          <path className="skin-shade" d={d.ears} transform="scale(-1 1)" />
          <path className="skin" d={d.face} />
          <g className="cheek">
            <path className="skin-shade" d={d.cheek} />
          </g>
          <g ref={gaze}>
            <path className="skin-shade" d={F.nose} />
            {[1, -1].map((s) => (
              <g key={s} transform={`scale(${s} 1)`}>
                <path d={d.brow} />
                <path d={d.eye} />
              </g>
            ))}
            <path className="mouth" d={F.mouth} />
            <path className="mouth soft" d={F.lip} />
          </g>
          <path d={d.hair} />
          <path className="strands" d={F.strands} />
        </>
      ) : (
        <>
          <path d={d.neck} stroke="var(--ink)" strokeWidth={6} />
          <path className="skin" d={d.neck} />
          <path className="nape" d={F.napeLine} />
          <path className="skin-shade" d={d.ears} />
          <path className="skin-shade" d={d.ears} transform="scale(-1 1)" />
          <path className="hair-back" d={d.nape} />
          <path className="strands" d="M-20 20Q-6 4 16 4M-24 34Q-8 16 22 16M-24 50Q-4 32 26 32" />
        </>
      )}
    </g>
  )
})
