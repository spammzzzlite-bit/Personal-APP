import { useSyncExternalStore } from 'react'
import { away } from '../data/away'

export const useAway = () => useSyncExternalStore(away.listen, away.get)

/** Lets the app open without a net, and takes a new version in while nobody looks. */
export function stand() {
  if (!('serviceWorker' in navigator)) return
  const had = !!navigator.serviceWorker.controller
  let fresh = false
  navigator.serviceWorker.addEventListener('controllerchange', () => { fresh = had })
  void navigator.serviceWorker.register('/sw.js').then((is) => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return void is.update().catch(() => undefined)
      if (fresh && !document.querySelector('input:focus')) location.reload()
    })
  }, () => undefined)
  // What is on this phone alone shouldn't be cleared away when its memory gets full.
  void navigator.storage?.persist?.().catch(() => undefined)
}
