/** Things lying on a plate: they take up room, push each other aside and stay inside the edge. */
export interface Body {
  x: number
  y: number
  r: number
  /** In your hand, so nothing pushes it. */
  held?: boolean
}

/** One small step of making room. Returns how far the furthest one moved. */
export function settle(list: Body[], R: number, firmness = 0.35, pull = 0.012): number {
  const was = list.map((b) => [b.x, b.y])
  for (const b of list) {
    if (b.held) continue
    b.x -= b.x * pull
    b.y -= b.y * pull
  }
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const [a, b] = [list[i], list[j]]
      let [dx, dy] = [b.x - a.x, b.y - a.y]
      let d = Math.hypot(dx, dy)
      const need = (a.r + b.r) * 0.98
      if (d >= need) continue
      if (d < 0.01) [dx, dy, d] = [Math.cos(i * 2.4 + j), Math.sin(i * 2.4 + j), 1]
      // The lighter one gives way more.
      const share = a.held ? 0 : b.held ? 1 : b.r ** 2 / (a.r ** 2 + b.r ** 2)
      const by = ((need - d) * firmness) / d
      a.x -= dx * by * share
      a.y -= dy * by * share
      b.x += dx * by * (1 - share)
      b.y += dy * by * (1 - share)
    }
  }
  let moved = 0
  list.forEach((b, i) => {
    if (b.held) return
    const [d, most] = [Math.hypot(b.x, b.y), Math.max(0, R - b.r)]
    if (d > most) {
      const to = most + (d - most) * (1 - firmness)
      b.x *= to / d
      b.y *= to / d
    }
    moved = Math.max(moved, Math.hypot(b.x - was[i][0], b.y - was[i][1]))
  })
  return moved
}

/** How big each thing is drawn: by its weight at first, then by how much of it you had. */
export function radii(list: { mass: number; times: number }[], R: number, { fill = 0.5, least = 0.19, most = 0.56 } = {}): number[] {
  const k = Math.sqrt((fill * R * R) / Math.max(1, list.reduce((sum, x) => sum + x.mass, 0)))
  const out = list.map((x) => Math.min(most * R, Math.max(least * R, k * Math.sqrt(x.mass))) * Math.sqrt(x.times))
  const area = out.reduce((sum, r) => sum + r * r, 0)
  const room = (list.length > 3 ? 0.62 : 0.7) * R * R
  return area > room ? out.map((r) => r * Math.sqrt(room / area)) : out
}

/** A calm arrangement, always the same for the same things. */
export function arrange(sizes: number[], R: number): Body[] {
  const list = sizes.map((r, i) => ({ r, x: sizes.length > 1 ? Math.cos(i * 2.4 + 2.6) * R * 0.5 : 0, y: sizes.length > 1 ? Math.sin(i * 2.4 + 2.6) * R * 0.5 : 0 }))
  for (let i = 0; i < 90; i++) settle(list, R, 0.5, 0.01)
  return list
}
