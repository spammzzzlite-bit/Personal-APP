import { memo, useRef, type CSSProperties, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import type { Todo } from '../data/format'
import type { Span } from '../data/sample'
import { clock } from '../data/derive'
import { LAST } from '../data/dates'
import { axis, hourX, type Stage } from '../layout'
import { useFrame } from '../motion'
import { areaOf } from '../todos/words'
import { examSpan, type Block, type Day, type Exam, type Offer, type Slot, without } from './days'
import { Rose } from './Rose'
import { aboutBlock, aboutSlot, examNote, examWhen, long, monthDay, nameOf, span } from './say'
import { as, pane, spread, stretch } from './shapes'
import { inkOn, Weather } from './skies'
import { Stand } from './Stand'

/** Something that isn't there yet: typed, pointed at, or in your hand. */
export interface Ghost {
  date: string
  from: number | null
  long: number
  kind: string
  title: string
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
  /** The pointer over the open air: moving, pressing, leaving. */
  air: (e: React.PointerEvent, date: string) => void
  gone: () => void
}
export interface Held {
  id: string
  part: 'move' | 'start' | 'end'
  dx: number
  dy: number
}

interface Props {
  stage: Stage
  day: Day
  today: string
  /** The top of the window, and how tall it is. */
  y: number
  h: number
  big: boolean
  dx: number
  shown: boolean
  /** The hour, in the wall of today only. */
  hour: number | null
  now: MotionValue<number>
  hands: Hands
  ghost: Ghost | null
  held: Held | null
  picked: string | null
  burst: string | null
  /** Free time before the exam you are finding time for. */
  lit: Span[] | null
  offers: Offer[] | null
  exams: Exam[]
}

const airAt = (from: number, to = from) => Math.min(LAST, Math.max(5, Math.round((from + to) / 2)))
/** Seven letters or so to a word, in the two sizes that names have. */
const wide = (text: string, size: number) => text.length * size * 0.53

/** One day. Classes are the wall itself, and windows open where there are none. */
export const Wall = memo(function Wall(props: Props) {
  const { stage, day, today, y, h, big, dx, shown, hour, hands, ghost, held, picked, burst, lit, offers, exams } = props
  const X = (at: number) => hourX(stage, at)
  const { x0, x1 } = axis(stage)
  const most = big ? 64 : 17
  const id = `wall-${day.date}`
  const reach = day.off < 0 ? LAST : day.off > 0 ? 0 : hour ?? 0
  const tall = big ? h * 0.6 : h * 0.8
  const past = (at: number) => at < reach
  /** On a day that has its own sky, the hour no longer says how light it is. */
  const ink = day.note && inkOn(day.note.sky)
  const weather = day.note && <Weather sky={day.note.sky} x0={x0} x1={x1} h={h} />

  const stands = day.blocks.map((b) => {
    const at = b.did ?? b.plan!
    const place = stretch(stage, at[0], at[1], big ? 22 : 18)
    const other = b.did && b.plan && (Math.abs(b.plan[0] - b.did[0]) > 0.04 || Math.abs(b.plan[1] - b.did[1]) > 0.04) && b.todo?.minutes !== undefined ? stretch(stage, b.plan[0], b.plan[1]) : null
    const plan = b.did && b.plan && b.workout ? stretch(stage, b.plan[0], b.plan[1]) : other
    const moved = !!plan && Math.abs(plan.x - place.x) + Math.abs(plan.w - place.w) > 2
    return { b, at, ...place, plan: moved ? { x: plan!.x - place.x, w: plan!.w } : undefined }
  })
  const rounds = day.exams.map((todo) => ({ todo, at: examSpan(todo), exam: exams.find((e) => e.todo.id === todo.id) })).filter((x) => x.at && x.exam)

  /** Names stand under the windows, and give each other room. */
  const timeOf = (b: Block) => ((b.workout?.rough || (b.todo?.rough && !b.todo.did) ? '~' : '') + (b.did ? span(b.did) : b.todo?.minutes ? span(b.plan!) : clock(b.plan![0])))
  const names = [
    ...stands.map((s) => ({ key: s.b.id, x: s.x + s.w / 2, title: s.b.title, time: timeOf(s.b), more: big && s.plan ? `planned ${span(s.b.plan!)}` : '', block: s.b as Block | null, exam: null as Todo | null, faint: false })),
    ...rounds.map((r) => ({ key: r.todo.id, x: X((r.at![0] + r.at![1]) / 2), title: r.todo.text, time: clock(r.at![0]), more: '', block: null, exam: r.todo, faint: false })),
    ...(offers ?? []).map((o) => ({ key: o.id, x: X(hourOf(o.time) + o.minutes / 120), title: o.text, time: '', more: '', block: null, exam: null, faint: true })),
    ...(ghost?.sure && ghost.from !== null ? [{ key: 'ghost', x: X(ghost.from + ghost.long / 2), title: ghost.title, time: span([ghost.from, ghost.from + ghost.long]), more: '', block: null, exam: null, faint: false }] : []),
  ].sort((a, b) => a.x - b.x)
  const room = spread(names.map((n) => ({ x: n.x, want: Math.max(Math.min(big ? 260 : 170, wide(n.title, big ? 18 : 15)), big ? wide(n.time, 15) : 0, wide(n.more, 14)) + 12 })), big ? 54 : 40, x0 - 40, stage.w - 40)

  // What you are about to put there takes its part of the free time.
  const taken = [...(ghost?.sure && ghost.from !== null ? [[ghost.from, ghost.from + ghost.long] as Span] : []), ...(offers ?? []).map((o): Span => [hourOf(o.time), hourOf(o.time) + o.minutes / 60])]
  const gaps = taken.length ? day.gaps.flatMap((g) => without(g, taken, 0.24)) : day.gaps
  const weekday = nameOf(day.date, today)
  return (
    <section
      className="wall-day" data-big={big || undefined} data-off={!shown || undefined} data-today={day.off === 0 || undefined} inert={!shown} aria-label={`${weekday}, ${monthDay(day.date, today)}`}
      style={{ transform: `translate(${dx}px, ${y.toFixed(1)}px)`, '--h': `${h.toFixed(1)}px` } as CSSProperties}
    >
      <svg className="fill" width={stage.w} height={h} aria-hidden="true">
        <clipPath id={id}>{day.windows.map(([a, b], i) => <path key={i} style={as(pane(X(a), X(b), 0, h, most))} />)}</clipPath>
        {day.windows.map(([a, b], i) => <path key={i} className="thick" style={as(pane(X(a) - 9, X(b) + 5, -9, h, 70))} fill="var(--calendar-deep)" />)}
        <g clipPath={`url(#${id})`}>
          <rect className="air-fill" x={x0} width={x1 - x0} height={stage.h} fill="url(#every-hour)" />
          {hour !== null ? <Passing stage={stage} now={props.now} h={h} big={big} hour={hour}>{weather}</Passing> : day.off < 0 && <rect className="veil" x={x0} width={x1 - x0} height={stage.h} />}
          {hour === null && weather}
          {lit?.map(([a, b]) => <rect key={a} className="lit" x={X(a)} width={X(b) - X(a)} height={stage.h} />)}
        </g>
        {day.windows.map(([a, b], i) => <path key={i} className="frame" style={as(pane(X(a), X(b), 0, h, most))} fill="none" stroke="var(--ink)" strokeWidth={big ? 5 : 3} />)}
        <path className="foot-line" d={`M${X(day.windows[0]?.[0] ?? 7) - 14} 0H${X(day.windows.at(-1)?.[1] ?? 23) + 14}`} style={{ transform: `translateY(${h}px)` }} stroke="var(--ink)" strokeWidth={5} strokeLinecap="round" />
      </svg>

      {/* The open air: point to see what would fit, press to put something there. */}
      <div className="air" style={{ left: x0, width: x1 - x0, height: h }} onPointerMove={(e) => hands.air(e, day.date)} onPointerDown={(e) => hands.air(e, day.date)} onPointerLeave={hands.gone} />

      {gaps.map(([a, b]) => <Free key={a} stage={stage} from={a} to={b} big={big} h={h} ink={ink} beside={hour !== null && a <= hour + 0.02} bright={!!lit?.some((l) => l[0] < b && l[1] > a)} under={ghost && !ghost.sure && ghost.from !== null ? [ghost.from, ghost.from + ghost.long] : null} />)}

      {day.slots.map((s, i) => {
        const [a, w] = [X(s.from), X(s.to) - X(s.from)]
        const over = !s.off && (stands.some((t) => t.at[0] < s.to - 0.1 && t.at[1] > s.from + 0.1) || (ghost?.sure && ghost.from !== null && ghost.from < s.to && ghost.from + ghost.long > s.from))
        const beside = i > 0 && !s.off && day.slots[i - 1].to > s.from + 0.1 && !day.slots[i - 1].off
        const size = big ? Math.min(18, Math.max(13.5, ((w - 8) / s.lesson.name.length) * 1.92)) : Math.min(15, Math.max(13, ((w - 6) / s.lesson.name.length) * 1.9))
        return (
          <button
            key={s.lesson.id} type="button" className="lesson" data-id={s.lesson.id} data-off={s.off || undefined} data-over={(over || beside) || undefined} data-picked={picked === s.lesson.id || undefined}
            style={{ left: a + (w < 30 ? w / 2 - 15 : 0), width: Math.max(30, w), height: s.off ? 44 : h }} aria-label={aboutSlot(s)}
            onClick={() => hands.pick(s, day.date)} onPointerEnter={() => hands.point(aboutSlot(s))} onPointerLeave={() => hands.point(null)} onFocus={() => hands.point(aboutSlot(s))} onBlur={() => hands.point(null)}
          >
            <b style={{ fontSize: size }}>{s.lesson.name}</b>
            {big && !s.off && <span>{clock(s.from)}{s.lesson.place && w > 70 ? `, ${s.lesson.place.replace(/^room\s+/i, '')}` : ''}</span>}
            {s.off && big && <span>not today</span>}
          </button>
        )
      })}

      {stands.map(({ b, at, x, w, plan }) => {
        const mine = held?.id === b.id ? held : null
        const old = past(at[1] - 0.01)
        const at5 = airAt(at[0], at[1])
        const line = ink ?? (old ? 'var(--on-calendar)' : `var(--on-air-${at5})`)
        return (
          <div key={b.id} className="block" data-held={mine ? (mine.part === 'move' ? 'moving' : 'pulling') : undefined} data-picked={picked === (b.todo?.id ?? b.id) || undefined} style={{ transform: `translate(${x + (mine?.part === 'move' ? mine.dx : 0)}px, ${h + (mine?.part === 'move' ? mine.dy : 0)}px)` }}>
            <button
              type="button" className="stand-hit" data-arrows data-id={b.id} aria-label={aboutBlock(b)} style={{ width: w, height: tall }}
              onPointerDown={(e) => hands.grab(e, { id: b.id, block: b, date: day.date }, 'move')} onClick={() => hands.pick(b, day.date)}
              onKeyDown={(e) => {
                const by = { ArrowRight: 15, ArrowLeft: -15 }[e.key]
                if (by) hands.nudge(b, day.date, by)
                else if (e.key === 'Delete') hands.toss(b)
                else return
                e.preventDefault()
                e.stopPropagation()
              }}
              onPointerEnter={() => hands.point(aboutBlock(b))} onPointerLeave={() => hands.point(null)} onFocus={() => hands.point(aboutBlock(b))} onBlur={() => hands.point(null)}
            >
              <Stand
                id={b.id} kind={b.kind} area={b.area} w={w} h={tall} done={!!b.did} fresh={burst === b.id} plan={plan} small={!big}
                line={line} pane={ink ? `color-mix(in oklab, ${ink === 'var(--paper)' ? 'var(--ink)' : 'var(--paper)'} 42%, transparent)` : old ? 'color-mix(in oklab, var(--calendar-soft) 45%, transparent)' : `var(--pane-${at5})`} sign={ink ?? (old ? 'var(--on-calendar)' : `var(--on-pane-${at5})`)}
              />
            </button>
            {big && b.todo && day.off <= 0 && <Tick done={!!b.did} title={b.title} x={w / 2} y={-tall} onTick={() => hands.tick(b)} />}
            {big && w > 40 && (['start', 'end'] as const).map((part) => <i key={part} className="pull" data-part={part} style={{ left: part === 'start' ? -7 : w - 7, height: tall * 0.72 }} onPointerDown={(e) => hands.grab(e, { id: b.id, block: b, date: day.date }, part)} />)}
          </div>
        )
      })}

      {rounds.map(({ todo, at, exam }) => {
        const r = big ? Math.min(74, h * 0.27) : Math.min(29, h * 0.6)
        return (
          <button
            key={todo.id} type="button" className="round" data-id={todo.id} data-picked={picked === todo.id || undefined} style={{ transform: `translate(${X((at![0] + at![1]) / 2) - r - 7}px, ${(big ? h * 0.52 : h * 0.46) - r - 7}px)` }}
            aria-label={`${todo.text}, ${examWhen(todo, today)}, ${examNote(exam!)}`} onPointerDown={(e) => hands.grab(e, { id: todo.id, todo, date: day.date }, 'move')} onClick={() => hands.pick(todo, day.date)}
          >
            <Rose exam={exam!} r={r} />
          </button>
        )
      })}

      {offers?.map((o) => {
        const { x, w } = stretch(stage, hourOf(o.time), hourOf(o.time) + o.minutes / 60)
        const line = ink ?? `var(--on-air-${airAt(hourOf(o.time), hourOf(o.time) + o.minutes / 60)})`
        return (
          <div key={o.id} className="block offer" style={{ transform: `translate(${x}px, ${h}px)` }}>
            <button type="button" className="stand-hit" style={{ width: w, height: tall }} aria-label={`${o.text}, ${clock(hourOf(o.time))}, as last week. Click to plan it.`} onClick={() => hands.keep(o)} onPointerEnter={() => hands.point(`${o.text}, ${clock(hourOf(o.time))}. Click to plan it.`)} onPointerLeave={() => hands.point(null)}>
              <Stand id={o.id} kind={o.kind} area={areaOf(o.kind)} w={w} h={tall} done={false} small={!big} line={line} pane="transparent" sign={line} />
            </button>
          </div>
        )
      })}

      {ghost && ghost.from !== null && (() => {
        const { x, w } = stretch(stage, ghost.from, ghost.from + ghost.long)
        const at = airAt(ghost.from, ghost.from + ghost.long)
        const line = ink ?? (past(ghost.from + ghost.long / 2) ? 'var(--on-calendar)' : `var(--on-air-${at})`)
        const area = areaOf(ghost.kind)
        return (
          <div className="block ghost" data-sure={ghost.sure || undefined} style={{ transform: `translate(${x}px, ${h}px)` }}>
            <Stand id="ghost" kind={ghost.kind} area={area} w={w} h={tall} done={false} small={!big} line={line} pane={ghost.sure && ghost.title ? (area === 'calendar' ? 'var(--paper)' : `var(--${area})`) : 'transparent'} sign={ghost.sure && ghost.title ? (area === 'calendar' ? 'var(--on-paper)' : `var(--on-${area})`) : 'transparent'} />
            {!ghost.sure && <span className="ghost-time" style={{ left: w / 2, bottom: big ? tall + 8 : tall / 2 - 9, color: lit ? 'var(--ink)' : line }}>{clock(ghost.from)}</span>}
          </div>
        )
      })()}

      {names.map((n, i) => {
        const { x, w } = room[i]
        // Where it is tight, only when it starts.
        const time = w > wide(n.time, 14.5) ? n.time : n.time.split(' to ')[0]
        const inside = <><b>{n.title || (n.faint ? '' : 'What is it?')}</b>{big && <span>{time}</span>}{n.more && w > wide(n.more, 14) && <span className="planned">{n.more}</span>}</>
        const style = { width: w, transform: `translate(${(x - w / 2).toFixed(1)}px, ${h}px)` }
        if (!n.block && !n.exam) return <span key={n.key} className="stand-name" data-faint={n.faint || undefined} style={style}>{inside}</span>
        const mine = held?.id === n.key
        return (
          <button
            key={n.key} type="button" className="stand-name" data-held={mine || undefined} data-picked={picked === (n.block?.todo?.id ?? n.key) || undefined} style={style} aria-label={`Change ${n.title}`}
            onPointerDown={(e) => hands.grab(e, n.block ? { id: n.block.id, block: n.block, date: day.date } : { id: n.key, todo: n.exam!, date: day.date }, 'move')} onClick={() => hands.pick(n.block ?? n.exam!, day.date)} onPointerEnter={() => hands.point(n.block ? `${n.title}, ${n.time}. Click it to change or delete it, or slide it.` : null)} onPointerLeave={() => hands.point(null)}
          >
            {inside}
          </button>
        )
      })}
    </section>
  )
})
/** The circle at the top of a piece: it happened. */
export function Tick({ done, title, x, y, onTick }: { done: boolean; title: string; x: number; y: number; onTick: () => void }) {
  return (
    <button type="button" className="tick" data-done={done || undefined} aria-label={done ? `${title} is not done after all` : `${title} is done`} style={{ left: x, top: y }} onPointerDown={(e) => e.stopPropagation()} onClick={onTick}>
      <svg width={30} height={30} viewBox="-15 -15 30 30" aria-hidden="true"><circle r={11.5} /><path d="M-5.5 0.5L-1.5 4.5L6 -4.5" /></svg>
    </button>
  )
}
const hourOf = (time: string) => Number(time.slice(0, 2)) + Number(time.slice(3)) / 60

/** How long a gap is, written in it. */
function Free({ stage, from, to, big, h, ink, beside, bright, under }: { stage: Stage; from: number; to: number; big: boolean; h: number; ink: string | null; beside: boolean; bright: boolean; under: Span | null }) {
  // The sun stands at the start of what is left of today.
  const x0 = hourX(stage, from) + (beside ? (big ? 48 : 16) : 0)
  const x1 = hourX(stage, to)
  const w = x1 - x0
  const text = long(to - from)
  if (w < (big ? 40 : 54)) return null
  const size = big ? Math.min(34, 19 + (to - from) * 4) : 15
  const one = big ? w >= 210 : w > 150
  const width = one ? (text.length + 5) * size * 0.52 : text.length * size * 0.52
  let x = (x0 + x1) / 2
  // At dusk the sky goes from light to dark, so the words stand on one side of it.
  const [a, b] = [hourX(stage, 19.1), hourX(stage, 20.7)]
  if (!bright && !ink && x + width / 2 > a && x - width / 2 < b) {
    const [left, right] = [a - width / 2, b + width / 2]
    const spots = [left, right].filter((s) => s - width / 2 > x0 + 6 && s + width / 2 < x1 - 6)
    if (spots.length) x = spots.sort((p, q) => Math.abs(p - x) - Math.abs(q - x))[0]
  }
  const hour = from + ((x - hourX(stage, from)) / (x1 - hourX(stage, from))) * (to - from)
  // The hour you point at is said in the same place.
  if (under && hourX(stage, under[1]) + 26 > x - width / 2 && hourX(stage, under[0]) - 26 < x + width / 2) return null
  const fits = one ? size : big ? Math.max(15, Math.min(30, ((w - 12) / text.length) * 1.9)) : 14.5
  return (
    <span className="gap" data-two={(big && !one) || undefined} style={{ transform: `translate(${x.toFixed(1)}px, ${(big ? h * 0.42 : h / 2).toFixed(1)}px)`, color: bright ? 'var(--ink)' : ink ?? `var(--on-air-${airAt(hour)})`, fontSize: fits }}>
      <b>{text}{one && ' free'}</b>{big && !one && w > 46 && <span>free</span>}
    </span>
  )
}

/** The hours that are over, and the sun or the moon where it is now. */
function Passing({ stage, now, h, big, hour, children }: { stage: Stage; now: MotionValue<number>; h: number; big: boolean; hour: number; children: ReactNode }) {
  const veil = useRef<SVGRectElement>(null)
  const disc = useRef<SVGGElement>(null)
  useFrame(() => {
    // Today can go out of view between two frames.
    if (!veil.current || !disc.current) return
    const x = hourX(stage, now.get())
    veil.current.setAttribute('width', String(Math.max(0, x - axis(stage).x0)))
    disc.current.setAttribute('transform', `translate(${x.toFixed(1)} 0)`)
  })
  const up = hour > 5.6 && hour < 20.3
  const y = big ? (up ? h * (0.2 + 0.0052 * (hour - 13) ** 2) : h * 0.25) : h * 0.44
  return (
    <>
      <rect ref={veil} className="veil" x={axis(stage).x0} height={stage.h} />
      {children}
      <g ref={disc}>
        {up
          ? <circle className="orb-small" r={40} style={{ transform: `translateY(${y.toFixed(1)}px) scale(${big ? 1 : 0.32})` }} />
          : <path className="orb-small" d="M18 -55A58 58 0 1 0 52 26A47 47 0 0 1 18 -55Z" style={{ transform: `translateY(${y.toFixed(1)}px) scale(${big ? 0.62 : 0.21})` }} />}
      </g>
    </>
  )
}
