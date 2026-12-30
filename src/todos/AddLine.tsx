import { useLayoutEffect, useRef } from 'react'
import { daysText } from '../calendar/say'
import { listed, whenText, type TodoState } from './useTodos'
import { areaOf } from './words'

const names = { health: 'Health', college: 'College', calendar: 'Calendar', money: 'Money', outreach: 'Outreach', patterns: 'Patterns', later: 'Later' }
const roles: Record<string, string> = { exam: 'an exam', due: 'a deadline' }

interface Props {
  todos: TodoState
  onAdd: (made: { id: string; date: string } | null) => void
}
/** Where the headline was, you type what you want to do. What it was understood as is said below. */
export function AddLine({ todos, onAdd }: Props) {
  const { text, draft, today, aim } = todos
  const input = useRef<HTMLInputElement>(null)
  // At once, so that nothing typed quickly is lost.
  useLayoutEffect(() => {
    const el = input.current!
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
  }, [aim])
  const when = draft && (draft.every ? `${daysText(draft.every)}${draft.time ? whenText({ ...draft, date: today }, today).replace(/^today/, '') : ''}` : draft.dates ? listed(draft.dates, draft, today) : whenText(draft, today))
  const where = aim && !draft ? whenText({ date: aim.date, time: aim.time ?? null, minutes: aim.minutes }, today) : ''
  const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
  return (
    <form
      className="add-line"
      onSubmit={(e) => {
        e.preventDefault()
        const made = todos.add()
        if (made) onAdd(made)
      }}
    >
      <input ref={input} data-todo value={text ?? ''} maxLength={160} spellCheck={false} autoComplete="off" aria-label="Something to do" placeholder={aim ? 'What is it?' : 'Pay rent 8pm'} onChange={(e) => todos.setText(e.target.value)} />
      <p>
        {draft ? (
          <>
            <span>{upper(when!)}{draft.past ? ', done' : ''}, in </span>
            <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.another} title="Click for another">{names[areaOf(draft.kind)]}</button>
            {(draft.role ? roles[draft.role] : null) && <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.turnInto} title="Click if it is something else">{roles[draft.role!]}</button>}
            {!roles[draft.role ?? ''] && draft.kind === 'study' && !draft.every && !draft.minutes && <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.turnInto}>exam or deadline?</button>}
          </>
        ) : <span>{text?.trim() ? 'And what is it?' : where ? `${upper(where)}.` : 'What, and when if it has a time.'}</span>}
        {draft && <button type="submit" className="quiet">Add</button>}
        <button type="button" className="quiet" onClick={todos.cancel}>Cancel</button>
      </p>
    </form>
  )
}
