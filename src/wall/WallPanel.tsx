import { useRef, type Ref } from 'react'
import type { Piece } from '../data/format'
import { Said, Unreadable } from '../health/Said'
import type { WallState } from './useWall'

/** The top left of the Wall: what hangs here, whose day it is, and the way to hang something. */
export function WallPanel({ wall, title, onBackups }: { wall: WallState; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const chooser = useRef<HTMLInputElement>(null)
  const { store, text, busy } = wall
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const { wall: all, lit, next } = wall
  const n = all.length
  const quoted = (p: Piece) => (p.text ? `“${p.text.length > 46 ? `${p.text.slice(0, 44).trimEnd()}…` : p.text}”` : 'a picture')
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{n ? `${n === 1 ? 'One piece' : `${n} pieces`} on your wall` : 'Your wall'}</h1>
      {lit && <p>Today it’s {quoted(lit)}{next && next.id !== lit.id ? `, tomorrow ${quoted(next)}` : ''}{/[.!?]$/.test((next ?? lit).text) ? '' : '.'}</p>}
      <form className="wall-line" onSubmit={(e) => { e.preventDefault(); wall.write() }}>
        <input data-line value={text} maxLength={400} autoComplete="off" aria-label="Write a line" placeholder="Write a line, or drop a picture" onChange={(e) => wall.setText(e.target.value)} />
        {text ? (
          <button type="button" className="tool" aria-label="Hang it" onClick={wall.write}><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 11.500L9 17L18 5" /></svg></button>
        ) : (
          <button type="button" className="tool" aria-label="Choose pictures" title="Choose pictures" disabled={busy} data-chooser onClick={() => chooser.current?.click()}>
            <svg width="24" height="22" viewBox="0 0 24 22" aria-hidden="true"><path d="M2 3H22V19H2ZM2 16L8.500 9L13 14L16 11L22 17" /><circle cx={16.500} cy={7.500} r={1.4} /></svg>
          </button>
        )}
        <input ref={chooser} type="file" accept="image/*" multiple hidden onChange={(e) => {
          if (e.target.files?.length) void wall.addPictures([...e.target.files])
          e.target.value = ''
        }} />
      </form>
      {busy ? <p className="said" role="status">Hanging it up…</p> : <Said store={store} said={wall.said} undoable={wall.undoable} undo={wall.undo} />}
    </>
  )
}
