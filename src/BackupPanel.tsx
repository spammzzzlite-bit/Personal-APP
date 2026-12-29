import { useEffect, useRef, useState } from 'react'
import { countText, differsText, kindText, shortCount, whenText } from './copies'
import { countsOf } from './data/format'
import { backUp, restore, useStore } from './data/store'

/** Where your data is, and every copy of it. Each is one click away. */
export function BackupPanel({ onClose, onRestored }: { onClose: () => void; onRestored: () => void }) {
  const store = useStore()
  const [said, setSaid] = useState<{ text: string; undo?: string } | null>(null)
  /** The copy whose whole contents are listed, or `now`. */
  const [whole, setWhole] = useState<string | null>(null)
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

  const now = countsOf(store)
  const more = (of: string) => <button type="button" className="backups-all" aria-expanded={whole === of} onClick={() => setWhole(whole === of ? null : of)}>{whole === of ? 'Less' : 'All of it'}</button>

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
          <h2>{store.problem ? 'Your data can’t be read' : store.waiting ? `${store.waiting === 1 ? 'One change isn’t' : `${store.waiting} changes aren’t`} saved yet` : store.refused ? 'The last change isn’t saved' : 'Your data is saved'}</h2>
          <p>{store.problem ?? (store.waiting ? 'The app was closed. Open start.bat, and it saves by itself. Until then this browser keeps it.' : <>{store.refused && <>{store.refused}<br /></>}{whole === 'now' ? countText(now) : shortCount(now)}. {more('now')}<br />{store.file}</>)}</p>
        </div>
        {!store.problem && !store.waiting && (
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
              <span title={countText(b.counts)}><b>{whenText(b.at)}</b>, {kindText[b.kind]}<small>{whole === b.name ? countText(b.counts) : store.problem ? shortCount(b.counts) : differsText(b.counts, now)} {more(b.name)}</small></span>
              <button type="button" className="quiet" disabled={busy} onClick={() => bring({ name: b.name }, `Restored from ${whenText(b.at).replace('Today', 'today')}.`)}>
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
