import { useCallback, useEffect, useRef, useState } from 'react'
import type { Stage } from '../layout'
import { shrink } from './photo'
import { foodPlaces } from './places'
import type { FoodState } from './useFood'

/** The plate turns into a lens. The camera is on only while this is. */
export function Viewfinder({ stage, food }: { stage: Stage; food: FoodState }) {
  const { plate } = foodPlaces(stage)
  const video = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const { setCamera, setTrouble, use } = food

  useEffect(() => {
    let stream: MediaStream | null = null
    let off = false
    const get = navigator.mediaDevices?.getUserMedia({ video: { width: { ideal: 1280 }, facingMode: 'environment' } }) ?? Promise.reject(new Error())
    get.then(
      (s) => {
        stream = s
        if (off) return s.getTracks().forEach((t) => t.stop())
        video.current!.srcObject = s
      },
      (e: Error) => {
        if (off) return
        setCamera(false)
        setTrouble(e.name === 'NotAllowedError' ? 'The browser isn’t allowed to use the camera. Allow it next to the address, then try again.' : 'No camera could be opened. You can choose a photo instead.')
      },
    )
    return () => {
      off = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [setCamera, setTrouble])

  const take = useCallback(() => {
    const el = video.current
    if (el?.videoWidth) use(shrink(el, el.videoWidth, el.videoHeight))
  }, [use])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      e.stopPropagation()
      take()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [take])

  const r = plate.r - 3
  return (
    <div className="lens" style={{ left: plate.x - r, top: plate.y - r, width: 2 * r, height: 2 * r }}>
      <video ref={video} autoPlay muted playsInline onLoadedData={() => setReady(true)} />
      <button type="button" className="shutter" disabled={!ready} aria-label="Take the photo" onClick={take}><i /></button>
    </div>
  )
}
