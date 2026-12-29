import { memo, useCallback, useMemo, useRef } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import type { Snapshot } from '../data/derive'
import { mlText } from '../daily/useHabits'
import type { Place } from '../health/sides'
import { foldOf } from '../desk/fold'
import { Folded } from '../health/Desk'
import type { Stage } from '../layout'
import type { AreaId } from '../modules'
import { clamp, lerp, progress, smooth } from '../motion'
import { AddLine } from '../todos/AddLine'
import { Ask, type Asking } from './Ask'
import { leads, type Facts, type Said } from './facts'
import { Blocks, finish, Stroke, Surface } from './Hands'
import { glassOf, pictures, type Held, type Pic } from './pictures'
import type { Box, FieldId } from './plan'
import { HEAD, legible, named, settingOf, type Room } from './setting'
import { firstOf, tools, type Hand } from './Tools'

/** Where a field is right now, and how much of itself it shows. */
export interface Now {
  box: Box
  room: Room
  /** How far it has grown to fill the window as its page, and how much the page's own drawing has taken over from it. How far another one has, and how far it has come forward to ask something. */
  by: number
  over: number
  away: number
  asks: number
  /** How far another one has, so that this one stands at the edge. Then only its name and its drawing are left. */
  aside: number
  /** The app has just opened, and it is on its way from the whole window to its own place. */
  fresh: boolean
  /** Nothing in it moves any more. */
  still: boolean
}
export interface FieldProps {
  id: FieldId
  /** Its page lies on its side. */
  laid: boolean
  now: Now
  it: Facts
  world: World
  data: Snapshot
  stage: Stage
  near: boolean
  loud: boolean
  /** Not written down yet, in the evening. */
  pale: boolean
  door: AreaId | undefined
  /** What was just done here, until its words make room again. */
  logged: { said: string | null; undoable: number; undo: () => void } | null
  held: Held | null
  setHeld: (held: Held | null) => void
  asking: Asking | null
  /** Said instead of its own words, for a moment. */
  says: Said | null
  onLog: Hand['onLog']
  /** What a click on it does, and where its name leads when that is something else. */
  onGo: (id: FieldId) => void
  onOpen: (id: FieldId) => void
  onNear: (id: FieldId | null) => void
}
/** What can be done there doesn't change while the field moves. */
const Tools = memo(function Tools({ id, ...hand }: Hand & { id: FieldId }) { const Tool = tools[id]; return <Tool {...hand} /> })
const Picture = memo(function Picture({ id, ...pic }: Pic & { id: FieldId }) { return pictures[id](pic) })

