import { memo, useMemo, type CSSProperties } from 'react'
import type { Todo } from '../data/format'
import type { Stroke } from './lay'
import type { AreaId } from '../modules'
import type { Span } from '../data/dates'
import { clock } from '../data/derive'
import { minutesOf } from '../health/workouts'
import { axis, hourX, type Stage } from '../layout'
import { areaOf } from '../todos/words'
import { examSpan, type Block, type Day, type Exam, type Offer, type Slot } from './days'
import { Check, Icon } from './Icon'
import { aboutBlock, aboutSlot, examNote, examWhen, monthDay, nameOf, range } from './say'
import { onSteps } from './names'
import { classesTall, freeLane, NAMES, pack, stretch, wide, type Item } from './shapes'

/** Something that isn't there yet: typed, pointed at, or in your hand. */
export interface Ghost {
  date: string
  from: number | null
  long: number
  kind: string
  title: string
  /** It happened, so it looks like it. */
  done?: boolean
  /** You are holding or typing it. Otherwise the pointer only passes by. */
  sure: boolean
}
/** What can be done with a day. The same all the time, so days only draw again when something in them changes. */
export interface Hands {
  tick: (b: Block) => void
  pick: (x: Block | Slot | Todo, date: string) => void
  keep: (o: Offer) => void
  open: (date: string) => void
  grab: (e: React.PointerEvent, x: { id: string; block?: Block; todo?: Todo; date: string }, part: 'move' | 'start' | 'end') => void
  nudge: (b: Block, date: string, by: number) => void
  toss: (b: Block) => void
  point: (words: string | null) => void
  /** Pulls one of several things you are writing along the day. */
  slide: (e: React.PointerEvent, s: Stroke) => void
  /** The pointer over the open hours: moving, pressing, leaving. */
  air: (e: React.PointerEvent, date: string) => void
  gone: () => void
}
export interface Held {
  id: string
  part: 'move' | 'start' | 'end'
}

interface Props {
  stage: Stage
  day: Day
  today: string
  y: number
  h: number
  /** The whole page is this day. Otherwise it is one row of a week. */
  big: boolean
  dx: number
  shown: boolean
  hands: Hands
  ghost: Ghost | null
  /** Several things being written in one line, each where it will be. */
  strokes: Stroke[] | null
  held: Held | null
  /** Just put down: it is there at once, and doesn't travel. */
  landed: string | null
  picked: string | null
  burst: string | null
  /** The hour it is, on today. */
  hour: number
  /** Free time that opens: before the exam you are finding time for, or under what is in your hand. */
  lit: Span[] | null
  offers: Offer[] | null
  exams: Exam[]
}

const hourOf = (time: string) => minutesOf(time) / 60
/** The colours of an area, for what stands on it. */
export const inks = (area: AreaId) => ({ '--tint': `var(--${area}-tint)`, '--line': `var(--${area}-line)`, '--full': `var(--${area}-full)`, '--on-tint': `var(--on-${area}-tint)`, '--on-full': `var(--on-${area}-full)` }) as CSSProperties
export const inkOf = (kind: string) => inks(areaOf(kind))

interface Bar {
  key: string
  as: 'block' | 'exam' | 'offer'
  at: Span
  x: number
  w: number
  title: string
  time: string
  block?: Block
  exam?: Exam
  offer?: Offer
  plan?: { x: number; w: number }
}

