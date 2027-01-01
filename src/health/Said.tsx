import { words as notYet } from '../data/where'
import { useState, type Ref } from 'react'
import { kindText, shortCount, whenText } from '../copies'
import { restore, type Store } from '../data/store'

/** The newest copy of a file that can't be read, and the way to bring it back. */
export function useNewest(store: Store) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const newest = store.backups.at(0) ?? null
  const bring = async () => {
    setBusy(true)
    setFailed((await restore({ name: newest!.name })).error)
    setBusy(false)
  }
  return { newest, busy, failed, bring }
}
/** The file can't be read. Nothing is written over it, and the newest copy says what it would bring back. */
export function Unreadable({ store, title, onBackups }: { store: Store; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const { newest, busy, failed, bring } = useNewest(store)
  return (
    <>
      <h1 ref={title} tabIndex={-1}>Your data can’t be read</h1>
      <p>{store.problem} Nothing has been changed or overwritten.</p>
      {newest && (
        <p className="newest-copy">
          <b>The newest copy is from {whenText(newest.at).replace(/^Today/, 'today')}</b> ({kindText[newest.kind]}).<br />
          It brings back {shortCount(newest.counts)}. What you wrote down after that isn’t in it. The damaged file is kept.
        </p>
      )}
      {failed && <p role="alert">{failed}</p>}
      <div className="acts">
        {newest && <button type="button" className="solid" disabled={busy} onClick={bring}>Bring this copy back</button>}
        <button type="button" className={newest ? 'act' : 'solid'} onClick={onBackups}>{newest ? `${store.backups.length > 1 ? `All ${store.backups.length} copies` : 'More ways'}` : 'Restore a backup'}</button>
      </div>
    </>
  )
}

/** What just happened, and the way back. */
export function Said({ store, said, undoable, undo }: { store: Store; said: string | null; undoable: number; undo: () => void }) {
  const text = store.waiting
    ? `Not saved yet. ${notYet.off}`
    : store.refused ?? said
  return (
    <p className="said" role="status">
      {text && <span key={text}>{text}</span>}
      {!store.waiting && text && undoable > 0 && <button type="button" className="quiet" onClick={undo}>Undo</button>}
    </p>
  )
}
