import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { byFinger, follow, swallow } from './touch'

const FIELDS = 'button:enabled, input:enabled, a[href], [tabindex="0"]'
interface Props {
  label: string
  onClose: () => void
  /** Its field is there, but the keyboard only comes when you tap it. */
  quiet?: boolean
  children: ReactNode
}
/**
 * What opens beside a thing on a large page comes up from below here. It goes with Escape, a swipe down or a tap outside,
 * and the keyboard is back where it was.
 */
export function Sheet({ label, onClose, quiet, children }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  /** You tapped the field yourself. */
  const asked = useRef(false)

  // What is in it takes the keyboard when it opens, and again with every answer. That would push the answers away.
  useLayoutEffect(() => {
    const now = document.activeElement
    if (quiet && !asked.current && byFinger() && now?.tagName === 'INPUT' && el.current!.contains(now)) el.current!.focus({ preventScroll: true })
  })
  const before = useRef(document.activeElement as HTMLElement | null)
  useLayoutEffect(() => {
    const was = before.current
    const box = el.current!
    if (!box.contains(document.activeElement)) box.focus({ preventScroll: true })
    return () => {
      if (was?.isConnected && was !== document.body) queueMicrotask(() => (document.activeElement === document.body || box.contains(document.activeElement)) && was.focus({ preventScroll: true }))
    }
  }, [])
  useEffect(() => {
    // Before the page hears it, for which these keys mean something else.
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement
      if (e.key === 'Escape' && !at.closest('.month-drop, .drop')) {
        e.stopImmediatePropagation()
        e.preventDefault()
        return close.current()
      }
      if (e.key !== 'Tab') return
      const all = [...el.current!.querySelectorAll<HTMLElement>(FIELDS)].filter((x) => x.tabIndex >= 0 && x.offsetParent !== null)
      if (!all.length) return
      const [first, last] = [all[0], all.at(-1)!]
      const out = !el.current!.contains(at)
      if (!out && at !== (e.shiftKey ? first : last) && at !== el.current) return
      e.preventDefault()
      ;(e.shiftKey ? last : first).focus()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [])

  const pull = (e: React.PointerEvent) => {
    if (e.button) return
    const box = el.current!
    const start = performance.now()
    follow(e, {
      move: ({ dy }) => {
        box.style.transition = 'none'
        box.style.transform = `translateY(${Math.max(0, dy)}px)`
      },
      end: ({ dy }, moved, off) => {
        box.style.transition = ''
        box.style.transform = ''
        if (off || !moved) return
        const fast = dy > 24 && dy / (performance.now() - start) > 0.5
        if (dy > 90 || fast) close.current()
      },
    })
  }
  // Beside the page and not in it, so that nothing the page does can move it.
  return createPortal(
    <div className="s-over">
      <div className="s-scrim" onPointerDown={() => { swallow(); onClose() }} />
      <div
        ref={el} className="s-sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        onPointerDownCapture={(e) => { if ((e.target as Element).tagName === 'INPUT') asked.current = true }}
      >
        {/* What is in it closes when something else is pressed. This belongs to it, as open air does in the Calendar. */}
        <div className="s-grip air" data-backups onPointerDown={pull}><i /></div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
