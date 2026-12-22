import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import type { Stage } from '../layout'
import { FoodDays } from './FoodDays'
import { Jars } from './Jars'
import { readPhoto } from './photo'
import { foodPlaces } from './places'
import { Plate } from './Plate'
import { Shelf } from './Shelf'
import type { FoodState } from './useFood'
import { Viewfinder } from './Viewfinder'

/** Food. The sun has become your plate; the jars hold the day, the shelf your usual meals. */
export function FoodWorld({ stage, food, active }: { stage: Stage; food: FoodState; active: boolean }) {
  const { burst } = food
  const dropping = usePhotos(food, active)
  const { plate } = foodPlaces(stage)
  const reduced = useReducedMotion()
  const seen = useRef(burst?.key)
  useEffect(() => {
    if (!burst || burst.key === seen.current) return
    seen.current = burst.key
    if (reduced) return
    // You take a few bites.
    document.querySelectorAll('[data-area="health"] .mark .mouth').forEach((mouth) =>
      mouth.animate(
        [0, 1, 0, 1, 0, 1, 0].map((open) => ({ transform: open ? 'translateY(2px) scale(0.72, 2.6)' : 'none', offset: undefined })),
        { duration: 1150, delay: 260, easing: 'ease-in-out' },
      ),
    )
    document.querySelector('[data-area="health"] .mark')?.animate(
      [{ transform: 'none' }, { transform: 'scale(1.012, 0.985)' }, { transform: 'none' }, { transform: 'scale(1.012, 0.985)' }, { transform: 'none' }],
      { duration: 900, delay: 300, easing: 'ease-in-out' },
    )
  }, [burst, reduced])
  return (
    <>
      <Plate stage={stage} food={food} />
      <Jars stage={stage} food={food} />
      <FoodDays stage={stage} food={food} />
      <Shelf stage={stage} food={food} />
      {food.camera && <Viewfinder stage={stage} food={food} />}
      {dropping && <div className="drop-here" style={{ left: plate.x - plate.r, top: plate.y - plate.r, width: 2 * plate.r, height: 2 * plate.r }}>Drop your photo</div>}
    </>
  )
}

/** A photo can be pasted or dropped anywhere in Food. Returns whether one is being held over the page. */
function usePhotos({ use, setTrouble, store }: FoodState, active: boolean) {
  const [over, setOver] = useState(false)
  useEffect(() => {
    if (!active || store.problem) return
    const take = (list: FileList | undefined) => {
      const file = list?.[0]
      if (file) readPhoto(file).then(use, (e: Error) => setTrouble(e.message))
      return !!file
    }
    const onPaste = (e: ClipboardEvent) => void (take(e.clipboardData?.files) && e.preventDefault())
    const holds = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    const onOver = (e: DragEvent) => {
      if (!holds(e)) return
      e.preventDefault()
      setOver(true)
    }
    const onLeave = (e: DragEvent) => !e.relatedTarget && setOver(false)
    const onDrop = (e: DragEvent) => {
      if (!holds(e)) return
      e.preventDefault()
      setOver(false)
      take(e.dataTransfer?.files)
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      setOver(false)
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [active, use, setTrouble, store.problem])
  return over
}
