/** How wide the stairs are drawn, and how high the highest can get. */
export const stairsWidth = 800
export const stairsHeight = 420

/**
 * A month of spending as stairs: a step a day, each as high as all that is spent until then. `steps` are shares of the
 * height, up to today. Stands on y = 0. Without anything spent there is only the outline of a few steps.
 */
export function Stairs({ steps, days, lifted }: { steps: number[]; days: number; lifted?: boolean }) {
  const w = stairsWidth / Math.max(1, days)
  const y = (v: number) => (-v * stairsHeight).toFixed(1)
  if (!steps.some((v) => v > 0)) {
    const d = Array.from({ length: 6 }, (_, i) => `V${y((i + 1) * 0.09)}H${(((i + 1) * stairsWidth) / 6).toFixed(1)}`).join('')
    return <path className="stairs-room" d={`M0 0${d}V0`} />
  }
  const top = steps.map((v, i) => `V${y(v)}H${((i + 1) * w).toFixed(1)}`).join('')
  return (
    <g className="stairs" data-lifted={lifted || undefined}>
      <path className="stairs-body" d={`M0 10V0${top}V10Z`} />
      {/* Each day's own part of its step is the stronger colour. */}
      {steps.map((v, i) => { const was = i ? steps[i - 1] : 0; return v > was && <rect key={i} className="stairs-rise" x={i * w} y={y(v)} width={Math.max(2, w - 1)} height={Math.max(2, (v - was) * stairsHeight)} /> })}
      <path className="stairs-edge" d={`M0 0${top}`} />
    </g>
  )
}
