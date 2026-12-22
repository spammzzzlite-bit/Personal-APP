import type { ReactNode } from 'react'

/** What a supplement can look like. Like every id here, these are permanent. */
export const drawings = ['powder', 'capsule', 'softgel', 'tablet', 'drops', 'gummy', 'leaf', 'shaker'] as const
export type Drawing = (typeof drawings)[number]
export const drawingNames: Record<Drawing, string> = {
  powder: 'Scoop of powder', capsule: 'Capsule', softgel: 'Softgel', tablet: 'Tablet', drops: 'Drops', gummy: 'Gummy', leaf: 'Leaf', shaker: 'Shaker',
}
/** Colours of theirs, which are pigments in day/theme.ts. */
export const tints = ['white', 'gold', 'orange', 'pink', 'berry', 'crock', 'lime', 'green'] as const
export type Tint = (typeof tints)[number]
const paint = (tint: string) => `var(--food-${(tints as readonly string[]).includes(tint) ? tint : 'gold'})`

const art: Record<Drawing, (c: string) => ReactNode> = {
  powder: (c) => (
    <>
      <path className="ink" d="M20 4L54 -30" style={{ strokeWidth: 'calc(var(--w) * 3.2)' }} />
      <path d="M20 4L54 -30" stroke="var(--food-water)" strokeWidth={9} strokeLinecap="round" />
      <path className="ink" d="M-40 -4C-36 -30 -20 -20 -8 -38C4 -24 20 -28 26 -4Z" fill={c} />
      <path className="ink" d="M-44 -6H30L22 30Q20 38 12 38H-26Q-34 38 -36 30Z" fill="var(--food-water)" />
      <path className="ink thin" d="M-28 8V24" />
    </>
  ),
  capsule: (c) => (
    <g transform="rotate(-38)">
      <path className="ink" d="M0 -20H28A20 20 0 0 1 28 20H0Z" fill={c} />
      <path className="ink" d="M0 -20H-28A20 20 0 0 0 -28 20H0Z" fill="var(--food-cream)" />
      <path className="ink thin" d="M10 -9H27" stroke="var(--food-white)" />
    </g>
  ),
  softgel: (c) => (
    <g transform="rotate(-24)">
      <ellipse className="ink" rx={45} ry={27} fill={c} />
      <path d="M-28 -6C-22 -16 -8 -18 4 -18" stroke="var(--food-white)" strokeWidth={8} strokeLinecap="round" fill="none" opacity={0.85} />
    </g>
  ),
  tablet: (c) => (
    <g transform="rotate(-14)">
      <ellipse className="ink" cy={7} rx={42} ry={30} fill={c} />
      <ellipse className="ink" cy={-5} rx={42} ry={30} fill={c} />
      <path className="ink thin" d="M-27 -8L27 -2" />
    </g>
  ),
  drops: (c) => (
    <>
      <path className="ink" d="M-9 -44C14 -14 24 -2 24 14A33 33 0 0 1 -42 14C-42 -2 -32 -14 -9 -44Z" fill={c} />
      <path d="M-27 14A18 18 0 0 0 -13 31" stroke="var(--food-white)" strokeWidth={7} strokeLinecap="round" fill="none" />
      <path className="ink" d="M36 -34C46 -20 49 -16 49 -9A13 13 0 0 1 23 -9C23 -16 26 -20 36 -34Z" fill={c} />
    </>
  ),
  gummy: (c) => (
    <>
      <path className="ink" d="M-20 -26A12 12 0 0 1 -4 -40Q0 -42 4 -40A12 12 0 0 1 20 -26Q22 -12 14 -6Q30 -8 34 2Q36 12 22 12Q24 22 32 26Q38 36 26 40Q12 42 8 32H-8Q-12 42 -26 40Q-38 36 -32 26Q-24 22 -22 12Q-36 12 -34 2Q-30 -8 -14 -6Q-22 -12 -20 -26Z" fill={c} />
      <path className="ink thin" d="M-7 -24V-23M7 -24V-23M-4 -15Q0 -12 4 -15" />
    </>
  ),
  leaf: (c) => (
    <>
      <path className="ink" d="M-38 36C-48 -8 -14 -42 42 -40C44 10 12 44 -38 36Z" fill={c} />
      <path className="ink thin" d="M-46 44C-24 20 0 -4 24 -22M-14 12L-18 -12M4 -5L24 0" fill="none" />
    </>
  ),
  shaker: (c) => (
    <>
      <path className="ink" d="M-27 -22H27L22 36Q21 44 13 44H-13Q-21 44 -22 36Z" fill="var(--food-water)" />
      <path d="M-24.500 4H24.500L22 34Q21 41 13 41H-13Q-21 41 -22 34Z" fill={c} />
      <path className="ink" d="M-27 -22H27L22 36Q21 44 13 44H-13Q-21 44 -22 36Z" fill="none" />
      <path className="ink" d="M-31 -36H31V-20H-31ZM-20 -36V-48H-2V-36Z" fill="var(--ink)" />
    </>
  ),
}

