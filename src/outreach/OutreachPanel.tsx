import { words as notYet } from '../data/where'
import { useEffect, useMemo, useState } from 'react'
import { still } from '../calendar/Answers'
import { addDays, daysBetween, minutesNow } from '../data/dates'
import type { Lead } from '../data/format'
import { hold, Line } from '../desk/kit'
import type { PanelProps } from '../desk/module'
import { Unreadable } from '../health/Said'
import { byTab, useSomewhere } from '../health/useDays'
import { useKeyDid } from '../words/letters'
import { bandOf, cordAt, TOP } from './lay'
import { LeadBox } from './LeadBox'
import { answersOf, dayName, dayWords, dueOf, factLine, followed, happen, isOpen, laterOf, siteOf, stepWords } from './leads'
import { dayFor, isRead, stepFrom } from './read'
import { Telling } from './Telling'
import { TRYOUT, type Outreach } from './useOutreach'

export const TRIES = ['Kite Labs growth intern', 'wrote to Kite Labs', 'Kite Labs replied, wants a call friday 4pm', 'follow up Kite Labs in 5 days']

/** The upper part of Outreach: one of them, with the step that comes next, their cord across the window, and the answers. */
export function OutreachPanel({ stage, title, onBackups, links, it }: PanelProps & { it: Outreach }) {
  useSomewhere('.o-answers button', '.outreach h1')
  const [over, setOver] = useState<Wish | null>(null)
  if (it.store.problem) return <div className="o-broken"><Unreadable store={it.store} title={title} onBackups={onBackups} /></div>
  const open = !!it.opened
  const { front, today, leads } = it
  const { shown, offer } = calmOf(it)
  const lead = front ?? shown
  const cord = cordAt(stage, open)
  const wish = wishOf(it, over)
  return (
    <>
      {!leads.length && !front ? <><h1 ref={title} tabIndex={-1}>Who do you want to write to?</h1><p>Write a name, and what it is about.</p></>
        : front ? <><h1 ref={title} tabIndex={-1} title={front.name}>{front.name}</h1><Step it={it} lead={front} /></>
          : <><h1 ref={title} tabIndex={-1}>No one is waiting for you</h1><p className="o-step">{shown?.next ? <><b>Next is {shown.name}</b><span>{shown.next.what}, {dayWords(shown.next.date, today)}</span></> : <b>Nothing is planned</b>}</p></>}
      <div className="o-front" style={{ width: stage.w, height: bandOf(stage, open) - TOP }} data-open={open || undefined}>
        <div className="o-side">
          <OneLine it={it} />
          <Lately it={it} />
        </div>
        <div className="o-cord" style={{ top: cord.y - TOP - cord.room / 2 }}>
          {lead ? <Telling key={lead.id} it={it} lead={lead.id === TRYOUT ? { ...lead, touches: [] } : leads.find((l) => l.id === lead.id) ?? lead} as={it.tryout ?? (front && wish)} k={stage.k} width={stage.w} height={cord.room} plain={open} /> : <Sample today={today} k={stage.k} width={stage.w} height={cord.room} />}
        </div>
        {!open && !it.text && <Answers it={it} offer={offer} onOver={setOver} />}
      </div>
      {it.box && <div className="o-box" style={{ height: stage.h }}><LeadBox key={`${it.box.what} ${it.box.id}`} stage={stage} it={it} box={it.box} onDay={links.day} /></div>}
    </>
  )
}

/** With nobody waiting: whom the cord shows, and the one who could be written to. */
export function calmOf(it: Outreach): { shown: Lead | null; offer: Lead | null } {
  const { front, groups } = it
  return front ? { shown: null, offer: null } : { shown: groups.next[0] ?? groups.rest.find((l) => l.touches.length) ?? null, offer: groups.rest.find((l) => l.stage === 'write') ?? null }
}

/** What you point at among the answers, so that its cord shows it before you say so. */
export type Wish = 'sent' | 'reply' | 'met' | 'later' | 'drop'
export function wishOf(it: Outreach, over: Wish | null): Lead | null {
  const { ahead: lead, say, today, text, opened } = it
  if (!lead || opened || text || (!over && !say.trim())) return null
  const day = say.trim() ? dayFor(say, lead, today, minutesNow()) : null
  const wish = over ?? (day ? 'later' : answersOf(lead, today).find((a) => a.main)?.way ?? 'sent')
  if (wish === 'later') return { ...lead, next: day?.next ?? laterOf(lead, today) }
  if (wish === 'drop') return { ...lead, next: null }
  const { is } = happen(lead, { way: wish, date: today, text: say, done: !!dueOf(lead, today) }, today)
  return followed(wish === 'reply' && say.trim() ? { ...is, next: stepFrom(say, today, minutesNow()) ?? is.next } : is, { way: wish, date: today }, today)
}

