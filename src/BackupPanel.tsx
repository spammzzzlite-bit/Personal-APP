import { useEffect, useRef, useState } from 'react'
import { dateKey, dayText } from './data/dates'
import { countsOf, type Backup, type List } from './data/format'
import { mealCount } from './data/copy'
import { backUp, restore, useStore } from './data/store'

const when = (iso: string) => {
  const d = new Date(iso)
  const key = dateKey(d)
  return `${key === dateKey(new Date()) ? 'Today' : dayText(key)}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
}
const kinds: Record<Backup['kind'], string> = { manual: 'yours', daily: 'daily', 'before-restore': 'before a restore' }
const many = (n: number, one: string, more = `${one}s`) => (n ? [`${n} ${n === 1 ? one : more}`] : [])
/** "12 workouts, 30 meals, 9 weigh-ins": what there is, and nothing about what there isn't. */
const count = (x: Record<List, number>) =>
  [
    ...many(x.workouts, 'workout'), ...(x.meals ? [mealCount(x.meals)] : []), ...many(x.weights, 'weigh-in'), ...many(x.steps, 'day of steps', 'days of steps'), ...many(x.water, 'day of water', 'days of water'), ...many(x.sleeps, 'night'),
    ...many(x.doses, 'supplement'), ...many(x.wall, 'piece on the wall', 'pieces on the wall'), ...many(x.todos, 'to-do'),
    ...many(x.routines, 'daily task'), ...many(x.classes, 'class', 'classes'), ...many(x.breaks, 'break'), ...many(x.days, 'day looked back on', 'days looked back on'),
    ...many(x.subjects, 'subject'), ...many(x.marks, 'mark'), ...many(x.topics, 'topic'), ...many(x.spends, 'payment'), ...many(x.settles, 'repayment'), ...many(x.bills, 'bill'), ...many(x.leads, 'lead'),
  ].join(', ') || 'Nothing yet'

/** Where your data is, and every copy of it. Each is one click away. */
export function BackupPanel({ onClose, onRestored }: { onClose: () => void; onRestored: () => void }) {
  const store = useStore()
  const [said, setSaid] = useState<{ text: string; undo?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const chooser = useRef<HTMLInputElement>(null)

  useEffect(() => {
    box.current?.focus()
    const outside = (e: PointerEvent) => {
      const t = e.target as Element
      if (!box.current?.contains(t) && !t.closest('[data-backups]')) onClose()
    }
    window.addEventListener('pointerdown', outside)
    return () => window.removeEventListener('pointerdown', outside)
  }, [onClose])

  const run = async (job: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    await job()
    setBusy(false)
  }
  const bring = (from: Parameters<typeof restore>[0], text: string) =>
    run(async () => {
      const got = await restore(from)
      if (got.error !== null) return setSaid({ text: got.error })
      onRestored()
      setSaid({ text, undo: got.undo ?? undefined })
    })
  const fromFile = async (file: File | undefined) => {
    if (!file) return
    let value: unknown
    try {
      value = JSON.parse(await file.text())
    } catch {
      return setSaid({ text: 'This is not a Personal App backup.' })
    }
    await bring({ file: value }, `Restored from ${file.name}.`)
  }

  return (
    <div
      ref={box} className="backups" role="dialog" aria-label="Backups" tabIndex={-1} data-arrows
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        onClose()
        document.querySelector<HTMLElement>('[data-backups]')?.focus()
      }}
    >
      <div className="backups-now">
        <div>
          <h2>{store.problem ? 'Your data can’t be read' : 'Your data is saved'}</h2>
          <p>{store.problem ?? <>{count(countsOf(store))}.<br />{store.file}</>}</p>
        </div>
        {!store.problem && (
          <button type="button" className="solid" disabled={busy} onClick={() => run(async () => setSaid({ text: (await backUp()) ?? 'Backed up.' }))}>
            Back up now
          </button>
        )}
      </div>
      <p className="backups-said" role="status">
        {said?.text}
        {said?.undo && <button type="button" className="quiet" onClick={() => bring({ name: said.undo! }, 'Restore undone.')}>Undo</button>}
      </p>
      {store.backups.length ? (
        <ul>
          {store.backups.map((b) => (
            <li key={b.name}>
              <span><b>{when(b.at)}</b>, {kinds[b.kind]}<br />{count(b.counts)}</span>
              <button type="button" className="quiet" disabled={busy} onClick={() => bring({ name: b.name }, `Restored from ${when(b.at).replace('Today', 'today')}.`)}>
                Restore
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="backups-none">No copies yet. The app also makes one by itself on each day you use it.</p>
      )}
      <div className="backups-more">
        {!store.problem && <a className="quiet" href="/api/download" download>Download a copy</a>}
        <button type="button" className="quiet" onClick={() => chooser.current?.click()}>Restore from a file</button>
        {store.problem && !store.backups.length && (
          <button type="button" className="quiet" onClick={() => bring({ empty: true }, 'Started again. The damaged file is kept in the backups folder.')}>Start empty</button>
        )}
        <input ref={chooser} type="file" accept=".json,application/json" hidden onChange={(e) => { void fromFile(e.target.files?.[0]); e.target.value = '' }} />
      </div>
    </div>
  )
}
