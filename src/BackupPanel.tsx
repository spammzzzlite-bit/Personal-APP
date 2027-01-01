import { useEffect, useRef, useState } from 'react'
import { countText, differsText, kindText, shortCount, whenText } from './copies'
import { countsOf, emptyLists } from './data/format'
import { freshCounts, keptSubjects } from './data/fresh'
import { backUp, keepAlsoIn, lookAtBackups, restore, startFresh, useStore } from './data/store'
import { ONLINE, words as notYet } from './data/where'
import { Devices, LaptopLine, YourPhone } from './PhonePanel'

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
    lookAtBackups()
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
          <p>{store.problem ?? (store.waiting ? (ONLINE ? notYet.off : 'The app was closed. Open start.bat, and it saves by itself. Until then this browser keeps it.') : <>{store.refused && <>{store.refused}<br /></>}{whole === 'now' ? countText(now) : shortCount(now)}. {more('now')}<br />{ONLINE ? <LaptopLine /> : store.file}</>)}</p>
        </div>
        {!store.problem && !store.waiting && (
          <button type="button" className="solid" disabled={busy} onClick={() => run(async () => setSaid({ text: (await backUp()) ?? 'Backed up.' }))}>
            Back up now
          </button>
        )}
      </div>
      <p className="backups-said" role="status">
        {said?.text}
        {said?.undo && <button type="button" className="quiet" onClick={() => bring({ name: said.undo! }, 'It is all back.')}>Undo</button>}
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
      {ONLINE ? <Devices /> : !store.problem && <><YourPhone /><SecondPlace busy={busy} run={run} /></>}
      {!store.problem && !store.waiting && (
        <StartFresh busy={busy} clear={() => run(async () => {
          const got = await startFresh()
          if (got.error !== null) return setSaid({ text: got.error })
          onRestored()
          setSaid({ text: 'Started fresh. The copy from just before is below.', undo: got.undo })
        })} />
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

/** Everything logged while trying the app goes, after a copy of it. It asks once, and says exactly what goes and what stays. */
function StartFresh({ busy, clear }: { busy: boolean; clear: () => Promise<void> }) {
  const store = useStore()
  const [open, setOpen] = useState(false)
  const { goes, stays } = freshCounts(store)
  const text = (x: typeof goes) => countText({ ...countsOf(emptyLists()), ...x })
  const n = keptSubjects(store).subjects.length
  const { subjects: _s, marks: _m, topics: _t, materials: _f, semesters: _w, ...kept } = stays
  const cleared = store.marks.some((m) => m.got !== null)
  if (!Object.keys(goes).length && !cleared) return null
  if (!open) return <div className="backups-second"><button type="button" className="quiet" onClick={() => setOpen(true)}>Start fresh, as on the first day</button></div>
  return (
    <div className="backups-second backups-fresh" role="group" aria-label="Start fresh">
      <p>
        <b>Start the app fresh?</b>
        <small><b>Goes:</b> {text(goes)}{goes.settings ? ', and your settings' : ''}.</small>
        <small><b>Stays:</b> {[n > 0 && `${n === 1 ? 'one subject' : `${n} subjects`} with ${n === 1 ? 'its' : 'their'} tests, topics and material, without marks and ticks`, Object.keys(kept).length > 0 && text(kept)].filter(Boolean).join(', ') || 'nothing'}.</small>
        <small>A copy of everything is made first. Restoring it brings all of it back.</small>
      </p>
      <span><button type="button" className="quiet" autoFocus onClick={() => setOpen(false)}>Keep it all</button><button type="button" className="solid" disabled={busy} onClick={() => void clear().then(() => setOpen(false))}>Start fresh</button></span>
    </div>
  )
}

/** Programs that send what is in their folder somewhere else. The app doesn't, but they would. */
const SENDS = /\b(onedrive|dropbox|google drive|icloud)/i
/** One more folder that gets every copy, like a stick. Nothing is sent: the laptop writes there itself. */
function SecondPlace({ busy, run }: { busy: boolean; run: (job: () => Promise<void>) => Promise<void> }) {
  const { second } = useStore()
  const [text, setText] = useState<string | null>(null)
  const [no, setNo] = useState<string | null>(null)
  const set = (at: string | null) => run(async () => {
    const why = await keepAlsoIn(at)
    setNo(why)
    if (!why) setText(null)
  })
  const sends = (text ?? second?.at ?? '').match(SENDS)?.[1]
  if (text === null) return (
    <div className="backups-second">
      {second ? (
        <>
          <p><b>Also kept in {second.at}</b><small>{second.trouble && <>{second.trouble}<br /></>}{second.last ? `The last copy there is from ${whenText(second.last).replace('Today', 'today').replace('Yesterday', 'yesterday')}.` : 'No copy is there yet.'}{sends && ` ${sends} may send that folder on by itself.`}</small></p>
          <span><button type="button" className="quiet" onClick={() => setText(second.at)}>Change</button><button type="button" className="quiet" disabled={busy} title="What is there stays there" onClick={() => set(null)}>Stop</button></span>
        </>
      ) : <button type="button" className="quiet" onClick={() => setText('')}>Also keep a copy in another folder, like a stick</button>}
    </div>
  )
  return (
    <form className="backups-second" onSubmit={(e) => { e.preventDefault(); void set(text) }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setText(null); setNo(null) } }}>
      <label>
        Also keep a copy in
        <input autoFocus value={text} maxLength={1000} spellCheck={false} autoComplete="off" placeholder="E:\Copies" onChange={(e) => { setText(e.target.value); setNo(null) }} />
      </label>
      <button type="submit" className="solid" disabled={busy || !text.trim()}>Keep</button>
      <small role={no ? 'alert' : undefined}>{no ?? `A folder that is there already. One copy a day goes there, and each one you make, with the pictures inside.${sends ? ` ${sends} may send that folder on by itself.` : ''}`}</small>
    </form>
  )
}
