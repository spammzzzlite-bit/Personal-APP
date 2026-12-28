/** A subject of this semester, as a book. */
export interface Volume {
  name: string
  /** What is next in it, on a slip between its pages: "9 days". */
  slip?: string
  /** It is close, so the slip is the dark one. */
  soon?: boolean
}
/** The shelf is as wide with three subjects as with seven. */
export const booksWidth = 415
const TALL = 396
const SLIP = { w: 100, h: 40 }

/** Always the same book for the same place on the shelf, and no two alike beside each other. */
const cut = (n: number) => Array.from({ length: n }, (_, i) => ({ t: 96 + ((i * 37) % 5) * 9, l: TALL - ((i * 53 + 20) % 7) * 11 }))

/** This semester's subjects. Stands on y = 0, starting at x = 0. */
export function Books({ books, lifted }: { books: Volume[]; lifted?: boolean }) {
  // Without a timetable there is room for them, and nothing is made up.
  const n = Math.max(3, Math.min(7, books.length))
  const sizes = cut(n)
  const all = sizes.reduce((sum, s) => sum + s.t, 0) + (n - 1) * 5
  const k = Math.min(1.12, booksWidth / all)
  let at = 0
  return (
    <g>
      {sizes.map(({ t: thick, l }, i) => {
        const book = books[i]
        const t = thick * k
        const x = at
        at += t + 5
        if (!book) return books.length ? null : <path key={i} className="book-room" d={`M${x} 0V${-l + 60}Q${x} ${-l + 53} ${x + 7} ${-l + 53}H${x + t - 7}Q${x + t} ${-l + 53} ${x + t} ${-l + 60}V0`} />
        const more = i === n - 1 && books.length > n ? ` +${books.length - n}` : ''
        const name = book.name.length > 24 ? `${book.name.slice(0, 23)}…` : book.name
        return (
          <g key={book.name} transform={`translate(${x.toFixed(1)} 0)`}>
            <g className="slide" style={{ transform: `translateY(${lifted ? -14 : 0}px)`, transitionDelay: lifted ? `${i * 40}ms` : '0ms' }}>
              {book.slip && (
                <g transform={`translate(${Math.max(0, (t - SLIP.w) / 2)} ${-l})`} data-soon={book.soon || undefined} className="book-slip">
                  <path d={`M0 12V${-SLIP.h + 5}Q0 ${-SLIP.h} 5 ${-SLIP.h}H${Math.min(t, SLIP.w) - 5}Q${Math.min(t, SLIP.w)} ${-SLIP.h} ${Math.min(t, SLIP.w)} ${-SLIP.h + 5}V12Z`} />
                  <text x={Math.min(t, SLIP.w) / 2} y={-SLIP.h / 2 + 2} dominantBaseline="central" textAnchor="middle" fontSize={Math.min(24, (Math.min(t, SLIP.w) - 6) / (book.slip.length * 0.54))}>{book.slip}</text>
                </g>
              )}
              <path d={`M0 10V${-l + 6}Q0 ${-l} 6 ${-l}H${t - 6}Q${t} ${-l} ${t} ${-l + 6}V10Z`} fill={`var(--book${i % 7})`} className="book" />
              <path d={`M0 ${-l + 26}H${t}M0 ${-30}H${t}M0 ${-24}H${t}`} stroke={`var(--on-book${i % 7})`} strokeWidth={1.6} opacity={0.35} />
              <text transform={`translate(${t / 2} ${-50}) rotate(-90)`} className="spine-title" dominantBaseline="central" fontSize={Math.min(33, t * 0.36, (l - 110) / ((name.length + more.length) * 0.5))} fill={`var(--on-book${i % 7})`}>{name}{more}</text>
            </g>
          </g>
        )
      })}
    </g>
  )
}
