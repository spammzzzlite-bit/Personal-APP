import { follow, type Move } from './touch'

/** What you can take hold of. The arrow keys do the same. */
export function Knob({ label, at, value, least, most, says, words, along, water, onMove, onEnd, onKey }: {
  label: string; at: [number, number]; value: number; least: number; most: number; says: string; words: string | null; along: boolean; water?: boolean
  onMove: (m: Move) => void; onEnd: (moved: boolean) => void; onKey: (by: number, far: boolean) => void
}) {
  return (
    <span
      className="s-knob" data-along={along || undefined} data-water={water || undefined} role="slider" tabIndex={0} data-arrows aria-label={label} aria-valuemin={least} aria-valuemax={most} aria-valuenow={value} aria-valuetext={says} style={{ left: at[0], top: at[1] }}
      onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.focus({ preventScroll: true }); follow(e, { move: onMove, end: (_, moved) => onEnd(moved) }) }}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
        if (!by) return
        e.preventDefault()
        e.stopPropagation()
        onKey(by, e.key === 'ArrowUp' || e.key === 'ArrowDown')
      }}
    ><i />{words && <b className="s-hand">{words}</b>}</span>
  )
}