/** Where everything on a day stands: the classes on top with their names on steps, and the rest in lanes. The day view asks this first how tall its hours have to be. */
export function placeDay(stage: Stage, day: Day, big: boolean, offers: Offer[] | null, exams: Exam[], h: number) {
  const { x0 } = axis(stage)
  const most = big ? NAMES.day.most - (stage.h < 820 ? 1 : 0) : NAMES.week.most
  const size = (t: string) => wide(t, big ? 14 : 12.5, 600) + 6
  const classes = day.slots.filter((s) => big || !s.off).map((s) => ({ key: s.lesson.id, name: s.lesson.name, x: hourX(stage, s.from) }))
  const lay = (most: number) => onSteps(classes, size, most, stage.w - 20)
  let steps = lay(most)
  // Before a word is cut in two, the day gets a step or two more.
  for (let more = 1; big && more < 3 && steps.some((n) => n.w < size(n.text)); more++) steps = lay(most + more)
  const names = new Map(steps.map((n) => [n.key, n]))
  const top = classesTall(names.size ? Math.max(...[...names.values()].map((n) => n.row)) + 1 : 0, big)
  const least = big ? 14 : 12
  const bars: Bar[] = [
    ...day.blocks.map((block): Bar => {
      const at = block.did ?? block.plan!
      const place = stretch(stage, at[0], at[1], least)
      const { plan, did, workout, todo } = block
      const differs = plan && did && (workout || todo?.minutes !== undefined) && (Math.abs(plan[0] - did[0]) > 0.04 || Math.abs(plan[1] - did[1]) > 0.04) ? stretch(stage, plan[0], plan[1]) : null
      const rough = workout?.rough || (todo?.rough && !todo.did)
      const long = !!workout || !!todo?.minutes || !!todo?.did
      return { key: block.id, as: 'block', at, ...place, title: block.title, time: `${rough ? '~ ' : ''}${long ? range(...at) : clock(at[0], true)}`, block, ...(differs ? { plan: { x: differs.x - place.x, w: differs.w } } : {}) }
    }),
    ...day.exams.flatMap((todo): Bar[] => {
      const at = examSpan(todo)
      const exam = exams.find((e) => e.todo.id === todo.id)
      return at && exam ? [{ key: todo.id, as: 'exam', at, ...stretch(stage, at[0], at[1], least), title: todo.text, time: at[1] > at[0] ? range(...at) : clock(at[0], true), exam }] : []
    }),
    ...(offers ?? []).map((offer): Bar => {
      const at: Span = [hourOf(offer.time), hourOf(offer.time) + offer.minutes / 60]
      return { key: offer.id, as: 'offer', at, ...stretch(stage, at[0], at[1], least), title: offer.text, time: range(...at), offer }
    }),
  ]
  const beyond = (b: Bar) => (b.plan ? Math.max(0, b.plan.x + b.plan.w - b.w) : 0)
  const items = bars.map((b): Item => {
    const lead = big && b.block?.todo && day.off <= 0 ? 29 : b.as === 'offer' || (!big && b.block?.did) ? 24 : 0
    const after = beyond(b)
    // The end of its plan shows between it and its words, if that is close by.
    return { key: b.key, x: b.x, w: b.w, after: after < 70 ? after : 0, text: (big ? Math.max(wide(b.title, 15.5, 650), wide(b.time, 13)) + 24 : wide(b.title, 13.5, 600) + 14) + lead }
  })
  const placed = pack(items, big ? 24 : x0 - 4, big ? stage.w - 16 : stage.w - 20, big ? 4 : 2, big ? Math.max(4, Math.floor((h - top - 2) / 41)) : 2)
  return { bars, items, placed, names, top }
}

/** What is being written lies in the lanes that are free, names included, and moves nothing that is there. */
export function layStrokes(stage: Stage, big: boolean, strokes: Stroke[] | null, items: Item[], placed: ReturnType<typeof pack>) {
  if (!strokes) return []
  const [own, at] = [[...items], new Map(placed.at)]
  let lanes = placed.lanes
  return strokes.map((s) => {
    const from = hourOf(s.time)
    const place = stretch(stage, from, from + s.minutes / 60, 14)
    const time = `${s.rough ? '~ ' : ''}${range(from, from + s.minutes / 60)}`
    const text = big ? Math.max(wide(s.text, 15.5, 650), wide(time, 13)) + 24 : wide(s.text, 13.5, 600) + 14
    const side: 'in' | 'right' | 'left' = text <= place.w ? 'in' : place.x + place.w + text <= stage.w - 16 ? 'right' : 'left'
    const lane = freeLane(own, { at, lanes }, side === 'left' ? place.x - text : place.x, side === 'in' ? place.w : place.w + text)
    own.push({ key: s.key, ...place, text })
    at.set(s.key, { lane, side, room: side === 'in' ? place.w : text })
    lanes = Math.max(lanes, lane + 1)
    return { s, time, lane, side, room: text, ...place }
  })
}

