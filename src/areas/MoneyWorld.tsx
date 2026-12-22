import { ground, type Stage } from '../layout'
import { dayDate, type Snapshot } from '../data/derive'
import { COIN, Jar, PITCH } from '../art/Coins'

const COUNTER = 40

/** The counter: a week of coins on the left, and three jars waiting for a decision. */
export function moneyPlaces(s: Stage) {
  const floor = ground(s).inside
  const top = floor - COUNTER
  return { floor, top, coins: { x: 64, y: top - 14, scale: Math.min(1.3, (s.w * 0.575) / (PITCH * 7)) } }
}

interface Props {
  stage: Stage
  data: Snapshot
  picked: number | null
}

export function MoneyWorld({ stage, data, picked }: Props) {
  const { floor, top, coins } = moneyPlaces(stage)
  const left = stage.w * 0.665
  const right = stage.w - 56
  const jar = (right - left - 48) / 3
  const jarHeight = Math.min(280, (top - 330) * 0.95)
  const chosen = data.spending.find((d) => d.day === picked)

  return (
    <>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <rect y={top} width={stage.w} height={floor - top + 40} fill="var(--line)" />
        {data.spending.map((d, i) => {
          const x = coins.x + (46 + i * PITCH) * coins.scale
          const lift = picked === d.day ? (d.items.length - 1) * 40 + 6 : 0
          return (
            <g key={d.day} transform={`translate(${x} ${top})`}>
              <g className="slide" style={{ transform: `translateY(${-(d.total * COIN + lift + 24) * coins.scale - 14}px)` }}>
                {!(picked === d.day && d.total) && <text className="coin-total">{d.total || 'None'}</text>}
              </g>
              <text y={27} className="counter-day" fontWeight={d.day === 0 ? 700 : 500}>
                {d.day === 0 ? 'Today' : dayDate(d.day).toLocaleDateString(undefined, { weekday: 'short' })}
              </text>
              {picked === d.day &&
                d.items.map((item, g) => {
                  const under = d.items.slice(0, g + 1).reduce((s, k) => s + k.coins, 0)
                  return (
                    <text key={item.what} y={-(under * COIN + g * 40 + 6 + 20) * coins.scale - 14} className="coin-item">
                      {item.what}, {item.coins}
                    </text>
                  )
                })}
            </g>
          )
        })}
        <g transform={`translate(0 ${top - 2})`}>
          {['Saving?', 'Bills?', 'Budget?'].map((label, i) => (
            <Jar key={label} x={left + i * (jar + 24)} w={jar} h={jarHeight} label={label} />
          ))}
        </g>
      </svg>
      <div className="money-note" style={{ left, width: right - left, top: top - jarHeight - 104 }}>
        <h2>What should live here?</h2>
        <p>Three empty jars, waiting for your answer.</p>
      </div>
      <p className="sr-only" aria-live="polite">{chosen ? chosen.items.map((i) => `${i.what}, ${i.coins} coins`).join('. ') : ''}</p>
    </>
  )
}
