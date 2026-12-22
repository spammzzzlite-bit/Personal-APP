import { useEffect, useRef } from 'react'
import type { Stage } from '../layout'
import { useFrame } from '../motion'
import { placeIds, type At, type Stands } from './sides'

/** The scene leans with the pointer, and the face turns towards it. Returns a ref for the face. */
export function useLean(inside: boolean, reduced: boolean, stage: Stage, at: At, stands: Stands) {
  const gaze = useRef<SVGGElement>(null)
  const to = useRef({ x: 0, y: 0 })
  const now = useRef({ x: 0, y: 0 })
  const last = useRef('')

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      to.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 }
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame((dt) => {
    const goal = inside && !reduced ? to.current : { x: 0, y: 0 }
    const pull = 1 - Math.exp(-dt * 7)
    now.current.x += (goal.x - now.current.x) * pull
    now.current.y += (goal.y - now.current.y) * pull
    // Where your eyes are on the page, from -1 to 1.
    const eyes = { x: 0, y: 0 }
    for (const id of placeIds) {
      const w = at[id].get()
      if (Math.abs(w) < 0.001) continue
      const { x, y, scale } = stands[id].figure()
      eyes.x += w * ((x / stage.w) * 2 - 1)
      eyes.y += w * (((y - 745 * scale) / stage.h) * 2 - 1)
    }
    const key = `${now.current.x.toFixed(3)},${now.current.y.toFixed(3)},${eyes.x.toFixed(3)},${eyes.y.toFixed(3)}`
    if (key === last.current) return
    last.current = key
    const root = document.querySelector<HTMLElement>('[data-area="health"]')
    root?.style.setProperty('--lean', now.current.x.toFixed(3))
    const look = { x: Math.max(-1.3, Math.min(1.3, now.current.x - eyes.x)), y: Math.max(-1.3, Math.min(1.3, now.current.y - eyes.y)) }
    gaze.current?.setAttribute('transform', `translate(${(look.x * 4.6).toFixed(2)} ${(look.y * 2.2).toFixed(2)})`)
  })
  return gaze
}
