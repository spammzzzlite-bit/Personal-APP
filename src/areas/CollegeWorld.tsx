import { ground, type Stage } from '../layout'
import { dayDate, hoursText, type Snapshot } from '../data/derive'
import { files, semesters, type CourseId } from '../data/sample'
import { booksWidth, courseColor } from '../art/Books'

const BOARD = 34

/** The study: this semester standing up, earlier ones bundled, papers and pencils in use. */
export function collegePlaces(s: Stage) {
  const floor = ground(s).inside
  const top = floor - BOARD
  const scale = Math.min(1.25, (top - 238) / 396)
  return { floor, top, books: { x: 56, y: top, scale } }
}

interface Props {
  stage: Stage
  data: Snapshot
  picked: CourseId | null
  onPick: (id: CourseId | null) => void
}

export function CollegeWorld({ stage, data, picked, onPick }: Props) {
  const { floor, top, books } = collegePlaces(stage)
  const pileX = books.x + booksWidth * books.scale + 64
  const pileW = Math.min(250, stage.w * 0.16)
  const left = Math.max(pileX + pileW + 84, stage.w * 0.605)
  const right = stage.w - 48
  const width = right - left
  const dim = (id: CourseId) => picked !== null && picked !== id

  // Two tied bundles, one on the other.
  const thick = 34
  let y = 0
  const bundles = semesters.map((semester) => {
    const from = y
    const books = semester.courses.map((name, i) => {
      const book = { name, y, w: pileW - ((i * 23 + name.length * 5) % 34), i }
      y += thick
      return book
    })
    const bundle = { ...semester, books, from, to: y }
    y += 14
    return bundle
  })
  const shades = ['var(--college-deep)', 'var(--college-soft)', 'var(--paper)', 'var(--money)']
  const inks = ['var(--on-college-deep)', 'var(--on-college-soft)', 'var(--on-paper)', 'var(--on-money)']

  // Pencils: one a day, as long as the hours studied.
  const pitch = width / 7
  const sheet = { top: 258, step: 41 }
  const recent = files.slice(0, 3)
  const folder = sheet.top + 6 + sheet.step * recent.length
  const longest = Math.max(2.5, ...data.studyDays.map((d) => d.parts.reduce((s, p) => s + p.hours, 0)))
  const perHour = Math.min(80, (top - (folder + 52 + 26 + 36) - 60) / longest)

  return (
    <>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <rect y={top} width={stage.w} height={floor - top + 40} fill="var(--college-deep)" />

        {bundles.map((bundle, b) => (
          <g key={bundle.name} transform={`translate(${pileX} ${top})`}>
            {bundle.books.map((book) => {
              const c = (book.i + b * 2) % 4
              return (
                <g key={book.name} transform={`translate(${(pileW - book.w) / 2} ${-book.y - thick})`}>
                  <rect width={book.w} height={thick - 2} rx={4} fill={shades[c]} />
                  <rect x={12} width={5} height={thick - 2} fill={inks[c]} opacity={0.35} />
                  <rect x={book.w - 17} width={5} height={thick - 2} fill={inks[c]} opacity={0.35} />
                  <text x={28} y={thick / 2} dominantBaseline="central" className="small-title" style={{ fill: inks[c] }}>{book.name}</text>
                </g>
              )
            })}
            <path d={`M${pileW * 0.8} ${-bundle.from}V${-bundle.to + 1}`} stroke="var(--heat)" strokeWidth={5} />
            <path
              d={`M${pileW * 0.8} ${-bundle.to}c-16 -16 -30 -4 -18 2s18 -2 18 -2s6 4 18 2s-2 -18 -18 -2`}
              fill="none" stroke="var(--heat)" strokeWidth={5} strokeLinejoin="round"
            />
          </g>
        ))}

        {recent.map((f, i) => {
          const w = width - 56
          const depth = folder + 30 - sheet.top - i * sheet.step
          return (
            <g key={f.name} transform={`translate(${left + [34, 16, 26][i]} ${sheet.top + i * sheet.step})`}>
              <g
                className="slide"
                style={{ transform: `translateY(${picked === f.course ? -12 : 0}px)` }}
                onPointerEnter={() => onPick(f.course)}
                onPointerLeave={() => onPick(null)}
              >
                <path d={`M0 6Q0 0 6 0H${w - 22}L${w} 22V${depth}H0Z`} fill="var(--paper)" stroke="var(--college)" strokeWidth={2} />
                <path d={`M${w - 22} 0V22H${w}Z`} fill="var(--college-soft)" />
                <g className="slide" style={{ opacity: dim(f.course) ? 0.4 : 1 }}>
                <rect x={14} y={13} width={8} height={20} rx={3} fill={f.course === 'moon' ? 'var(--college)' : courseColor[f.course].fill} />
                <text x={34} y={28} className="file-name">{f.name}</text>
                <text x={w - 34} y={28} className="file-when" textAnchor="end">{f.when}</text>
                </g>
              </g>
            </g>
          )
        })}
        <path
          d={`M${left} ${folder - 4}Q${left} ${folder - 12} ${left + 8} ${folder - 12}H${left + 120}L${left + 136} ${folder + 4}H${right - 8}Q${right} ${folder + 4} ${right} ${folder + 12}V${folder + 44}Q${right} ${folder + 52} ${right - 8} ${folder + 52}H${left + 8}Q${left} ${folder + 52} ${left} ${folder + 44}Z`}
          fill="var(--college-deep)"
        />

        {data.studyDays.map((d, i) => {
          const x = left + pitch * (i + 0.5)
          let at = 0
          const total = d.parts.reduce((s, p) => s + p.hours, 0)
          const w = Math.min(34, pitch * 0.5)
          return (
            <g key={d.day} transform={`translate(${x} ${top})`}>
              {d.parts.map((p) => {
                const h = p.hours * perHour
                const seg = (
                  <g key={p.course} className="slide" style={{ opacity: dim(p.course) ? 0.35 : 1 }} onPointerEnter={() => onPick(p.course)} onPointerLeave={() => onPick(null)}>
                    <rect x={-w / 2} y={-at - h} width={w} height={h} fill={courseColor[p.course].fill} />
                    <rect x={-w / 6} y={-at - h} width={w / 3} height={h} fill={courseColor[p.course].trim} />
                  </g>
                )
                at += h
                return seg
              })}
              {total > 0 && <g transform={`translate(0 ${-at})`}>
                <path d={`M${-w / 2} 0L0 -34L${w / 2} 0Z`} fill="var(--paper)" />
                <path d={`M${-w / 6.5} -23L0 -34L${w / 6.5} -23Z`} fill="var(--line)" />
              </g>}
              <text y={total > 0 ? -at - 42 : -10} className="pencil-hours">{hoursText(total)}</text>
              <text y={23} className="pencil-day" fontWeight={d.day === 0 ? 700 : 500}>
                {d.day === 0 ? 'Today' : dayDate(d.day).toLocaleDateString(undefined, { weekday: 'short' })}
              </text>
            </g>
          )
        })}
      </svg>

      <h2 className="thing" style={{ left, top: 208 }}>My files</h2>
      <p className="folder-note" style={{ left: left + 20, top: folder + 15, color: 'var(--on-college-deep)' }}>40 files, sorted by course</p>
      <h2 className="thing" style={{ left, top: folder + 78 }}>Study hours</h2>
      <h2 className="thing" style={{ left: pileX, top: top - y - 78 }}>Earlier semesters</h2>
    </>
  )
}
