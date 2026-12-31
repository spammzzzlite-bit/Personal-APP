import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Todo } from '../data/format'
import { allDone, howFar, stepOf } from '../todos/steps'
import { still } from './Answers'
import { inkOf, type Ghost, type Hands, type Held } from './DayRow'
import type { Day } from './days'
import { Check, Icon } from './Icon'
import type { Loose } from './lay'
import { BESIDE, FRONT, layQueue, placeAt, type Queued } from './queued'
import { FROM, type Calendar } from './useCalendar'

/** What a page of the queue can be told, by a pointer that pulls something over it. */
export interface QueueSpots { at: (y: number) => { index: number; says: string } }

/** How far along its steps something is: a short stroke for each, filled once it is done. */
export const Marks = ({ t }: { t: Pick<Todo, 'steps'> }) => (t.steps?.length ? <span className="step-marks" role="img" aria-label={howFar(t)} title={howFar(t)}>{t.steps.map((s, i) => <i key={i} data-done={s.done || undefined} />)}</span> : null)

interface Answer { name: string; key: string; does: () => void; main?: boolean; label: string; peek?: boolean }
/** What can be said about something that is open. The same three everywhere: it is done, not today, or at an hour. */
export function answersFor(cal: Calendar, x: Queued, off: number): Answer[] {
  if (x.exam) return []
  if (cal.given?.id === x.id) return [
    { name: 'Keep it there', key: 'Enter', does: () => cal.finish(x), main: true, label: `Keep ${x.title} there` },
    { name: 'Later', key: 'H', does: () => cal.giveHour(x), label: `Give ${x.title} the next free hour`, peek: true },
  ]
  const hour: Answer = { name: x.timed ? 'Another hour' : 'Give it an hour', key: 'H', does: () => cal.giveHour(x), label: `Give ${x.title} an hour`, peek: true }
  if (x.idea) return [
    { name: 'Take it along', key: 'Enter', does: () => cal.finish(x), main: true, label: `Add ${x.title} to tomorrow` },
    { name: 'Leave it', key: 'T', does: () => cal.defer(x), label: `Leave ${x.title}` }, hour,
  ]
  const step = x.todo && stepOf(x.todo)
  return [
    ...(off <= 0 ? [{ name: step ? 'Step done' : 'Done', key: 'Enter', does: () => cal.finish(x), main: true, label: step ? `${step.step.text} is done` : `${x.title} is done` }] : []),
    ...(off >= 0 ? [{ name: off > 0 ? 'Today' : 'Tomorrow', key: 'T', does: () => cal.defer(x), label: `${x.title} ${off > 0 ? 'today' : 'tomorrow'}` }, hour] : []),
  ]
}

