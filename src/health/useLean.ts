import { useEffect, useRef } from 'react'
import { useFrame } from '../motion'

/** The scenery of the places that still have one leans with the pointer. */
export function useLean(inside: boolean, reduced: boolean) {
  const to = useRef(0)
  const now = useRef(0)
  const last = useRef('')

  useEffect(() => {
    const onMove = (e: PointerEvent) => (to.current = (e.clientX / window.innerWidth) * 2 - 1)
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame((dt) => {
    now.current += ((inside && !reduced ? to.current : 0) - now.current) * (1 - Math.exp(-dt * 7))
    const key = now.current.toFixed(3)
    if (key === last.current) return
    last.current = key
    document.querySelector<HTMLElement>('[data-area="health"]')?.style.setProperty('--lean', key)
  })
}
