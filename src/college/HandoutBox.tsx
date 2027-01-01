import { useRef } from 'react'
import { still } from '../calendar/Answers'
import { Cross } from '../desk/kit'
import type { Course } from './sums'
import type { College } from './useCollege'

/** What a handout changes, one line for each, in the place of what belongs to the line. Nothing set by hand changes without a click. */
export function HandoutBox({ it, course: c }: { it: College; course: Course }) {
  const h = it.handoutOf(c)
  if (!h) return null
  const mine = h.is === 'read' ? h.changes.filter((x) => x.hand || h.old) : []
  const done = h.is === 'read' ? h.changes.filter((x) => !mine.includes(x)) : []
  const row = (x: (typeof done)[number]) => {
    const taken = it.takenOf(h, x)
    return (
      <li key={x.id} data-taken={taken || undefined}>
        <span>{x.text}</span>
        <button type="button" className={taken ? 'quiet' : 'act'} {...still} onClick={() => it.turnChange(h, x)}>{taken ? 'Undo' : 'Use it'}</button>
      </li>
    )
  }
  return (
    <section className="cl-handout" aria-label="What the handout says" role="status">
      <div className="cl-handout-top">
        <h3>{h.is === 'reading' ? 'Reading the handout…' : h.is === 'trouble' ? 'The handout couldn’t be read' : !h.changes.length ? 'The handout says the same as what stands here' : h.old ? `This is the handout of ${h.old}, so nothing was changed` : done.length ? `${done.length === 1 ? 'One thing' : `${done.length} things`} changed` : 'You set these yourself, so nothing was changed'}</h3>
        {h.is === 'reading' ? <button type="button" className="act" onClick={() => it.stopHandout(c)}>Stop</button> : <button type="button" className="ce-drop" aria-label="Close" onClick={() => it.stopHandout(c)}><Cross /></button>}
      </div>
      {h.is === 'reading' && <p>Claude Code on this laptop reads it with your plan. You can go on here or on any other page meanwhile.</p>}
      {h.is === 'trouble' && <p>{h.text}</p>}
      {h.is === 'trouble' && <div className="cl-handout-acts"><button type="button" className="act" onClick={() => void it.openHandout(c, h.file)}>Try it again</button><button type="button" className="act" onClick={() => { it.stopHandout(c); it.setEditing(c.key) }}>Type it in Edit</button></div>}
      {h.is === 'read' && (
        <div className="cl-scroll" data-scroll>
          {done.length > 0 && <ul>{done.map(row)}</ul>}
          {mine.length > 0 && done.length > 0 && <h4>You set these yourself, so they are as they were</h4>}
          {mine.length > 0 && <ul>{mine.map(row)}</ul>}
        </div>
      )}
    </section>
  )
}

/** "Last year's split", and the way to this year's: choose the handout, or drop it anywhere on the page. */
export function DraftTag({ it, course: c }: { it: College; course: Course }) {
  const file = useRef<HTMLInputElement>(null)
  if (!c.subject?.draft) return null
  return (
    <>
      <button type="button" className="cl-draft" title="Choose this year’s handout, or drop it anywhere on this page" onClick={() => file.current?.click()}>Last year’s split ({c.subject.draft}). <b>Drop the new handout</b></button>
      <input ref={file} type="file" accept=".pdf,.docx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void it.addFiles(c, null, [f], true); e.target.value = '' }} />
    </>
  )
}
