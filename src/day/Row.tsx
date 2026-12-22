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
  /** The stretch of ground each label has taken. Your own workouts choose first. */
  const taken: [number, number][] = []
  const placed = list.map((x, i) => {
    const spans = [x.plan, x.done].filter((s) => s !== null)
    const from = Math.min(...(spans.length ? spans : [x.did!]).map((s) => s[0]))
    const to = Math.max(...(spans.length ? spans : [x.did!]).map((s) => s[1]))
    const left = hourX(stage, from)
    // A workout's label may cover the samples after it, so only the next workout limits it.
    const next = list.slice(i + 1).find((y) => !x.workout || y.workout)
    const room = (next ? hourX(stage, (next.plan ?? next.did)![0]) : stage.w - 40) - left - 10
    const title = titleOf(x)
    const text = mode === 'home' || title.length * 7.6 < room ? title : x.title.length * 7.6 < room ? x.title : x.short
    const quiet = area !== null && !touches(x, area)
    const end = left + (mode === 'home' ? Math.max(60, Math.min(room, text.length * 7.6)) : text.length * 7.6 + (mode === 'inside' ? 44 : 0))
    return { x, left, to, room, text, quiet, end }
  })
  const labelled = new Set<string>()
  for (const p of [...placed].sort((a, b) => Number(!!b.x.workout) - Number(!!a.x.workout))) {
    if (mode === 'inside' && p.quiet) continue
    if (taken.some(([a, b]) => p.left < b && p.end > a)) continue
    taken.push([p.left, p.end])
    labelled.add(p.x.id)
  }
  return (
    <>
      {placed.map(({ x, left, to, room, text, quiet }) => {
        const box = (s: readonly [number, number]) => ({ left: hourX(stage, s[0]) - left, width: Math.max(10, hourX(stage, s[1]) - hourX(stage, s[0])) })
        return (
          <button
            key={x.id}
            type="button"
            className="entry"
            data-state={x.state}
            data-quiet={quiet || undefined}
            data-real={!!x.workout || undefined}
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
            {labelled.has(x.id) && (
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
