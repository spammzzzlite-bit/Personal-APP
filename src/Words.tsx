import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { HEADS, useHeadline } from './desk/headline'

/** The words at the top left of a page. When you go somewhere else they fade, and don't vanish from one moment to the next. */
export function Words({ className, children }: { className: string; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = el.current!
    const top = box.parentElement!
    return () => {
      const ghost = box.cloneNode(true) as HTMLElement
      ghost.classList.add('leaving')
      ghost.inert = true
      ghost.setAttribute('aria-hidden', 'true')
      // Only when it is really gone.
      queueMicrotask(() => {
        if (box.isConnected || !top.isConnected) return
        top.append(ghost)
        setTimeout(() => ghost.remove(), 150)
      })
    }
  }, [])
  const id = Object.keys(HEADS).find((k) => className.split(' ').includes(k))
  useHeadline(el, id ? HEADS[id] : null)
  return <div ref={el} className={className}>{children}</div>
}
