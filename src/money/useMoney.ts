import { useCallback, useMemo } from 'react'
import { useStore } from '../data/store'
import type { Module } from '../desk/module'
import { useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'

export function useMoney(): Module & { today: string; look: (date: string) => void; stairs: { steps: number[]; days: number } } {
  const store = useStore()
  const today = useToday()
  const { said, turn, undoable, undo, forget } = useUndo()
  const leave = useCallback(() => {}, [])
  const key = useCallback((_e: KeyboardEvent) => false, [])
  return useMemo(() => ({ store, today, said, turn, undoable, undo, forget, leave, key, views: null, look: (_date: string) => {}, status: 'Nothing written down yet', stairs: { steps: [] as number[], days: 30 } }), [store, today, said, turn, undoable, undo, forget, leave, key])
}
export type Money = ReturnType<typeof useMoney>
