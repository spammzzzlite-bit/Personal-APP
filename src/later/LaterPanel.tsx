import type { Ref } from 'react'
import { still } from '../calendar/Answers'
import { Line } from '../desk/kit'
import type { PanelProps } from '../desk/module'
import { Said, Unreadable } from '../health/Said'
import { useSomewhere } from '../health/useDays'
import { useLive } from './live'
import { rawOf } from './pasted'
import { hasLink, readPaste } from './read'
import { nameOf } from './say'
import type { LaterState } from './useLater'

/** The words beside the drawer: how things get in, how to look, and one by chance. */
export function LaterPanel({ title, onBackups, it, stage }: PanelProps & { it: LaterState }) {
  const { store } = it
  useSomewhere('.later h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  return (
    <div className="lt-panel" style={{ height: stage.h - 96 }}>
      <div className="desk-head"><Heading it={it} title={title} /></div>
      <Look it={it} />
      <Ways it={it} />
      <Said store={store} said={it.said} undoable={it.undoable} undo={it.undo} />
      {it.open.length > 0 && <p className="lt-keys"><span><kbd>Ctrl V</kbd> anywhere keeps a link</span><span><kbd>↑</kbd><kbd>↓</kbd> one after the other</span><span><kbd>M</kbd> to the other side</span><span><kbd>T</kbd> on one, into today</span></p>}
    </div>
  )
}
export function Heading({ it, title, small = false }: { it: LaterState; title?: Ref<HTMLHeadingElement>; small?: boolean }) {
  const pulled = useLive(it.live, (s) => s.pulled && !!s.out)
  const [big, line] = !it.open.length ? ['Keep it for later', small ? 'Something you saw and might want one day: paste its link here, or on any other page. It has no date and never asks for anything.' : 'Saw something worth keeping? Copy its link and press Ctrl V, here or on any page. It has no date and never asks for anything.']
    : pulled ? ['How about this\u00a0one?', 'Taken out by chance. If it isn’t the one, take another.']
      : ['Nothing here is\u00a0due', 'What you leave alone only moves further back.']
  return <><h1 ref={title} tabIndex={-1}>{big}</h1><p>{line}</p></>
}
/** The one line: what is typed looks through the drawer, and an address in it is kept. */
export function Look({ it }: { it: LaterState }) {
  const { live, standing } = it
  const text = useLive(live, (s) => s.text)
  const words = text.trim()
  const link = hasLink(text)
  const hits = words && !link ? standing('maybe', text).length + standing('must', text).length : 0
  const draft = words && (link || !hits) ? readPaste(rawOf(text)) : null
  const parts = draft?.parts?.length ?? 0
  return (
    <Line
      value={text} onChange={it.set} onEnter={() => it.enter(link || !hits)} label="Look through what you kept, or keep something" hint="paste a link, or look for one" button={hits ? 'Take out' : 'Keep'}
      reads={hits ? <>{hits === 1 ? 'One fits.' : `${hits} fit.`} <button type="button" className="quiet" {...still} onClick={() => it.enter(true)}>Keep these words instead</button></> : draft && <>{link ? 'Keeps ' : 'Nothing fits. Enter keeps '}<b>{nameOf(draft)}</b>{parts > 1 && `, ${parts} parts`}.</>}
    />
  )
}
/** One by chance, and the sites there is something from. */
export function Ways({ it, small = false }: { it: LaterState; small?: boolean }) {
  const { live, open, lengths, sites } = it
  const text = useLive(live, (s) => s.text)
  if (!open.length) return null
  return (
    <>
      <div className="acts lt-pull">
        <button type="button" className="solid" {...still} onClick={() => it.pull()}>Pull one out{!small && <kbd>P</kbd>}</button>
        {lengths.map((m) => <button key={m} type="button" className="act" title={`One that takes ${m} minutes at most`} {...still} onClick={() => it.pull(m)}>{m === 60 ? '1 h' : `${m} min`}</button>)}
      </div>
      {!small && sites.length > 1 && (
        <div className="lt-sites" role="group" aria-label="Where it is from">
          {sites.slice(0, 8).map((s) => (
            <button
              key={s} type="button" aria-pressed={text === s} {...still} onClick={() => it.set(text === s ? '' : s)}
              onPointerEnter={() => live.set({ site: s })} onPointerLeave={() => live.set({ site: null })} onFocus={() => live.set({ site: s })} onBlur={() => live.set({ site: null })}
            >{s}</button>
          ))}
        </div>
      )}
    </>
  )
}
