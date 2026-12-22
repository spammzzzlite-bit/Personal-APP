import { useId, useRef, type ReactNode } from 'react'
import { lerp, Spring, useFrame } from '../motion'
import type { IllustrationProps } from './types'

const PAPER = '#E9ECE8'
const INK = '#141A17'
const RED = '#E5482F'
const YELLOW = '#F2B51D'
const GREEN = '#0F8A62'
const NAVY = '#14268A'
const BOARDS = '#0B1550'
const SKY = '#8FA2F2'

/** Subject marks, drawn in a 40-unit square around 0,0. */
const marks = {
  wave: <path d="M-18 0C-12 -20 -6 -20 0 0S12 20 18 0" />,
  integral: <path d="M9 -20C2 -24 0 -17 0 -8V8C0 17 -2 24 -9 20" />,
  benzene: <path d="M0 -18L15.6 -9V9L0 18L-15.6 9V-9ZM0 -11L9.5 -5.5M9.5 5.5L0 11M-9.5 -5V5" />,
  orbit: (
    <>
      <ellipse rx={18} ry={7} />
      <ellipse rx={18} ry={7} transform="rotate(60)" />
      <ellipse rx={18} ry={7} transform="rotate(120)" />
    </>
  ),
  compass: <path d="M0 -14L-12 18M0 -14L12 18M-7.5 6H7.5M0 -14V-20" />,
  column: <path d="M-15 -17H15M-11 -11H11M-8 -11V13M0 -11V13M8 -11V13M-11 13H11M-15 19H15" />,
  leaf: <path d="M0 20V-6M0 -20C14 -10 14 4 0 12C-14 4 -14 -10 0 -20ZM0 4L7 -3M0 -3L-6 -9" />,
  lambda: <path d="M-10 -18C-3 -19 -2 -14 1 -6L11 18M1 -5L-11 18" />,
  bracket: <path d="M-8 -16L-18 0L-8 16M8 -16L18 0L8 16" />,
  graph: <path d="M-17 -17V17H17M-11 9L-3 -1L4 4L15 -12" />,
  bolt: <path d="M4 -20L-9 3H1L-4 20L10 -5H0Z" />,
  globe: <path d="M-18 0A18 18 0 1 0 18 0A18 18 0 1 0 -18 0ZM-18 0H18M0 -18C-11 -8 -11 8 0 18C11 8 11 -8 0 -18Z" />,
} satisfies Record<string, ReactNode>

type Mark = keyof typeof marks
type Style = 'bands' | 'plate' | 'ribs' | 'stripe' | 'block' | 'cap' | 'dots'

interface Book {
  /** Spine thickness and length. */
  t: number
  l: number
  fill: string
  trim: string
  style: Style
  mark: Mark
}
const b = (t: number, l: number, fill: string, trim: string, style: Style, mark: Mark): Book => ({ t, l, fill, trim, style, mark })

type Group = { kind: 'row'; books: Book[] } | { kind: 'pile'; books: Book[] } | { kind: 'lean'; books: Book[]; angle: number }

/** The library, in groups. Rows are wider than any panel; widening the panel shows more of them. */
const shelf: Group[] = [
  {
    kind: 'row',
    books: [
      b(74, 392, PAPER, RED, 'bands', 'integral'),
      b(46, 348, INK, YELLOW, 'ribs', 'orbit'),
      b(88, 426, RED, PAPER, 'plate', 'column'),
      b(38, 366, SKY, NAVY, 'stripe', 'wave'),
      b(66, 404, YELLOW, INK, 'block', 'benzene'),
      b(52, 330, GREEN, PAPER, 'dots', 'leaf'),
    ],
  },
  { kind: 'lean', angle: -9, books: [b(58, 372, PAPER, NAVY, 'cap', 'compass')] },
  {
    kind: 'pile',
    books: [
      b(62, 268, NAVY, PAPER, 'bands', 'globe'),
      b(44, 238, YELLOW, INK, 'stripe', 'bracket'),
      b(56, 252, RED, INK, 'plate', 'graph'),
      b(38, 206, PAPER, GREEN, 'dots', 'lambda'),
    ],
  },
  {
    kind: 'row',
    books: [
      b(70, 416, INK, PAPER, 'plate', 'bolt'),
      b(44, 356, PAPER, INK, 'ribs', 'lambda'),
      b(60, 388, GREEN, YELLOW, 'bands', 'graph'),
      b(82, 340, SKY, INK, 'block', 'globe'),
      b(40, 410, RED, YELLOW, 'cap', 'wave'),
      b(64, 372, PAPER, RED, 'dots', 'bracket'),
      b(50, 432, NAVY, SKY, 'stripe', 'integral'),
      b(76, 384, YELLOW, RED, 'plate', 'orbit'),
      b(42, 350, INK, GREEN, 'cap', 'leaf'),
      b(68, 420, PAPER, NAVY, 'block', 'compass'),
      b(54, 362, RED, INK, 'ribs', 'benzene'),
      b(84, 398, GREEN, PAPER, 'plate', 'column'),
      b(46, 376, SKY, NAVY, 'bands', 'bolt'),
      b(60, 344, INK, RED, 'dots', 'graph'),
      b(72, 408, PAPER, GREEN, 'stripe', 'wave'),
    ],
  },
]

