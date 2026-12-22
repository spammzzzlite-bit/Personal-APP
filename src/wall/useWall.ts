import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Piece } from '../data/format'
import { keepPicture, remove as removeOne, save as saveOne, useStore } from '../data/store'
import { PRINT, readPhoto } from '../food/photo'
import { notesFor } from '../health/notes'
import { useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'
import { inTurn, newPiece, pieceOn } from './pieces'

const called = (p: Piece) => (p.kind === 'picture' ? 'Picture' : p.kind === 'line' ? 'Line' : 'Postcard')

/** Everything the Wall remembers while you use it. */
export function useWall() {
  const store = useStore()
  const { wall, problem, ready } = store
  const today = useToday()
  /** The piece you are holding or changing. */
  const [picked, setPicked] = useState<string | null>(null)
  /** What is typed, and the piece it is for. */
  const [text, setText] = useState('')
  const [writing, setWriting] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [burst, setBurst] = useState<{ key: number; id: string } | null>(null)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo()

  const lit = useMemo(() => pieceOn(wall, today), [wall, today])
  const notes = useMemo(() => notesFor(store, today), [store, today])
  // The day has its piece now. The next one gets its turn tomorrow.
  useEffect(() => {
    if (ready && !problem && lit && lit.shown !== today) saveOne('wall', { ...lit, shown: today })
  }, [ready, problem, lit, today])

  const put = useCallback(
    (made: Piece[], words: string) => {
      made.forEach((p) => saveOne('wall', p))
      did(words, made.length > 1 ? 'They’re down again.' : 'It’s down again.', () => made.forEach((p) => removeOne('wall', p.id)))
      setBurst({ key: Date.now(), id: made.at(-1)!.id })
    },
    [did],
  )
  const addPictures = useCallback(
    async (files: Blob[], at?: { x: number; y: number }) => {
      setBusy(true)
      setSaid(null)
      const made: Piece[] = []
      let trouble: string | null = null
      for (const file of files) {
        try {
          const { data, shape } = await readPhoto(file, PRINT)
          const picture = await keepPicture(data)
          made.push(newPiece({ kind: 'picture', text: '', picture, shape, ...(at && !made.length ? at : {}) }, [...wall, ...made]))
        } catch (e) {
          trouble = (e as Error).message
        }
      }
      setBusy(false)
      if (made.length) put(made, made.length > 1 ? `${made.length} pictures are up.` : 'It’s up.')
      if (trouble) setSaid(trouble)
    },
    [wall, put, setSaid],
  )
  const change = useCallback(
    (was: Piece, by: Partial<Piece>, words: string) => {
      saveOne('wall', { ...was, ...by, changed: new Date().toISOString() })
      did(words, 'Changed back.', () => saveOne('wall', was))
    },
    [did],
  )
  const addLine = useCallback(
    (line: string, at?: { x: number; y: number }) => {
      const words = line.trim().slice(0, 400)
      if (words) put([newPiece({ kind: 'line', text: words, ...at }, wall)], 'It’s up.')
    },
    [put, wall],
  )
  /** Hangs the line you typed, or gives a piece its new words. */
  const write = useCallback(() => {
    const words = text.trim()
    const of = writing ? wall.find((p) => p.id === writing) : null
    if (of) {
      if (words || of.kind === 'picture') change(of, { text: words }, 'Changed.')
    } else addLine(words)
    setText('')
    setWriting(null)
    setPicked(null)
  }, [text, writing, wall, change, addLine])
  const rewrite = useCallback((p: Piece) => {
    setSaid(null)
    setText(p.text)
    setWriting(p.id)
    setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>('[data-line]')
      el?.focus()
      el?.select()
    })
  }, [setSaid])
  const stopWriting = useCallback(() => {
    setText('')
    setWriting(null)
  }, [])

  const move = useCallback((was: Piece, by: Pick<Partial<Piece>, 'x' | 'y' | 'size'>) => change(was, { ...by, top: Math.max(...wall.map((p) => p.top)) + 1 }, by.size ? 'Resized.' : 'Moved.'), [change, wall])
  const takeDown = useCallback((p: Piece) => {
    removeOne('wall', p.id)
    setPicked(null)
    stopWriting()
    did(`${called(p)} taken down.`, `${called(p)} is up again.`, () => saveOne('wall', p))
  }, [did, stopWriting])
  /** Makes a piece the one of today. */
  const light = useCallback((p: Piece) => {
    if (p.id === lit?.id) return
    change(p, { shown: today }, 'That’s today’s now.')
  }, [change, lit, today])
  const another = useCallback(() => {
    const next = inTurn(wall).filter((p) => p.id !== lit?.id).sort((a, b) => (a.shown ?? '').localeCompare(b.shown ?? '') || a.changed.localeCompare(b.changed))[0]
    if (next) light(next)
  }, [wall, lit, light])

  const undo = useCallback(() => {
    setPicked(null)
    takeBack()
  }, [takeBack])
  const forget = useCallback(() => {
    forgetSteps()
    setPicked(null)
    stopWriting()
  }, [forgetSteps, stopWriting])
  const leave = useCallback(() => {
    setPicked(null)
    setSaid(null)
  }, [setSaid])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const target = e.target as HTMLElement
    const typing = target.tagName === 'INPUT'
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (target as HTMLInputElement).value)) {
      undo()
      return true
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (target.closest('[role="dialog"]')) return true
    if (e.key === 'Escape' && (text || writing || picked)) {
      if (typing) target.blur()
      if (text || writing) stopWriting()
      else setPicked(null)
      return true
    }
    if (e.key === 'Enter' && typing) {
      target.blur()
      write()
      return true
    }
    if (!typing && e.key.length === 1 && /[\p{L}\p{N}“"']/u.test(e.key)) {
      setText((t) => t + e.key)
      setTimeout(() => {
        const el = document.querySelector<HTMLInputElement>('[data-line]')
        el?.focus()
        el?.setSelectionRange(el.value.length, el.value.length)
      })
      return true
    }
    return typing || !!target.closest('[data-arrows]')
  }, [text, writing, picked, undo, write, stopWriting])

  return useMemo(
    () => ({
      store, wall, today, lit, notes, picked, text, writing, busy, burst, said, undoable,
      setSaid, setPicked, setText, addPictures, addLine, write, rewrite, stopWriting, move, takeDown, light, another, undo, forget, leave, key,
    }),
    [
      store, wall, today, lit, notes, picked, text, writing, busy, burst, said, undoable,
      setSaid, addPictures, addLine, write, rewrite, stopWriting, move, takeDown, light, another, undo, forget, leave, key,
    ],
  )
}
export type WallState = ReturnType<typeof useWall>
