import { Fragment, useLayoutEffect, useRef } from 'react'
import { allOf, type Laid } from '../calendar/lay'
import { atOf } from '../calendar/laid'
import { daysText } from '../calendar/say'
import { listed, whenText, type TodoState } from './useTodos'
import { areaOf } from './words'

const names = { health: 'Health', college: 'College', calendar: 'Calendar', money: 'Money', outreach: 'Outreach', patterns: 'Patterns', later: 'Later' }
const roles: Record<string, string> = { exam: 'an exam', due: 'a deadline' }

interface Props {
  todos: TodoState
  /** Several things in the line, each where it will lie. */
  laid: Laid | null
  /** It is a question, which is answered and never saved. */
  asked: boolean
  /** The page the words belong to, which says itself what it makes of them. */
  there?: string | null
  onSave: () => void
}
/** Where the headline was, you type what you want to do. What it was understood as is said below. */
export function AddLine({ todos, laid, asked, there, onSave }: Props) {
  const { text, draft, ways, today, aim } = todos
  const input = useRef<HTMLInputElement>(null)
  // At once, so that nothing typed quickly is lost.
  useLayoutEffect(() => {
    const el = input.current!
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
  }, [aim])
  const when = draft && (draft.every ? `${daysText(draft.every)}${draft.time ? whenText({ ...draft, date: today }, today).replace(/^today/, '') : ''}` : draft.dates ? listed(draft.dates, draft, today) : whenText(draft, today))
  const where = aim && !draft ? whenText({ date: aim.date, time: aim.time ?? null, minutes: aim.minutes }, today) : ''
  const over = !!laid && allOf(laid).every((x) => x.past)
  const all = laid ? allOf(laid) : []
  const [was, next] = [all.filter((x) => x.past), all.filter((x) => !x.past)]
  const told = (of: typeof all) => of.map((x, i) => <Fragment key={`${x.text} ${i}`}>{i ? ', ' : ''}{x.text} {atOf(x, today)}{x.role && roles[x.role] ? `, ${roles[x.role]}` : ''}</Fragment>)
  const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
  return (
    <form
      className="add-line"
      onSubmit={(e) => {
        e.preventDefault()
        onSave()
      }}
    >
      <input ref={input} data-todo value={text ?? ''} maxLength={160} spellCheck={false} autoComplete="off" aria-label="Something to do" placeholder={aim ? 'What is it?' : 'Pay rent 8pm'} onChange={(e) => todos.setText(e.target.value)} />
      <p>
        {asked ? <span>A question is never saved.</span> : there ? <span>Not in the Calendar: {there} takes it.</span> : laid ? <span>{was.length > 0 && <><b>Done </b>{told(was)}{next.length ? '. ' : ''}</>}{next.length > 0 && <>{was.length > 0 && <b>To do </b>}{told(next)}</>}.{laid.nots.length > 0 && ` “${laid.nots.join(', ')}” isn’t kept: it didn’t happen.`}{laid.left.length > 0 && ` “${laid.left.join(', ')}” stays in the line: a night is Daily’s.`}</span> : todos.why ? <span>{todos.why}</span> : draft ? (
          <>
            <span>{draft.past && <b>Done </b>}{draft.past ? when : upper(when!)}, in </span>
            <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.another} title="Click for another">{names[areaOf(draft.kind)]}</button>
            {ways.length > 1 && <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.flip}>{draft.past ? 'Still to do?' : 'Done already?'}</button>}
            {(draft.role ? roles[draft.role] : null) && <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.turnInto} title="Click if it is something else">{roles[draft.role!]}</button>}
            {!roles[draft.role ?? ''] && draft.kind === 'study' && !draft.every && !draft.minutes && <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.turnInto}>exam or deadline?</button>}
          </>
        ) : <span>{text?.trim() ? 'And what is it?' : where ? `${upper(where)}.` : 'What, and when if it has a time.'}</span>}
        {!asked && !there && laid?.turns && <button type="button" className="quiet" onPointerDown={(e) => e.preventDefault()} onClick={todos.flip}>{was.length ? 'Still to do?' : 'Done already?'}</button>}
        {!asked && !there && (draft || laid) && <button type="submit" className="quiet">{(laid ? over : draft?.past) ? 'Write it down' : 'Add'}</button>}
        <button type="button" className="quiet" onClick={todos.cancel}>Cancel</button>
      </p>
    </form>
  )
}
