import { useCallback, useMemo } from 'react'
import { useStore } from '../data/store'
import type { Module } from '../desk/module'
import { useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'

export function useOutreach(): Module & { today: string; letters: { all: number; due: number } } {
  const store = useStore()
  const today = useToday()
  const { said, turn, undoable, undo, forget } = useUndo()
  const leave = useCallback(() => {}, [])
  const key = useCallback((_e: KeyboardEvent) => false, [])
  return useMemo(() => ({ store, today, said, turn, undoable, undo, forget, leave, key, views: null, status: 'No one yet', letters: { all: 0, due: 0 } }), [store, today, said, turn, undoable, undo, forget, leave, key])
}
export type Outreach = ReturnType<typeof useOutreach>