/** One day along its hours: every plan and everything done is a bar, with its name in it or beside it. */
export const DayRow = memo(function DayRow({ stage, day, today, y, h, big, dx, shown, hands, ghost, strokes, held, landed, picked, burst, hour, lit, offers, exams }: Props) {
  const { x0, x1 } = axis(stage)
  const { bars, items, placed, names, top } = useMemo(() => placeDay(stage, day, big, offers, exams, h), [stage, day, big, offers, exams, h])

  const laid = useMemo(() => layStrokes(stage, big, strokes, items, placed), [stage, big, strokes, items, placed])

  const gap = big ? 9 : 3
  const lanes = Math.max(placed.lanes, ...laid.map((l) => l.lane + 1))
  const room = h - top - (big ? 8 : 5)
  const tall = Math.max(big ? 13 : 11, Math.min(big ? 50 : 32, (room - gap * (lanes - 1)) / lanes))
  const small = big ? tall < 40 : tall < 19
  const laneY = (lane: number) => top + lane * (tall + gap)

  const shape = ghost && ghost.from !== null ? stretch(stage, ghost.from, ghost.from + ghost.long, 12) : null
  const own = held && placed.at.get(held.id)
  const lane = shape ? (own ? own.lane : freeLane(items, placed, shape.x, shape.w)) : 0
  const ghostY = Math.min(laneY(lane), Math.max(top, h - tall - 4))
  const words = (b: Bar, inside: ReturnType<typeof Check> | null) => (
    <span className="bar-words">
      {inside}
      <span><b>{b.title}</b>{big && b.time && <small>{b.time}</small>}</span>
    </span>
  )
  return (
    <section
      className="cal-day" data-big={big || undefined} data-small={small || undefined} data-off={!shown || undefined} data-today={day.off === 0 || undefined} data-past={day.off < 0 || undefined} inert={!shown}
      aria-label={`${nameOf(day.date, today)}, ${monthDay(day.date, today)}`} style={{ transform: `translate(${dx}px, ${y.toFixed(1)}px)` }}
    >
      {/* The open hours: point to see the time, press to put something there. */}
      <div className="air" style={{ left: x0, width: x1 - x0, height: h }} onPointerMove={(e) => hands.air(e, day.date)} onPointerDown={(e) => hands.air(e, day.date)} onPointerLeave={hands.gone} />
      {lit?.map(([a, b]) => <div key={a} className="lit" style={{ left: hourX(stage, a), width: hourX(stage, b) - hourX(stage, a), height: h }} />)}

      {day.slots.map((s) => {
        const n = names.get(s.lesson.id)
        if (!n) return null
        const { x, w } = stretch(stage, s.from, s.to, 12)
        const at = big ? NAMES.day : NAMES.week
        return (
          <button
            key={s.lesson.id} type="button" className="lesson" data-id={s.lesson.id} data-off={s.off || undefined} data-over={(day.off < 0 || (day.off === 0 && s.to <= hour)) || undefined} data-picked={picked === s.lesson.id || undefined} aria-label={aboutSlot(s)}
            style={{ left: x, width: w, '--step': `${at.top + n.row * at.tall}px`, '--name-x': `${n.x - x}px`, '--name-w': `${n.w}px` } as CSSProperties}
            onClick={() => hands.pick(s, day.date)} onPointerEnter={() => hands.point(aboutSlot(s))} onPointerLeave={() => hands.point(null)} onFocus={() => hands.point(aboutSlot(s))} onBlur={() => hands.point(null)}
          >
            <i /><b>{n.text}</b>
          </button>
        )
      })}

      {bars.map((b, i) => {
        const p = placed.at.get(b.key)!
        const { block, exam, offer } = b
        const done = !!block?.did
        const about = block ? aboutBlock(block) : exam ? `${b.title}, ${examWhen(exam.todo, today)}. ${examNote(exam)}.` : `${b.title}, ${b.time}, as last week. Click to plan it.`
        const point = { onPointerEnter: () => hands.point(about), onPointerLeave: () => hands.point(null), onFocus: () => hands.point(about), onBlur: () => hands.point(null) }
        const grab = (part: 'move' | 'start' | 'end') => (e: React.PointerEvent) => {
          if (block) hands.grab(e, { id: b.key, block, date: day.date }, part)
          else if (exam) hands.grab(e, { id: b.key, todo: exam.todo, date: day.date }, part)
        }
        const canTick = big && !!block?.todo && day.off <= 0
        const mine = held?.id === b.key
        return (
          <div
            key={b.key} className="bar" data-as={b.as} data-side={p.side} data-done={done || undefined} data-held={mine || undefined} data-landed={landed === b.key || undefined} data-picked={(picked !== null && picked === (block?.todo?.id ?? b.key)) || undefined}
            style={{ ...(block ? inks(block.area) : offer ? inkOf(offer.kind) : {}), transform: `translate(${b.x.toFixed(1)}px, ${laneY(p.lane).toFixed(1)}px)`, width: b.w, height: tall, '--room': `${Math.floor(p.room)}px`, '--after': `${items[i].after ?? 0}px` } as CSSProperties}
          >
            {b.plan && <i className="bar-plan" style={{ left: b.plan.x, width: b.plan.w }} />}
            <button
              type="button" className="bar-body" data-arrows={block ? true : undefined} data-id={b.key} data-tickable={canTick || undefined} aria-label={about} {...point} onPointerDown={block || exam ? grab('move') : undefined}
              onClick={() => (offer ? hands.keep(offer) : hands.pick(block ?? exam!.todo, day.date))}
              onKeyDown={(e) => {
                if (!block) return
                const by = { ArrowRight: 15, ArrowLeft: -15 }[e.key]
                if (by) hands.nudge(block, day.date, by)
                else if (e.key === 'Delete') hands.toss(block)
                else return
                e.preventDefault()
                e.stopPropagation()
              }}
            >
              <i className="bar-fill" data-fresh={burst === b.key || undefined} />
              {words(b, offer ? <Icon id="other" kind="" size={15} /> : !big && done && (p.side !== 'in' || b.w > 74) ? <Check on size={15} /> : null)}
            </button>
            {canTick && (
              <button type="button" className="bar-tick" data-tick={b.key} aria-pressed={done} aria-label={done ? `${b.title} is not done after all` : `${b.title} is done`} onPointerDown={(e) => e.stopPropagation()} onClick={() => hands.tick(block!)}><Check on={done} /></button>
            )}
            {block && b.w > (big ? 26 : 34) && (['start', 'end'] as const).map((part) => <i key={part} className="pull" data-part={part} onPointerDown={grab(part)} />)}
          </div>
        )
      })}

      {laid.length > 0 && <i className="laid-frame" style={{ left: laid[0].x, width: Math.max(...laid.map((l) => l.x + l.w)) - laid[0].x, top, height: Math.min(h - top, laneY(Math.max(...laid.map((l) => l.lane)) + 1) - top) }} />}
      {laid.map(({ s, time, lane, side, room, x, w }) => (
        <div
          key={s.key} className="bar ghost stroke" data-as="ghost" data-sure data-done={s.past || undefined} data-side={side} onPointerDown={(e) => hands.slide(e, s)}
          style={{ ...inkOf(s.kind), transform: `translate(${x.toFixed(1)}px, ${Math.min(laneY(lane), Math.max(top, h - tall - 4)).toFixed(1)}px)`, width: w, height: tall, '--room': `${Math.floor(room)}px`, '--after': '0px' } as CSSProperties}
        >
          <div className="bar-body"><i className="bar-fill" /><span className="bar-words"><span><b>{s.text}</b>{big && <small>{time}</small>}</span></span></div>
        </div>
      ))}

      {ghost && shape && (
        <div className="bar ghost" data-as="ghost" data-sure={ghost.sure || undefined} data-done={ghost.done || undefined} data-side={shape.w > wide(ghost.title, 15) + 24 ? 'in' : 'none'} style={{ ...inkOf(ghost.kind), transform: `translate(${shape.x.toFixed(1)}px, ${ghostY.toFixed(1)}px)`, width: shape.w, height: tall } as CSSProperties}>
          <div className="bar-body"><i className="bar-fill" />{ghost.sure && ghost.title && <span className="bar-words"><span><b>{ghost.title}</b></span></span>}</div>
        </div>
      )}
    </section>
  )
})
