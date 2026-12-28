import { useCallback, useMemo } from 'react'
import { useStore } from '../data/store'
import type { Module } from '../desk/module'
import { useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'
import type { Volume } from '../art/Books'

export function useCollege(): Module & { today: string; look: (name: string) => void; shelf: Volume[] } {
  const store = useStore()
  const today = useToday()
  const { said, turn, undoable, undo, forget } = useUndo()
  const leave = useCallback(() => {}, [])
  const key = useCallback((_e: KeyboardEvent) => false, [])
  return useMemo(() => ({ store, today, said, turn, undoable, undo, forget, leave, key, views: null, look: (_name: string) => {}, status: 'Add your timetable', shelf: [] as Volume[] }), [store, today, said, turn, undoable, undo, forget, leave, key])
}
export type College = ReturnType<typeof useCollege>
