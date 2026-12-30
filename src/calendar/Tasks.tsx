import { useState } from 'react'
import type { Todo } from '../data/format'
import { areaOf } from '../todos/words'
import { inkOf, type Ghost, type Hands, type Held } from './DayRow'
import type { Block, Day, Exam } from './days'
import type { Loose } from './lay'
import { Check } from './Icon'
import { aboutTask, daysText, examNote, examWhen } from './say'
import { wide } from './shapes'

const ROWS = 2
/** How many of them fit into the rows there are. */
function fits(widths: number[], room: number, spare: number): number {
  let [row, x] = [0, 0]
  for (let i = 0; i < widths.length; i++) {
    const last = i === widths.length - 1
    const reserve = row === ROWS - 1 && !last ? spare : 0
    if (x + widths[i] + reserve > room) {
      if (row === ROWS - 1) return i
      ;[row, x] = [row + 1, 0]
      if (widths[i] + (row === ROWS - 1 && !last ? spare : 0) > room) return i
    }
    x += widths[i] + 10
  }
  return widths.length
}

interface Props {
  day: Day
  today: string
  /** How wide the rows are. */
  room: number
  exams: Exam[]
  ghost: Ghost | null
  /** What of the line that is being written has no hour. */
  loose?: Loose[]
  held: Held | null
  picked: string | null
  burst: string | null
  hands: Hands
  often: (t: Todo) => number[] | null
  onEmpty: () => void
}
/** What has no hour: a list to tick, in two rows. */
export function Tasks({ day, today, room, exams, ghost, loose: written = [], held, picked, burst, hands, often, onEmpty }: Props) {
  const items: { key: string; todo: Todo; exam?: Exam; days: number[] | null }[] = [
    ...day.exams.filter((t) => !t.time).map((t) => ({ key: t.id, todo: t, exam: exams.find((e) => e.todo.id === t.id), days: null })),
    ...day.tasks.map((t) => ({ key: t.id, todo: t, days: often(t) })),
  ]
  const [first, setFirst] = useState(0)
  const loose = ghost?.sure && ghost.from === null ? ghost : null
  const news = loose ? [loose] : written.map((x) => ({ title: x.text, kind: x.kind, done: x.past }))
  const widthOf = ({ todo, exam, days }: (typeof items)[number]) => Math.min(280, wide(todo.text, 15.5, 600)) + 50 + (exam ? wide(examNote(exam), 13.5) + 8 : days ? wide(daysText(days), 13.5) + 8 : 0)
  const from = first < items.length ? first : 0
  const some = items.slice(from)
  const count = Math.max(1, fits([...news.map((x) => Math.min(280, wide(x.title || 'New', 15.5, 600)) + 50), ...some.map(widthOf)], room, 64) - news.length)
  const rest = some.length - count
  return (
    <div className="tasks">
      <div className="tasks-air" onClick={onEmpty} />
      {!items.length && !news.length && <span className="tasks-none">{day.off < 0 ? 'Nothing' : 'What has no hour goes here.'}</span>}
      {news.map((x, i) => <span key={`new ${i}`} className="task ghost" data-sure style={inkOf(x.kind)}><span className="task-body"><Check on={false} /><b>{x.title || 'New'}</b></span></span>)}
      {some.slice(0, count).map(({ key, todo, exam, days }) => {
        const done = !!todo.done
        const about = exam ? `${todo.text}, ${examWhen(todo, today)}. ${examNote(exam)}.` : aboutTask(todo)
        const block: Block = { id: key, title: todo.text, kind: todo.kind, area: areaOf(todo.kind), plan: null, did: null, todo }
        const ticks = !exam && day.off <= 0
        return (
          <span key={key} className="task" data-done={done || undefined} data-held={held?.id === key || undefined} data-picked={picked === key || undefined} data-exam={!!exam || undefined} data-fresh={burst === key || undefined} style={inkOf(todo.kind)}>
            <button
              type="button" className="task-body" data-arrows data-id={key} data-tickable={ticks || undefined} aria-label={about} onPointerDown={(e) => hands.grab(e, { id: key, todo, date: day.date }, 'move')} onClick={() => hands.pick(todo, day.date)}
              onPointerEnter={() => hands.point(about)} onPointerLeave={() => hands.point(null)} onFocus={() => hands.point(about)} onBlur={() => hands.point(null)}
              onKeyDown={(e) => {
                if (e.key !== 'Delete') return
                e.preventDefault()
                e.stopPropagation()
                hands.toss(block)
              }}
            >
              <b>{todo.text}</b>
              {exam ? <small>{examNote(exam)}</small> : days && <small>{daysText(days)}</small>}
            </button>
            {ticks && <button type="button" className="bar-tick" data-tick={key} aria-pressed={done} aria-label={done ? `${todo.text} is not done after all` : `${todo.text} is done`} onClick={() => hands.tick(block)}><Check on={done} /></button>}
          </span>
        )
      })}
      {(rest > 0 || from > 0) && <button type="button" className="tasks-more" onClick={() => setFirst(rest > 0 ? from + count : 0)} aria-label={rest > 0 ? `${rest} more` : 'Back to the first ones'}>{rest > 0 ? `+${rest} more` : 'First ones'}</button>}
    </div>
  )
}
