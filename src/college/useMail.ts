import { words as notYet } from '../data/where'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { save, setChoice, type Store } from '../data/store'
import type { Mail } from '../data/format'
import { step, type Step } from '../health/useUndo'
import { isOpen } from '../outreach/leads'
import { askOf, isDue, MAIL, planMails, readBoxes, sinceOf, standOf, SYNCED } from './mail'

const stamp = () => new Date().toISOString()
/** The most that is shown at once: what just came, and some of what came before. */
const MOST = 24
type Going = { is: 'reading' } | { is: 'trouble'; text: string } | { is: 'done'; fresh: string[]; text: string | null }

/** Your mail: off until you turn it on, looked through on a click, or by itself when that was three days ago or more. */
export function useMail(store: Store, semester: string, today: string, act: (steps: Step[], said: string, undone: string) => void) {
  const choice = (id: string) => store.settings.find((s) => s.id === id)?.value ?? null
  const [on, synced] = [choice(MAIL) === 'on', choice(SYNCED)]
  const [open, setOpen] = useState(false)
  const [going, setGoing] = useState<Going | null>(null)
  const asking = useRef<AbortController | null>(null)
  const latest = useRef({ store, semester })
  latest.current = { store, semester }
  const stop = useCallback(() => { asking.current?.abort(); asking.current = null; setGoing(null) }, [])
  /** `quiet`: it looked by itself, so nothing opens, and what went wrong waits until you look. */
  const sync = useCallback(async (quiet = false) => {
    if (asking.current) return
    const mine = (asking.current = new AbortController())
    setGoing({ is: 'reading' })
    if (!quiet) setOpen(true)
    const began = stamp()
    try {
      const since = sinceOf(latest.current.store.settings.find((s) => s.id === SYNCED)?.value ?? null, Date.now())
      const res = await fetch('/api/mail', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: mine.signal, body: JSON.stringify(askOf(latest.current.store, latest.current.semester, isOpen, today, since)) })
      const got = (await res.json()) as { boxes?: unknown; text?: string | null; error?: string }
      if (mine.signal.aborted) return
      const boxes = readBoxes(got.boxes, today)
      if (!res.ok || (!boxes.length && got.text)) return setGoing({ is: 'trouble', text: got.error ?? got.text ?? 'Your mail couldn’t be read just now.' })
      const { mails, use } = planMails(boxes, latest.current.store, today, stamp())
      for (const m of mails) save('mails', m)
      if (use.length) act(use.flatMap((m) => m.steps!) as Step[], `${use.length === 1 ? 'One thing' : `${use.length} things`} from your mail ${use.length === 1 ? 'is' : 'are'} in.`, 'It is as it was before your mail was read.')
      // Only a look through everything counts, so that nothing is left out the next time.
      if (!got.text) setChoice(SYNCED, began)
      setGoing({ is: 'done', fresh: mails.map((m) => m.id), text: got.text ?? null })
    } catch (e) {
      if ((e as Error).name !== 'AbortError' && !mine.signal.aborted) setGoing({ is: 'trouble', text: `It stopped while your mail was read. ${notYet.again}` })
    } finally {
      if (asking.current === mine) asking.current = null
    }
  }, [act, today])
  const turnOn = useCallback((value: boolean) => { setChoice(MAIL, value ? 'on' : 'off'); if (value) void sync(); else { stop(); setOpen(false) } }, [sync, stop])
  // Once each time the app is opened, and each new day it stays open.
  const looked = useRef('')
  const ready = !store.problem && store.ready && on
  useEffect(() => {
    if (!ready || looked.current === today || !isDue(synced, Date.now())) return
    // A moment later, so that opening the app is never held up by it.
    const wait = window.setTimeout(() => { looked.current = today; void sync(true) }, 5000)
    return () => window.clearTimeout(wait)
  }, [ready, synced, today, sync])
  useEffect(() => () => { asking.current?.abort(); asking.current = null; looked.current = '' }, [])

  /** What to show: what just came, or else the last things that did, the newest first. */
  const list = useMemo(() => {
    const fresh = going?.is === 'done' ? going.fresh : []
    const all = [...store.mails].sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))
    return (fresh.length ? all.filter((m) => fresh.includes(m.id)) : all).slice(0, MOST)
  }, [store.mails, going])
  /** Counts it, or takes it back. What was changed by something else since stays as it is. */
  const turn = useCallback((m: Mail) => {
    const stand = standOf(m, latest.current.store)
    if (stand !== 'taken' && stand !== 'left') return
    const back = stand === 'taken'
    const at = (s: NonNullable<Mail['steps']>[number]) => (latest.current.store[s.list] as { id: string }[]).find((x) => x.id === s.is.id) ?? null
    act(m.steps!.map((s) => step(s.list, at(s) as never, (back ? s.was && { ...s.was, changed: stamp() } : { ...s.is, changed: stamp() }) as never)), back ? 'It is as it was before that mail.' : `${m.text}.`, 'It is the other way again.')
  }, [act])
  return { on, synced, open, setOpen, going, sync, stop, turnOn, list, turn, standOf: (m: Mail) => standOf(m, store) }
}
export type MailHand = ReturnType<typeof useMail>
