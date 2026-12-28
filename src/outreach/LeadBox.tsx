import { useEffect, useRef, useState } from 'react'
import { Choice, Fact as Word } from '../calendar/Answers'
import { Bubble } from '../calendar/Bubble'
import { MonthGrid } from '../calendar/MonthGrid'
import { addDays } from '../data/dates'
import type { Lead } from '../data/format'
import { Cross } from '../desk/kit'
import type { Stage } from '../layout'
import { byTab } from '../health/useDays'
import { dayName, dayWords, dueOf, FOLLOW, plannedText, readLink, todoOf, wayOf, WRITE, type Way } from './leads'
import { After } from './OutreachPanel'
import { kinds, stageOf, stages } from './stages'
import type { Box, Outreach } from './useOutreach'

/** The one small box beside what you clicked: the next step, what came of it, or one thing about somebody. */
export function LeadBox({ stage, it, box, onDay }: { stage: Stage; it: Outreach; box: Box; onDay: (date: string) => void }) {
  const lead = it.leads.find((l) => l.id === box.id)
  const root = useRef<HTMLDivElement>(null)
  const { setBox } = it
  const subject = JSON.stringify(box)
  const id = CSS.escape(box.id)
  const selector = box.what === 'fact' ? `.story-known [data-fact="${box.fact}"]` : box.what === 'day' ? `[data-told="${box.i}"] .told-day` : it.opened === box.id && box.what === 'next' ? '.story-known [data-fact="next"]' : `[data-row="${id}"] .knob`
  // With the keyboard you go on inside it, and come back to where you were.
  const [from] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => {
    const box = root.current
    if (byTab() || from?.matches('.knob, .box *')) (root.current?.querySelector<HTMLElement>('[data-first]') ?? root.current?.querySelector<HTMLElement>('button, input'))?.focus({ preventScroll: true })
    return () => {
      if (document.activeElement !== document.body && !box?.contains(document.activeElement)) return
      const back = from?.isConnected && from !== document.body ? from : document.querySelector<HTMLElement>(selector)
      back?.focus({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject])
  const close = () => setBox(null)
  if (!lead) return null
  return (
    <Bubble
      stage={stage} subject={subject} selector={selector} otherwise={`[data-row="${id}"] .cord-end`} label={lead.name}
      // The word that opened it closes it too, by its own click.
      onAway={(at) => { if (!at.closest?.('[data-fact], .knob')) close() }}
    >
      <div ref={root} className="box lead-box" data-what={box.what} data-arrows>
        {box.what === 'next' ? <Next it={it} lead={lead} onDay={onDay} close={close} />
          : box.what === 'happened' ? <Happened it={it} lead={lead} close={close} />
            : box.what === 'after' ? <><Head name={`You wrote to ${lead.name}`} close={close} /><After it={it} lead={lead} onDone={close} /></>
              : box.what === 'plan' ? (
                <>
                  <Head name={`${box.next.what}, ${dayName(box.next.date, it.today)}?`} close={close} />
                  <p>{lead.name} named a day. {lead.next ? `Now it is “${lead.next.what}”, ${lead.next.date <= it.today ? plannedText(lead.next.date, it.today) : dayWords(lead.next.date, it.today)}.` : 'Nothing is planned yet.'}</p>
                  <div className="acts">
                    <button type="button" className="solid" data-first onClick={() => { it.plan(lead.id, box.next); close() }}>Plan it</button>
                    <button type="button" className="act" onClick={close}>No</button>
                  </div>
                </>
              ) : box.what === 'day' ? <MonthGrid value={lead.touches[box.i]?.date ?? it.today} today={it.today} max={it.today} focus={byTab()} onPick={(date) => { it.amend(lead.id, box.i, { date }); close() }} />
                : <About it={it} lead={lead} fact={box.fact} close={close} />}
      </div>
    </Bubble>
  )
}
const Head = ({ name, close }: { name: string; close: () => void }) => (
  <div className="box-name"><h2 title={name}>{name}</h2><button type="button" className="bubble-close" aria-label="Close" onClick={close}><Cross /></button></div>
)

/** What is planned, and when. Changes count at once; a new one waits for "Plan it". */
function Next({ it, lead, onDay, close }: { it: Outreach; lead: Lead; onDay: (date: string) => void; close: () => void }) {
  const { today } = it
  const planned = lead.next ?? (dueOf(lead, today) ? { what: WRITE, date: today } : null)
  const fresh = !planned
  const [what, setWhat] = useState(planned?.what ?? FOLLOW)
  const [date, setDate] = useState(planned?.date ?? addDays(today, 4))
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => {
    if (lead.next) {
      setWhat(lead.next.what)
      setDate(lead.next.date)
    }
  }, [lead.next])
  const words = what.trim().slice(0, 200) || planned?.what || FOLLOW
  const todo = lead.next && todoOf(it.store.todos, lead)
  const there = !!todo && todo.date === lead.next!.date
  const settle = () => { if (lead.next) it.plan(lead.id, { date: lead.next.date, what: words }) }
  const plan = () => {
    it.plan(lead.id, { date, what: words })
    close()
  }
  return (
    <>
      <div className="box-name">
        <input
          data-first aria-label="What to do" value={what} maxLength={200} placeholder="What to do" autoComplete="off" spellCheck={false} onChange={(e) => setWhat(e.target.value)} onBlur={settle}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            e.stopPropagation()
            if (fresh) plan()
            else e.currentTarget.blur()
          }}
        />
        <button type="button" className="bubble-close" aria-label="Close" onClick={close}><Cross /></button>
      </div>
      <p>With {lead.person ? `${lead.person}, ` : ''}{lead.name}.{wayOf(what) === 'met' && !/\d/.test(what) ? ' “Call at 4 PM” keeps the hour too.' : ''}</p>
      <div className="facts"><Word id="day" open={open} setOpen={setOpen} label={`Day: ${dayName(date, today)}`}>{dayName(date, today)}</Word></div>
      {open === 'day' && <MonthGrid value={date} today={today} min={today} focus={byTab()} onPick={(to) => { setDate(to); setOpen(null); if (!fresh) it.plan(lead.id, { date: to, what: words }) }} />}
      <div className="acts">
        {fresh ? <button type="button" className="solid" onClick={plan}>Plan it</button> : (
          <>
            <button type="button" className="solid" onClick={() => it.setBox({ what: 'happened', id: lead.id })}>Done</button>
            {lead.next && (there ? <button type="button" className="act" onClick={() => onDay(todo!.date)}>See it in the Calendar</button> : <button type="button" className="act" onClick={() => it.toCalendar(lead.id)}>{todo ? 'Move it in the Calendar' : 'Put it in the Calendar'}</button>)}
            {lead.next && <button type="button" className="act" onClick={() => it.skip(lead.id)}>Take it off</button>}
          </>
        )}
      </div>
    </>
  )
}

