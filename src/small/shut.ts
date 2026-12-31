import { isOpen } from '../outreach/leads'
import { stageOf, stages } from '../outreach/stages'
import type { Lead } from '../data/format'

/** What became of those that are put away: "1 yes, 2 no, 1 went quiet". Counted, and never weighed. */
export function endsText(leads: Lead[]): string {
  const shut = leads.filter((l) => !isOpen(l))
  return stages.flatMap(({ id }) => {
    const n = shut.filter((l) => l.stage === id).length
    return n ? [`${n} ${stageOf(id).name.toLowerCase()}`] : []
  }).join(', ')
}
