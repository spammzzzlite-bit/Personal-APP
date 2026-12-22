import { memo, useCallback, useRef } from 'react'
import type { MotionValue } from 'motion/react'
import type { PanelDef } from './panels'
import type { Point } from './illustrations/types'
import { HEADER, NAME_LINE, pose, type Layout } from './layout'
import { useFrame } from './motion'

interface Props {
  panel: PanelDef
  index: number
  layout: Layout
  em: number
  left: MotionValue<number>
  right: MotionValue<number>
  /** 0 on the home page, 1 while a panel is full screen. */
  opened: MotionValue<number>
  cursor: () => Point | null
  active: boolean
  open: boolean
  hidden: boolean
  reduced: boolean
  onPoint: (id: string) => void
  onFocus: (id: string) => void
  onOpen: (id: string) => void
}

export const Panel = memo(function Panel(props: Props) {
  const { panel, index, layout, em, left, right, opened, cursor, active, open, hidden, reduced } = props
  const { Illustration, narrow = false } = panel
  const root = useRef<HTMLElement>(null)
  const name = useRef<HTMLHeadingElement>(null)
  const note = useRef<HTMLParagraphElement>(null)
  const hit = useRef<HTMLButtonElement>(null)
  const last = useRef('')

  const read = useCallback(() => {
    const w = Math.max(0, right.get() - left.get())
    const p = pose(layout, w, narrow, em)
    return { w, h: p.artHeight, floor: layout.H, wide: p.wide }
  }, [left, right, layout, narrow, em])

  const pointer = useCallback(() => {
    const p = active ? cursor() : null
    return p && { x: p.x - left.get(), y: p.y }
  }, [active, cursor, left])

  useFrame(() => {
    const x = left.get()
    const w = Math.max(0, right.get() - x)
    const lift = opened.get()
    const key = `${x},${w},${lift},${open},${layout.W},${layout.H},${em}`
    if (key === last.current) return
    last.current = key
    const p = pose(layout, w, narrow, em).name
    root.current!.style.transform = `translate3d(${x}px,0,0)`
    hit.current!.style.width = `${w}px`
    const rise = open || lift > 0.001 ? HEADER * 0.9 * lift : 0
    name.current!.style.transform =
      `translate(${p.x}px,${p.y - rise}px) rotate(${p.angle}deg) scale(${p.size / layout.size.wide})`
    note.current!.style.transform = `translate(${p.x}px,${p.y - rise + p.size * NAME_LINE}px)`
    note.current!.style.opacity = open ? String(Math.max(0, lift * 2 - 1)) : '0'
  })

  return (
    <section
      ref={root}
      className="panel"
      inert={hidden}
      aria-label={panel.name}
      style={{ background: panel.color, color: panel.text, zIndex: index + 1 }}
      onPointerMove={() => props.onPoint(panel.id)}
      onClick={() => props.onOpen(panel.id)}
    >
      <svg className="art" aria-hidden="true">
        <Illustration read={read} pointer={pointer} active={active} reduced={reduced} />
      </svg>
      <h2 ref={name} className="name" style={{ fontSize: layout.size.wide }}>
        {panel.name}
      </h2>
      <p ref={note} className="note" aria-hidden={!open}>
        Not built yet
      </p>
      <button
        ref={hit}
        type="button"
        className="hit"
        data-panel={panel.id}
        aria-label={`Open ${panel.name}`}
        tabIndex={open ? -1 : 0}
        onFocus={() => props.onFocus(panel.id)}
      />
    </section>
  )
})
