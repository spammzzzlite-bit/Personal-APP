import { useState } from 'react'
import type { Slip } from '../data/format'
import { Switch } from '../desk/kit'
import { inDay } from './day'
import type { Side } from './live'
import { aboutOf, nameOf, nextPart, partName } from './say'
import { siteOf } from './sites'
import { SignOf } from './Slips'
import type { LaterState } from './useLater'

export const SIDES: { id: Side; name: string }[] = [{ id: 'maybe', name: 'Maybe' }, { id: 'must', name: 'Must learn' }]
/** Nobody it leads to is told where it came from. */
export const away = { target: '_blank', rel: 'noopener noreferrer', draggable: false } as const
const Out = () => <svg className="lt-out" width="11" height="11" viewBox="0 0 11 11" aria-hidden="true"><path d="M3 1.500H9.500V8M9.500 1.500L1.500 9.500" /></svg>

/** One that is only lifted: what it is, as much of it as there is room for. */
export function Peek({ it, slip, room }: { it: LaterState; slip: Slip; room: number }) {
  const parts = slip.parts ?? []
  const lines = Math.max(0, Math.floor((room - 76) / 23))
  const shown = parts.length > lines ? Math.max(0, lines - 1) : parts.length
  return (
    <>
      <p className="lt-name"><SignOf slip={slip} /><b>{nameOf(slip)}</b></p>
      <p className="lt-about">{aboutOf(slip, it.today, '')}{slip.done && ', done with'}</p>
      {parts.slice(0, shown).map((p, i) => <p key={i} className="lt-line" data-done={!!p.done || undefined}><i />{partName(p)}</p>)}
      {parts.length > shown && lines > 0 && <p className="lt-line lt-more">{shown ? `and ${parts.length - shown} more` : `${parts.length} parts`}</p>}
      {!parts.length && slip.note && lines > 0 && <p className="lt-line lt-note-line" style={{ WebkitLineClamp: lines }}>{slip.note}</p>}
    </>
  )
}
/** How high a lifted one wants to come up. */
export const wants = (s: Slip) => 76 + (s.parts?.length ? Math.min(5, s.parts.length) * 23 + 6 : s.note ? 30 : 0)

/** It becomes something to do today, and says so once it is. */
function Today({ it, slip, part, small = false }: { it: LaterState; slip: Slip; part?: number; small?: boolean }) {
  if (inDay(it.store.todos, { slip, ...(part === undefined ? {} : { part }) }, it.today)) return <span className="lt-in">In your day</span>
  return <button type="button" className={part === undefined ? 'act' : 'quiet lt-today'} aria-label={part === undefined ? undefined : `${partName(slip.parts![part])} into today`} onClick={() => it.intoToday(slip, part)}>Into today{part === undefined && !small && <kbd>T</kbd>}</button>
}
/** One that is out: everything on it can be used. */
export function Whole({ it, slip, small = false }: { it: LaterState; slip: Slip; small?: boolean }) {
  const [name, setName] = useState(nameOf(slip))
  const [note, setNote] = useState(slip.note ?? '')
  const pulled = it.live.state.pulled
  const parts = slip.parts ?? []
  const next = slip.link ? null : nextPart(slip)
  const leave = (e: React.FocusEvent<HTMLTextAreaElement>, was: string, set: (t: string) => void, save: (t: string) => void) => {
    const off = 'off' in e.target.dataset
    delete e.target.dataset.off
    if (off) return set(was)
    if (e.target.value.trim() === was.trim()) return
    save(e.target.value)
  }
  /** Leaving a field saves it, but for Escape. Its keys are its own. */
  const keys = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey || e.metaKey) return
    e.stopPropagation()
    if (e.key !== 'Escape' && (e.key !== 'Enter' || e.shiftKey)) return
    e.preventDefault()
    if (e.key === 'Escape') e.currentTarget.dataset.off = ''
    e.currentTarget.blur()
  }
  return (
    <>
      <div className="lt-top"><p className="lt-about"><SignOf slip={slip} />{aboutOf(slip, it.today, '')}{slip.done && ', done with'}</p><Switch label="Which side it is on" at={slip.must ? 'must' : 'maybe'} all={SIDES} onPick={(to) => it.move(slip, to)} /></div>
      <textarea className="lt-called" rows={Math.min(3, Math.ceil(name.length / (small ? 24 : 32)))} value={name} maxLength={200} aria-label="Its name" spellCheck={false} onKeyDown={keys} onChange={(e) => setName(e.target.value.replace(/\n/g, ' '))} onBlur={(e) => leave(e, nameOf(slip), setName, (t) => { it.rename(slip, t); if (!t.trim()) setName(nameOf({ ...slip, name: undefined })) })} />
      {parts.length > 0 && (
        <ol className="lt-parts" data-scroll>
          {parts.map((p, i) => (
            <li key={i} data-part={i} data-done={!!p.done || undefined}>
              <button type="button" className="lt-tick" aria-pressed={!!p.done} aria-label={`Through with ${partName(p)}`} onClick={() => it.tick(slip, i)}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.200 8.300L7 11L12 5.200" /></svg></button>
              {p.link ? <a href={p.link} {...away} title={p.link}><span>{partName(p)}</span><Out /><em>{siteOf(p.link).name}</em></a> : <span className="lt-words">{partName(p)}</span>}
              {!p.done && !slip.done && <Today it={it} slip={slip} part={i} />}
            </li>
          ))}
        </ol>
      )}
      <textarea className="lt-note" rows={Math.max(1, Math.min(5, note.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / (small ? 40 : 56))), 0)))} value={note} maxLength={4000} placeholder="Add a note" aria-label="Note" onKeyDown={keys} onChange={(e) => setNote(e.target.value)} onBlur={(e) => leave(e, slip.note ?? '', setNote, (t) => it.write(slip, t))} />
      <div className="lt-acts">
        {slip.link ? <a className="solid lt-open" href={slip.link} title={slip.link} {...away}>Open</a> : next && <a className="solid lt-open" href={next.link} title={next.link} {...away}>Open {parts.length > 1 ? 'the next part' : ''}</a>}
        {pulled && it.open.length > 1 && <button type="button" className="act" onClick={() => it.pull()}>Another{!small && <kbd>P</kbd>}</button>}
        {!slip.done && <Today it={it} slip={slip} small={small} />}
        <button type="button" className="act" onClick={() => it.finish(slip)}>{slip.done ? 'Back in the drawer' : 'Done with it'}</button>
        <button type="button" className="quiet" onClick={() => it.letGo(slip)}>Let go</button>
      </div>
    </>
  )
}
