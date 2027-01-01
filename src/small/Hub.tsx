import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import type { World } from '../anything/world'
import { useCounting } from './shell'
import { polar, shapeOf } from '../front/turn'
import type { Stage } from '../layout'
import { readPhoto } from '../food/photo'
import { readPaste } from '../later/read'

type Do = 'gym' | 'spend' | 'photo' | 'todo' | 'any'
const drawn: Record<Do, string> = {
  gym: 'M3.500 10V14M6.500 7.500V16.500M17.500 7.500V16.500M20.500 10V14M6.500 12H17.500',
  spend: 'M7 5H17M7 9.500H17M13 5C17.500 5 17.500 13 11.500 13H8L15 20',
  photo: 'M3.500 8H7.500L9.300 5.500H14.700L16.500 8H20.500V18.500H3.500ZM12 10A3.200 3.200 0 1 0 12 16.400A3.200 3.200 0 1 0 12 10Z',
  todo: 'M12 4A8 8 0 1 0 12 20A8 8 0 1 0 12 4ZM12 8.500V15.500M8.500 12H15.500',
  any: 'M4 7H20M4 12H15M4 17H11',
}
const names: Record<Do, string> = { gym: 'Gym set', spend: 'Spend', photo: 'Meal', todo: 'To-do', any: 'A line' }
/** How far from the middle each lies, in degrees around the dial, and how deep under the edge of the hub. */
const lies: [Do, number, number][] = [['gym', -39, 29], ['spend', -20.5, 36], ['photo', 0, 46], ['todo', 20.5, 36], ['any', 39, 29]]
/** As much of the hub has to be in sight. */
const ROOM = 84

/** Opens the page of it with its line ready to write in. */
function write(world: World, where: () => void) {
  flushSync(where)
  // The page is there, and the keyboard only comes while the tap is still going on.
  const to = () => document.querySelector<HTMLElement>('.s-main input[data-line], .s-main input[data-box]')
  const field = to()
  if (field) field.focus()
  else setTimeout(() => to()?.focus(), 60)
  void world
}
const doers = (world: World, onAsk: () => void): Record<Exclude<Do, 'photo'>, () => void> => ({
  gym: () => write(world, () => world.links.go('health', 'gym')),
  spend: () => write(world, () => world.links.go('money')),
  todo: () => world.todos.begin(),
  any: onAsk,
})

/** What is written down most on the way, in the hub of the dial where the thumb is: a set, a spend, a photo of what you eat, something to do, or a line for anything. */
export function Hub({ stage, world, onAsk }: { stage: Stage; world: World; onAsk: () => void }) {
  const chooser = useRef<HTMLInputElement>(null)
  const { cx, cy, ring, deep, zoom, slim } = shapeOf(stage, true)
  const hub = (ring - deep) * zoom
  if (slim !== 'over' || stage.h - (cy - hub) < ROOM || world.todos.text !== null) return null
  const does = doers(world, onAsk)
  const take = async (file?: File) => {
    if (!file) return
    world.links.go('health', 'food')
    try { world.food.use(await readPhoto(file)) } catch (e) { world.food.setTrouble((e as Error).message) }
  }
  return (
    <div className="s-hub" role="group" aria-label="Write something down">
      {lies.map(([id, a, under]) => {
        const [x, y] = polar(hub - under, a)
        return (
          <button key={id} type="button" data-do={id} aria-label={id === 'photo' ? 'Photograph a meal' : names[id]} style={{ left: cx + x, top: cy + y }} onClick={() => (id === 'photo' ? chooser.current!.click() : does[id]())}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={drawn[id]} /></svg>
            {id !== 'photo' && <span>{names[id]}</span>}
          </button>
        )
      })}
      <input ref={chooser} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
    </div>
  )
}

/** What the phone opened the app for: one of its shortcuts, or something shared from another app, which goes to Later. */
export function Arrived({ world }: { world: World }) {
  const latest = useRef(world)
  latest.current = world
  useCounting(world)
  useEffect(() => {
    const take = () => {
      const world = latest.current
      const asked = new URLSearchParams(location.search)
      if (!location.search) return
      history.replaceState(history.state, '', `/${location.hash}`)
      const what = asked.get('do')
      if (what === 'photo') { world.links.go('health', 'food'); return world.food.setCamera(true) }
      if (what === 'gym' || what === 'spend' || what === 'todo') return doers(world, () => undefined)[what]()
      const text = [asked.get('title'), asked.get('text'), asked.get('url')].filter(Boolean).join('\n')
      const draft = text && readPaste(text)
      if (!draft) return
      world.later.keep(draft)
      world.links.go('later')
    }
    take()
    // The app around it (android/) says it this way while it is open.
    window.addEventListener('arrived', take)
    return () => window.removeEventListener('arrived', take)
  }, [])
  return null
}
