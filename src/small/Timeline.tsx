import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { World } from '../anything/world'
import { inkOf, inks } from '../calendar/DayRow'
import { AWAKE, examSpan, type Block } from '../calendar/days'
import { Check } from '../calendar/Icon'
import { aboutBlock, aboutSlot, range } from '../calendar/say'
import { sumsOf } from '../calendar/Sum'
import type { Todo } from '../data/format'
import { LAST, TURN, type Span } from '../data/dates'
import { clock } from '../data/derive'
import { minutesOf } from '../health/workouts'
import { clamp } from '../motion'
import { USUAL } from '../todos/words'
import { lanesOf } from './rows'
import { byFinger, pageWidth, swallowNow } from './touch'

/** How tall an hour is, and the least something takes: a name has to fit. */
const HOUR = 54
const LEAST = 0.5
/** Air above the first hour, so that its name isn't cut. */
const AIR = 12
/** How long a finger rests on something before it is in your hand. Before that it scrolls. */
const REST = 300
const quarter = (h: number) => Math.round(h * 4) / 4

interface Thing { key: string; as: 'class' | 'block' | 'exam'; at: Span; title: string; time: string; about: string; block?: Block; todo?: Todo; off?: boolean; place?: string }
interface Hand { key: string; from: number; long: number; part: 'move' | 'end' }

