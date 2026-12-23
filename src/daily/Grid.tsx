import { memo, useMemo, useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { fromKey } from '../data/dates'
import type { Supplement } from '../data/format'
import { amountText } from '../supplements/kinds'
import type { Box } from './places'
import type { Habits } from './useHabits'

const DAYS = 14
/** What you take, two weeks of it. A click fills a square; with the button held you go over several. */
export const Grid = memo(function Grid({ habits, box }: { habits: Habits; box: Box }) {
  const { list, dosesBy, day, on, today, editing } = habits
  const days = habits.grid(DAYS)
  /** What is off your list now, but was taken in these days, still has its row. */
  const gone = useMemo(() => {
    const out = new Map<string, string>()
    for (const d of days) dosesBy.get(d)?.forEach((of, id) => { if (!list.some((s) => s.id === id)) out.set(id, of.at(-1)!.name) })
    return [...out]
  }, [days.join(), dosesBy, list])
  /** The squares gone over in one go, and whether they are being filled. */
  const [run, setRun] = useState<{ to: boolean; cells: Set<string> } | null>(null)
  const live = useRef(run)
  live.current = run
  const has = (id: string, date: string) => dosesBy.get(date)?.has(id) ?? false
  const start = (id: string, date: string) => {
    const next = { to: !has(id, date), cells: new Set([`${id} ${date}`]) }
    setRun(next)
    live.current = next
    const end = () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      const { to, cells } = live.current!
      setRun(null)
      habits.mark([...cells].map((c) => ({ id: c.slice(0, c.lastIndexOf(' ')), date: c.slice(c.lastIndexOf(' ') + 1) })), to)
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const over = (id: string, date: string) => {
    const r = live.current
    if (!r || date > today || has(id, date) === r.to || r.cells.has(`${id} ${date}`)) return
    const next = { ...r, cells: new Set([...r.cells, `${id} ${date}`]) }
    live.current = next
    setRun(next)
  }
  const names = 176
  const pitch = (box.width - names) / DAYS
  const rows = list.length + gone.length
  const room = box.height - 66 - 34
  const high = Math.min(34, Math.max(24, room / Math.max(1, rows)))
  const left = habits.missing(on).length
  const taken = list.length - habits.missing(day).length
  const row = (id: string, name: string, s: Supplement | null) => (
    <div key={id} className="dose-row" style={{ height: high }} data-gone={!s || undefined}>
      {s ? <button type="button" className="row-name" title="Change it" aria-label={`Change ${name}`} {...still} onClick={() => habits.edit(s)}><b>{name}</b><span>{amountText(s)}</span></button> : <span className="row-name"><b>{name}</b></span>}
      {days.map((d) => {
        const filled = run?.cells.has(`${id} ${d}`) ? run.to : has(id, d)
        return (
          <button
            key={d} type="button" className="dose-cell" style={{ width: pitch }} data-on={filled || undefined} data-day={d === day || undefined} disabled={!s && !has(id, d)} aria-pressed={filled}
            aria-label={`${name}, ${fromKey(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}`}
            onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.releasePointerCapture?.(e.pointerId); start(id, d) }} onPointerEnter={() => over(id, d)}
            onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) habits.mark([{ id, date: d }], !has(id, d)) }}
          ><i /></button>
        )
      })}
    </div>
  )
  return (
    <section className="habit doses" style={{ ...box }} aria-label="Supplements">
      <div className="amount">
        <h2>Supplements</h2>
        <b className="big" data-none={!taken || undefined}>{list.length ? `${taken} of ${list.length}` : ' '}</b>
        <span className="grid-acts">
          {left > 0 && <button type="button" className="pour all" {...still} onClick={() => habits.tookAll()}>Took all</button>}
          {list.length > 0 && <button type="button" className="quiet" {...still} onClick={() => habits.edit(null)}>Add one</button>}
        </span>
      </div>
      {rows > 0 ? (
        <>
          <div className="dose-days" style={{ paddingLeft: names }}>
            {days.map((d) => <span key={d} style={{ width: pitch }} data-day={d === day || undefined}>{fromKey(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>)}
          </div>
          <div className="dose-rows" style={{ maxHeight: room }}>
            {list.map((s) => row(s.id, s.name, s))}
            {gone.map(([id, name]) => row(id, name, null))}
          </div>
        </>
      ) : !editing && (
        <p className="none">Nothing on your list yet. <button type="button" className="quiet" {...still} onClick={() => habits.edit(null)}>Add what you take</button></p>
      )}
      {editing && <Editor habits={habits} />}
    </section>
  )
}, (a, b) =>
  // Pulling the glass or the path changes nothing here.
  (['list', 'dosesBy', 'day', 'on', 'today', 'back', 'editing', 'mark', 'tookAll', 'keep', 'drop', 'edit'] as const).every((k) => a.habits[k] === b.habits[k]) &&
  (['left', 'top', 'width', 'height'] as const).every((k) => a.box[k] === b.box[k]))

function Editor({ habits }: { habits: Habits }) {
  const { editing } = habits
  if (!editing) return null
  const { of } = editing
  return (
    <div className="row-editor" role="group" aria-label={of ? `Change ${of.name}` : 'Add to your list'}>
      <input className="room-field wide" data-supplement value={editing.name} maxLength={80} autoComplete="off" spellCheck={false} placeholder={of ? 'Name' : 'Creatine 3 g'} aria-label={of ? 'Name' : 'What you take, and how much'} onChange={(e) => habits.adjust({ name: e.target.value })} />
      {of && <>
        <input className="room-field" value={editing.amount} inputMode="decimal" autoComplete="off" placeholder="3" aria-label="How much" onChange={(e) => habits.adjust({ amount: e.target.value })} />
        <input className="room-field" value={editing.unit} maxLength={20} autoComplete="off" placeholder="g" aria-label="Unit" onChange={(e) => habits.adjust({ unit: e.target.value })} />
      </>}
      <button type="button" className="solid" {...still} onClick={habits.keep}>{of ? 'Save' : 'Add'}</button>
      {of && <button type="button" className="act" {...still} onClick={() => habits.drop(of)}>Take off the list</button>}
      <button type="button" className="act" {...still} onClick={() => habits.setEditing(null)}>Cancel</button>
    </div>
  )
}
