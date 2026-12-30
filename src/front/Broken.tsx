import type { Ref } from 'react'
import { kindText, whenText } from '../copies'
import type { List } from '../data/format'
import type { Store } from '../data/store'
import { useNewest } from '../health/Said'
import type { Stage } from '../layout'
import { Engraved, Ring } from './Dial'
import { fit } from './plan'
import { places, type PlaceId } from './things'
import { frameOf, shapeOf, TRACK } from './turn'

/** What of a copy stands on the ring at each place, and what it is called. */
const HOLDS: Record<PlaceId, [list: List, one: string, more: string]> = {
  gym: ['workouts', 'workout', 'workouts'], food: ['meals', 'meal', 'meals'], daily: ['sleeps', 'night', 'nights'], wall: ['wall', 'piece', 'pieces'], college: ['subjects', 'subject', 'subjects'], calendar: ['todos', 'to-do', 'to-dos'],
  money: ['spends', 'payment', 'payments'], outreach: ['leads', 'lead', 'leads'], patterns: ['days', 'day', 'days'], later: ['slips', 'thing', 'things'],
}
const nothing = () => {}

/** Home when the data file can't be read: the dial stands empty, the words say so, and the ring shows what the newest copy holds. Nothing is written over anything. */
export function Broken({ store, stage, small = false, title, onBackups }: { store: Store; stage: Stage; small?: boolean; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const { newest, busy, failed, bring } = useNewest(store)
  const shape = shapeOf(stage, small)
  const { cx, cy, ring, edge, zoom, slim } = shape
  const slimly = small ? frameOf(stage, shape) : null
  const wide = slimly ? slimly.right.width : stage.w - cx - 76
  const top = slimly ? slimly.left.top : edge - 262
  const words = fit('Your data can’t be read', wide, 96, small ? 52 : 84, small ? 2 : 1)
  const sections = places.map((id) => {
    const [list, one, more] = HOLDS[id]
    const n = newest?.counts[list] ?? 0
    return { id, value: newest ? n.toLocaleString() : '', what: newest ? (n === 1 ? one : more) : 'not known', said: { big: '', line: '' }, acts: [], art: null }
  })
  return (
    <div className="dl" data-slim={slim ?? undefined} style={{ width: stage.w, height: stage.h }}>
      <div className="dl-window" />
      <svg className="dl-plate" data-still width={stage.w} height={stage.h}>
        <g transform={`translate(${cx} ${cy}) scale(${zoom})`}>
          <g transform="rotate(-180)"><Engraved shape={shape} hour={12} dawn={null} /></g>
          <circle r={ring} className="dl-well" />
          <g className="dl-ring" pointerEvents="none"><Ring shape={shape} low={(stage.h - cy) / zoom} sections={sections} on={0} over={null} onOpen={nothing} onOver={nothing} /></g>
          <circle r={ring - shape.deep} className="dl-hub" /><circle r={ring} className="dl-edge" />
        </g>
        <g className="dl-mark"><path d={`M${cx} ${small ? top + 4 : top + 14}V${edge - 14}`} /><path d={`M${cx} ${edge}V${edge + (TRACK.tick + 22) * zoom}`} data-thin /></g>
      </svg>
      {!small && <div className="dl-hour" style={{ left: 48, width: cx - 76, top: top + 24 }}>
        {newest && <><p>The newest copy is from</p><p className="dl-when">{whenText(newest.at)}</p><p>{kindText[newest.kind].replace(/^yours$/, 'made by you')}</p></>}
      </div>}
      <div className="dl-says dl-broken" role="alert" style={slimly?.right ?? { left: cx + 28, width: wide, top }}>
        <h1 ref={title} tabIndex={-1} style={{ fontSize: words.size }}>{words.lines.map((l) => <span key={l}>{l} </span>)}</h1>
        <p className="dl-about">{store.problem} Nothing has been changed or overwritten.{newest && small && ` The newest copy is from ${whenText(newest.at)}.`}{newest && ' This copy brings back what the ring shows. What you wrote down after it isn’t in it. The damaged file is kept.'}</p>
        {failed && <p className="dl-about" role="alert"><b>{failed}</b></p>}
        <div className="dl-acts">
          {newest && <button type="button" data-first disabled={busy} onClick={bring}>Bring this copy back</button>}
          <button type="button" data-first={!newest || undefined} data-backups onClick={onBackups}>{!newest ? 'Restore a backup' : store.backups.length > 1 ? `All ${store.backups.length} copies` : 'More ways'}</button>
        </div>
      </div>
    </div>
  )
}
