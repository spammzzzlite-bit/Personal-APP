import type { PanelDef } from './panels'
import { clamp, lerp, progress } from './motion'

export const HEADER = 72
export const PAD = 20
/** Line height of panel names, in em. */
export const NAME_LINE = 0.92

export interface Layout {
  W: number
  H: number
  /** Width of the thin "New module" strip. */
  narrow: number
  /** An ordinary panel at rest, squeezed, and widened. */
  rest: number
  squeezed: number
  wide: number
  /** Font sizes of names in those three states. */
  size: { rest: number; squeezed: number; wide: number }
  /** Longest name, in em. */
  em: number
}

export function computeLayout(W: number, H: number, panels: PanelDef[], em: Record<string, number>): Layout {
  const regular = panels.filter((p) => !p.narrow)
  const narrowCount = panels.length - regular.length
  const narrow = clamp(W * 0.05, 56, 92)
  const rest = (W - narrow * narrowCount) / regular.length
  // Squeezed strips give way as modules are added, so the widened panel always keeps over half.
  const others = regular.length - 1
  const squeezed = Math.min(W * 0.088, (W * 0.42) / Math.max(1, others), rest)
  const wide = W - narrow * narrowCount - squeezed * others
  const longest = Math.max(...regular.map((p) => em[p.id]))
  const all = Math.max(...panels.map((p) => em[p.id]))
  return {
    W, H, narrow, rest, squeezed, wide, em: longest,
    size: {
      rest: Math.min((rest - PAD * 2) / longest, H * 0.16),
      squeezed: Math.min(squeezed * 0.86, (H * 0.5) / longest),
      wide: Math.min(H * 0.2, (wide - PAD * 2) / all),
    },
  }
}

/** Left edge of every panel, plus the right edge of the last one. */
export function edges(l: Layout, panels: PanelDef[], active: string | null, open: string | null): number[] {
  if (open) {
    const at = panels.findIndex((p) => p.id === open)
    return [...panels.map((_, i) => (i <= at ? 0 : l.W)), l.W]
  }
  const widened = panels.find((p) => p.id === active)
  const widths = panels.map((p) => {
    if (!widened) return p.narrow ? l.narrow : l.rest
    if (p === widened) return 0
    return p.narrow ? l.narrow : l.squeezed
  })
  if (widened) widths[panels.indexOf(widened)] = l.W - widths.reduce((a, b) => a + b, 0)
  let x = 0
  return [0, ...widths.map((w) => (x += w))]
}

/**
 * Everything inside a panel follows from its current width, so names and artwork are always
 * exactly in step with the edges and closing is opening in reverse.
 */
export function pose(l: Layout, w: number, narrowPanel: boolean, nameEm: number) {
  const strip = narrowPanel ? l.narrow : l.squeezed
  const upright = progress(w, strip, l.rest)
  const wide = progress(w, l.rest, l.wide)
  const stripSize = narrowPanel ? Math.min(strip * 0.68, (l.H * 0.5) / nameEm) : l.size.squeezed
  const size = w < l.rest ? lerp(stripSize, l.size.rest, upright) : lerp(l.size.rest, l.size.wide, wide)
  const top = HEADER + 14
  // Turned 90 degrees about its top-left corner, a name reads downwards like a book spine.
  const turned = 1 - upright
  const name = {
    size,
    angle: 90 * turned,
    x: lerp(PAD - size * 0.05, strip / 2 + (size * NAME_LINE) / 2, turned),
    y: lerp(top, HEADER + PAD, turned),
  }
  const full = l.H - top - l.size.wide * NAME_LINE - 14
  const short = l.H - HEADER - PAD - l.size.squeezed * l.em - 22
  return {
    name,
    wide,
    upright,
    artHeight: lerp(short, full, upright),
    nameBottom: lerp(l.H - short, name.y + size * NAME_LINE, upright),
  }
}