interface Props {
  cal: Calendar
  day: Day
  today: string
  width: number
  room: number
  hands: Hands
  held: Held | null
  /** The place the one in your hand would get. */
  to: number | null
  ghost: Ghost | null
  /** What of the line that is being written has no hour. */
  loose: Loose[]
  picked: string | null
  pulled: React.RefObject<boolean>
  spots: React.RefObject<QueueSpots | null>
  onPeek: (x: Queued | null) => void
  /** What stands there when nothing is open. */
  empty: ReactNode
}
/** What is open and has no hour: one in front, as large as a headline, and the others behind it in your order. */
export function Queue({ cal, day, today, width, room, hands, held, to, ghost, loose, picked, pulled, spots, onPeek, empty }: Props) {
  const { queue, on, given } = cal
  const [all, setAll] = useState(false)
  const [done, setDone] = useState(false)
  /** The last thing was done with the keys: it is there at once. */
  const [keyed, setKeyed] = useState(false)
  /** What was ticked with the pointer still on the list stays there, struck through, so that nothing moves under it. */
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  const box = useRef<HTMLDivElement>(null)

  const news = useMemo((): Queued[] => {
    const said = ghost?.sure && ghost.from === null && !held ? [{ text: ghost.title, kind: ghost.kind }] : loose
    return said.map((x, i) => ({ id: `new ${i}`, title: x.text || 'New', kind: x.kind, why: '' }))
  }, [ghost, loose, held])
  const list = useMemo(() => {
    let out = queue
    if (held && to !== null) {
      const it = queue.find((x) => x.id === held.id)
      if (it) { out = queue.filter((x) => x !== it); out = [...out.slice(0, to), it, ...out.slice(to)] }
    }
    for (const t of day.tasks) if (t.done && kept.has(t.id) && !out.some((x) => x.id === t.id)) {
      // Where it stood among the others.
      const i = out.findIndex((x) => x.todo && !x.timed && day.tasks.indexOf(x.todo) > day.tasks.indexOf(t))
      const it: Queued = { id: t.id, title: t.text, kind: t.kind, todo: t, why: '' }
      out = i < 0 ? [...out, it] : [...out.slice(0, i), it, ...out.slice(i)]
    }
    return out
  }, [queue, held, to, kept, day.tasks])
  const over = list.filter((x) => x.todo?.done).length
  const finished = day.tasks.filter((t) => t.done)
  const past = day.off < 0
  const front = !past && list.length > 0
  const steps = list[0]?.todo?.steps?.length ? 78 : 40
  const rows = useMemo(() => {
    const names = list.map((x) => x.title)
    const extra = news.length * 38
    return layQueue(names, width, FRONT, room - extra, { under: steps, flat: all, first: front })
  }, [list, news.length, width, room, all, front, steps])
  const shown = list.slice(0, rows.length)
  const hidden = list.length - shown.length
  const tall = (rows.at(-1)?.y ?? 0) + (rows.at(-1)?.h ?? 0)

  spots.current = {
    at: (y) => {
      const top = box.current?.getBoundingClientRect()
      const k = top && box.current!.offsetWidth ? top.width / box.current!.offsetWidth : 1
      const index = Math.min(placeAt(rows, top ? (y - top.top) / k + box.current!.scrollTop : 0), Math.max(0, list.length - 1))
      const others = queue.filter((x) => x.id !== held?.id)
      return { index, says: index ? `After ${others[Math.min(index, others.length) - 1]?.title ?? ''}` : 'First' }
    },
  }
  // The keys take you along: what you went to has the focus, and is in view.
  useLayoutEffect(() => {
    if (on?.by !== 'key') return
    const i = list.findIndex((x) => x.id === on.id)
    if (i >= rows.length && !all) return setAll(true)
    box.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(on.id)}"] .queue-name`)?.focus({ preventScroll: !all })
  }, [on, list, rows.length, all])
  useLayoutEffect(() => { setAll(false); setDone(false); setKept(new Set()) }, [day.date])
  const by = (key: boolean) => { if (keyed !== key) setKeyed(key) }

  const row = (x: Queued, i: number) => {
    const { y, h, size, lines } = rows[i]
    const big = front && i === 0
    const { todo } = x
    const isDone = !!todo?.done
    const step = todo && !isDone ? stepOf(todo) : null
    const lit = on ? on.id === x.id : big && !past
    const answers = lit && !isDone && !held ? answersFor(cal, x, day.off) : []
    const canTick = !x.exam && (day.off <= 0 || !!x.idea)
    const about = `${x.title}${x.why ? `, ${x.why}` : ''}${todo?.steps ? `, ${howFar(todo)}` : ''}${isDone ? ', done' : ''}`
    const movable = !!todo && !x.idea && !x.exam && !isDone
    return (
      <li
        key={x.id} data-row={x.id} className="queue-row" data-big={big || undefined} data-on={(on?.id === x.id) || undefined} data-done={isDone || undefined} data-exam={x.exam || undefined} data-held={held?.id === x.id || undefined} data-picked={picked === x.id || undefined}
        style={{ ...inkOf(x.kind), transform: `translateY(${y}px)`, height: h, '--size': `${size.toFixed(1)}px`, '--ring': `${Math.round(Math.max(22, Math.min(size * 0.86, 50)))}px` } as CSSProperties}
        onPointerMove={() => { if (!held && !isDone) { by(false); cal.setOn({ id: x.id, by: 'hand' }) } }}
      >
        {x.exam ? <span className="queue-ring"><Icon id="exam" kind="study" size={Math.max(20, size * 0.8)} /></span> : canTick ? (
          <button type="button" className="queue-ring" data-answer tabIndex={-1} aria-pressed={isDone} aria-label={x.idea ? `Add ${x.title} to tomorrow` : isDone ? `${x.title} is not done after all` : step ? `${step.step.text} is done` : `${x.title} is done`} {...still}
            onClick={(e) => {
              if (e.detail > 1 || pulled.current) return
              if (isDone) return cal.tick(todo!)
              // The one in front makes room for the next. Further back it stays under the pointer.
              if (!big && !x.idea && !step) setKept((was) => new Set(was).add(x.id))
              cal.finish(x)
              cal.setOn(null)
            }}
          >{x.idea ? <Icon id="other" kind="" size={Math.round(size * 0.62)} /> : <Check on={isDone} size={Math.round(Math.max(22, Math.min(size * 0.86, 50)))} />}</button>
        ) : <span className="queue-ring" aria-hidden="true"><Check on={isDone} size={Math.round(Math.max(22, Math.min(size * 0.86, 50)))} /></span>}
        <div className="queue-words" data-lines={lines > 1 || undefined}>
          <button
            type="button" className="queue-name" data-id={x.id} aria-label={about} style={{ maxWidth: big ? width - FRONT : width - BESIDE + 12 }}
            onPointerDown={todo && !isDone && !x.exam ? (e) => hands.grab(e, { id: x.id, todo, date: x.idea ? today : day.date }, 'move') : undefined}
            onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) cal.setOn({ id: x.id, by: 'key' }) }} onBlur={(e) => { if (on?.by === 'key' && on.id === x.id && !e.currentTarget.closest('.queue-row')?.contains(e.relatedTarget as Node)) cal.setOn(null) }}
            onClick={() => { if (pulled.current) return void (pulled.current = false); if (x.idea && !todo) return cal.finish(x); hands.pick(todo!, day.date) }}
          >{x.title}</button>
          {big ? (
            <div className="queue-under">
              {step ? <StepNow key={x.id} cal={cal} todo={todo!} /> : <div className="queue-why">{todo && allDone(todo) && !isDone ? <span className="queue-ask">That was the last step. Is all of it done?</span> : x.why && <span>{x.why}</span>}{movable && !given && !todo.steps?.length && <FirstStep key={x.id} cal={cal} todo={todo} />}</div>}
            </div>
          ) : <>{todo && <Marks t={todo} />}{x.why && x.why !== FROM && <small>{x.why}</small>}</>}
        </div>
        {answers.length > 0 && (
          <div className="queue-answers" role="group" aria-label={x.title}>
            {answers.map((a) => (
              <button
                key={a.name} type="button" className={a.main ? 'solid' : 'act'} data-answer aria-label={a.label} {...still} onPointerEnter={a.peek ? () => onPeek(x) : undefined} onPointerLeave={a.peek ? () => onPeek(null) : undefined}
                onClick={(e) => { if (e.detail > 1 && a.main) return; onPeek(null); by(false); a.does() }}
              >{a.name}{(on?.by === 'key' || (big && a.key === 'Enter')) && <kbd>{a.key}</kbd>}</button>
            ))}
          </div>
        )}
      </li>
    )
  }
  return (
    <div
      className="queue" data-still={keyed || undefined} data-all={all || undefined} data-moving={!!held || undefined} style={{ height: room }} onKeyDownCapture={() => by(true)}
      onPointerLeave={() => { if (!held && on?.by === 'hand') cal.setOn(null); if (kept.size) setKept(new Set()); onPeek(null) }}
    >
      <div ref={box} className="queue-rows" data-scroll={all || undefined} style={{ height: all ? room - news.length * 38 : tall }}>
        {!list.length && !news.length && <div className="queue-none">{empty}</div>}
        <ul style={{ height: tall }}>{shown.map(row)}</ul>
      </div>
      {news.map((x) => <p key={x.id} className="queue-new task ghost" data-sure style={inkOf(x.kind)}><Check on={false} size={22} /><b>{x.title}</b></p>)}
      <div className="queue-foot">
        {(hidden > 0 || all) && <button type="button" onClick={() => setAll(!all)}>{all ? 'Only the first ones' : `and ${hidden} more`}</button>}
        {cal.ideas.length > 1 && <button type="button" onClick={() => cal.bring(cal.ideas)}>Take all {cal.ideas.length} along</button>}
        {finished.length - over > 0 && !past && (
          <span className="queue-done">
            <button type="button" aria-expanded={done} onClick={() => setDone(!done)}>{finished.length} done</button>
            {done && <span className="done-list">{finished.map((t) => <button key={t.id} type="button" className="done-one" data-id={t.id} onClick={() => hands.pick(t, day.date)}><Check on size={18} /><span>{t.text}</span></button>)}</span>}
          </span>
        )}
        {on?.by === 'key' && !queue.find((x) => x.id === on.id)?.idea && <span className="queue-keys" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> along <kbd>Alt</kbd> moves it <kbd>D</kbd> another day <kbd>Del</kbd> takes it out</span>}
      </div>
    </div>
  )
}

