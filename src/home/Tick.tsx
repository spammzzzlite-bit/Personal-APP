/** The circle at the top of a to-do on the floor: it happened. */
export function Tick({ done, title, x, y, onTick }: { done: boolean; title: string; x: number; y: number; onTick: () => void }) {
  return (
    <button type="button" className="tick" data-done={done || undefined} aria-label={done ? `${title} is not done after all` : `${title} is done`} style={{ left: x, top: y }} onPointerDown={(e) => e.stopPropagation()} onClick={onTick}>
      <svg width={30} height={30} viewBox="-15 -15 30 30" aria-hidden="true"><circle r={11.5} /><path d="M-5.5 0.5L-1.5 4.5L6 -4.5" /></svg>
    </button>
  )
}
