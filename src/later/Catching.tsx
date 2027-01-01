import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLive } from './live'
import { remember, withTitle } from './pasted'
import { hasLink, isRefused, readPaste } from './read'
import { nameOf } from './say'
import type { LaterState } from './useLater'
import { isChar, Letters } from '../words/letters'
import './later.css'

const SAYS = 9000
const FIELD = 'input:not([type="checkbox"], [type="radio"], [type="range"]), textarea, [contenteditable="true"]'
const inField = (e: Event) => e.target instanceof Element && e.target.matches(FIELD)

/**
 * Whatever is pasted or dropped on any page and has an address in it is kept at once. In a field it stays there, and is only
 * remembered as it was. On College it goes to the subject in front (`first`). `own` is the page Later itself: there words alone are kept too. `wall`: words belong to the Wall.
 */
export function Catching({ it, off, own, wall, small, first, where }: { it: LaterState; off: boolean; own: boolean; wall: boolean; small: boolean; /** A page that wants a link for itself: true when it took it. */ first?: (text: string) => boolean; /** And how it says so while something is over it. */ where?: string }) {
  const { live, keep } = it
  const [over, setOver] = useState(false)
  const latest = useRef({ own, wall, keep, off, first })
  latest.current = { own, wall, keep, off, first }
  useEffect(() => {
    const take = (from: DataTransfer | null, words: boolean): boolean => {
      const text = from?.getData('text/plain') || from?.getData('text/uri-list').split('\n').find((l) => !l.startsWith('#')) || ''
      if (isRefused(text)) { live.set({ kept: null, says: { text: 'That is no web address, so it isn’t kept.', key: performance.now() } }); return words }
      if (!hasLink(text) && !(words && text.trim().length > 1)) return false
      // Nothing goes over a file that can't be read, and it isn't kept in secret either.
      if (latest.current.off) { live.set({ kept: null, says: { text: 'This isn’t kept: your data can’t be read right now. Bring back a copy first, in Backups.', key: performance.now(), long: true } }); return true }
      if (latest.current.first?.(text)) return true
      const draft = readPaste(text)
      if (!draft) return false
      latest.current.keep(withTitle(draft, from?.getData('text/html') ?? ''))
      return true
    }
    const onPaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData('text/plain') ?? ''
      if (inField(e)) {
        const el = e.target as HTMLInputElement
        // In the line of this page there is nothing else it could be.
        if (!(latest.current.own && el.matches('[data-line]') && !el.value && hasLink(text))) return remember(text)
      }
      if (e.clipboardData?.files.length) return
      if (!take(e.clipboardData, latest.current.own)) return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    // What is pulled around inside the app is no catch.
    let inside = false
    const begins = () => { inside = true }
    const ends = () => { inside = false }
    const ours = (e: DragEvent) => {
      const types = e.dataTransfer?.types ?? []
      return !inside && !types.includes('Files') && (types.includes('text/uri-list') || (!latest.current.wall && types.includes('text/plain')))
    }
    const onOver = (e: DragEvent) => {
      if (!ours(e)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
      setOver(true)
    }
    const onLeave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false) }
    const onDrop = (e: DragEvent) => {
      setOver(false)
      if (!ours(e)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      take(e.dataTransfer, true)
    }
    const all = [['paste', onPaste], ['dragstart', begins], ['dragend', ends], ['dragover', onOver], ['dragleave', onLeave], ['drop', onDrop]] as [string, EventListener][]
    for (const [name, f] of all) window.addEventListener(name, f, true)
    return () => { for (const [name, f] of all) window.removeEventListener(name, f, true) }
  }, [live])
  return (
    <>
      {over && <div className="lt-drop on-desk of-later" role="status"><p>{where ?? 'Let go to keep it for later'}</p></div>}
      <Kept it={it} small={small} />
    </>
  )
}

/** What was just kept, on whichever page: its name, the way to the other side, and the way back. */
function Kept({ it, small }: { it: LaterState; small: boolean }) {
  const { live } = it
  const kept = useLive(live, (s) => s.kept)
  const says = useLive(live, (s) => s.says)
  const [held, setHeld] = useState(false)
  const slip = it.find(kept?.id ?? null)
  const shown = !!slip && !slip.done
  const latest = useRef(it)
  latest.current = it
  useEffect(() => {
    if ((!kept && !says) || held) return
    const timer = setTimeout(() => live.set({ kept: null, says: null }), kept || says?.long ? SAYS : 4000)
    return () => clearTimeout(timer)
  }, [kept, says, held, live])
  useEffect(() => {
    if (!shown || kept?.apart) return
    const letters = new Letters()
    let mine = false
    const onKey = (e: KeyboardEvent) => {
      if (mine || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || inField(e) || document.querySelector('[aria-modal="true"]')) return
      if (!isChar(e)) return letters.end()
      const now = performance.now()
      if (e.key.toLowerCase() === 'm' && letters.free(e.key, now)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (e.repeat) return
        letters.did(e.key, now, () => latest.current.turnKept())
        return latest.current.turnKept()
      }
      const word = letters.word(e.key, now)
      if (!word) return
      // It was the beginning of a word, and goes to the page as if nothing had been here.
      mine = true
      for (const key of word.slice(0, -1)) e.target!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      mine = false
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [shown, kept?.id, kept?.apart])
  /** On Home it stands where what was just done is said, and not over the dial (front/Front.tsx). */
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => { const el = document.getElementById('dl-kept'); if (el !== slot) setSlot(el) })
  const still = { onPointerDown: (e: React.PointerEvent) => e.preventDefault() }
  if (!shown && !says) return null
  const parts = slip?.parts?.length ?? 0
  const strip = (
    <div className="lt-kept on-desk" data-home={!!slot || undefined} data-small={small || undefined} role="status" key={kept?.key ?? says!.key} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      {shown ? (
        <>
          <p><span>{kept!.says}{!kept!.apart && parts > 1 && `, ${parts} parts`}</span><b>{kept!.apart ? kept!.apart.names : nameOf(slip)}</b></p>
          {!kept!.apart && !slip.name && parts > 1 && slip.parts!.every((p) => p.link) && <button type="button" className="act lt-apart" {...still} onClick={() => it.keepApart(slip)}>Keep them apart</button>}
          {!kept!.apart && <button type="button" className="lt-turn" aria-pressed={!!slip.must} {...still} onClick={() => it.turnKept()}>Must learn{!small && <kbd>M</kbd>}</button>}
          <button type="button" className="quiet" {...still} onClick={() => it.unkeep()}>Undo</button>
        </>
      ) : <p><b>{says!.text}</b></p>}
    </div>
  )
  return slot ? createPortal(strip, slot) : strip
}
