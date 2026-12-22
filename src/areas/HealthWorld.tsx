import type { Stage } from '../layout'
import { ground } from '../layout'
import type { Snapshot } from '../data/derive'
import { clock } from '../data/derive'
import { macroTargets, stepGoal, weights } from '../data/sample'
import type { Group } from '../art/figureShapes'
import { Figure } from '../art/Figure'
import { Capsule, Print, Shaker } from '../art/Gym'

/** The gym: you on the scale, your back in the mirror, and the day's fuel on the shelf. */
export function healthPlaces(s: Stage) {
  const floor = ground(s).inside
  const height = floor - 44 - 206
  return { floor, figure: { x: s.w * 0.165, y: floor - 44, scale: height / 800 }, mirror: { x: s.w * 0.275, w: s.w * 0.185 } }
}

interface Props {
  stage: Stage
  data: Snapshot
  heat: Partial<Record<Group, number>>
  picked: Group | null
  onPick: (g: Group | null) => void
}

export function HealthWorld({ stage, data, heat, picked, onPick }: Props) {
  const { floor, figure, mirror } = healthPlaces(stage)
  const left = stage.w * 0.515
  const right = stage.w - 48
  const split = left + (right - left) * 0.52
  const top = 214
  const room = floor - top
  const shelf = top + 40 + 222
  // Spare height on taller windows is shared above and below the steps.
  const trail = shelf + 84 + Math.max(0, room - 456) / 2
  const kg = weights[weights.length - 1]

  // Weight
  const box = { x: split, y: top + 62, w: right - split - 8, h: 74 }
  const lo = Math.min(...weights)
  const hi = Math.max(...weights)
  const points = weights.map((v, i) => [box.x + (i / (weights.length - 1)) * box.w, box.y + (1 - (v - lo) / (hi - lo)) * box.h] as const)

  // Steps
  const prints = 20
  const walked = (data.steps / stepGoal) * prints
  const path = (i: number) => {
    const t = i / (prints - 1)
    return { x: left + 26 + t * (right - left - 60), y: trail + 65 - Math.sin(t * Math.PI * 1.6) * 10 + (i % 2 ? 13 : -13) }
  }

  const macros = [
    ['Protein', data.macros.protein, macroTargets.protein, 'var(--college)'],
    ['Carbs', data.macros.carbs, macroTargets.carbs, 'var(--money)'],
    ['Fat', data.macros.fat, macroTargets.fat, 'var(--paper)'],
  ] as const
  const gap = (split - left - 60) / 3
  const pillRow = shelf + 2
  const pillGap = (right - split) / 4

  return (
    <>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <rect x={mirror.x} y={196} width={mirror.w} height={floor - 206} rx={18} fill="var(--health-deep)" />
        <rect x={mirror.x + 9} y={205} width={mirror.w - 18} height={floor - 224} rx={11} fill="var(--health-soft)" />
        <path
          d={`M${mirror.x + 34} ${300}L${mirror.x + 92} ${226}M${mirror.x + 34} ${338}L${mirror.x + 66} ${297}`}
          stroke="var(--paper)" strokeWidth={6} strokeLinecap="round" opacity={0.6}
        />
        <g transform={`translate(${mirror.x + mirror.w / 2} ${floor - 26}) scale(${figure.scale * 0.95})`}>
          <g transform="translate(0 -800)">
            <Figure view="back" heat={heat} picked={picked} onPick={onPick} />
          </g>
        </g>

        <g transform={`translate(${figure.x} ${floor})`}>
          <rect x={-92} y={-44} width={184} height={46} rx={10} fill="var(--line)" />
          <rect x={-46} y={-35} width={92} height={28} rx={5} fill="var(--heat)" />
          <text x={0} y={-14} className="scale-read">{kg.toFixed(1)}</text>
        </g>

        <rect x={left} y={shelf} width={split - left - 60} height={8} rx={4} fill="var(--line)" />
        {macros.map(([name, value, target, color], i) => (
          <g key={name} transform={`translate(${left + gap * i + (gap - 92) / 2} ${shelf})`}>
            <Shaker share={value / target} color={color} id={`shaker-${name}`} />
          </g>
        ))}

        <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r={9} fill="var(--heat)" stroke="currentColor" strokeWidth={4} />

        <text x={points[0][0]} y={points[0][1] - 16} className="weight-read">{weights[0].toFixed(1)}</text>
        <text x={points[points.length - 1][0] + 8} y={points[points.length - 1][1] + 30} className="weight-read" textAnchor="end">{kg.toFixed(1)} kg</text>

        {data.supplements.map((s, i) => (
          <g key={s.name} transform={`translate(${split + pillGap * (i + 0.5)} ${pillRow - 46}) scale(.84)`}>
            <Capsule taken={s.taken} color={i % 2 ? 'var(--money)' : 'var(--college)'} />
          </g>
        ))}

        {Array.from({ length: prints }, (_, i) => {
          const { x, y } = path(i)
          return (
            <g key={i} transform={`translate(${x} ${y}) rotate(${84 + (i % 2 ? 6 : -4)}) scale(.92)`}>
              <Print filled={i + 0.5 < walked} />
            </g>
          )
        })}
      </svg>

      <h2 className="thing" style={{ left, top }}>Macros</h2>
      {macros.map(([name, value, target], i) => (
        <p key={name} className="under" style={{ left: left + gap * i, width: gap, top: shelf + 18 }}>
          <b>{name}</b>
          {value} of {target} g
        </p>
      ))}
      <h2 className="thing" style={{ left: split, top }}>Weight</h2>
      <p className="aside" style={{ right: 48, top: top + 4 }}>{(weights[0] - kg).toFixed(1)} kg down in 2 weeks</p>
      <h2 className="thing" style={{ left: split, top: pillRow - 118 }}>Supplements</h2>
      {data.supplements.map((s, i) => (
        <p key={s.name} className="under" style={{ left: split + pillGap * i - 10, width: pillGap + 20, top: shelf + 18 }}>
          <b>{s.name}</b>
          {s.taken ? 'taken' : clock(s.at)}
        </p>
      ))}
      <h2 className="thing" style={{ left, top: trail }}>Steps</h2>
      <p className="aside" style={{ right: 48, top: trail + 4 }}>
        {data.steps.toLocaleString()} of {stepGoal.toLocaleString()}
      </p>
    </>
  )
}
