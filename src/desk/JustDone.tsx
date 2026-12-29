import { useState } from 'react'
import type { World } from '../anything/world'
import type { Fold } from './fold'
import { useSaid } from './saying'

/**
 * What was just done and the way back: a strip at the foot of the pigment, or `under` it where the line stands
 * at its foot. Nothing on the page keeps room for it.
 */
export function JustDone({ world, fold, under }: { world: World; fold: Fold; under: boolean }) {
  const { words, undoable, undo, fresh } = useSaid(world)
  const { refused } = world.gym.store
  /** Under your hand it stays. */
  const [held, setHeld] = useState(false)
  const text = refused ?? (fresh || held ? words : null)
  return (
    <div className="just-done" data-over={!fold.tall || undefined} data-under={under || undefined} role="status" style={fold.tall ? { top: fold.tall, width: fold.wide } : { top: fold.band }} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      {text && <p key={text}><span>{text}</span>{!refused && undoable > 0 && <button type="button" className="quiet" onClick={() => undo?.()}>Undo</button>}</p>}
    </div>
  )
}