/** The step in words, and what is known about them. */
export function Step({ it, lead }: { it: Outreach; lead: Lead }) {
  const { what, more } = stepWords(lead, it.today)
  const known = [lead.role, lead.pay, lead.person && `with ${lead.person}`].filter(Boolean).join(', ')
  const fresh = lead.id === TRYOUT || !!it.text
  return (
    <>
      <p className="o-step"><b>{what}</b>{more && <span>{more}</span>}</p>
      <p className="o-known">
        <span title={known}>{known}</span>
        {lead.link && <a className="quiet" href={lead.link} target="_blank" rel="noreferrer">{siteOf(lead.link)}</a>}
        {!fresh && <button type="button" className="quiet" aria-expanded={!!it.opened} {...still} onClick={() => it.open(it.opened ? null : lead.id)}>{it.opened ? 'Back to everyone' : 'All of it'}<kbd className="keycap">{it.opened ? 'Esc' : 'Enter'}</kbd></button>}
      </p>
    </>
  )
}

/** Who, and what happened. What will be saved is said before it is. */
export function OneLine({ it }: { it: Outreach }) {
  const { reading } = it
  return (
    <Line
      value={it.text} onChange={it.write} onEnter={it.enter} label="Who, and what happened" hint={it.leads.length ? 'wrote to…, or a new name' : 'Kite Labs growth intern'} button={isRead(reading) && reading.open ? 'Show' : 'Log'}
      reads={isRead(reading) ? <p className="lead-reads"><b>{reading.who}:</b> {reading.says}</p> : reading && !it.tried ? <p className="lead-reads" data-unsure>{reading.why}</p> : undefined}
      puzzled={it.tried && reading && !isRead(reading) ? reading.why : it.tried && !reading ? 'Write a name, or what happened with someone.' : null}
    />
  )
}

/** The last four weeks in a sentence, and under it what was just done, with its day to pull and the way back. */
function Lately({ it }: { it: Outreach }) {
  const { store, said, undoable, undo, leads, today } = it
  const did = useKeyDid()
  // Under what you type there is only what a key did before it.
  if (it.reading && it.text) return did && <p className="o-said" role="status"><span>{did.words}</span><button type="button" className="quiet" {...still} onClick={did.undo}>Undo</button></p>
  const text = store.waiting ? `Not saved yet. ${notYet.off}` : store.refused ?? said
  return (
    <>
      {leads.length > 0 && <p className="o-facts">{factLine(leads, today)}</p>}
      <p className="o-said" role="status">{text && <><Done it={it} text={text} />{!store.waiting && !store.refused && undoable > 0 && <button type="button" className="quiet" onClick={undo}>Undo</button>}</>}</p>
    </>
  )
}
/** What was done. If a day came out of it, that day can be pulled on right there. */
export function Done({ it, text }: { it: Outreach; text: string }) {
  const { just, today } = it
  const lead = just?.date ? it.leads.find((l) => l.id === just.id) : null
  const day = lead?.next && dayWords(lead.next.date, today).replace(/^on /, '')
  if (!day || !text.endsWith(`${day}.`)) return <span key={text}>{text}</span>
  return <span key={text}>{text.slice(0, -day.length - 1)}<Day key={lead.next!.date} it={it} lead={lead} /></span>
}
/** How far the hand goes for a day. */
const DAY = 16
function Day({ it, lead }: { it: Outreach; lead: Lead }) {
  const { today } = it
  const next = lead.next!
  const [at, setAt] = useState<string | null>(null)
  const to = (date: string) => it.plan(lead.id, { ...next, date })
  const by = (dx: number) => { const d = addDays(next.date, Math.round(dx / DAY)); return d < today ? today : d }
  return (
    <button
      type="button" className="o-day" role="slider" data-arrows data-held={!!at || undefined} aria-label={`${next.what}, ${lead.name}. Pull it, or left and right`} aria-valuenow={daysBetween(today, next.date)} aria-valuetext={dayName(next.date, today)} title="Pull it to another day"
      onPointerDown={(e) => hold(e, 1, { cursor: 'ew', move: ({ dx }) => setAt(by(dx)), end: ({ dx }) => { setAt(null); to(by(dx)) }, cancel: () => setAt(null) })}
      onClick={() => it.pick(lead.id)}
      onKeyDown={(e) => {
        const n = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
        if (!n) return
        e.preventDefault()
        const date = addDays(next.date, n)
        if (date >= today) to(date)
        setTimeout(() => document.querySelector<HTMLElement>('.o-day')?.focus())
      }}
    >{dayWords(at ?? next.date, today).replace(/^on /, '')}</button>
  )
}

