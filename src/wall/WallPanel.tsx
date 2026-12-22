import { useRef, type Ref } from 'react'
import { Said, Unreadable } from '../health/GymPanel'
import { inTurn } from './pieces'
import type { WallState } from './useWall'

/** The top left of the Wall: something true about how it is going, and the way to hang something. */
export function WallPanel({ wall, title, onBackups }: { wall: WallState; title: Ref<HTMLHeadingElement>; onBackups: () => void }) {
  const chooser = useRef<HTMLInputElement>(null)
  const { store, notes, text, writing, busy } = wall
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const of = writing ? wall.wall.find((p) => p.id === writing) : null
  const [first, ...rest] = notes
  // One thing about each part of Health at most.
  const more = rest.filter((n, i) => n.about !== first.about && rest.findIndex((o) => o.about === n.about) === i).slice(0, 2)
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{first?.text ?? 'Your wall'}</h1>
      {more.length > 0 ? <p>{more.map((n) => `${n.text}.`).join(' ')}</p> : !wall.wall.length && <p>Hang the pictures and lines that keep you going. One is lit each day.</p>}
      <form className="box-line add-one" onSubmit={(e) => { e.preventDefault(); wall.write() }}>
        <input
          data-line value={text} maxLength={400} autoComplete="off" aria-label={of ? 'Words' : 'Write a line'}
          placeholder={of ? 'Words under the picture' : 'Write a line, or drop a picture'} onChange={(e) => wall.setText(e.target.value)}
        />
        {text || of ? (
          <button type="button" className="tool" aria-label={of ? 'Save the words' : 'Hang it'} onClick={wall.write}><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 11.500L9 17L18 5" /></svg></button>
        ) : (
          <button type="button" className="tool" aria-label="Choose pictures" title="Choose pictures" disabled={busy} onClick={() => chooser.current?.click()}>
            <svg width="24" height="22" viewBox="0 0 24 22" aria-hidden="true"><path d="M2 3H22V19H2ZM2 16L8.500 9L13 14L16 11L22 17" /><circle cx={16.500} cy={7.500} r={1.4} /></svg>
          </button>
        )}
        <input ref={chooser} type="file" accept="image/*" multiple hidden onChange={(e) => {
          if (e.target.files?.length) void wall.addPictures([...e.target.files])
          e.target.value = ''
        }} />
      </form>
      {inTurn(wall.wall).length > 1 && !of && !text && (
        <div className="acts"><button type="button" className="quiet" onClick={wall.another}>Light another one today</button></div>
      )}
      {busy ? <p className="said" role="status">Hanging it up…</p> : <Said store={store} said={wall.said} undoable={wall.undoable} undo={wall.undo} />}
    </>
  )
}
