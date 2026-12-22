/** [x, y] is a smooth point; [x, y, 1] is a corner. */
export type Pt = [number, number] | [number, number, 1]

const n = (v: number) => Math.round(v * 100) / 100

/** Draws a closed curve through every point (Catmull-Rom), breaking the tangent at corners. */
export function shape(points: Pt[], tension = 0.17): string {
  const count = points.length
  const at = (i: number) => points[(i + count) % count]
  let d = `M${n(points[0][0])} ${n(points[0][1])}`
  for (let i = 0; i < count; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const c1x = p1[0] + (p2[0] - (p1[2] ? p1[0] : p0[0])) * tension
    const c1y = p1[1] + (p2[1] - (p1[2] ? p1[1] : p0[1])) * tension
    const c2x = p2[0] - ((p2[2] ? p2[0] : p3[0]) - p1[0]) * tension
    const c2y = p2[1] - ((p2[2] ? p2[1] : p3[1]) - p1[1]) * tension
    d += `C${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(p2[0])} ${n(p2[1])}`
  }
  return d + 'Z'
}

export function centre(points: Pt[]): [number, number] {
  const sum = points.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0])
  return [sum[0] / points.length, sum[1] / points.length]
}
