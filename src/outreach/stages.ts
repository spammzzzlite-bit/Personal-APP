/** How far something is, in the order it mostly goes. The ids are saved, so they are permanent: rename the name, never the id. */
export const stages = [
  { id: 'write', name: 'To write' },
  { id: 'written', name: 'Written' },
  { id: 'talking', name: 'Talking' },
  { id: 'trial', name: 'Trial or task' },
  { id: 'offer', name: 'Offer' },
  { id: 'yes', name: 'Yes', closed: true },
  { id: 'no', name: 'No', closed: true },
  { id: 'quiet', name: 'Went quiet', closed: true },
] as const satisfies { id: string; name: string; closed?: true }[]
export type StageId = (typeof stages)[number]['id']

export const kinds = [
  { id: 'internship', name: 'Internship', all: 'Internships' },
  { id: 'client', name: 'Client', all: 'Clients' },
  { id: 'other', name: 'Other', all: 'Other' },
] as const
export type KindId = (typeof kinds)[number]['id']

const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
/** One this version doesn't know is still open, and is called by its id. */
export const stageOf = (id: string): { id: string; name: string; closed?: boolean } => stages.find((s) => s.id === id) ?? { id, name: upper(id.replace(/[-_]/g, ' ')) }
export const kindOf = (id: string): { id: string; name: string; all: string } => kinds.find((k) => k.id === id) ?? { id, name: upper(id), all: upper(id) }
