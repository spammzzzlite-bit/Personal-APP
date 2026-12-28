/** How wide and high the rack is. */
export const rackSize = { w: 150, h: 192 }
const TIERS = 3
const EACH = rackSize.h / TIERS
const cut = (name: string) => (name.length > 13 ? `${name.slice(0, 12).trimEnd()}…` : name)

/**
 * A rack on the wall with three pockets, and a letter for everyone you are in touch with. Whoever you want to write to
 * next stands in front, with the name to read; the others lie further down, closed. Its top left is 0, 0.
 */
export function Letters({ all, due, lifted }: { all: number; due: string[]; lifted?: boolean }) {
  const { w } = rackSize
  const more = due.length > TIERS ? due.length - TIERS + 1 : 0
  const names = more ? [...due.slice(0, TIERS - 1), `${more} more`] : due
  const closed = all - due.length
  return (
    <g className="rack">
      {Array.from({ length: TIERS }, (_, i) => {
        const name = names[i]
        const there = !!name || i - names.length < closed
        return (
          <g key={i} transform={`translate(0 ${i * EACH})`}>
            <path className="rack-back" d={`M4 ${EACH - 24}V30H${w - 4}V${EACH - 24}Z`} />
            {there && (
              <g className="slide" style={{ transform: `translateY(${(name ? 2 : 14) - (lifted ? 6 : 0)}px)`, transitionDelay: `${i * 30}ms` }}>
                <rect className="letter" data-due={name ? '' : undefined} x={10} y={0} width={w - 20} height={EACH - 8} rx={2.5} />
                {name ? <><rect className="letter-stamp" x={w - 29} y={8} width={13} height={16} rx={1.5} /><text className="letter-name" x={19} y={26} fontSize={18}>{cut(name)}</text></>
                  : <path className="letter-fold" d={`M11 1L${w / 2} 30L${w - 11} 1`} />}
              </g>
            )}
            <path className="rack-front" d={`M0 ${EACH - 22}H${w}V${EACH - 5}Q${w} ${EACH - 1} ${w - 4} ${EACH - 1}H4Q0 ${EACH - 1} 0 ${EACH - 5}Z`} />
          </g>
        )
      })}
    </g>
  )
}
