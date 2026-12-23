import type { Ref } from 'react'
import type { Store } from '../data/store'

export const Unreadable = ({ store, title, onBackups }: { store: Store; title: Ref<HTMLHeadingElement>; onBackups: () => void }) => (
  <>
    <h1 ref={title} tabIndex={-1}>Your data can’t be read</h1>
    <p>{store.problem} Nothing has been changed or overwritten.</p>
    <div className="acts">
      <button type="button" className="solid" onClick={onBackups}>Restore a backup</button>
    </div>
  </>
)

/** What just happened, and the way back. */
export function Said({ store, said, undoable, undo }: { store: Store; said: string | null; undoable: number; undo: () => void }) {
  const text = store.waiting
    ? 'Not saved yet: the app was closed. Open start.bat and it saves by itself.'
    : store.refused ?? said
  return (
    <p className="said" role="status">
      {text && <span key={text}>{text}</span>}
      {!store.waiting && text && undoable > 0 && <button type="button" className="quiet" onClick={undo}>Undo</button>}
    </p>
  )
}
