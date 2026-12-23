import { useEffect, useState } from 'react'
import { daysBetween, todayKey } from '../data/dates'

export const DAYS = 28

/** The day it is. It turns over in the morning, once you have slept. */
export function useToday() {
  const [today, setToday] = useState(() => todayKey())
  useEffect(() => {
    const timer = setInterval(() => setToday(todayKey()), 15_000)
    return () => clearInterval(timer)
  }, [])
  return today
}

/** Which day you are on, along the row of days. */
export function useDays(today: string, writing: string | undefined) {
  /** The day you clicked, and the one you are pointing at. */
  const [pinned, setPinned] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  /** How many days back the row ends. */
  const [back, setBack] = useState(0)

  // The row always includes the one you are on.
  const fixed = writing ?? pinned
  useEffect(() => {
    if (!fixed) return
    const ago = daysBetween(fixed, today)
    setBack((b) => (ago < b ? ago : ago >= b + DAYS ? ago - DAYS / 2 : b))
  }, [fixed, today])

  /** The day everything on screen is seen from. */
  const day = writing ?? hovered ?? pinned ?? today
  return { day, pinned, setPinned, hovered, setHovered, back, setBack }
}

/** Whether the keyboard last moved with Tab, so Enter means the button it is on. */
const tabbed = { now: false }
window.addEventListener('keydown', (e) => e.key === 'Tab' && (tabbed.now = true), true)
window.addEventListener('pointerdown', () => (tabbed.now = false), true)
export const byTab = () => tabbed.now

/** With the keyboard you never end up nowhere because the button you were on is gone: you go on from the first of these. */
export function useSomewhere(...places: string[]) {
  useEffect(() => {
    if (!byTab() || document.activeElement !== document.body) return
    // On the way from one field to the next you are nowhere for a moment.
    const wait = setTimeout(() => {
      if (document.activeElement !== document.body) return
      for (const place of places) {
        const el = document.querySelector<HTMLElement>(place)
        if (el) return el.focus({ preventScroll: true })
      }
    })
    return () => clearTimeout(wait)
  })
}
