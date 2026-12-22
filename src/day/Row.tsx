import { memo } from 'react'
import { hourX, type Stage } from '../layout'
import { clock, isMoment, type Live } from '../data/derive'
import { describe, titleOf } from '../data/copy'
import type { AreaId } from '../data/sample'
import type { Place } from '../health/sides'
import { Flowers } from '../art/Flowers'
import { Dish } from '../food/Dish'
import { Pill } from '../supplements/kinds'
import { Balloon } from '../weight/Balloon'

/** Half the width of a moment's drawing: a meal's small plate, a balloon, or what you took. */
const R = 13
const SMALL = 10
const halfOf = (x: Live) => (x.meal ? R : x.doses ? SMALL + (Math.min(3, x.doses.length) - 1) * 6 : SMALL)

export const touches = (x: Live, area: AreaId) => x.area === area || (area === 'money' && !!x.coins)

export type RowMode = 'home' | 'inside' | 'calendar'
interface Props {
  stage: Stage
  entries: Live[]
  mode: RowMode
  /** Entries of this area stand out, the others step back. */
  area: AreaId | null
  /** The place in Health you are in: what belongs there is named first, and workouts everywhere else. */
  place?: Place
  picked: string | null
  onPick: (id: string | null) => void
  onOpen: (x: Live) => void
}

/** One day: hollow is what was planned, solid is what was done. */
export const Row = memo(function Row({ stage, entries, mode, area, place, picked, onPick, onOpen }: Props) {
  const list = [...entries].sort((a, b) => (a.plan ?? a.did)![0] - (b.plan ?? b.did)![0])
  /** Whether it is what the place you are in is about. */
  const own = (x: Live) => (place === 'food' ? !!x.meal : place === 'weight' ? !!x.weight : place === 'supplements' ? !!x.doses : false)
  // Moments close together stand beside each other instead of on top of each other.
  const middle = new Map<string, number>()
  let edge = -Infinity
  for (const x of list) {
    if (!isMoment(x)) continue
    const at = Math.max(hourX(stage, x.did![0]), edge + halfOf(x) + 1)
    middle.set(x.id, at)
    edge = at + halfOf(x)
  }
  /** The stretch of ground each label has taken. What you logged yourself chooses first. */
  const taken: [number, number][] = []
  const placed = list.map((x, i) => {
    const spans = [x.plan, x.done].filter((s) => s !== null)
    const from = Math.min(...(spans.length ? spans : [x.did!]).map((s) => s[0]))
    const to = Math.max(...(spans.length ? spans : [x.did!]).map((s) => s[1]))
    const moment = isMoment(x)
    const left = moment ? middle.get(x.id)! - halfOf(x) : hourX(stage, from)
    // A label may cover the samples and plates after it, so only the next of its own kind or a workout limits it.
    const next = list.slice(i + 1).find((y) => (moment ? own(y) || !own(x) : !isMoment(y) && (!x.workout || y.workout)))
    const room = (next ? hourX(stage, (next.plan ?? next.did)![0]) : stage.w - 40) - left - 10
    const title = titleOf(x)
    const text = mode === 'home' || title.length * 7.6 < room ? title : x.title.length * 7.6 < room ? x.title : x.short
    const quiet = area !== null && !touches(x, area)
    const end = left + (mode === 'home' ? Math.max(60, Math.min(room, text.length * 7.6)) : text.length * 7.6 + (mode === 'inside' ? 44 : 0))
    return { x, left, to, room, text, quiet, end }
  })
  const labelled = new Set<string>()
  const first = (x: Live) => (own(x) ? 3 : isMoment(x) ? (x.meal ? 0 : -1) : x.workout ? 2 : 1)
  for (const p of [...placed].sort((a, b) => first(b.x) - first(a.x))) {
    // A balloon or a capsule says enough by itself, unless you are where it belongs.
    if (first(p.x) < 0) continue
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
            data-real={!!x.workout || isMoment(x) || undefined}
            data-meal={isMoment(x) || undefined}
            data-picked={picked === x.id || undefined}
            style={{ left, width: isMoment(x) ? 2 * halfOf(x) : hourX(stage, to) - left }}
            aria-label={describe(x)}
            onPointerEnter={() => onPick(x.id)}
            onPointerLeave={() => onPick(null)}
            onFocus={() => onPick(x.id)}
            onBlur={() => onPick(null)}
            onClick={() => onOpen(x)}
          >
            {mode === 'calendar' && x.done && !isMoment(x) && <Flowers area={x.area} {...box(x.done)} hours={x.done[1] - x.done[0]} />}
            {x.plan && <span className="socket" style={box(x.plan)} />}
            {x.meal && <svg className="ate" width={2 * R} height={2 * R} viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden="true"><Dish foods={x.meal.foods} r={R - 1} plate /></svg>}
            {x.weight && <svg className="ate" width={2 * SMALL} height={2 * R} viewBox="-118 -112 236 340" aria-hidden="true"><Balloon line={16} /></svg>}
            {x.doses && (
              <svg className="ate" width={2 * halfOf(x)} height={2 * R} viewBox={`${-halfOf(x)} ${-R} ${2 * halfOf(x)} ${2 * R}`} aria-hidden="true">
                {x.doses.slice(0, 3).map((d, i, all) => <g key={d.id} transform={`translate(${(i - (all.length - 1) / 2) * 12} 0) scale(0.23)`}><Pill drawing={d.drawing} tint={d.tint} line={8} /></g>)}
              </svg>
            )}
            {x.done && !isMoment(x) && <span className="peg" style={{ ...box(x.done), background: `var(--peg-${x.area})` }} />}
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
