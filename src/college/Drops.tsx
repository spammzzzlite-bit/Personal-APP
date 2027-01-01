import { useEffect, useRef, useState } from 'react'
import { addLinks } from './Under'
import type { College } from './useCollege'

const FIELD = 'input, textarea, [contenteditable="true"]'
/** The subject that what is dropped or pasted here belongs to: the one that is changed, or the one in front. */
export const receiver = (it: College) => (it.view === 'now' && !it.store.problem ? it.edited ?? it.line.front.course : null)
/** A link that is pasted or dropped on this page is something to study from, for the exam you look at. false when there is no subject to have it. */
export function takeLink(it: College, text: string): boolean {
  const c = receiver(it)
  return !!c && addLinks(it, c, it.edited ? null : it.partIn(c), text)
}
/** Files that are dropped or pasted on this page go to the same place. They are kept beside the data and sent nowhere. */
export function Drops({ it }: { it: College }) {
  const [over, setOver] = useState(false)
  const latest = useRef(it)
  latest.current = it
  useEffect(() => {
    const take = (files: FileList | undefined | null) => {
      const c = receiver(latest.current)
      if (!c || !files?.length) return false
      void latest.current.addFiles(c, latest.current.edited ? null : latest.current.partIn(c)?.id ?? null, [...files])
      return true
    }
    const has = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files') && !!receiver(latest.current)
    const onOver = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; setOver(true) }
    const onLeave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false) }
    const onDrop = (e: DragEvent) => { setOver(false); if (has(e)) { e.preventDefault(); take(e.dataTransfer?.files) } }
    const onPaste = (e: ClipboardEvent) => { if (!(e.target as Element).closest?.(FIELD) && take(e.clipboardData?.files)) e.preventDefault() }
    const all = [['dragover', onOver], ['dragleave', onLeave], ['drop', onDrop], ['paste', onPaste]] as [string, EventListener][]
    for (const [name, f] of all) window.addEventListener(name, f)
    return () => { for (const [name, f] of all) window.removeEventListener(name, f) }
  }, [])
  const c = receiver(it)
  return over && c ? <div className="cl-drop on-desk of-college" role="status"><p>Let go to put it with {c.subject?.short ?? c.name}</p></div> : null
}