interface Placed extends Book {
  x: number
  y: number
  angle: number
  /** Index of the pile it lies in, or -1 when it stands. */
  pile: number
  /** Horizontal span on the shelf, used for hit testing. */
  from: number
  to: number
}

const PAD = 20
/** Clear height of a shelf, in book units. */
const CLEAR = 474
const BOARD = 0.026

function arrange(groups: Group[]): Placed[] {
  const out: Placed[] = []
  let x = PAD
  groups.forEach((group, g) => {
    if (group.kind === 'row') {
      for (const book of group.books) {
        out.push({ ...book, x, y: 0, angle: 0, pile: -1, from: x, to: x + book.t })
        x += book.t + 3
      }
    } else if (group.kind === 'lean') {
      for (const book of group.books) {
        const r = (-group.angle * Math.PI) / 180
        const foot = x + book.l * Math.sin(r) + 2
        const end = foot + book.t * Math.cos(r)
        out.push({ ...book, x: foot, y: 0, angle: group.angle, pile: -1, from: x, to: end })
        x = end + 14
      }
    } else {
      const width = Math.max(...group.books.map((k) => k.l))
      let y = 0
      group.books.forEach((book, i) => {
        const left = x + (((width - book.l) * [0.5, 0.2, 0.75, 0.4][i % 4]) | 0)
        out.push({ ...book, x: left, y, angle: 0, pile: g, from: left, to: left + book.l })
        y += book.t + 2
      })
      x += width + 14
    }
  })
  return out
}

/** The same library in a different order, so the two rows do not look alike. */
const [first, lean, pile, long] = shelf
const half = (from: number, to: number): Group => ({ kind: 'row', books: long.books.slice(from, to) })
const rows: Placed[][] = [
  arrange([half(6, 11), pile, half(11, 15), first, lean, half(0, 6), pile, first, half(3, 15), lean]),
  arrange([first, lean, pile, long, first, half(4, 12), pile, long]),
]

function hit(books: Placed[], x: number, y: number): number {
  const over = books.findIndex((k) => x >= k.from - 1.5 && x <= k.to + 1.5)
  if (over < 0 || books[over].pile < 0) return over
  const { pile } = books[over]
  let found = -1
  books.forEach((k, i) => {
    if (k.pile === pile && (found < 0 || y >= k.y)) found = i
  })
  return found
}

export function Books({ read, pointer, active, reduced }: IllustrationProps) {
  const id = useId()
  const shelves = useRef<(SVGGElement | null)[]>([])
  const clips = useRef<(SVGRectElement | null)[]>([])
  const boards = useRef<(SVGRectElement | null)[]>([])
  const nodes = useRef<(SVGGElement | null)[][]>(rows.map(() => []))
  const out = useRef(rows.map((books) => books.map(() => new Spring(0, 210, 19))))
  const sweep = useRef(0)
  const last = useRef('')

  useFrame((dt) => {
    const { w, floor, nameSize, nameBottom, upright } = read()
    if (w < 1) return
    // The name stands on the top board; the two rows share the wall below it.
    const thick = Math.max(6, floor * BOARD * lerp(0.5, 1, upright))
    const top = nameBottom - nameSize * 0.09 * upright
    const wall = floor - top
    const bases = [top + wall * 0.45, floor]
    const scales = [(bases[0] - top - thick) / CLEAR, (floor - bases[0] - thick) / CLEAR]

    const pose = `${top.toFixed(2)},${floor}`
    if (pose !== last.current) {
      last.current = pose
      bases.forEach((base, r) => {
        shelves.current[r]?.setAttribute('transform', `translate(0 ${base}) scale(${scales[r]})`)
        clips.current[r]?.setAttribute('height', String(base))
        boards.current[r]?.setAttribute('y', String(r === 0 ? top : bases[0]))
        boards.current[r]?.setAttribute('height', String(thick))
      })
    }

    // With the keyboard, the books slide out one after another, then one stays out.
    let p = pointer()
    if (active && !p) {
      sweep.current = reduced ? 1 : Math.min(1, sweep.current + dt / 1.9)
      const s = sweep.current
      p = { x: s < 1 ? lerp(PAD, w - 30, s) : (PAD + 170) * scales[1], y: floor - 60 * scales[1] }
    } else sweep.current = 0

    rows.forEach((books, r) => {
      const inRow = p && (r === 0 ? p.y < bases[0] : p.y >= bases[0])
      const over = p && inRow ? hit(books, p.x / scales[r], (bases[r] - p.y) / scales[r]) : -1
      books.forEach((book, i) => {
        const spring = out.current[r][i]
        const near = Math.abs(i - over)
        if (over < 0) spring.target = 0
        else if (near === 0) spring.target = 1
        else spring.target = near < 3 && book.pile < 0 && books[over].pile < 0 ? [0, 0.26, 0.07][near] : 0
        if (!spring.step(dt, reduced)) return
        const o = spring.x
        nodes.current[r][i]?.setAttribute(
          'transform',
          book.pile >= 0
            ? `translate(${book.x - o * 58} ${-book.y})`
            : `translate(${book.x} 0) rotate(${book.angle}) translate(0 ${-o * 88})`,
        )
      })
    })
  })

  return (
    <>
      {rows.map((books, r) => (
        <g key={r}>
          <clipPath id={`${id}${r}`}>
            <rect
              ref={(el) => {
                clips.current[r] = el
              }}
              width={9000}
            />
          </clipPath>
          <rect
            ref={(el) => {
              boards.current[r] = el
            }}
            width={9000}
            fill={BOARDS}
          />
          <g clipPath={`url(#${id}${r})`}>
            <g
              ref={(el) => {
                shelves.current[r] = el
              }}
            >
              {books.map((book, i) => (
                <g
                  key={i}
                  ref={(el) => {
                    nodes.current[r][i] = el
                  }}
                  transform={`translate(${book.x} ${-book.y}) rotate(${book.angle})`}
                >
                  {book.pile >= 0 ? (
                    // Lying down: the top of the spine points right.
                    <g transform={`translate(0 ${-book.t}) rotate(90)`}>
                      <Spine book={book} />
                    </g>
                  ) : (
                    <Spine book={book} />
                  )}
                </g>
              ))}
            </g>
          </g>
        </g>
      ))}
    </>
  )
}

