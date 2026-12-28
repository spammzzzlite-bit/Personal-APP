import type { ReactNode } from 'react'
import { still } from '../calendar/Answers'
import { Bubble } from '../calendar/Bubble'
import { FITS, OTHER, sideOf } from './ask'
import { useLive } from './live'
import { downAt, scaleOf, type Scale } from './places'
import type { View } from './PatternsWorld'
import { rowOf, type RowId } from './rows'
import { days, typicalText, valueText } from './say'

/** What a row counts, what is usual in it and how sure that is. It shows when you point at the name, and stays with its buttons once you click it. `children` are more of them. */
export function About({ view, children }: { view: View; children?: ReactNode }) {
  const { it, stage, from, n, answer, rows } = view
  const { live, table, shown } = it
  const about = useLive(live, (s) => s.about)
  const q = useLive(live, (s) => s.q)
  if (!about || !rows.some((r) => r.id === about.row)) return null
  const { row: id, held } = about
  const def = rowOf(id)
  const row = table.rows.get(id)!
  const all: number[] = []
  for (let i = Math.max(0, from); i < Math.min(from + n, table.over); i++) all.push(i)
  const side = sideOf(row, all)
  const sorted = [...side.list].sort((a, b) => a - b)
  const { near, often } = def
  const quarter = (at: number) => valueText(id, Math.round(sorted[Math.round((sorted.length - 1) * at)] / near) * near, table, true)
  const usual = !side.n ? 'Nothing in these days.'
    : often ? `On ${side.some} of these ${days(side.n)}.`
      : `Typically ${typicalText(id, side, table)}${side.n >= 8 && quarter(0.25) !== quarter(0.75) ? `, and half of the days are between ${quarter(0.25)} and ${quarter(0.75)}` : ''}. From ${side.n === all.length ? `all ${days(side.n)}` : `${side.n} of ${days(all.length)}`}.`
  const at = shown.indexOf(id)
  const r = q.rules.find((x) => x.row === id && !(id === 'sky' && x.from === x.to))
  const compared = answer?.rows.get(id)
  const flip = () => r && it.rule(id, [{ from: r.to, to: r.from }])
  return (
    <Bubble stage={stage} subject={id} selector={`.pat-label[data-row="${id}"] .pat-name`} label={def.name} onAway={(el) => { if (held && !el.closest('.pat-name')) live.close() }}>
      <div className={`box pat-about of-${def.area}`} data-held={held || undefined}>
        <b>{def.name}</b>
        <p>{def.about}</p>
        <p className="pat-usual">{usual}{side.rough ? ' With a ~, because some of it is a guess or only roughly so.' : ''}</p>
        {compared && !compared.asked && !often && compared.lit.n > 0 && compared.others.n > 0 && <Dots view={view} id={id} scale={scaleOf(id, row, from, n)} />}
        {scaleOf(id, row, from, n).cut && <p>The highest are cut off with two strokes, so that the others can be seen.</p>}
        <p>{def.blank}</p>
        {held && (
          <div className="acts">
            {children}
            {r && (r.from === null || r.to === null) && <button type="button" className="act" {...still} onClick={flip}>{r.from === null ? 'Or more' : 'Or less'}</button>}
            {r && <button type="button" className="act" {...still} onClick={() => it.without(id)}>Take the line away</button>}
            {at > 0 && <button type="button" className="act" {...still} aria-label="Move this row up" onClick={() => it.moveTo(id, at - 1)}>Up</button>}
            {at >= 0 && at < shown.length - 1 && <button type="button" className="act" {...still} aria-label="Move this row down" onClick={() => it.moveTo(id, at + 1)}>Down</button>}
            {at >= 0 && <button type="button" className="act" {...still} onClick={() => it.putAway(id)}>Put away</button>}
          </div>
        )}
      </div>
    </Bubble>
  )
}

/** Every day as a dot, the lit ones above the others, so that you see for yourself how far the two really are apart. */
function Dots({ view: { it, from, n, answer }, id, scale }: { view: View; id: RowId; scale: Scale }) {
  const { table } = it
  const row = table.rows.get(id)!
  const c = answer!.rows.get(id)!
  const [wide, high] = [372, 26]
  const x = (v: number) => { const d = downAt(scale, v); return 6 + (scale.hangs ? d : 1 - d) * (wide - 12) }
  const lane = (state: number, y: number, kind: string) => {
    const seen = new Map<number, number>()
    return Array.from({ length: n }, (_, k) => {
      const v = from + k < 0 ? NaN : row.values[from + k]
      if (answer!.state[k] !== state || Number.isNaN(v)) return null
      // Days with the same number stand beside each other, not on each other.
      const spot = Math.round(x(v) / 5)
      const same = seen.get(spot) ?? 0
      seen.set(spot, same + 1)
      return <circle key={k} className={kind} cx={x(v)} cy={y + (same % 2 ? 1 : -1) * Math.min(9, Math.ceil(same / 2) * 5)} r={3.2} />
    })
  }
  return (
    <svg className="pat-dots" width={wide} height={high * 2 + 12} viewBox={`0 0 ${wide} ${high * 2 + 12}`} role="img" aria-label={`The lit days typically ${typicalText(id, c.lit, table)}, the others ${typicalText(id, c.others, table)}`}>
      {lane(FITS, high / 2, 'lit')}
      {lane(OTHER, high * 1.5 + 10, 'others')}
      <path className="mid" d={`M${x(c.lit.typical)} 0V${high + 2}M${x(c.others.typical)} ${high + 8}V${high * 2 + 12}`} />
      <path className="ground" d={`M0 ${high + 5}H${wide}`} />
    </svg>
  )
}
