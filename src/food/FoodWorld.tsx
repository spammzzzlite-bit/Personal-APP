import './food.css'
import { useEffect, useState } from 'react'
import { Drop } from '../health/Drop'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { Thumb } from '../Thumb'
import { still } from '../calendar/Answers'
import { Flow } from './Flow'
import { flowPlaces } from './bundles'
import { readPhoto } from './photo'
import type { FoodState, Lens } from './useFood'
import { Viewfinder } from './Viewfinder'

export const lenses: { id: Lens; name: string }[] = [{ id: 'calories', name: 'Calories' }, { id: 'protein', name: 'Protein' }, { id: 'carbs', name: 'Carbs' }, { id: 'fat', name: 'Fat' }]

/** Food: the threads of the day, what they and the bars show, and the camera. */
export function FoodWorld({ stage, food, hour, active, here }: { stage: Stage; food: FoodState; hour: number; active: boolean; here: () => number }) {
  const dropping = usePhotos(food, active)
  const { free } = deskPlaces(stage)
  const flow = flowPlaces(stage)
  const { lens, photo, draft } = food
  if (food.store.problem) return null
  return (
    <div className="fill on-desk">
      <Flow stage={stage} food={food} hour={hour} here={here} />
      <div className="look food-look" style={{ right: stage.w - free.right, top: free.top - 4 }}>
        <div className="switch" role="group" aria-label="What the page shows">
          <Thumb at={lens} />
          {lenses.map((l) => <button key={l.id} type="button" aria-pressed={lens === l.id} {...still} onClick={() => food.setLens(l.id)}>{l.name}</button>)}
        </div>
        {(lens === 'calories' || lens === 'protein') && <Aim key={lens} food={food} lens={lens} />}
      </div>
      {photo && draft && !food.camera && <img className="meal-photo" src={photo.url} alt="Your photo of the meal" style={{ left: flow.left + 8, top: free.top - 4, aspectRatio: photo.shape }} data-big={!draft.items.length || undefined} />}
      {food.camera && <Viewfinder stage={stage} food={food} />}
      {dropping && <div className="drop-here" style={{ left: flow.left, top: free.top, width: flow.width, height: free.bottom - free.top }}>Drop your photo</div>}
    </div>
  )
}

/** A target, only if you want one. The app never suggests a number. */
export function Aim({ food, lens }: { food: FoodState; lens: 'calories' | 'protein' }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const value = food.aimOn(lens, food.today)
  const unit = lens === 'calories' ? 'kcal' : 'g'
  const set = () => {
    const read = parseInt(text.replace(/[^\d]/g, ''), 10)
    if (read > 0) food.aim(lens, Math.min(lens === 'calories' ? 20_000 : 1000, read))
    setOpen(false)
  }
  return (
    <span className="answer aim">
      <button type="button" className="quiet" aria-expanded={open} {...still} onClick={() => { setText(value ? String(value) : ''); setOpen(!open) }}>{value ? `Target ${value.toLocaleString()} ${unit}` : 'Set a target'}</button>
      {open && (
        <Drop label={`Target for ${lens}`} onClose={() => setOpen(false)}>
          <div className="choices">
            <input className="room-field" autoFocus inputMode="numeric" aria-label={`${lens === 'calories' ? 'Calories' : 'Grams of protein'} a day`} value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); set() } }} />
            <span>{unit} a day</span>
            <button type="button" className="choice" {...still} onClick={set}>Set</button>
            {value !== null && <button type="button" className="choice" {...still} onClick={() => { food.aim(lens, null); setOpen(false) }}>Take away</button>}
          </div>
        </Drop>
      )}
    </span>
  )
}

/** A photo can be pasted or dropped anywhere in Food. Returns whether one is being held over the page. */
export function usePhotos({ use, setTrouble, store }: FoodState, active: boolean) {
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
