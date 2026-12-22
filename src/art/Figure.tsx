import { memo, type ReactNode } from 'react'
import { shape } from './smooth'
import * as F from './figureShapes'
import type { Group, Plate } from './figureShapes'

const d = {
  torso: shape(F.torso), arm: shape(F.arm), head: shape(F.head), seat: shape(F.seat),
  face: shape(F.face), brow: shape(F.brow),
}
const plates = {
  front: F.front.map((p) => ({ ...p, d: shape(p.points) })),
  back: F.back.map((p) => ({ ...p, d: shape(p.points) })),
}

interface Props {
  view: 'front' | 'back'
  /** 0 to 1 for each muscle: how recently it was trained. */
  heat: Partial<Record<Group, number>>
  picked?: Group | null
  onPick?: (group: Group | null) => void
}

/** 800 units tall, feet at y = 800, centred on x = 0. */
export const Figure = memo(function Figure({ view, heat, picked = null, onPick }: Props) {
  const list = plates[view]
  const fill = ({ group }: Plate) => {
    const amount = group === 'none' ? 0 : Math.round((heat[group] ?? 0) * 100)
    return amount ? `color-mix(in oklab, var(--fresh) ${amount}%, var(--flesh))` : 'var(--flesh)'
  }
  const draw = (arm: boolean) =>
    list.map((p, i) =>
      !!p.arm === arm ? (
        <path
          key={i}
          d={p.d}
          fill={fill(p)}
          className={onPick && p.group !== 'none' ? 'muscle' : undefined}
          data-picked={(picked !== null && picked === p.group) || undefined}
          onPointerEnter={onPick && p.group !== 'none' ? () => onPick(p.group as Group) : undefined}
        />
      ) : null,
    )
  const both = (side: () => ReactNode) => [1, -1].map((s) => <g key={s} transform={`scale(${s} 1)`}>{side()}</g>)

  return (
    <g onPointerLeave={onPick && (() => onPick(null))} fill="var(--line)">
      {both(() => (
        <>
          <path d={d.torso} />
          {view === 'back' && <path d={d.seat} />}
          {draw(false)}
          <g transform={`rotate(${F.shoulder.turn} ${F.shoulder.x} ${F.shoulder.y})`}>
            <path d={d.arm} />
            <path d={F.fingers} stroke="var(--line)" strokeWidth={7.4} strokeLinecap="round" fill="none" />
            {draw(true)}
          </g>
          <path d={d.head} />
        </>
      ))}
      {view === 'front' &&
        both(() => (
          <>
            <path d={d.face} fill="color-mix(in oklab, var(--fresh) 50%, var(--flesh))" />
            <path d={d.brow} fill="color-mix(in oklab, var(--fresh) 34%, var(--flesh))" />
          </>
        ))}
      {view === 'front' && (
        <path d="M0 50L6 66Q0 70 -6 66ZM-10 80Q0 77 10 80Q0 86 -10 80Z" fill="color-mix(in oklab, var(--fresh) 34%, var(--flesh))" />
      )}
    </g>
  )
})
