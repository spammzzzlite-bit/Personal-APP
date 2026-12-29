import { useRef } from 'react'
import type { MotionValue } from 'motion/react'
import { folding, type Fold } from '../desk/fold'
import '../desk/fold.css'
import { progress, smooth, useFrame } from '../motion'

/** How much of the quiet ground is there: 1 on a page, 0 on the main page. */
export const veil = (open: MotionValue<number>) => smooth(progress(open.get(), 0.08, 0.7))

/** The ground of a page, with its header and its words, and a fine line where the plate of the drawing begins. */
export function Folded({ fold, w, h, t = 1 }: { fold: Fold; w: number; h: number; t?: number }) {
  const { band, wide, tall } = folding(fold, w, h, t)
  return <div className="fill fold" aria-hidden="true"><i style={{ width: w, height: band }} />{tall > 0 && <i style={{ top: band - 1, width: wide, height: tall - band + 1 }} />}</div>
}

/** What every page stands on: a plate, and the ground around its words in the corner. */
export function Desk({ open, fold, w, h }: { open: MotionValue<number>[]; fold: Fold | null; w: number; h: number }) {
  const el = useRef<HTMLDivElement>(null)
  const last = useRef(-1)
  useFrame(() => {
    const v = Math.max(...open.map(veil))
    if (v === last.current) return
    last.current = v
    el.current!.style.opacity = String(v)
    el.current!.style.visibility = v ? 'visible' : 'hidden'
  })
  return <div ref={el} className="layer health-desk">{fold && <Folded fold={fold} w={w} h={h} />}</div>
}
