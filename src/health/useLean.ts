import { useEffect, useRef } from 'react'
import { useFrame } from '../motion'

/** The scene leans with the pointer, and the face turns towards it. Returns a ref for the face. */
export function useLean(inside: boolean, reduced: boolean) {
  const gaze = useRef<SVGGElement>(null)
  const to = useRef({ x: 0, y: 0 })
  const at = useRef({ x: 0, y: 0 })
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
    at.current.x += (goal.x - at.current.x) * pull
    at.current.y += (goal.y - at.current.y) * pull
    const key = `${at.current.x.toFixed(3)},${at.current.y.toFixed(3)}`
    if (key === last.current) return
    last.current = key
    const root = document.querySelector<HTMLElement>('[data-area="health"]')
    root?.style.setProperty('--lean', at.current.x.toFixed(3))
    // The body stands left of the middle, and its eyes are near the top.
    gaze.current?.setAttribute('transform', `translate(${((at.current.x + 0.19) * 4.6).toFixed(2)} ${((at.current.y + 0.62) * 2.2).toFixed(2)})`)
  })
  return gaze
}