const Key = ({ children }: { children: string }) => <kbd aria-hidden="true">{children}</kbd>
/** What you can say about the step. A second click of a double one is never meant for the next one. */
export function Answers({ it, offer, onOver, large }: { it: Outreach; offer: Lead | null; onOver: (w: Wish | null) => void; large?: boolean }) {
  const { ahead: lead, today, say } = it
  // Someone else is there, or a line is being typed: what you pointed at is over.
  useEffect(() => () => onOver(null), [lead?.id, onOver])
  const once = (does: () => void) => (e: React.MouseEvent) => { if (e.detail < 2) { onOver(null); does() } }
  const over = (w: Wish) => ({ onPointerEnter: (e: React.PointerEvent) => e.pointerType !== 'touch' && onOver(w), onPointerLeave: () => onOver(null) })
  const day = lead && say.trim() ? dayFor(say, lead, today, minutesNow())?.next ?? null : null
  if (!lead) {
    return offer && !it.front ? (
      <div className="o-answers" role="group" aria-label={offer.name}>
        <span className="o-offer"><b>{offer.name}</b> {offer.touches.length ? 'waits for a letter' : 'hasn’t been written to yet'}</span>
        <button type="button" className="act" {...still} onClick={once(() => it.log(offer.id, 'sent'))}>I wrote</button>
        <button type="button" className="act" {...still} onClick={once(() => it.pick(offer.id))}>Show them</button>
      </div>
    ) : null
  }
  if (!isOpen(lead)) {
    const back = lead.touches.some((t) => t.way === 'reply' || t.way === 'met') ? 'talking' : lead.touches.some((t) => t.way === 'sent') ? 'written' : 'write'
    return <div className="o-answers"><button type="button" className="act" {...still} onClick={once(() => { it.set(lead.id, { stage: back }, `${lead.name} is open again.`); it.setView('open'); it.pick(lead.id) })}>Open again</button></div>
  }
  const next = day ?? laterOf(lead, today)
  /** The keys only answer once you have taken hold of the one in front. */
  const cap = (key: string) => it.keyed && <Key>{key}</Key>
  const enter = () => {
    if (day) return it.later(lead)
    const all = answersOf(lead, today)
    if (say.trim()) it.answer(lead, (all.find((a) => a.main) ?? all[0]).way)
  }
  return (
    <div className="o-answers" role="group" aria-label={`What happened with ${lead.name}`} onFocusCapture={(e) => { if (byTab() && !e.target.matches('input')) it.setKeyed(true) }}>
      {answersOf(lead, today).map((a) => <button key={a.way} type="button" className={a.main && !day ? 'solid' : 'act'} {...still} {...over(a.way)} onClick={once(() => it.answer(lead, a.way))}>{cap(a.key)}{a.name}</button>)}
      {next && <button type="button" className={day ? 'solid' : 'act'} data-on={lead.next && lead.next.date <= today ? '' : undefined} {...still} {...over('later')} onClick={once(() => it.later(lead))}>{cap('L')}{dueOf(lead, today) ? 'Later' : 'Follow up'}, {dayWords(next.date, today).replace(/^on (\w{3}), .*$/, '$1').replace(/^on /, '')}</button>}
      {lead.next && lead.next.date <= today && <button type="button" className="act" data-on="" {...still} {...over('drop')} onClick={once(() => it.drop(lead))}>{cap('N')}No longer needed</button>}
      {!it.keyed && !large && <span className="o-keys" aria-hidden="true"><Key>↓</Key>then by key</span>}
      <input
        data-say className="o-say" value={say} maxLength={2000} autoComplete="off" spellCheck={false} aria-label={`What was said with ${lead.name}, if you like. Or a day, to put it off`} placeholder={large ? 'What was said, or a day' : 'What did you write? Or a day, like friday'}
        onChange={(e) => it.setSay(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { enter(); e.currentTarget.blur() } } }}
      />
    </div>
  )
}

/** Nobody: a cord that only shows what hangs on one. */
const sampleOf = (today: string): Lead => ({
  id: 'sample', name: '', kind: 'other', stage: 'talking', next: { date: addDays(today, 5), what: 'What comes next' }, created: `${addDays(today, -22)}T12:00:00`, changed: '',
  touches: ([[22, 'sent', 'what you sent'], [12, 'reply', 'what came back'], [10, 'sent', undefined], [6, 'met', undefined]] as const).map(([ago, way, text]) => ({ date: addDays(today, -ago), way, ...(text ? { text } : {}) })),
})
const NOTHING = () => {}
/** Before there is anyone: the cord names its parts and is nobody's. */
export function Sample({ today, k, width, height, past }: { today: string; k: number; width: number; height: number; past?: number }) {
  const lead = useMemo(() => sampleOf(today), [today])
  const it = { today, near: null, setNear: NOTHING, burst: null } as unknown as Outreach
  return <div className="o-sample" inert><Telling it={it} lead={lead} as={null} k={k} width={width} height={height} past={past} /></div>
}
