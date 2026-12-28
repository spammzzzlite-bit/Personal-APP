import { useCallback, useMemo } from 'react'
import { useStore } from '../data/store'
import type { Module } from '../desk/module'
import { useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'

export function usePatterns(): Module & { today: string } {
  const store = useStore()
  const today = useToday()
  const { said, turn, undoable, undo, forget } = useUndo()
  const leave = useCallback(() => {}, [])
  const key = useCallback((_e: KeyboardEvent) => false, [])
  return useMemo(() => ({ store, today, said, turn, undoable, undo, forget, leave, key, views: null, status: 'All your days' }), [store, today, said, turn, undoable, undo, forget, leave, key])
}
export type Patterns = ReturnType<typeof usePatterns>