/** The next step of the one in front, and how far along it is. */
function StepNow({ cal, todo }: { cal: Calendar; todo: Todo }) {
  const next = stepOf(todo)!
  return (
    <div className="step-now">
      <button type="button" data-answer aria-label={`${next.step.text} is done`} {...still} onClick={() => todoTick(cal, todo, next.at)}><Check on={false} size={24} /><b>{next.step.text}</b></button>
      <Marks t={todo} />
      <FirstStep cal={cal} todo={todo} />
    </div>
  )
}
const todoTick = (cal: Calendar, t: Todo, at: number) => cal.todos.tickStep(t, at)
/** What is too big to begin gets a first step: one, or several with commas between them. */
export function FirstStep({ cal, todo }: { cal: Calendar; todo: Todo }) {
  const [text, setText] = useState<string | null>(null)
  const has = !!todo.steps?.length
  if (text === null) return <button type="button" className="step-ask" data-answer {...still} onClick={() => setText('')}>{has ? 'Add a step' : 'First step?'}</button>
  const keep = () => { if (text.trim()) cal.addSteps(todo, text); setText(null) }
  return (
    <form className="step-line" onSubmit={(e) => { e.preventDefault(); keep() }}>
      <input
        autoFocus value={text} maxLength={400} spellCheck={false} autoComplete="off" aria-label={has ? 'Another step' : 'The first steps'} placeholder={has ? 'and then…' : 'outline, graphs, conclusion'} onChange={(e) => setText(e.target.value)} onBlur={keep}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setText(null) } }}
      />
    </form>
  )
}
