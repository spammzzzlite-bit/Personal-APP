import { joined } from '../words/letters'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { addDays } from '../data/dates'
import type { Piece } from '../data/format'
import { keepPicture, remove as removeOne, save as saveOne, useStore } from '../data/store'
import { PRINT, readPhoto } from '../food/photo'
import { useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'
import { inOrder, newPiece, pieceOn } from './pieces'

const called = (p: Piece) => (p.kind === 'picture' ? 'Picture' : p.kind === 'line' ? 'Line' : 'Postcard')

/** The words on the back of the piece in front. */
const onBack = () => document.querySelector<HTMLTextAreaElement>('[data-back]')

/** Everything the Wall remembers while you use it. */
export function useWall() {
  const store = useStore()
  const { wall, problem, ready } = store
  const today = useToday()
  /** The piece that stands in front. Without one it is today's. */
  const [chosen, setChosen] = useState<string | null>(null)
  /** You see its back. */
  const [turned, setTurned] = useState(false)
  /** The line you are typing. */
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo('wall')

  const lit = useMemo(() => pieceOn(wall, today), [wall, today])
  const pieces = useMemo(() => inOrder(wall), [wall])
  const front = pieces.find((p) => p.id === chosen) ?? lit ?? pieces.at(-1) ?? null
  /** Whose turn it is tomorrow. */
  const next = useMemo(() => (lit ? pieceOn(wall.map((p) => (p.id === lit.id ? { ...p, shown: today } : p)), addDays(today, 1)) : null), [wall, lit, today])
  // The day has its piece now. The next one gets its turn tomorrow.
  useEffect(() => {
    if (ready && !problem && lit && lit.shown !== today) saveOne('wall', { ...lit, shown: today })
  }, [ready, problem, lit, today])

  /** What is written on the back counts before anything else happens. */
  const show = useCallback((id: string | null) => {
    onBack()?.blur()
    setTurned(false)
    setChosen(id)
  }, [])
  const step = useCallback((by: number) => {
    if (!front || pieces.length < 2) return
    show(pieces[(pieces.indexOf(front) + by + pieces.length) % pieces.length].id)
  }, [front, pieces, show])
  const turn = useCallback(() => {
    if (turned) onBack()?.blur()
    setTurned(!turned)
  }, [turned])

  const put = useCallback(
    (made: Piece[], words: string) => {
      made.forEach((p) => saveOne('wall', p))
      did(words, made.length > 1 ? 'They’re down again.' : 'It’s down again.', () => made.forEach((p) => removeOne('wall', p.id)))
      show(made.at(-1)!.id)
    },
    [did, show],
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
  /** Hangs the line you typed. */
  const write = useCallback(() => {
    addLine(text)
    setText('')
  }, [text, addLine])
  /** Other words on a piece. A line can't be left without any. */
  const reword = useCallback((p: Piece, words: string) => {
    // Its lines break by themselves.
    const now = words.replace(/\s+/g, ' ').trim()
    if (now !== p.text && (now || p.kind === 'picture')) change(p, { text: now }, 'Changed.')
  }, [change])

  const move = useCallback((was: Piece, by: Pick<Piece, 'x' | 'y'>) => change(was, { ...by, top: Math.max(...wall.map((p) => p.top)) + 1 }, 'Moved.'), [change, wall])
  const takeDown = useCallback((p: Piece) => {
    const at = pieces.indexOf(p)
    show(pieces[at + 1]?.id ?? pieces[at - 1]?.id ?? null)
    removeOne('wall', p.id)
    did(`${called(p)} taken down.`, `${called(p)} is up again.`, () => {
      saveOne('wall', p)
      setChosen(p.id)
    })
  }, [did, pieces, show])
  /** Makes a piece the one of today. */
  const light = useCallback((p: Piece) => {
    if (p.id === lit?.id) return
    change(p, { shown: today }, 'That’s today’s now.')
  }, [change, lit, today])

  const undo = useCallback(() => {
    setTurned(false)
    takeBack()
  }, [takeBack])
  const forget = useCallback(() => {
    forgetSteps()
    setTurned(false)
    setChosen(null)
    setText('')
  }, [forgetSteps])
  const leave = useCallback(() => {
    show(null)
    setSaid(null)
  }, [setSaid, show])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const target = e.target as HTMLElement
    const typing = target.matches('input, textarea')
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (target as HTMLInputElement).value)) {
      undo()
      return true
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (target.closest('[role="dialog"]')) return true
    if (e.key === 'Escape' && (text || turned)) {
      if (turned) {
        // The words on the back stay what they were.
        const back = onBack()
        if (back) back.value = back.defaultValue
        turn()
      } else {
        if (typing) target.blur()
        setText('')
      }
      return true
    }
    if (e.key === 'Enter' && typing) {
      if (target === onBack()) turn()
      else {
        target.blur()
        write()
      }
      return true
    }
    if (typing) return true
    if (front && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && pieces.length > 1) {
      step(e.key === 'ArrowRight' ? 1 : -1)
      return true
    }
    if (front && e.key === 'Delete') {
      takeDown(front)
      return true
    }
    if (e.key.length === 1 && /[\p{L}\p{N}“"']/u.test(e.key)) {
      setTurned(false)
      setText(joined(text, e.key))
      setTimeout(() => {
        const el = document.querySelector<HTMLInputElement>('[data-line]')
        el?.focus()
        el?.setSelectionRange(el.value.length, el.value.length)
      })
      return true
    }
    return false
  }, [text, turned, front, pieces, undo, write, turn, step, takeDown])

  return useMemo(
    () => ({
      store, wall, pieces, front, turned, today, lit, next, text, busy, said, undoable,
      setSaid, setText, show, step, turn, addPictures, addLine, write, reword, move, takeDown, light, undo, forget, leave, key,
    }),
    [
      store, wall, pieces, front, turned, today, lit, next, text, busy, said, undoable,
      setSaid, show, step, turn, addPictures, addLine, write, reword, move, takeDown, light, undo, forget, leave, key,
    ],
  )
}
export type WallState = ReturnType<typeof useWall>
