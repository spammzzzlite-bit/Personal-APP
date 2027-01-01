import { words as notYet } from '../data/where'
import type { Ask, Told } from './ask'

/** Asks for an estimate and tells what comes in, line by line. It always ends in `done` or `trouble`, unless stopped. */
export async function estimate(ask: Ask, signal: AbortSignal, tell: (told: Told) => void) {
  if (!navigator.onLine) return tell({ trouble: 'offline', text: 'You’re offline, so Claude can’t be asked.' })
  let over = false
  const read = (line: string) => {
    if (!line || signal.aborted) return
    const told = JSON.parse(line) as Told
    if ('done' in told || 'trouble' in told) over = true
    tell(told)
  }
  try {
    const res = await fetch('/api/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ask), signal })
    if (!res.ok) return tell({ trouble: 'odd', text: (await res.json()).error })
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
    let rest = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      const lines = (rest + value).split('\n')
      rest = lines.pop()!
      lines.forEach(read)
    }
    read(rest)
  } catch {
    if (!signal.aborted && !over) return tell({ trouble: 'odd', text: notYet.again })
  }
  if (!over && !signal.aborted) tell({ trouble: 'odd', text: 'The answer stopped halfway.' })
}