/** One supplement, about 90 across, around its own middle. `line` is how thick the ink is. */
export const Pill = ({ drawing, tint, line = 5 }: { drawing: string; tint: string; line?: number }) => (
  <g style={{ '--w': `${line}px` } as React.CSSProperties}>{(art[drawing as Drawing] ?? art.capsule)(paint(tint))}</g>
)

/** What it most likely looks like, going by its name. You can always change it. */
const looks: [RegExp, Drawing, Tint][] = [
  [/creatin/i, 'powder', 'white'], [/whey|protein|casein|mass|gainer/i, 'shaker', 'orange'], [/pre.?work|bcaa|eaa|electrolyt|amino/i, 'powder', 'pink'],
  [/omega|fish|cod|krill|vit(amin)?\.?\s*e\b/i, 'softgel', 'gold'], [/vit(amin)?\.?\s*d|d3|k2|sun/i, 'softgel', 'orange'], [/drop|iod|liquid/i, 'drops', 'crock'],
  [/ashwa|green|spirulina|turmeric|curcum|herb|tea|ginseng|psyllium|fib(er|re)/i, 'leaf', 'green'], [/gumm|biotin/i, 'gummy', 'berry'],
  [/vit(amin)?\.?\s*c|iron|calcium|zinc|multi|b.?12|b.?complex|folic/i, 'tablet', 'gold'], [/magnes|melaton|probiot|collagen/i, 'capsule', 'crock'],
]
export function looksLike(name: string): { drawing: Drawing; tint: Tint } | null {
  const found = looks.find(([test]) => test.test(name))
  return found ? { drawing: found[1], tint: found[2] } : null
}

/** Reads "Creatine 3 g", "3g creatine", "Omega-3 2 capsules" or just "Magnesium". */
export function readSupplement(text: string): { name: string; amount: number | null; unit: string } | null {
  const units = 'g|mg|mcg|µg|ug|iu|ml|capsules?|caps?|tablets?|tabs?|pills?|softgels?|gumm(?:y|ies)|drops?|scoops?|sachets?|tsp|tbsp'
  const t = text.trim().replace(/\s+/g, ' ')
  if (!t) return null
  const match = t.match(new RegExp(`(?:^|\\s)(\\d+(?:[.,]\\d+)?)\\s*(${units})(?=\\s|$)`, 'i'))
  if (!match) return { name: t.slice(0, 60), amount: null, unit: '' }
  const name = `${t.slice(0, match.index)} ${t.slice(match.index! + match[0].length)}`.trim().replace(/\s+/g, ' ')
  if (!name) return null
  const unit = match[2].toLowerCase()
  const plain = unit.replace(/^caps?$/, 'capsule').replace(/^tabs?$/, 'tablet').replace(/ies$/, 'y')
  return {
    name: (name[0].toUpperCase() + name.slice(1)).slice(0, 60), amount: Number(match[1].replace(',', '.')),
    unit: unit === 'iu' ? 'IU' : unit === 'ug' || unit === 'µg' ? 'mcg' : counted.has(plain.replace(/s$/, '')) ? plain.replace(/s$/, '') : plain,
  }
}
/** Units you count, which get an s. The others are measures. */
const counted = new Set(['capsule', 'tablet', 'pill', 'softgel', 'gummy', 'drop', 'scoop', 'sachet'])
/** "3 g", "2 capsules", or nothing. */
export function amountText(x: { amount: number | null; unit: string }): string {
  if (x.amount === null) return ''
  const word = x.amount !== 1 && counted.has(x.unit) ? x.unit.replace(/y$/, 'ie') + 's' : x.unit
  return `${x.amount.toLocaleString(undefined, { maximumFractionDigits: 3 })} ${word}`.trim()
}
/** "Creatine, 3 g" */
export const doseText = (x: { name: string; amount: number | null; unit: string }) => [x.name, amountText(x)].filter(Boolean).join(', ')