const did: { way: Way; name: string }[] = [{ way: 'sent', name: 'Sent' }, { way: 'reply', name: 'They answered' }, { way: 'met', name: 'We talked' }]
/** The step went over today: what was it? What it was planned as stands out. */
function Happened({ it, lead, close }: { it: Outreach; lead: Lead; close: () => void }) {
  const what = lead.next?.what ?? WRITE
  const likely = wayOf(what)
  return (
    <>
      <Head name={what === WRITE ? `Write to ${lead.name}` : what} close={close} />
      <p>{what === WRITE ? 'What happened?' : `With ${lead.name}. What happened?`}</p>
      <div className="acts">
        {did.map((d) => <button key={d.way} type="button" className={d.way === likely ? 'solid' : 'act'} data-first={d.way === likely || undefined} onClick={() => it.log(lead.id, d.way, { done: true, date: it.today, at: 'box' })}>{d.name}</button>)}
        {lead.next && <button type="button" className="act" onClick={() => it.skip(lead.id)}>Not needed</button>}
      </div>
    </>
  )
}

const labels = { role: ['What it is about', 'Growth intern'], person: ['Who you write to', 'Mira'], pay: ['What it pays, in your words', '15k a month'], link: ['Its web address', 'https://…'] } as const
/** One thing about somebody, with the other answers or a field. */
function About({ it, lead, fact, close }: { it: Outreach; lead: Lead; fact: Extract<Box, { what: 'fact' }>['fact']; close: () => void }) {
  const [typed, setTyped] = useState(fact === 'stage' || fact === 'kind' ? '' : lead[fact] ?? '')
  const [puzzled, setPuzzled] = useState(false)
  const el = useRef<HTMLInputElement>(null)
  useEffect(() => { el.current?.focus({ preventScroll: true }); el.current?.select() }, [])
  if (fact === 'stage') {
    const pick = (id: string) => () => {
      if (id !== lead.stage) it.set(lead.id, { stage: id }, stageOf(id).closed ? `${lead.name} is put away: ${stageOf(id).name.toLowerCase()}.` : `${lead.name}: ${stageOf(id).name.toLowerCase()}.`)
      close()
    }
    const [open, shut] = [stages.filter((s) => !('closed' in s)), stages.filter((s) => 'closed' in s)]
    return (
      <>
        <div className="choices">{open.map((s) => <Choice key={s.id} on={lead.stage === s.id} onClick={pick(s.id)}>{s.name}</Choice>)}</div>
        <div className="choices"><span className="lead-shut">Closed:</span>{shut.map((s) => <Choice key={s.id} on={lead.stage === s.id} onClick={pick(s.id)}>{s.name}</Choice>)}</div>
      </>
    )
  }
  if (fact === 'kind') return <div className="choices">{kinds.map((k) => <Choice key={k.id} on={lead.kind === k.id} onClick={() => { if (k.id !== lead.kind) it.set(lead.id, { kind: k.id }, `${lead.name}: ${k.name.toLowerCase()}.`); close() }}>{k.name}</Choice>)}</div>
  const [label, hint] = labels[fact]
  const save = () => {
    const value = typed.trim()
    if (value === (lead[fact] ?? '')) return close()
    const read = fact === 'link' && value ? readLink(value) : value
    if (read === null) return setPuzzled(true)
    it.set(lead.id, { [fact]: read }, value ? `Changed with ${lead.name}.` : `Taken away from ${lead.name}.`)
    close()
  }
  return (
    <>
      <form className="lead-field" onSubmit={(e) => { e.preventDefault(); save() }}>
        <input ref={el} className="room-field" aria-label={label} placeholder={hint} value={typed} maxLength={fact === 'link' ? 2000 : fact === 'role' ? 200 : 120} autoComplete="off" spellCheck={false} onChange={(e) => { setTyped(e.target.value); setPuzzled(false) }} />
        <button type="submit" className="act">Keep</button>
        {lead[fact] && <button type="button" className="act" onClick={() => { it.set(lead.id, { [fact]: '' }, `Taken away from ${lead.name}.`); close() }}>Take away</button>}
      </form>
      <p>{puzzled ? 'That isn’t a web address. It begins with http or https.' : label}{puzzled ? '' : '.'}</p>
    </>
  )
}