/** Drawn standing: bottom-left at 0,0 and rising to -l. Extra length hides below the floor. */
function Spine({ book }: { book: Placed }) {
  const { t, l, fill, trim, style, mark } = book
  const mid = t / 2
  const s = Math.min(1.15, (t - 14) / 40)
  const icon = (y: number, stroke = trim, k = 1) => (
    <g
      transform={`translate(${mid} ${y}) scale(${s * k})`}
      fill="none"
      stroke={stroke}
      strokeWidth={3.8 / (s * k) ** 0.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {marks[mark]}
    </g>
  )
  const band = (y: number, height: number, color = trim) => <rect x={0} y={y} width={t} height={height} fill={color} />

  let detail: ReactNode
  switch (style) {
    case 'bands':
      detail = (
        <>
          {band(-l + 26, 10)}
          {band(-l + 42, 3)}
          {band(-45, 3)}
          {band(-36, 10)}
          {icon(-l * 0.66)}
        </>
      )
      break
    case 'plate':
      detail = (
        <>
          <rect x={8} y={-l * 0.82} width={t - 16} height={l * 0.34} rx={3} fill={trim} />
          {icon(-l * 0.65, fill, 0.8)}
          {band(-52, 4)}
          {band(-42, 4)}
        </>
      )
      break
    case 'ribs':
      detail = (
        <>
          {[0.12, 0.3, 0.62, 0.8].map((f) => (
            <rect key={f} x={-2} y={-l * (1 - f)} width={t + 4} height={9} rx={4.5} fill={trim} />
          ))}
          {icon(-l * 0.525)}
        </>
      )
      break
    case 'stripe':
      detail = (
        <>
          <rect x={mid - 2.5} y={-l + 24} width={5} height={l * 0.44} rx={2.5} fill={trim} />
          {icon(-l * 0.34)}
          {band(-34, 6)}
        </>
      )
      break
    case 'block':
      detail = (
        <>
          <path d={`M0 ${-l * 0.42}H${t}V0H0Z`} fill={trim} />
          {icon(-l * 0.72)}
          {[0, 1, 2].map((k) => (
            <rect key={k} x={10} y={-l * 0.34 + k * 12} width={t - 20} height={4} rx={2} fill={fill} />
          ))}
        </>
      )
      break
    case 'cap':
      detail = (
        <>
          <path d={`M0 ${-l * 0.76}V${-l + 5}Q0 ${-l} 5 ${-l}H${t - 5}Q${t} ${-l} ${t} ${-l + 5}V${-l * 0.76}Z`} fill={trim} />
          {icon(-l * 0.55)}
          {band(-60, 60)}
        </>
      )
      break
    case 'dots':
      detail = (
        <>
          {(l > 260 ? [0, 1, 2, 3, 4] : [0, 1, 2]).map((k) => (
            <circle key={k} cx={mid} cy={-l + 34 + k * 24} r={Math.min(6, t * 0.13)} fill={trim} />
          ))}
          {icon(-l * 0.4)}
          {band(-30, 8)}
        </>
      )
      break
  }

  return (
    <>
      <path d={`M0 0V${-l + 5}Q0 ${-l} 5 ${-l}H${t - 5}Q${t} ${-l} ${t} ${-l + 5}V0Z`} fill={fill} />
      {detail}
      {book.pile < 0 && <rect y={-1} width={t} height={120} fill={style === 'block' || style === 'cap' ? trim : fill} />}
    </>
  )
}
