import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { World } from '../anything/world'
import { Ask, type Asking } from '../front/Ask'
import { homeOf, type Facts } from '../front/facts'

/** The evening's questions in a narrow window: one to a screen, each in the pigment of its field. What they ask and save is front/Ask.tsx. */
export function SmallWalk({ world, it, asking, onKey }: { world: World; it: Facts; asking: Asking; onKey: (e: KeyboardEvent) => boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const { innerWidth: w, innerHeight } = window
  const [h, setH] = useState(innerHeight)
  // Without what the phone keeps free at its top and its foot.
  useLayoutEffect(() => { const own = el.current!.clientHeight; if (own) setH(own) }, [w, innerHeight])
  const latest = useRef(onKey)
  latest.current = onKey
  useEffect(() => {
    // After the question itself, and before the page, for which letters begin a to-do.
    const key = (e: KeyboardEvent) => { if (latest.current(e)) e.stopPropagation() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  return createPortal(
    <div className="front s-walk" role="dialog" aria-modal="true" aria-label="Write the day down">
      <section className={`field f-${homeOf[asking.what]}`} data-field={homeOf[asking.what]}>
        <div ref={el} className="s-walk-in"><Ask key={asking.what} {...asking} slim w={w} h={h} k={1} shown={1} world={world} it={it} /></div>
      </section>
    </div>,
    document.body,
  )
}
