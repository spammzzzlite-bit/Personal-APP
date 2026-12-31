import { useLayoutEffect, type RefObject } from 'react'
import { fit, lengthOf } from '../front/plan'

/** How tall the head of a page is, with the line under the headline and what stands beside it, how wide the headline may get, and in how many rows. */
export interface Head { tall: number; wide: number; rows: number; most: number; least: number }
const head = (tall: number, wide = 392): Head => ({ tall, wide, rows: 2, most: 66, least: 35 })
/** Each page on a large window. What stands below the head never moves for it. */
export const HEADS: Record<string, Head> = { gym: head(157), food: head(118), daily: head(168), wall: head(140), college: { tall: 138, wide: 960, rows: 1, most: 64, least: 30 }, money: { tall: 122, wide: 470, rows: 2, most: 60, least: 30 }, outreach: { tall: 142, wide: 960, rows: 1, most: 64, least: 30 }, later: head(150), patterns: { tall: 148, wide: 900, rows: 1, most: 62, least: 35 } }

/** How large a headline can be there. 0 where it keeps its own size. */
export function sizeOf(text: string, under: string[], facts: boolean, { tall, wide, rows, most, least }: Head): number {
  const left = tall - 12 - under.reduce((sum, p) => sum + 7 + 22 * Math.ceil((lengthOf(p) * 15) / (wide < 300 ? 400 : wide)), 0) - (facts ? 52 : 0)
  // Over the facts of something being written it stays in one row.
  const { size } = fit(text, wide, left, most, facts ? 1 : rows)
  return size >= least ? size : 0
}
/** How much of the first row "Clear what ifs" takes, beside a headline that only supposes something. */
const CLEAR = 128
function setHead(box: HTMLElement, all: Head) {
  const h1 = box.querySelector('h1')
  if (!h1) return
  const room = h1.dataset.if === undefined ? all : { ...all, wide: all.wide - CLEAR, least: 26 }
  const [under, beside] = [[] as string[], [] as Element[]]
  for (let el = h1.nextElementSibling; el; el = el.nextElementSibling) if (el.matches('p:not(.said)')) under.push(el.textContent ?? ''); else beside.push(el)
  // A question made of buttons keeps the size it has.
  const size = h1.querySelector('button, input') ? 0 : sizeOf(h1.textContent ?? '', under, beside.some((el) => el.matches('.facts, .acts, .several')), room)
  if (size) { h1.dataset.set = ''; h1.style.setProperty('--set', `${size.toFixed(1)}px`) } else delete h1.dataset.set
}
/** Keeps the headline of a page as large as its words allow. */
export function useHeadline(at: RefObject<HTMLElement | null>, room: Head | null) {
  useLayoutEffect(() => {
    const box = at.current
    if (!room || !box) return
    setHead(box, room)
    const eyes = new MutationObserver(() => setHead(box, room))
    eyes.observe(box, { childList: true, characterData: true, subtree: true })
    return () => eyes.disconnect()
  }, [at, room])
}
