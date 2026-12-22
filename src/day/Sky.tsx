import { useRef } from 'react'
import type { MotionValue } from 'motion/react'
import { progress, useFrame } from '../motion'
import { ground, skyAt, type Stage } from '../layout'

const stars = Array.from({ length: 46 }, (_, i) => ({
  x: ((i * 0.61803) % 1),
  y: ((i * 0.7548 + 0.1) % 1),
  r: i % 9 === 0 ? 2.6 : i % 3 === 0 ? 1.8 : 1.2,
}))

interface Props {
  stage: Stage
  hour: MotionValue<number>
  onGrab: (e: React.PointerEvent) => void
}

/** The sky behind the hills. The sun or moon stands above the current hour and can be dragged. */
export function Sky({ stage, hour, onGrab }: Props) {
  const sun = useRef<SVGGElement>(null)
  const moon = useRef<SVGGElement>(null)
  const night = useRef<SVGGElement>(null)
  const last = useRef('')

  useFrame(() => {
    const h = hour.get()
    const key = `${h.toFixed(3)},${stage.w},${stage.h}`
    if (key === last.current) return
    last.current = key
    const at = skyAt(stage, h)
    const dark = h < 12 ? 1 - progress(h, 4.8, 6) : progress(h, 19.9, 21)
    sun.current!.setAttribute('transform', `translate(${at.x} ${at.sun})`)
    sun.current!.style.visibility = dark > 0.6 ? 'hidden' : 'visible'
    sun.current!.style.opacity = String(1 - progress(dark, 0, 0.6))
    moon.current!.setAttribute('transform', `translate(${at.x} ${at.moon})`)
    moon.current!.style.opacity = String(dark)
    moon.current!.style.visibility = dark < 0.02 ? 'hidden' : 'visible'
    night.current!.style.opacity = String(dark)
  })

  const g = ground(stage).home
  const far = `M-20 ${stage.h}V${g - 96}C${stage.w * 0.1} ${g - 196} ${stage.w * 0.22} ${g - 60} ${stage.w * 0.34} ${g - 122}S${stage.w * 0.56} ${g - 96} ${stage.w * 0.67} ${g - 158}S${stage.w * 0.9} ${g - 64} ${stage.w + 20} ${g - 176}V${stage.h}Z`
  return (
    <svg className="fill sky" width={stage.w} height={stage.h} aria-hidden="true">
      <g ref={night} fill="var(--on-sky)">
        {stars.map((s, i) => (
          <circle key={i} cx={s.x * stage.w} cy={84 + s.y * (g - 260)} r={s.r} opacity={0.55} />
        ))}
      </g>
      <g ref={sun} className="orb" onPointerDown={onGrab}>
        <circle r={92} fill="var(--sun)" />
      </g>
      <g ref={moon} className="orb" onPointerDown={onGrab}>
        <circle r={60} fill="transparent" />
        <path d="M18 -55A58 58 0 1 0 52 26A47 47 0 0 1 18 -55Z" fill="var(--sun)" />
      </g>
      <path d={far} fill="var(--haze)" />
    </svg>
  )
}
