import { useLayoutEffect, useRef } from 'react'

/** The filled part behind the chosen button of a row. It slides to the next one. Stands first in the row; `at` is what is chosen. */
export function Thumb({ at }: { at: string }) {
  const el = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const thumb = el.current!
    const on = thumb.parentElement!.querySelector<HTMLElement>(':scope > [aria-pressed="true"], :scope > [aria-current="page"]')
    thumb.style.opacity = on ? '1' : '0'
    if (!on) return
    thumb.style.width = `${on.offsetWidth}px`
    thumb.style.transform = `translateX(${on.offsetLeft}px)`
  }, [at])
  return <span ref={el} className="thumb" aria-hidden="true" />
}
