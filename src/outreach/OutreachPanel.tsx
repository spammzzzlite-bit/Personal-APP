import { useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { MonthGrid } from '../calendar/MonthGrid'
import { Choice, still } from '../calendar/Answers'
import { addDays, dayText } from '../data/dates'
import type { Lead } from '../data/format'
import { Line } from '../desk/kit'
import type { PanelProps } from '../desk/module'
import { Drop } from '../health/Drop'
import { deskPlaces } from '../health/places'
import { Said, Unreadable } from '../health/Said'
import { useSomewhere } from '../health/useDays'
import { countText, dayName, factLine, FOLLOW, headline, onDay, saidWay, wayOf, WRITE, type Way } from './leads'
import { isRead } from './read'
import type { Outreach } from './useOutreach'

/** What one of them in the list takes. */
const ROW = 56

/** The left of Outreach: who waits for you, a line to write in, and what there is to do today. Or what happened on the day you point at. */
export function OutreachPanel({ stage, title, onBackups, it }: PanelProps & { it: Outreach }) {
  useSomewhere('.outreach-column h1')
  if (it.store.problem) return <Unreadable store={it.store} title={title} onBackups={onBackups} />
  const height = deskPlaces(stage).free.bottom - 82
  const steady = !it.hovered || it.hovered === (it.pinned ?? it.today)
  return (
    <div className="desk-column outreach-column" style={{ height }}>
      <div className="desk-head"><About it={it} title={title} steady={steady} /></div>
      <OneLine it={it} />
      {it.day !== it.today ? <ThatDay it={it} /> : <Today it={it} room={Math.floor((height - 168 - 56 - (it.text ? 60 : 0) - 34) / ROW)} />}
    </div>
  )
}

/** Who, and what happened. What will be saved is said before it is. */
export function OneLine({ it }: { it: Outreach }) {
  const { reading } = it
  return (
    <Line
      value={it.text} onChange={it.write} onEnter={it.enter} label="Who, and what happened" hint={it.leads.length ? 'wrote to…, or a new name' : 'Kite Labs growth intern'} button={isRead(reading) && reading.open ? 'Open' : 'Log'}
      reads={isRead(reading) ? <p className="lead-reads"><b>{reading.who}:</b> {reading.says}</p> : reading && !it.tried ? <p className="lead-reads" data-unsure>{reading.why}</p> : undefined}
      puzzled={it.tried && reading && !isRead(reading) ? reading.why : it.tried && !reading ? 'Write a name, or what happened with someone.' : null}
    />
  )
}

function About({ it, title, steady }: { it: Outreach; title: Ref<HTMLHeadingElement>; steady: boolean }) {
  const { leads, today, day, pinned, done } = it
  const count = done.get(day)
  const offered = it.offer ? leads.find((l) => l.id === it.offer) : null
  return (
    <>
      <h1 ref={title} tabIndex={-1}>{day !== today ? dayText(day, today) : leads.length ? headline(leads, today) : 'Who do you want to write to?'}</h1>
      <p>
        {day !== today
          ? count ? `${countText(count)}.` : pinned === day ? 'Nothing written down. What you write now goes on this day.' : 'Nothing written down.'
          : leads.length ? factLine(leads, today) : 'Write a name, and what it is about.'}
      </p>
      {steady && <Said store={it.store} said={it.said} undoable={it.undoable} undo={it.undo} />}
      {steady && offered && <After it={it} lead={offered} />}
    </>
  )
}
/** After a letter: write again when? Nothing is planned unless you click. */
export function After({ it, lead, onDone }: { it: Outreach; lead: Lead; onDone?: () => void }) {
  const at = (days: number) => () => {
    it.plan(lead.id, { date: addDays(it.today, days), what: FOLLOW })
    onDone?.()
  }
  return (
    <div className="lead-after" role="group" aria-label={`If ${lead.name} doesn’t answer, follow up`}>
      <span>Follow up?</span>
      <button type="button" className="choice" data-first {...still} onClick={at(4)}>In 4 days</button>
      <button type="button" className="choice" {...still} onClick={at(7)}>In a week</button>
      <button type="button" className="choice" {...still} onClick={() => { it.setOffer(null); onDone?.() }}>None</button>
    </div>
  )
}

/** What waits for you. While you are in the list everything keeps its place, so that a second click never hits the next one. */
export function useKept(it: Outreach) {
  const [kept, setKept] = useState<Outreach['due'] | null>(null)
  const list = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!kept) return
    const away = (e: Event) => { if (!list.current?.contains(e.target as Node)) setKept(null) }
    window.addEventListener('pointermove', away)
    window.addEventListener('focusin', away)
    return () => {
      window.removeEventListener('pointermove', away)
      window.removeEventListener('focusin', away)
    }
  }, [kept])
  return { due: kept ?? it.due, list, keep: () => setKept((was) => was ?? it.due) }
}

