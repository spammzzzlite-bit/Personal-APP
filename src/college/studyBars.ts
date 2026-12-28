import { useMemo } from 'react'
import type { BarsProps } from '../health/Bars'
import { DAYS } from '../health/useDays'
import type { Stage } from '../layout'
import { minutesIn, studyWords, type Session } from './study'
import type { College } from './useCollege'

/** What the 28 bars are in College: how long you studied, for all subjects or for the one it is about. */
export function useStudyBars(stage: Stage, it: College, about: string | null): BarsProps {
  const { studied, today, back, day, pinned } = it
  const byDate = useMemo(() => {
    const out = new Map<string, Session[]>()
    for (const s of studied) if (!about || s.course?.key === about) out.set(s.date, [...(out.get(s.date) ?? []), s])
    return out
  }, [studied, about])
  return {
    stage, today, back, day, pinned, floor: 150, label: `How long you studied in the last ${DAYS} days`,
    bar: (date) => {
      const list = byDate.get(date) ?? []
      return { value: minutesIn(list) || (list.length ? 10 : 0), tone: 'c0', words: studyWords(list, !about) }
    },
    onHover: it.setHovered, onRun: (date) => it.setPinned(date === today ? null : date), onChoose: (date) => it.setPinned(pinned === date || date === today ? null : date),
    onBack: (to) => it.setBack((b) => Math.min(to(b), Math.max(b, it.first))),
  }
}
/** "12 h studied for Physics in the last 4 weeks" */
export function studiedText(it: College, about: string | null): string {
  if (!it.studied.length) return 'How long you study shows here, once a study to-do is done.'
  const seen = it.studied.filter((s) => it.dayIn(s.date) && (!about || s.course?.key === about))
  const name = about && it.courses.find((c) => c.key === about)?.name
  return `${seen.length ? `${studyWords(seen, false)} studied` : 'Nothing studied'}${name ? ` for ${name}` : ''} in ${it.back ? 'these' : 'the last'} 4 weeks`
}
