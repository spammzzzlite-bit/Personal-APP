import { useState } from 'react'
import { clamp } from '../motion'
import { own } from './read'
import { overall, wanted } from './sums'
import type { College } from './useCollege'

/** Supposing the average of this whole semester, or the other way round: where all of them should end. Nothing of it is saved. */
export function useWish(it: College) {
  const { all, average, scale } = it
  /** What was asked for by pulling the end, also when it can't be. */
  const [asked, setAsked] = useState<number | null>(null)
  const best = Math.max(10, ...scale.map((g) => g.points))
  const wish = (points: number) => it.setWish(clamp(Math.round(points * 100) / 100, 0, best))
  const did = (was: number | null, now: number) => {
    const words = `If this semester comes to ${own(now)}, your CGPA is ${overall([...all.before, { credits: average.all, points: now }])!.toFixed(2)}.`
    if (was !== now) it.did(words, 'What you suppose is as it was.', () => it.setWish(was))
  }
  /** The other way round: where all of it should end, and what this semester has to be for that. */
  const reachFor = (points: number): number => {
    setAsked(points)
    const need = clamp(wanted(points, all.before, average.all) ?? 0, 0, best)
    wish(need)
    return Math.round(need * 100) / 100
  }
  const keys = (value: number, set: (v: number) => void) => (e: React.KeyboardEvent) => {
    const by = e.shiftKey ? 0.01 : 0.1
    const next = { ArrowUp: value + by, ArrowRight: value + by, ArrowDown: value - by, ArrowLeft: value - by, Home: 0, End: best }[e.key]
    if (next === undefined && e.key !== 'Delete' && e.key !== 'Backspace') return
    e.preventDefault()
    e.stopPropagation()
    if (next === undefined) return it.setWish(null)
    set(clamp(Math.round(next * 100) / 100, 0, best))
  }
  const need = asked === null ? null : wanted(asked, all.before, average.all)
  /** What that takes, in two parts. */
  const words: [string, string] | null = asked === null || need === null ? null
    : need > best ? [`${asked.toFixed(2)} is out of reach`, `${own(best)} everywhere gives ${all.points?.toFixed(2)}`]
      : need < 0 ? [`${asked.toFixed(2)} is yours already`, ''] : [`${asked.toFixed(2)} takes ${(Math.ceil(need * 100 - 1e-6) / 100).toFixed(2)}`, 'this semester']
  return { best, wish, did, reachFor, setAsked, keys, words }
}