/** A whole day down the page, from the hour it begins to the hour the next one does. Tap an open hour to put something there, hold something to move it, pull its lower edge for longer. */
export function Timeline({ world, date, hour }: { world: World; date: string; hour: number }) {
  const { calendar: cal, links, today } = world
  const { days, todos, finding, hold } = cal
  const day = days.on(date)
  const box = useRef<HTMLDivElement>(null)
  const [hand, setHand] = useState<Hand | null>(null)

  const things = useMemo((): Thing[] => [
    ...day.slots.map((s): Thing => ({ key: s.lesson.id, as: 'class', at: [s.from, s.to], title: s.lesson.name, time: range(s.from, s.to), about: aboutSlot(s), off: s.off, place: s.lesson.place })),
    ...day.blocks.map((block): Thing => {
      const at = block.did ?? block.plan!
      const { workout, todo } = block
      const long = !!workout || !!todo?.minutes || !!todo?.did
      return { key: block.id, as: 'block', at, title: block.title, time: `${workout?.rough || (todo?.rough && !todo.did) ? '~ ' : ''}${long ? range(...at) : clock(at[0], true)}`, about: aboutBlock(block).replace('Click', 'Tap'), block, todo }
    }),
    ...day.exams.flatMap((todo): Thing[] => {
      const at = examSpan(todo)
      return at ? [{ key: todo.id, as: 'exam', at, title: todo.text, time: at[1] > at[0] ? range(...at) : clock(at[0], true), about: todo.text, todo }] : []
    }),
  ], [day])
  const lanes = useMemo(() => lanesOf(things.map((t) => ({ key: t.key, at: [t.at[0], Math.max(t.at[1], t.at[0] + LEAST)] }))), [things])
  const from = Math.min(TURN, ...things.map((t) => Math.floor(t.at[0])))
  const hours = Array.from({ length: LAST - from + 1 }, (_, i) => from + i)
  const y = (h: number) => (h - from) * HOUR
  const sums = sumsOf(day, todos.store.supplements)

  /** What is being put up stands on the day before it is saved. */
  const { draft, aim, text, picked } = todos
  const now = draft ?? aim
  const one = text !== null && !picked && now?.time && now.date === date && !draft?.every ? { from: minutesOf(now.time) / 60, long: (now.minutes ?? USUAL) / 60, kind: draft?.kind ?? todos.kind ?? 'plain', title: draft?.text ?? '', done: !!draft?.past } : null
  /** Several things in one line lie there together. */
  const ghosts = cal.laid ? cal.laid.strokes.filter((x) => x.date === date).map((x) => ({ from: minutesOf(x.time) / 60, long: x.minutes / 60, kind: x.kind, title: x.text, done: x.past })) : one ? [one] : []
  const [ghost] = ghosts

  // It opens where you are in the day. What you put up comes into sight above its box.
  const first = things[0]?.at[0]
  useLayoutEffect(() => {
    const at = day.off === 0 ? hour - 1.5 : Math.min(first ?? 9, 9) - 0.5
    box.current!.scrollTop = y(clamp(at, from, LAST))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cal.planning])
  useLayoutEffect(() => {
    if (!ghost) return
    const el = box.current!
    const top = y(ghost.from)
    if (top < el.scrollTop + 8 || top > el.scrollTop + Math.min(el.clientHeight, window.innerHeight * 0.4) - 60) el.scrollTop = top - 40
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost?.from])

  const wide = pageWidth() - 90
  const hourAt = (clientY: number) => {
    const el = box.current!
    return clamp(from + (clientY - el.getBoundingClientRect().top - AIR + el.scrollTop) / HOUR, from, LAST - 0.25)
  }
  const drop = (t: Thing, h: Hand) => {
    const minutes = h.part === 'end' ? Math.round(h.long * 60) : undefined
    if (t.block?.workout) cal.moveWorkout(t.block.workout, { date, from: h.from, minutes })
    else if (t.todo) cal.put({ ...t.todo, date }, { date, from: h.from, minutes })
  }
  const nudge = (t: Thing, by: number) => {
    const to = t.at[0] + by
    if (to >= 0 && to <= LAST - 0.25) drop(t, { key: t.key, from: to, long: t.at[1] - t.at[0], part: 'move' })
  }
  const pick = (t: Thing) => {
    if (t.as === 'class') return cal.pickUp({ what: 'lesson', lesson: day.slots.find((s) => s.lesson.id === t.key)!.lesson, date })
    if (t.block?.workout) return cal.pickUp({ what: 'workout', workout: t.block.workout })
    cal.pickUp(todos.todos.find((x) => x.id === t.key) ?? t.todo!)
  }
  /** A mouse takes hold at once. A finger scrolls, unless it rested first. */
  const grab = (e: React.PointerEvent, t: Thing, part: 'move' | 'end') => {
    if (e.button || t.as === 'class') return
    const finger = e.pointerType !== 'mouse'
    const press = { x: e.clientX, y: e.clientY }
    const long = t.at[1] - t.at[0]
    // You hold it where you took it, not by its corner.
    const off = hourAt(e.clientY) - (part === 'end' ? t.at[1] : t.at[0])
    // A workout is something you did: not later than now.
    const latest = t.block?.workout && date === today ? hour : LAST - 0.25
    let held = !finger || part === 'end'
    let last: Hand | null = null
    let [atY, frame] = [e.clientY, 0]
    if (part === 'end') e.stopPropagation()
    const show = () => {
      const h = hourAt(atY)
      last = part === 'move' ? { key: t.key, part, long, from: clamp(quarter(h - off), from, latest) } : { key: t.key, part, from: t.at[0], long: Math.max(0.25, quarter(h - off) - t.at[0]) }
      setHand(last)
    }
    /** Near the upper and lower end the day moves on by itself. */
    const roll = () => {
      const r = box.current!.getBoundingClientRect()
      const by = atY < r.top + 34 ? -7 : atY > r.bottom - 34 ? 7 : 0
      if (by) {
        box.current!.scrollTop += by
        show()
      }
      frame = requestAnimationFrame(roll)
    }
    const take = () => {
      held = true
      navigator.vibrate?.(8)
      show()
    }
    const timer = finger && part === 'move' ? window.setTimeout(take, REST) : 0
    const still = (ev: TouchEvent) => held && ev.preventDefault()
    const move = (ev: PointerEvent) => {
      const far = Math.hypot(ev.clientX - press.x, ev.clientY - press.y)
      if (!held) return void (far > 8 && stop())
      if (!last && far < 5) return
      atY = ev.clientY
      if (!frame) {
        document.documentElement.classList.add(part === 'move' ? 'grabbing' : 'stretching')
        frame = requestAnimationFrame(roll)
      }
      show()
    }
    const stop = () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      document.documentElement.classList.remove('grabbing', 'stretching')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('touchmove', still)
    }
    const cancel = () => {
      stop()
      setHand(null)
    }
    const end = () => {
      stop()
      setHand(null)
      if (!last) return
      swallowNow()
      if (last.from !== t.at[0] || last.long !== long) drop(t, last)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('touchmove', still, { passive: false })
  }
  /** Free time before the exam you are finding time for. */
  const until = finding && date === finding.todo.date ? (finding.todo.time ? minutesOf(finding.todo.time) / 60 : 0) : LAST
  const lit = finding && date <= finding.todo.date ? day.gaps.map(([a, b]): Span => [Math.max(a, AWAKE[0]), Math.min(b, AWAKE[1], until)]).filter(([a, b]) => b - a >= LEAST) : []
  const inHand = hand && things.find((t) => t.key === hand.key)

  return (
    <div ref={box} className="s-hours" data-scroll data-hold={hold ?? undefined}>
      <div className="s-sheet-of" style={{ height: (LAST - from) * HOUR + 14, marginTop: AIR }}>
        {hours.map((h) => <div key={h} className="s-hour" data-midnight={h === 24 || undefined} style={{ top: y(h) }}><span>{clock(h % 24, true).replace(/:00/, '')}</span></div>)}
        <div className="s-air air" role="presentation" onClick={(e) => cal.click({ date, hour: hourAt(e.clientY) })} />
        {lit.map(([a, b]) => <i key={a} className="s-lit" style={{ top: y(a), height: (b - a) * HOUR }} />)}
        {things.map((t) => {
          const { lane, of } = lanes.get(t.key)!
          const mine = hand?.key === t.key ? hand : null
          const [a, b] = mine ? [mine.from, mine.from + mine.long] : t.at
          const tall = Math.max(LEAST, b - a) * HOUR - 3
          const done = !!t.block?.did
          const { plan, did } = t.block ?? {}
          const differs = !mine && plan && did && (Math.abs(plan[0] - did[0]) > 0.04 || Math.abs(plan[1] - did[1]) > 0.04)
          const place = { left: `calc(var(--gutter) + (100% - var(--gutter)) * ${lane / of})`, width: `calc((100% - var(--gutter)) / ${of} - 4px)` }
          const canTick = !!t.block?.todo && day.off <= 0
          return (
            <div key={t.key}>
              {differs && <i className="s-plan" style={{ ...inkOf(t.block!.kind), ...place, top: y(plan[0]), height: Math.max(LEAST, plan[1] - plan[0]) * HOUR - 3 }} />}
              <div className="s-thing" data-id={t.key} data-as={t.as} data-done={done || undefined} data-off={t.off || undefined} data-held={!!mine || undefined} data-low={tall < 40 || undefined} data-tight={wide / of < 120 || undefined} style={{ ...(t.block ? inks(t.block.area) : {}), ...place, top: y(a), height: tall } as CSSProperties}>
                <button
                  type="button" className="s-thing-body" data-arrows={t.as !== 'class' || undefined} data-tick={canTick || undefined} aria-label={t.about} onPointerDown={(e) => grab(e, t, 'move')} onContextMenu={(e) => byFinger() && e.preventDefault()} onClick={() => pick(t)}
                  onKeyDown={(e) => {
                    const by = { ArrowUp: -0.25, ArrowDown: 0.25, ArrowLeft: 0, ArrowRight: 0 }[e.key]
                    if (by === undefined || t.as === 'class') return
                    e.stopPropagation()
                    if (!by) return
                    e.preventDefault()
                    nudge(t, by)
                  }}
                >
                  <b>{t.title}</b><small>{mine ? range(a, b) : [t.off ? 'Not this time' : t.time, t.place].filter(Boolean).join(', ')}</small>
                </button>
                {canTick && <button type="button" className="s-tick" aria-pressed={done} aria-label={done ? `${t.title} is not done after all` : `${t.title} is done`} onClick={() => cal.tick(t.block!.todo!)}><Check on={done} size={20} /></button>}
                {t.as === 'block' && t.at[1] - t.at[0] >= 0.5 && <i className="s-pull" onPointerDown={(e) => grab(e, t, 'end')} />}
              </div>
            </div>
          )
        })}
        {ghosts.map((ghost) => <div key={`${ghost.title} ${ghost.from}`} className="s-thing" data-ghost data-done={ghost.done || undefined} style={{ ...inkOf(ghost.kind), left: 'var(--gutter)', right: 4, top: y(ghost.from), height: Math.max(LEAST, ghost.long) * HOUR - 3 }}><span className="s-thing-body"><b>{ghost.title}</b><small>{range(ghost.from, ghost.from + ghost.long)}</small></span></div>)}
        {day.off === 0 && hour >= from && <div className="s-hour-now" style={{ top: y(hour) }}><b>{clock(hour, true)}</b></div>}
        {inHand && hand && <><i className="s-ruler" style={{ top: y(hand.from) }}><b>{clock(hand.from, true)}</b></i><i className="s-ruler" style={{ top: y(hand.from + hand.long) }}><b>{clock(hand.from + hand.long, true)}</b></i></>}
      </div>
      {!things.length && !ghost && day.off !== 0 && <p className="s-none">{day.holiday ? `${day.holiday.text}, no classes.` : day.off < 0 ? 'Nothing written down.' : 'Nothing planned yet.'} Tap an hour to put something there.</p>}
      {sums.length > 0 && <div className="s-sums" aria-label="From Health">{sums.map((s) => <button key={s.place + s.small} type="button" onClick={() => links.health(s.place, date)}><b>{s.big}</b> {s.small}</button>)}</div>}
    </div>
  )
}
