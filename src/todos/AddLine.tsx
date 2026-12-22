import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { daysText } from '../calendar/say'
import { listed, whenText, type TodoState } from './useTodos'
import { areaOf } from './words'

const names = { health: 'Health', college: 'College', calendar: 'Calendar', money: 'Money' }
const roles: Record<string, string> = { exam: 'an exam', due: 'a deadline' }

interface Props {
  todos: TodoState
  onAdd: (made: { id: string; date: string } | null) => void
  /** Said about the one you picked up, until you type. */
  more?: ReactNode
  /** What else can be done with it. */
  acts?: ReactNode
  /** What is at that time already. */
  clash?: string
}
/** Where the headline was, you type what you want to do. What it was understood as is said below. */
export function AddLine({ todos, onAdd, more, acts, clash }: Props) {
  const { text, draft, today, aim, picked } = todos
  const input = useRef<HTMLInputElement>(null)
  // At once, so that nothing typed quickly is lost.
  useLayoutEffect(() => {
    const el = input.current!
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
  }, [picked?.id, aim])
  const changed = !picked || text?.trim() !== picked.text || draft?.role !== undefined
  const typed = picked ? text?.trim() !== picked.text : true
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
      <input ref={input} data-todo value={text ?? ''} maxLength={160} spellCheck={false} autoComplete="off" aria-label={picked ? 'Change it' : 'Something to do'} placeholder={aim ? 'What is it?' : 'Pay rent 8pm'} onChange={(e) => todos.setText(e.target.value)} />
      <p>
        {more && !typed ? more : draft ? (
          <>
            <span>{upper(when!)}{draft.past ? ', done' : ''}, in </span>
            <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.another} title="Click for another">{names[areaOf(draft.kind)]}</button>
            {(draft.role ? roles[draft.role] : null) && <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.turnInto} title="Click if it is something else">{roles[draft.role!]}</button>}
            {!roles[draft.role ?? ''] && draft.kind === 'study' && !draft.every && !draft.minutes && <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.turnInto}>exam or deadline?</button>}
          </>
        ) : <span>{text?.trim() ? 'And what is it?' : where ? `${upper(where)}.` : 'What, and when if it has a time.'}</span>}
        {typed && clash && <span className="clash">{clash}</span>}
        {draft && changed && typed && <button type="submit" className="quiet act">{picked ? 'Save' : 'Add'}</button>}
        {!typed || !picked ? acts : null}
        <button type="button" className="quiet act" onClick={todos.cancel}>{picked && !typed ? 'Close' : 'Cancel'}</button>
      </p>
    </form>
  )
}
