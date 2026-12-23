import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

/** The other answers to one word, under it. It goes with Escape or a click elsewhere, which then does nothing else. */
export function Drop({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (el.current?.parentElement?.contains(e.target as Node)) return
      // What was typed counts, also when you click on without Enter.
      if (el.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
      close.current()
      // The click that closes it doesn't pick a muscle or a day as well.
      if (!(e.target as Element).closest?.('.figure, .label, .bars')) return
      e.stopPropagation()
      const click = (ev: MouseEvent) => ev.stopPropagation()
      window.addEventListener('click', click, { capture: true, once: true })
      window.addEventListener('pointerup', () => setTimeout(() => window.removeEventListener('click', click, true)), { once: true })
    }
    // Before the page hears it, for which Escape means something else.
    const key = (e: KeyboardEvent) => {
      const inside = el.current?.contains(e.target as Node)
      if (e.key !== 'Escape' && (inside || !e.key.startsWith('Arrow'))) return
      e.stopImmediatePropagation()
      e.preventDefault()
      if (e.key !== 'Escape') return (el.current?.querySelector<HTMLElement>('[data-arrows] [tabindex="0"]') ?? el.current?.querySelector<HTMLElement>('button:enabled, input'))?.focus({ preventScroll: true })
      close.current()
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key, true)
    }
  }, [])
  // Whoever was in it is back on the word it belongs to, once the field is gone, so that what was half typed doesn't count.
  useLayoutEffect(() => {
    const box = el.current!
    return () => {
      const fact = box.contains(document.activeElement) && box.parentElement?.querySelector<HTMLElement>('.fact')
      queueMicrotask(() => fact && !box.isConnected && fact.focus({ preventScroll: true }))
    }
  }, [])
  return (
    <div
      ref={el} className="drop" role="dialog" aria-label={label}
      // Enter in a field takes what was typed. Only the next one saves.
      onKeyDown={(e) => {
        const field = e.target as HTMLElement
        if (e.key !== 'Enter' || field.tagName !== 'INPUT') return
        e.preventDefault()
        e.stopPropagation()
        // Leaving the field is what takes it.
        el.current?.parentElement?.querySelector<HTMLElement>('.fact')?.focus({ preventScroll: true })
        onClose()
      }}
    >
      {children}
    </div>
  )
}
