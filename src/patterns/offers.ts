import { answer, ENOUGH, median, type Question, type Stretch } from './ask'
import type { Table } from './rows'

export interface Offer { id: string; name: string; q: Question; lit: number }

/**
 * Three questions to begin with, made from what is there: your best days, your longer nights, the days you trained, and if one
 * of these can't say anything yet, the next. Only ones with enough days on both sides are offered. They are ways in and no
 * advice, so none is chosen because something came out of it.
 */
export function offersFor(t: Table, over: Stretch, nightText: (minutes: number) => string): Offer[] {
  const values = (id: 'sleep' | 'steps' | 'study') => {
    const all = t.rows.get(id)?.values.slice(over.from, over.from + over.n).filter((v) => !Number.isNaN(v) && (id !== 'study' || v > 0))
    return all?.length ? median(all) : null
  }
  const [night, steps, study] = [values('sleep'), values('steps'), values('study')]
  const q = (row: string, from: number | null, to: number | null, after = false): Question => ({ rules: [{ row, from, to }], after })
  const all: Omit<Offer, 'lit'>[] = [
    { id: 'gold', name: 'Your golden days', q: q('sky', 5, 5) },
    { id: 'good', name: 'Your good and golden days', q: q('sky', 4, null) },
    ...(night === null ? [] : [{ id: 'nights', name: '', q: q('sleep', Math.round(night / 10) * 10, null) }]),
    { id: 'gym', name: 'Days you trained', q: q('gym', 1, null) },
    ...(study === null ? [] : [{ id: 'study', name: 'Days you studied more', q: q('study', Math.round(study / 15) * 15, null) }]),
    ...(steps === null ? [] : [{ id: 'steps', name: 'Days you walked more', q: q('steps', Math.round(steps / 250) * 250, null) }]),
    { id: 'weekend', name: 'Weekends', q: { rules: [6, 0].map((d) => ({ row: 'weekday', from: d, to: d })), after: false } },
  ]
  const out: Offer[] = []
  for (const o of all) {
    if (out.length === 3) break
    if (o.id === 'good' && out.some((x) => x.id === 'gold')) continue
    const a = answer(t, o.q, over, [])
    if (a.lit >= ENOUGH && a.others >= ENOUGH) out.push({ ...o, name: o.id === 'nights' ? `Nights of ${nightText(o.q.rules[0].from!)} or more` : o.name, lit: a.lit })
  }
  return out
}
