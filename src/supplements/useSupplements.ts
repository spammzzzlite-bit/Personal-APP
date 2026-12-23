import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Dose, Supplement } from '../data/format'
import { dayText, minutesNow } from '../data/dates'
import { remove as removeOne, save as saveOne, useStore } from '../data/store'
import { logged, noteAbout } from '../health/notes'
import { byTab, useDays, useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'
import { latestStart, minutesOf, NIGHT, timeOf } from '../health/workouts'
import { doseText, looksLike, readSupplement } from './kinds'

/** What is open at the top left: something on your list, or one time you took it. */
export type Open =
  | { kind: 'item'; of: Supplement | null; name: string; amount: string; unit: string; drawing: string; tint: string; /** You picked its look yourself. */ own: boolean }
  | { kind: 'dose'; of: Dose; amount: string; date: string; time: string }

export const readAmount = (text: string): number | null | undefined => {
  if (!text.trim()) return null
  const n = Number(text.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 && n <= 100_000 ? n : undefined
}
export const dosesOn = (doses: Dose[], date: string) => doses.filter((d) => d.date === date).sort((a, b) => a.time.localeCompare(b.time) || a.created.localeCompare(b.created))

/** Everything Supplements remembers while you use it. */
export function useSupplements() {
  const store = useStore()
  const { supplements, doses } = store
  const today = useToday()
  const [open, setOpen] = useState<Open | null>(null)
  /** What is typed to add to the list. */
  const [text, setText] = useState('')
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, open?.kind === 'dose' ? open.date : undefined)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo()
  /** What was taken last. `big` when it was the last one on the list. */
  const [burst, setBurst] = useState<{ key: number; date: string; id: string; big: boolean } | null>(null)

  const list = useMemo(() => [...supplements].sort((a, b) => a.created.localeCompare(b.created)), [supplements])
  const taken = useMemo(() => dosesOn(doses, day), [doses, day])

  /** One tap. On a past day, or when you write the day down at night, it lands at the time you usually take it. */
  const take = useCallback(
    (s: Supplement, on: string = pinned ?? today) => {
      const lately = doses.filter((d) => d.supplement === s.id).sort((a, b) => a.created.localeCompare(b.created)).at(-1)
      const time = on !== today ? lately?.time ?? '09:00' : minutesNow() >= NIGHT * 60 && lately && minutesOf(lately.time) < minutesNow() ? lately.time : timeOf(minutesNow())
      const now = new Date().toISOString()
      const { name, amount, unit, drawing, tint } = s
      const dose: Dose = { id: crypto.randomUUID(), date: on, time, supplement: s.id, name, amount, unit, drawing, tint, created: now, changed: now }
      saveOne('doses', dose)
      const all = [...doses, dose]
      const had = new Set(doses.filter((d) => d.date === on).map((d) => d.supplement))
      const big = !had.has(s.id) && list.length > 1 && list.every((x) => x.id === s.id || had.has(x.id))
      const words = big ? (on === today ? 'That’s everything on your list.' : 'That was everything on your list.') : logged(noteAbout({ ...store, doses: all }, 'doses', today, name))
      did(words, `${name} taken back.`, () => removeOne('doses', dose.id))
      setBurst({ key: Date.now(), date: on, id: s.id, big })
      setOpen(null)
    },
    [doses, list, store, pinned, today, did],
  )

  const add = useCallback(() => {
    const read = readSupplement(text)
    if (!read) return
    const now = new Date().toISOString()
    const look = looksLike(read.name) ?? { drawing: 'capsule' as const, tint: 'gold' as const }
    const made: Supplement = { id: crypto.randomUUID(), ...read, ...look, created: now, changed: now }
    saveOne('supplements', made)
    did(`${doseText(made)} is on your list. Tap it when you take it.`, `${made.name} is off your list again.`, () => removeOne('supplements', made.id))
    setText('')
    // Without an amount there may be one to fill in.
    if (read.amount === null) setOpen({ kind: 'item', of: made, name: made.name, amount: '', unit: 'g', drawing: made.drawing, tint: made.tint, own: false })
  }, [text, did])
  const edit = useCallback((of: Supplement) => {
    setSaid(null)
    setOpen({ kind: 'item', of, name: of.name, amount: of.amount === null ? '' : String(of.amount), unit: of.unit, drawing: of.drawing, tint: of.tint, own: true })
  }, [setSaid])
  const editDose = useCallback((of: Dose) => {
    setSaid(null)
    setOpen({ kind: 'dose', of, amount: of.amount === null ? '' : String(of.amount), date: of.date, time: of.time })
  }, [setSaid])
  const adjust = useCallback((by: Partial<Extract<Open, { kind: 'item' }>> & Partial<Extract<Open, { kind: 'dose' }>>) => setOpen((o) => {
    if (!o) return o
    const next = { ...o, ...by } as Open
    if (next.kind === 'dose') return { ...next, time: timeOf(Math.min(minutesOf(next.time), latestStart(next.date))) }
    // It takes on the look of its name until you choose one.
    const look = !next.own && by.name !== undefined ? looksLike(next.name) : null
    return { ...next, ...look }
  }), [])
  const cancel = useCallback(() => setOpen(null), [])
  const fine = !!open && readAmount(open.amount) !== undefined && (open.kind === 'dose' || !!open.name.trim())

  const save = useCallback(() => {
    if (!open || !fine) return
    const now = new Date().toISOString()
    const amount = readAmount(open.amount)!
    if (open.kind === 'dose') {
      const was = open.of
      saveOne('doses', { ...was, amount, date: open.date, time: open.time, changed: now })
      did('Changed.', 'Changed back.', () => saveOne('doses', was))
      setPinned(open.date === today ? null : open.date)
    } else if (open.of) {
      const was = open.of
      saveOne('supplements', { ...was, name: open.name.trim(), amount, unit: open.unit.trim(), drawing: open.drawing, tint: open.tint, changed: now })
      did('Changed.', 'Changed back.', () => saveOne('supplements', was))
    }
    setOpen(null)
  }, [open, fine, did, today, setPinned])

  const remove = useCallback((x: Dose) => {
    removeOne('doses', x.id)
    setOpen(null)
    did(`${x.name} deleted.`, `${x.name} is back.`, () => saveOne('doses', x))
  }, [did])
  /** What you took of it stays in your days. */
  const drop = useCallback((x: Supplement) => {
    removeOne('supplements', x.id)
    setOpen(null)
    did(`${x.name} is off your list. What you logged stays.`, `${x.name} is back on your list.`, () => saveOne('supplements', x))
  }, [did])

  const undo = useCallback(() => {
    setOpen(null)
    takeBack()
  }, [takeBack])
  const forget = useCallback(() => {
    forgetSteps()
    setOpen(null)
    setPinned(null)
  }, [forgetSteps, setPinned])
  const leave = useCallback(() => {
    setPinned(null)
    setHovered(null)
    setBack(0)
    setSaid(null)
  }, [setPinned, setHovered, setBack, setSaid])
  const choose = useCallback((date: string) => {
    if (date > today) return
    if (open?.kind === 'dose') return adjust({ date })
    setPinned((now) => (now === date || date === today ? null : date))
    setSaid(null)
  }, [open, today, adjust, setPinned, setSaid])
  const look = useCallback((date: string) => setPinned(date === today ? null : date), [today, setPinned])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const target = e.target as HTMLElement
    const typing = target.tagName === 'INPUT'
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (target as HTMLInputElement).value)) {
      undo()
      return true
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (target.closest('[role="dialog"]')) return true
    if (e.key === 'Escape' && (open || text || pinned)) {
      if (typing) target.blur()
      if (open) setOpen(null)
      else if (text) setText('')
      else setPinned(null)
      return true
    }
    if (e.key === 'Enter' && open && (typing || !byTab() || target.tagName !== 'BUTTON')) {
      save()
      return true
    }
    if (e.key === 'Enter' && typing) {
      target.blur()
      add()
      return true
    }
    // A name typed anywhere is a new one for the list.
    if (!typing && !open && e.key.length === 1 && /\p{L}/u.test(e.key)) {
      setText((t) => t + e.key)
      setTimeout(() => {
        const el = document.querySelector<HTMLInputElement>('[data-new-supplement]')
        el?.focus()
        el?.setSelectionRange(el.value.length, el.value.length)
      })
      return true
    }
    return typing || !!target.closest('[data-arrows]')
  }, [open, text, pinned, undo, save, add, setPinned])
  useEffect(() => {
    if (store.problem) setOpen(null)
  }, [store.problem])

  return useMemo(
    () => ({
      store, list, doses, today, day, pinned, hovered, back, said, undoable, open, text, taken, burst, fine,
      dayName: day === today ? 'Today' : dayText(day, today),
      setText, setHovered, setBack, take, add, edit, editDose, adjust, cancel, save, remove, drop, choose, look, leave, undo, forget, key,
    }),
    [
      store, list, doses, today, day, pinned, hovered, back, said, undoable, open, text, taken, burst, fine,
      setHovered, setBack, take, add, edit, editDose, adjust, cancel, save, remove, drop, choose, look, leave, undo, forget, key,
    ],
  )
}
export type SupplementState = ReturnType<typeof useSupplements>
