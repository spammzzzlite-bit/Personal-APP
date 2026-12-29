import type { Ref } from 'react'
import { kindText, whenText } from '../copies'
import type { List } from '../data/format'
import type { Store } from '../data/store'
import { useNewest } from '../health/Said'
import { mosaic, tileIds } from '../small/mosaic'
import { leads } from './facts'
import { fieldIds, fit, layout, LEAD, type FieldId, type Weights } from './plan'

/** What of a copy each field shows, and what it is called. */
const HOLDS: Record<Exclude<FieldId, 'calendar'>, [list: List, one: string, more: string]> = {
  gym: ['workouts', 'workout', 'workouts'], food: ['meals', 'meal', 'meals'], daily: ['sleeps', 'night', 'nights'], wall: ['wall', 'piece', 'pieces'], college: ['subjects', 'subject', 'subjects'],
  money: ['spends', 'payment', 'payments'], outreach: ['leads', 'lead', 'leads'], patterns: ['days', 'day', 'days'],
}
const weights = (calendar: number) => ({ calendar, gym: 1, food: 1, daily: 1, wall: 0.8, college: 1, money: 1, outreach: 1, patterns: 0.8 }) as Weights

/** Home when the data file can't be read: the first field says so, and the others show what the newest copy holds. Nothing is written over anything. */
export function Broken({ store, w, h, small, title, onBackups }: { store: Store; w: number; h: number; small?: boolean; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const { newest, busy, failed, bring } = useNewest(store)
  const boxes = small ? mosaic(w, h, weights(9)) : layout(w, h, weights(6))
  const pad = small ? 18 : 22
  const main = boxes.calendar
  const words = fit('Your data can’t be read', main.w - pad * 2, main.h * (small ? 0.3 : 0.4), small ? 60 : 132, 3)
  const more = store.backups.length > 1 ? `All ${store.backups.length} copies` : 'More ways'
  const { corner } = boxes as Partial<Record<'corner', typeof main>>
  return (
    <div className="front broken-home" style={{ width: w, height: h }} data-small={small || undefined}>
      {(small ? tileIds : fieldIds).map((id) => {
        const { x, y, w: wide, h: tall } = boxes[id]
        const style = { left: Math.round(x), top: Math.round(y), width: Math.round(x + wide) - Math.round(x), height: Math.round(y + tall) - Math.round(y) }
        if (id === 'calendar') return (
          <section key={id} className="field f-calendar" data-loud style={style} role="alert">
            <div className="broken-words" style={{ padding: pad, gap: small ? 12 : 18 }}>
              <h1 ref={title} tabIndex={-1} style={{ fontSize: words.size, lineHeight: `${words.size * LEAD}px` }}>{words.lines.map((l) => <span key={l}>{l} </span>)}</h1>
              <p>{store.problem} Nothing has been changed or overwritten.</p>
              {newest && <p><b>The newest copy is from {whenText(newest.at).replace(/^Today/, 'today')}</b> ({kindText[newest.kind]}). It brings back what stands in the other fields. What you wrote down after that isn’t in it. The damaged file is kept.</p>}
              {failed && <p role="alert"><b>{failed}</b></p>}
              <div className="row">
                {newest && <button type="button" className="do main" disabled={busy} onClick={bring}>Bring this copy back</button>}
                <button type="button" className={newest ? 'do' : 'do main'} data-backups onClick={onBackups}>{newest ? more : 'Restore a backup'}</button>
              </div>
            </div>
          </section>
        )
        const [list, one, many] = HOLDS[id]
        const n = newest?.counts[list] ?? 0
        /** Too low for a number of its own: it stands in the line. */
        const low = tall < 110
        const size = low ? 24 : Math.min(small ? 40 : 66, (tall - 70) / LEAD, (wide - pad * 2) / Math.max(1.2, `${n.toLocaleString()}`.length * 0.58))
        return (
          <section key={id} className={`field f-${id}`} style={style} aria-label={leads[id].name}>
            <span className="f-name">{leads[id].name}</span>
            {n > 0 && size > 14 && <p data-low={low || undefined}><b style={{ fontSize: size, lineHeight: `${size * LEAD}px` }}>{n.toLocaleString()}</b><span>{n === 1 ? one : many}</span></p>}
          </section>
        )
      })}
      {corner && <div className="front-corner" style={{ left: corner.x, top: corner.y, width: corner.w, height: corner.h }} />}
    </div>
  )
}
