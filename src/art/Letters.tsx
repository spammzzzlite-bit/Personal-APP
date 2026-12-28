/** How wide and high the rack is. */
export const rackSize = { w: 150, h: 96 }

/** A rack with a letter for everyone you are in touch with. The ones that want an answer from you stand higher. Its top left is 0, 0. */
export function Letters({ all, due, lifted }: { all: number; due: number; lifted?: boolean }) {
  const { w, h } = rackSize
  const n = Math.min(7, all)
  return (
    <g className="rack">
      {Array.from({ length: n }, (_, i) => {
        const up = i < Math.min(due, n)
        return (
          <g key={i} className="slide" style={{ transform: `translate(${12 + i * ((w - 74) / Math.max(1, n - 1 || 1))}px, ${(up ? 6 : 26) - (lifted ? 7 : 0)}px)`, transitionDelay: `${i * 30}ms` }}>
            <rect className="letter" data-due={up || undefined} width={50} height={62} rx={2.5} />
            <path className="letter-fold" d="M1.500 2L25 21L48.500 2" />
          </g>
        )
      })}
      <path className="rack-front" d={`M0 ${h - 44}H${w}V${h - 4}Q${w} ${h} ${w - 4} ${h}H4Q0 ${h} 0 ${h - 4}Z`} />
      <path className="rack-lip" d={`M0 ${h - 44}H${w}`} />
    </g>
  )
}