/** What waits for you, each with the button that says it is done. Under it what comes next, if there is room. */
function Today({ it, room }: { it: Outreach; room: number }) {
  const { leads, today } = it
  const { due, list, keep } = useKept(it)
  const shown = due.length > room ? due.slice(0, Math.max(1, room - 1)) : due
  const left = room - shown.length - (due.length ? 0.6 : 0)
  const coming = useMemo(() => leads.filter((l) => l.next && l.next.date > today).sort((a, b) => a.next!.date.localeCompare(b.next!.date) || a.name.localeCompare(b.name)), [leads, today])
  if (!leads.length) return null
  return (
    <>
      {due.length > 0 && (
        <section ref={list} className="lead-list" aria-label="Today" onClickCapture={keep}>
          <h2>Today</h2>
          <ul>{shown.map((d) => <Due key={d.lead.id} it={it} lead={leads.find((l) => l.id === d.lead.id) ?? d.lead} what={d.what} when={d.when} done={!it.due.some((x) => x.lead.id === d.lead.id)} />)}</ul>
          {shown.length < due.length && <p className="lead-rest">And {due.length - shown.length} more, on top of the threads.</p>}
        </section>
      )}
      {left >= 1.5 && coming.length > 0 && (
        <section className="lead-list" aria-label="Next">
          <h2>Next</h2>
          <ul>
            {coming.slice(0, Math.min(4, Math.floor((left * ROW - 30) / 34))).map((l) => (
              <li key={l.id} className="lead-next" data-near={it.near?.id === l.id || undefined}>
                <button type="button" onPointerEnter={() => it.setNear(l.id)} onPointerLeave={() => it.setNear(null)} onClick={() => it.open(l.id)}><b>{l.next!.what}</b><span>{l.name}</span><i>{dayName(l.next!.date, today)}</i></button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

export const answers: { way: Way; name: string }[] = [{ way: 'sent', name: 'I wrote' }, { way: 'reply', name: 'They answered' }, { way: 'met', name: 'We talked' }]
function Due({ it, lead, what, when, done }: { it: Outreach; lead: Lead; what: string; when: string; done: boolean }) {
  const [open, setOpen] = useState<'other' | 'day' | null>(null)
  const way = wayOf(what)
  const close = () => setOpen(null)
  return (
    <li className="lead-due" data-near={it.near?.id === lead.id || undefined} data-open={!!open || undefined} onPointerEnter={() => it.setNear(lead.id)} onPointerLeave={() => it.setNear(null)}>
      <button type="button" className="lead-what" onClick={() => it.open(lead.id)} aria-label={`${what === WRITE ? 'Write to' : `${what},`} ${lead.name}. Open it`}><b>{lead.name}</b><span>{[what === WRITE && !lead.next ? 'To write' : what, when].filter(Boolean).join(', ')}</span></button>
      {done ? <span className="lead-was">{lead.next ? dayName(lead.next.date, it.today) : 'Done'}</span> : <span className="answer lead-acts">
        <button type="button" className="act" onClick={() => it.log(lead.id, way, { done: true, at: 'words' })}>{way === 'met' ? 'We talked' : 'I wrote'}</button>
        <button type="button" className="act fact lead-other" aria-label={`Something else with ${lead.name}`} aria-expanded={!!open} {...still} onClick={() => setOpen(open ? null : 'other')}><svg width={10} height={7} viewBox="0 0 10 7" aria-hidden="true"><path d="M1 1.2L5 5.4L9 1.2" /></svg></button>
        {open && (
          <Drop label="What happened" onClose={close}>
            {open === 'day' ? <MonthGrid value={lead.next && lead.next.date > it.today ? lead.next.date : null} today={it.today} min={it.today} focus onPick={(date) => { close(); it.plan(lead.id, { date, what }) }} /> : (
              <div className="choices">
                {answers.filter((a) => a.way !== way).map((a) => <Choice key={a.way} on={false} onClick={() => { close(); it.log(lead.id, a.way, { done: true, at: 'words' }) }}>{a.name}</Choice>)}
                {lead.next && <Choice on={false} onClick={() => { close(); it.skip(lead.id) }}>Not needed</Choice>}
                <Choice on={false} onClick={() => setOpen('day')}>Another day</Choice>
              </div>
            )}
          </Drop>
        )}
      </span>}
    </li>
  )
}

/** Another day: what went back and forth on it. */
export function ThatDay({ it }: { it: Outreach }) {
  const list = useMemo(() => onDay(it.leads, it.day), [it.leads, it.day])
  return (
    <ul className="lead-list lead-day" data-scroll>
      {list.map(({ lead, touch }) => (
        <li key={`${lead.id} ${touch.i}`}><button type="button" onClick={() => it.open(lead.id)}><b>{lead.name}</b><i>{saidWay[touch.way]}</i>{touch.text && <span>{touch.text}</span>}</button></li>
      ))}
    </ul>
  )
}
