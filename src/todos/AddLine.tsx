import { useLayoutEffect, useRef } from 'react'
import { whenText, type TodoState } from './useTodos'
import { areaOf } from './words'

const names = { health: 'Health', college: 'College', calendar: 'Calendar', money: 'Money' }

/** Where the headline was, you type what you want to do. What it was understood as is said below. */
export function AddLine({ todos, onAdd }: { todos: TodoState; onAdd: () => void }) {
  const { text, draft, today } = todos
  const input = useRef<HTMLInputElement>(null)
  // At once, so that nothing typed quickly is lost.
  useLayoutEffect(() => {
    const el = input.current!
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])
  return (
    <form
      className="add-line"
      onSubmit={(e) => {
        e.preventDefault()
        if (todos.add()) onAdd()
      }}
    >
      <input ref={input} data-todo value={text ?? ''} maxLength={120} spellCheck={false} autoComplete="off" aria-label="Something to do" placeholder="Pay rent 8pm" onChange={(e) => todos.setText(e.target.value)} />
      <p>
        {draft ? (
          <>
            {whenText(draft, today).replace(/^./, (c) => c.toUpperCase())}, in{' '}
            <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.another} title="Click for another">{names[areaOf(draft.kind)]}</button>
            <button type="submit" className="quiet">Add</button>
          </>
        ) : <span>{text?.trim() ? 'And what is it?' : 'What, and when if it has a time.'}</span>}
        <button type="button" className="quiet" onClick={todos.cancel}>Cancel</button>
      </p>
    </form>
  )
}
