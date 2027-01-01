import { useEffect, useRef, useState } from 'react'
import type { World } from '../anything/world'

/** What the Android app around the page can do (android/src/app/personal/Main.java). In a browser it isn't there. */
interface Phone { ready(): void; mayCount(): boolean; askToCount(): void; count(): void; ground(colour: string): void }
declare global { interface Window { Phone?: Phone } }
export const phone = typeof window === 'undefined' ? undefined : window.Phone
/** An Android browser, from which the app can still be got. */
export const canGet = () => !phone && /Android/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches

/** The steps the phone counted come in, each time it is looked at. */
export function useCounting(world: World) {
  const latest = useRef(world)
  latest.current = world
  useEffect(() => {
    if (!phone) return
    const on = (e: Event) => latest.current.daily.counted((e as CustomEvent<{ date: string; count: number }[]>).detail)
    window.addEventListener('counted', on)
    phone.ready()
    return () => window.removeEventListener('counted', on)
  }, [])
}
/** Whether the phone may count, and how to ask it. null where there is nothing to ask. */
export function useMayCount(): (() => void) | null {
  const [may, setMay] = useState(() => !phone || phone.mayCount())
  useEffect(() => {
    const on = (e: Event) => setMay((e as CustomEvent<boolean>).detail)
    window.addEventListener('maycount', on)
    return () => window.removeEventListener('maycount', on)
  }, [])
  return may ? null : () => phone!.askToCount()
}
