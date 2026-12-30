import { useLayoutEffect, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { Switch } from '../desk/kit'
import { SIDES } from '../later/Card'
import { Drawer } from '../later/Drawer'
import { Heading, Look, Ways } from '../later/LaterPanel'
import { First } from '../later/LaterWorld'
import { useLive } from '../later/live'
import { Crest } from './Crest'
import { Dock } from './Dock'
import { pageWidth } from './touch'

/** Later in a narrow window: the same drawer, one side of it at a time. A finger that slides along it lifts one after the other, and one pulled aside goes to the other side. */
export function SmallLater({ world }: { world: World }) {
  const { later: it } = world
  const side = useLive(it.live, (s) => s.side)
  const el = useRef<HTMLDivElement>(null)
  const [high, setHigh] = useState(0)
  const wide = pageWidth() - 32
  const { innerHeight, innerWidth } = window
  // It takes what is left of the page, and never less than it needs to be leafed through.
  useLayoutEffect(() => {
    const main = el.current?.closest('.s-main')
    if (!main) return
    const fill = () => setHigh(Math.max(360, main.clientHeight - (el.current!.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop) - 14))
    fill()
    // The keyboard of a phone takes some of it.
    const eyes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fill)
    eyes?.observe(main)
    window.addEventListener('resize', fill)
    return () => { eyes?.disconnect(); window.removeEventListener('resize', fill) }
  }, [innerHeight, innerWidth, it.open.length > 0])
  return (
    <div className="s-page headline desk-words s-later-page">
      <Crest><Heading it={it} small /></Crest>
      {it.all.length > 0 && <div className="s-later-row"><Switch label="Which side" at={side} all={SIDES} onPick={(id) => it.live.set({ side: id, at: null, out: null })} /><Ways it={it} small /></div>}
      <div ref={el} className="s-later-drawer">{high > 0 && (it.all.length ? <Drawer key={side} it={it} side={side} w={wide} h={high} k={1} small /> : <First it={it} w={wide} h={high} small />)}</div>
      <Dock><div className="of-later headline desk-words s-later-dock"><Look it={it} /></div></Dock>
    </div>
  )
}
