import { useState, type CSSProperties } from 'react'
import type { Todo } from '../data/format'
import { hourX, type Stage } from '../layout'
import { clamp } from '../motion'
import { areaOf } from '../todos/words'
import type { Block, Day, Exam } from './days'
import { Rose } from './Rose'
import { aboutTask, daysText, examNote, examWhen } from './say'
import { Stand } from './Stand'
import type { Sum } from './Sum'
import type { Left } from './useCalendar'
import { Tick, type Ghost, type Hands, type Held } from './Wall'

const W = 56
const H = 66

interface Props {
  stage: Stage
  day: Day
  today: string
  y: number
  /** Between today and tomorrow it holds what goes on. */
  left: Left[] | null
  exams: Exam[]
  sums: Sum[]
  ghost: Ghost | null
  held: Held | null
  picked: string | null
  burst: string | null
  hands: Hands
  often: (t: Todo) => number[] | null
  onSum: (s: Sum) => void
  onEmpty: () => void
}
/** What has no hour stands on the sill under the window, and what was logged in Health beside it. */
export function Sill({ stage, day, today, y, left, exams, sums, ghost, held, picked, burst, hands, often, onSum, onEmpty }: Props) {
  const rounds = day.exams.filter((t) => !t.time)
  const items: { key: string; todo?: Todo; exam?: Exam; again?: boolean }[] = [
    ...(left ?? []).map((l) => ({ key: l.todo.id, todo: l.todo, again: l.again })),
    ...rounds.map((t) => ({ key: t.id, todo: t, exam: exams.find((e) => e.todo.id === t.id) })),
    ...day.tasks.filter((t) => !left || !t.routine).map((t) => ({ key: t.id, todo: t })),
    ...(ghost?.sure && ghost.from === null ? [{ key: 'ghost' }] : []),
  ]
  const from = hourX(stage, 7) + 40
  const to = stage.w - 48 - (left ? 0 : sums.length * 106)
  // Beside each other with their names while there is room, and closer together when there isn't.
  const step = clamp((to - from) / Math.max(1, items.length), 46, left ? 230 : 132)
  const most = Math.max(1, Math.floor((to - from) / step))
  const small = step < 62 ? (step - 6) / W : 1
  // With more than fit, the button at the end shows the next ones.
  const each = items.length > most ? most - 1 : most
  const [page, setPage] = useState(0)
  const first = page * each < items.length ? page * each : 0
  const rest = items.length - first - each
  return (
    <div className="sill" style={{ transform: `translateY(${y}px)` }}>
      <div className="ledge" onClick={onEmpty} />
      <div className="sill-air" onClick={onEmpty} />
      {!items.length && <p className="sill-words" style={{ left: from - 28 }}>{left ? 'Nothing comes along. Tomorrow starts clean.' : day.off >= 0 ? 'What has no time stands here.' : ''}</p>}
      {items.slice(first, first + each).map(({ key, todo, exam, again }, i) => {
        const x = from + i * step
        const mine = held?.id === key ? held : null
        const place = { transform: `translate(${x + (mine?.dx ?? 0)}px, ${-1 + (mine?.dy ?? 0)}px)`, '--room': `${(left ? step - W - 14 : step - 8).toFixed(0)}px` } as CSSProperties
        const beside = left ? true : undefined
        if (!todo) {
          const area = areaOf(ghost!.kind)
          return (
            <div key={key} className="task ghost" data-sure data-beside={beside} style={place}>
              <div className="stand-hit" style={{ width: W * small, height: H * small }}><Stand id="ghost-task" kind={ghost!.kind} area={area} w={W * small} h={H * small} done={false} line="var(--on-calendar)" pane={ghost!.title ? (area === 'calendar' ? 'var(--paper)' : `var(--${area})`) : 'transparent'} sign={ghost!.title ? (area === 'calendar' ? 'var(--on-paper)' : `var(--on-${area})`) : 'transparent'} /></div>
              <span className="task-name"><b>{ghost!.title || 'What is it?'}</b></span>
            </div>
          )
        }
        const done = !!todo.done
        const about = exam ? `${todo.text}, ${examWhen(todo, today)}. ${examNote(exam)}.` : left && !done ? `${todo.text}. Click it, and then an hour of tomorrow.` : aboutTask(todo)
        const point = { onPointerEnter: () => hands.point(about), onPointerLeave: () => hands.point(null), onFocus: () => hands.point(about), onBlur: () => hands.point(null) }
        const block: Block = { id: key, title: todo.text, kind: todo.kind, area: areaOf(todo.kind), plan: null, did: null, todo }
        const days = often(todo)
        return (
          <div key={key} className="task" data-held={mine ? 'moving' : undefined} data-picked={picked === key || undefined} data-beside={beside} style={place}>
            <button
              type="button" className="stand-hit" data-arrows data-id={key} aria-label={about} style={{ width: W * small, height: (exam ? 68 : H) * small }} {...point}
              onPointerDown={(e) => hands.grab(e, { id: key, todo, date: day.date }, 'move')}
              onClick={() => hands.pick(todo, day.date)}
              onKeyDown={(e) => {
                if (e.key !== 'Delete') return
                e.preventDefault()
                e.stopPropagation()
                hands.toss(block)
              }}
            >
              {exam
                ? <span className="task-rose"><Rose exam={exam} r={30 * small} /></span>
                : <Stand id={key} kind={todo.kind} area={areaOf(todo.kind)} w={W * small} h={H * small} done={done} fresh={burst === key} line="var(--on-calendar)" pane="transparent" sign="var(--on-calendar)" />}
            </button>
            {!exam && !left && day.off <= 0 && small > 0.75 && <Tick done={done} title={todo.text} x={0} y={-H * small} onTick={() => hands.tick(block)} />}
            {(small === 1 || left) && (
              <button type="button" className="task-name" onPointerDown={(e) => hands.grab(e, { id: key, todo, date: day.date }, 'move')} onClick={() => hands.pick(todo, day.date)} {...point} aria-label={`Change ${todo.text}`}>
                <b>{todo.text}</b>
                {left ? <span>{again ? 'again tomorrow?' : 'comes along'}</span> : exam ? <span>{examNote(exam)}</span> : days && <span>{daysText(days)}</span>}
              </button>
            )}
          </div>
        )
      })}
      {items.length > most && <button type="button" className="task-more" style={{ left: from + each * step }} onClick={() => setPage(rest > 0 ? page + 1 : 0)} aria-label={rest > 0 ? `${rest} more` : 'Back to the first ones'}>{rest > 0 ? `+${rest}` : '‹'}</button>}
      {!left && sums.map((s, i) => (
        <button key={s.place} type="button" className="sum" style={{ left: stage.w - 48 - (sums.length - i) * 106 }} onClick={() => onSum(s)} aria-label={`${s.big} ${s.small}. Open in Health`} onPointerEnter={() => hands.point(`${[s.big, s.small].filter(Boolean).join(', ')}. Click to see that day in Health.`)} onPointerLeave={() => hands.point(null)}>
          <svg width={1} height={1} aria-hidden="true">{s.art}</svg>
          <b>{s.big}</b>
          <span>{s.small}</span>
        </button>
      ))}
    </div>
  )
}
