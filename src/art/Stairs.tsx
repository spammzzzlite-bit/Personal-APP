/** How high the highest step can get. */
export const stairsHeight = 420

/**
 * A month of spending as stairs: a step a day, each as high as all that is spent until then. `steps` are shares of the
 * height, up to today. `wide` is the whole month. Stands on y = 0. Without anything spent there is only the outline of a few steps.
 */
export function Stairs({ steps, days, wide, lifted }: { steps: number[]; days: number; wide: number; lifted?: boolean }) {
  const w = wide / Math.max(1, days)
  const y = (v: number) => (-v * stairsHeight).toFixed(1)
  if (!steps.some((v) => v > 0)) {
    const d = Array.from({ length: 6 }, (_, i) => `V${y((i + 1) * 0.09)}H${(((i + 1) * wide) / 6).toFixed(1)}`).join('')
    return <path className="stairs-room" d={`M0 0${d}V0`} />
  }
  const top = steps.map((v, i) => `V${y(v)}H${((i + 1) * w).toFixed(1)}`).join('')
  return (
    <g className="stairs" data-lifted={lifted || undefined}>
      <path className="stairs-body" d={`M0 10V0${top}V10Z`} />
      {/* Each day's own part of its step is the stronger colour. */}
      {steps.map((v, i) => { const was = i ? steps[i - 1] : 0; return v > was && <rect key={i} className="stairs-rise" x={i * w} y={y(v)} width={Math.max(2, w - 1)} height={Math.max(2, (v - was) * stairsHeight)} /> })}
      {/* The days still to come. */}
      <path className="stairs-ahead" d={`M${(steps.length * w).toFixed(1)} -3H${wide.toFixed(1)}`} strokeDasharray={`2 ${(w - 2).toFixed(2)}`} />
      <path className="stairs-edge" d={`M0 0${top}`} />
    </g>
  )
}