export const Field = memo(function Field({ id, laid, now, it, world, data, stage, near, loud, pale, door, logged, held, setHeld, asking, says, onLog, onGo, onOpen, onNear }: FieldProps) {
  const { box: { x, y, w, h }, room, by, over, away, asks, aside, fresh, still: rests } = now
  const { todos } = world
  const onWrite = useCallback(() => onGo('calendar'), [onGo])
  const own = says ?? it.said[id]
  // While you pull the water it is the number.
  const said = useMemo(() => (held?.what === 'water' && id === 'daily' ? { big: mlText(held.value), line: 'of water today.' } : logged?.said ? { ...own, line: says ? `${logged.said} ${own.line}` : logged.said } : own), [held, id, logged?.said, own, says])
  const writing = id === 'calendar' && todos.text !== null && !todos.picked
  const begins = id === 'calendar' && it.blanks.length > 0 && !says
  const set = settingOf(id, { w, h }, said, room, loud, id === 'daily' ? glassOf(w) - 8 : 0)
  const rows = Math.ceil(room.rows - 0.05)
  // At the edge the drawing has the whole field.
  const [y0, y1] = [lerp(set.y0, HEAD, aside), lerp(set.y1, h, aside)]
  // Next to the one under your hand a drawing is only stretched a little while all of it moves, and drawn again when that would show.
  const drawn = useRef({ w, h, y0, y1 })
  const was = drawn.current
  if (rests || near || by > 0 || asks > 0 || Math.abs(w / was.w - 1) > 0.025 || Math.abs(h / was.h - 1) > 0.025 || Math.abs(y0 - was.y0) > 9 || Math.abs(y1 - was.y1) > 9) drawn.current = { w, h, y0, y1 }
  const of = drawn.current
  const land = useMemo(() => (by > 0 ? { stage, t: smooth(progress(by, 0.05, 0.86)), dx: x, dy: y } : null), [by, stage, x, y])
  if (w < 2 || h < 2) return null
  // Grown to a page, pushed out by one, or asking something, a field has no words of its own.
  const gone = (1 - smooth(progress(by, 0.04, 0.34))) * (1 - progress(away, 0.2, 0.55)) * (1 - progress(asks, 0.05, 0.4))
  const seen = legible(w, h) * (1 - progress(aside, 0.1, 0.5)) * progress(set.big.top, HEAD - 14, HEAD - 5)
  const calm = by === 0 && asks < 0.05 && away === 0 && aside < 0.05
  const first = id === 'calendar' && !begins && !says && !writing ? firstOf(data) : null
  const isName = said.big === leads[id].name
  const big = { top: set.big.top, fontSize: `${set.size.toFixed(2)}px`, lineHeight: `${(set.size * 0.98).toFixed(2)}px` }
  return (
    <section
      className={`field f-${id}`} data-field={id} data-near={near || undefined} data-loud={loud || undefined} data-pale={(pale && asks < 0.3) || undefined} data-moving={!calm || undefined}
      style={{ left: x, top: y, width: w, height: h, ...(by > 0 ? { '--go': `${(100 * smooth(fresh ? progress(by, 0.5, 1) : progress(by, 0.12, 0.8))).toFixed(1)}%` } : {}) } as React.CSSProperties} aria-label={leads[id].name}
      onFocus={(e) => { if (e.target.matches('.f-face')) onNear(id) }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) onNear(null) }}
    >
      {by > 0 && !fresh && <Folded fold={{ ...foldOf(id, stage, laid) }} w={w} h={h} t={smooth(progress(by, 0.3, 1))} />}
      <svg className="pic" width={w} height={h} viewBox={`0 0 ${of.w} ${of.h}`} preserveAspectRatio="none" aria-hidden="true" style={{ opacity: (1 - progress(asks, 0.1, 0.5) * (asking ? 1 : 0)) * (1 - over) }}>
        <Picture id={id} world={world} it={it} w={of.w} h={of.h} y0={of.y0} y1={of.y1} land={land} held={held} />
      </svg>
      <button type="button" className="f-face" data-door={door} aria-label={`${leads[id].name}. ${said.big}${said.line ? `, ${said.line}` : ''}`} onClick={() => onGo(id)} inert={asks > 0.05} />
      {calm && !it.empty && id === 'calendar' && w > 470 && <Blocks it={it} world={world} w={w} h={h} k={stage.k} held={held} setHeld={setHeld} onDone={() => onLog('todos')} />}
      {calm && !it.empty && id === 'daily' && <Surface it={it} world={world} w={w} h={h} k={stage.k} held={held} setHeld={setHeld} onDone={() => onLog('daily')} />}
      {gone > 0.01 && (
        <div className="words" style={{ opacity: gone }} inert={!calm}>
          {begins ? <button type="button" className="f-name" onClick={() => onOpen(id)}>{leads[id].name}</button> : !isName && <span className="f-name" style={{ opacity: named(w, h) }}>{leads[id].name}</span>}
          {writing ? <div className="adding" style={{ top: HEAD }}><AddLine todos={todos} onAdd={() => onLog('todos')} /></div> : seen > 0.01 && (
            <div className="said" style={{ opacity: seen }}>
              {first && loud ? <div className="big" style={big}><Stroke rows={set.rows} className="strike-big" k={stage.k} label={`${first.todo!.text} is done`} onDone={() => { finish(world, first.todo!); onLog('todos') }} onOpen={() => onGo(id)} /></div>
                : <b className="big" style={big}>{set.rows.map((l, i) => <span key={i}>{l}</span>)}</b>}
              {set.line.tall > 0 && (
                <p className="line" style={{ top: set.line.top, opacity: room.line, width: set.line.wide }}>
                  {said.line}{logged?.said && logged.undoable > 0 && <button type="button" className="undo" {...still} onClick={logged.undo}>Undo</button>}
                </p>
              )}
              {set.tools.tall > 12 && <div className="tools" inert={room.tools < 0.6} style={{ top: set.tools.top, opacity: smooth(clamp(room.tools)) }}><Tools id={id} world={world} it={it} data={data} rows={rows} w={Math.round(w / 40) * 40} k={stage.k} onLog={onLog} saying={!!says} onWrite={begins ? onWrite : null} /></div>}
            </div>
          )}
        </div>
      )}
      {asking && <Ask {...asking} w={w} h={h} k={stage.k} shown={smooth(progress(asks, 0.5, 0.92))} world={world} it={it} />}
    </section>
  )
})
/** What was logged in a field and where. */
export type Logged = { field: FieldId; said: string | null; undoable: number; undo: () => void } | null
export type Go = (page: AreaId | 'home', place?: Place) => void
