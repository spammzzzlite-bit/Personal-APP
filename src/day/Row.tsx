import { memo } from 'react'
import { hourX, type Stage } from '../layout'
import { clock, type Live } from '../data/derive'
import { describe, titleOf } from '../data/copy'
import type { AreaId } from '../data/sample'
import { Flowers } from '../art/Flowers'

export const touches = (x: Live, area: AreaId) => x.area === area || (area === 'money' && !!x.coins)

export type RowMode = 'home' | 'inside' | 'calendar'
interface Props {
  stage: Stage
  entries: Live[]
  mode: RowMode
  /** Entries of this area stand out, the others step back. */
  area: AreaId | null
  picked: string | null
  onPick: (id: string | null) => void
  onOpen: (x: Live) => void
}

/** One day: hollow is what was planned, solid is what was done. */
export const Row = memo(function Row({ stage, entries, mode, area, picked, onPick, onOpen }: Props) {
  const list = [...entries].sort((a, b) => (a.plan ?? a.did)![0] - (b.plan ?? b.did)![0])
  return (
    <>
      {list.map((x, i) => {
        const spans = [x.plan, x.done].filter((s) => s !== null)
        const from = Math.min(...(spans.length ? spans : [x.did!]).map((s) => s[0]))
        const to = Math.max(...(spans.length ? spans : [x.did!]).map((s) => s[1]))
        const left = hourX(stage, from)
        const next = list[i + 1]
        const room = (next ? hourX(stage, (next.plan ?? next.did)![0]) : stage.w - 40) - left - 10
        const title = titleOf(x)
        const text = mode === 'home' || title.length * 7.6 < room ? title : x.title.length * 7.6 < room ? x.title : x.short
        const quiet = area !== null && !touches(x, area)
        const box = (s: readonly [number, number]) => ({ left: hourX(stage, s[0]) - left, width: Math.max(10, hourX(stage, s[1]) - hourX(stage, s[0])) })
        return (
          <button
            key={x.id}
            type="button"
            className="entry"
            data-state={x.state}
            data-quiet={quiet || undefined}
            data-picked={picked === x.id || undefined}
            style={{ left, width: hourX(stage, to) - left }}
            aria-label={describe(x)}
            onPointerEnter={() => onPick(x.id)}
            onPointerLeave={() => onPick(null)}
            onFocus={() => onPick(x.id)}
            onBlur={() => onPick(null)}
            onClick={() => onOpen(x)}
          >
            {mode === 'calendar' && x.done && <Flowers area={x.area} {...box(x.done)} hours={x.done[1] - x.done[0]} />}
            {x.plan && <span className="socket" style={box(x.plan)} />}
            {x.done && <span className="peg" style={{ ...box(x.done), background: `var(--peg-${x.area})` }} />}
            {!(mode === 'inside' && quiet) && (
              <span className="entry-label" key={mode} style={{ width: Math.max(room, 60) }}>
                <b>{text}</b>
                {mode !== 'calendar' && <span>{x.state === 'missed' ? 'Missed' : clock((x.done ?? x.plan ?? x.did)![0])}</span>}
              </span>
            )}
          </button>
        )
      })}
    </>
  )
})
