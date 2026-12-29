import { useEffect, useMemo, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { Choice, still } from '../calendar/Answers'
import { MonthGrid } from '../calendar/MonthGrid'
import { addDays, dayText, daysBetween, fromKey } from '../data/dates'
import type { Lead } from '../data/format'
import { Cross, Empty } from '../desk/kit'
import type { Links } from '../desk/module'
import { Cord } from '../outreach/Cord'
import { LeadBox } from '../outreach/LeadBox'
import { countText, dayName, dueOf, factLine, foundIn, headline, inOrder, isOpen, lastTouch, saidWay, wayOf, whenText, WRITE } from '../outreach/leads'
import { After, answers, OneLine, ThatDay, useKept } from '../outreach/OutreachPanel'
import { knobOf, sampleOf, TRIES, trialOf, useBars } from '../outreach/OutreachWorld'
import { stageOf } from '../outreach/stages'
import { Story } from '../outreach/Story'
import { ALL, axisFor, xOf, type Axis } from '../outreach/strands'
import { TRYOUT, type Outreach } from '../outreach/useOutreach'
import { clamp } from '../motion'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { Glass } from './signs'
import { endsText, within } from './shut'
import { Sheet } from './Sheet'
import { Strip } from './Strip'
import { pageWidth } from './touch'
import './outreach-small.css'

/** How high the band of a thread is, on the page and where it is open. */
const [BAND, TALL] = [48, 62]
const EDGE = 16
/** With more than this waiting, the rest is a tap away, so that the threads aren't pushed off the page. */
const MANY = 5

/**
 * Outreach in a narrow window: who waits for a line from you, then everyone as a thread as wide as the page. Its words
 * stand over it, so that all of the width is days. A tap opens one of them from below.
 */
export function SmallOutreach({ world: { outreach: it, links } }: { world: World }) {
  const { leads, today, day, pinned, view, opened, box } = it
  const width = pageWidth() - 2 * EDGE
  const axis = useMemo(() => axisFor(width, today, it.back), [width, today, it.back])
  const bars = useBars(plainStage(), it)
  const waits = useKept(it)
  const lead = leads.find((l) => l.id === opened)
  if (!leads.length) return <Beginning it={it} width={width} />
  const past = day !== today
  const shut = view === 'closed'
  const offered = it.offer && !it.text && (past || shut || !waits.due.some((d) => d.lead.id === it.offer)) ? leads.find((l) => l.id === it.offer) : null
  const n = leads.filter((l) => !isOpen(l)).length
  const count = it.done.get(day)
  return (
    <div className="s-page headline desk-words s-outreach">
      <Crest><h1 tabIndex={-1}>{past ? dayText(day, today) : shut ? `${n || 'No one'} closed` : headline(leads, today)}</h1>
        <p>{past ? count ? `${countText(count)}.` : pinned ? 'Nothing written down. What you write now goes on this day.' : 'Nothing written down.' : shut ? n ? `${endsText(leads)}.` : 'Whoever says yes or no is put away here.' : factLine(leads, today)}</p>
        <Write it={it} axis={axis} /></Crest>
      {offered && <After it={it} lead={offered} />}
      {past ? <ThatDay it={it} /> : !shut && <Due it={it} waits={waits} />}
      <Threads it={it} axis={axis} />
      <Dock><div className="of-outreach"><Strip bars={{ ...bars, onRun: it.choose }} /></div></Dock>
      {lead ? <Open key={lead.id} it={it} lead={lead} links={links} />
        : box && <Sheet key={`${box.what} ${box.id}`} label={leads.find((l) => l.id === box.id)?.name ?? ''} quiet onClose={() => it.setBox(null)}><div className="of-outreach s-lead"><LeadBox stage={plainStage()} it={it} box={box} onDay={links.day} /></div></Sheet>}
    </div>
  )
}

/** The one line. Whoever it is about shows under it, as the thread would be. */
function Write({ it, axis }: { it: Outreach; axis: Axis }) {
  const { leads, tryout } = it
  return (
    <>
      <OneLine it={it} />
      {tryout && <div className="s-tryout" inert><Thread it={it} saved={leads.find((l) => l.id === tryout.id) ?? tryout} tryout={tryout} axis={axis} /></div>}
    </>
  )
}

/** What waits for you: what you did is one tap, for the first of them whatever it was. */
function Due({ it, waits: { due, list, keep } }: { it: Outreach; waits: ReturnType<typeof useKept> }) {
  const [open, setOpen] = useState<string | null | undefined>()
  const [all, setAll] = useState(false)
  const shown = all || due.length <= MANY + 1 ? due : due.slice(0, MANY)
  if (!due.length) return null
  const at = open === undefined || !due.some((d) => d.lead.id === open) && open ? due[0].lead.id : open
  return (
    <section ref={list} className="s-dues" aria-label="Today" onClickCapture={keep}>
      <ul>
        {shown.map((d) => {
          const lead = it.leads.find((l) => l.id === d.lead.id) ?? d.lead
          return <OneDue key={lead.id} it={it} lead={lead} what={d.what} when={d.when} done={!it.due.some((x) => x.lead.id === lead.id)} open={at === lead.id} onOpen={(on) => setOpen(on ? lead.id : null)} />
        })}
      </ul>
      {shown.length < due.length && <button type="button" className="quiet s-due-rest" onClick={() => setAll(true)}>And {due.length - shown.length} more</button>}
    </section>
  )
}
function OneDue({ it, lead, what, when, done, open, onOpen }: { it: Outreach; lead: Lead; what: string; when: string; done: boolean; open: boolean; onOpen: (on: boolean) => void }) {
  const [month, setMonth] = useState(false)
  const way = wayOf(what)
  const words = [what === WRITE && !lead.next ? 'To write' : what, when].filter(Boolean).join(', ')
  return (
    <li data-open={(open && !done) || undefined} data-done={done || undefined}>
      <button type="button" className="s-due-who" aria-label={`${what === WRITE ? 'Write to' : `${what},`} ${lead.name}. Open it`} onClick={() => it.open(lead.id)}><b>{lead.name}</b><span>{done ? lead.next ? `${lead.next.what}, ${dayName(lead.next.date, it.today)}` : 'Done' : words}</span></button>
      {!done && <button type="button" className="act s-due-did" {...still} onClick={() => it.log(lead.id, way, { done: true, at: 'words' })}>{way === 'met' ? 'We talked' : 'I wrote'}</button>}
      {!done && <button type="button" className="s-due-more" aria-label={`Something else with ${lead.name}`} aria-expanded={open} {...still} onClick={() => onOpen(!open)}><svg width={12} height={8} viewBox="0 0 10 7" aria-hidden="true"><path d="M1 1.2L5 5.4L9 1.2" /></svg></button>}
      {done && it.offer === lead.id && <After it={it} lead={lead} />}
      {!done && open && (
        <div className="choices s-due-else">
          {answers.filter((a) => a.way !== way).map((a) => <Choice key={a.way} on={false} onClick={() => it.log(lead.id, a.way, { done: true, at: 'words' })}>{a.name}</Choice>)}
          <Choice on={false} onClick={() => setMonth(true)}>Another day</Choice>
          {lead.next && <Choice on={false} onClick={() => it.skip(lead.id)}>Not needed</Choice>}
        </div>
      )}
      {month && <Sheet label={`${what}, ${lead.name}: another day`} onClose={() => setMonth(false)}><div className="of-outreach"><MonthGrid value={lead.next && lead.next.date > it.today ? lead.next.date : null} today={it.today} min={it.today} focus onPick={(date) => { setMonth(false); it.plan(lead.id, { date, what }) }} /></div></Sheet>}
    </li>
  )
}

/** The words that leave only some of them, and a field to look for someone. */
function Sorts({ it }: { it: Outreach }) {
  const { sorts, kind, stage, find } = it
  const word = (x: { id: string; name: string; n: number }, chosen: string | null, set: (id: string | null) => void) => (
    <button key={x.id} type="button" aria-pressed={chosen === x.id} {...still} onClick={() => set(chosen === x.id ? null : x.id)}>{x.name}<i>{x.n}</i></button>
  )
  // One word alone leaves nothing out.
  const [kinds, stages] = [sorts.kinds.length > 1 || kind, sorts.stages.length > 1 || stage]
  return (
    <div className="s-sorts">
      <label className="s-find" data-on={!!find || undefined} data-alone={(!kinds && !stages) || undefined}>
        <Glass />
        <input data-find value={find} maxLength={80} placeholder="Name, or what was said" aria-label="Find by name, person, role or what was said" autoComplete="off" spellCheck={false} enterKeyHint="search" onChange={(e) => it.setFind(e.target.value)} />
        {find && <button type="button" aria-label="Show all again" {...still} onClick={() => it.setFind('')}><Cross /></button>}
      </label>
      {(kinds || stages) && (
        <div className="s-slide" data-own>
          {stages && <div role="group" aria-label="Only this far">{sorts.stages.map((x) => word(x, stage, it.setStage))}</div>}
          {kinds && <div role="group" aria-label="Only this kind">{sorts.kinds.map((x) => word(x, kind, it.setKind))}</div>}
        </div>
      )}
    </div>
  )
}

/** The weeks begin with a line. */
const linesOf = (axis: Axis) => Array.from({ length: ALL }, (_, i) => addDays(axis.from, i)).filter((d) => fromKey(d).getDay() === 1)
function Dates({ axis, day }: { axis: Axis; day: string }) {
  let month = ''
  const today = clamp(axis.now, 24, axis.width - 24)
  const seen = axis.now < axis.width
  return (
    <div className="s-dates" aria-hidden="true">
      {linesOf(axis).map((d) => {
        const x = xOf(axis, d)
        if ((seen && Math.abs(x - today) < 48) || x < 20 || x > axis.width - 14) return null
        const named = month === d.slice(0, 7)
        month = d.slice(0, 7)
        return <span key={d} style={{ left: x }}>{named ? fromKey(d).getDate() : fromKey(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
      })}
      {seen && <b data-past={day !== axis.today || undefined} style={{ left: today }}>Today</b>}
    </div>
  )
}

function Threads({ it, axis }: { it: Outreach; axis: Axis }) {
  const { list, inView, leads, day, view, find, kind, stage, tryout } = it
  const away = view === 'open' ? leads.filter((l) => !isOpen(l)).length : 0
  const all = find || kind || stage
  const shown = list.filter((l) => l.id !== TRYOUT)
  const step = (e: React.KeyboardEvent, i: number) => {
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') return [...e.currentTarget.closest('ol')!.querySelectorAll<HTMLElement>('.s-lead-name')][i + (e.key === 'ArrowDown' ? 1 : -1)]?.focus()
    // Along the thread, from one thing said to the next.
    const told = inOrder(shown[i].touches)
    if (!told.length) return
    const at = it.near?.id === shown[i].id && it.near.i !== null ? told.findIndex((t) => t.i === it.near!.i) : told.length
    it.setNear(shown[i].id, told[clamp(at + (e.key === 'ArrowRight' ? 1 : -1), 0, told.length - 1)].i)
  }
  return (
    <section className="s-threads" aria-label="Everyone you are in touch with">
      {(inView.length > 1 || all) && <Sorts it={it} />}
      {shown.length > 0 && <Dates axis={axis} day={day} />}
      <ol>
        {shown.map((l, i) => <li key={l.id}><Thread it={it} saved={l} tryout={tryout?.id === l.id ? tryout : null} axis={axis} onKey={(e) => step(e, i)} /></li>)}
      </ol>
      {!shown.length && <p className="s-none">{all ? 'No one fits that.' : view === 'closed' ? 'No one is closed.' : 'No one is open.'}</p>}
      {(shown.length < inView.length || all) && <p className="s-note s-rest">{shown.length > 0 && <span>{inView.length - shown.length} more don’t fit what you chose.</span>}<button type="button" className="quiet" onClick={() => { it.setFind(''); it.setKind(null); it.setStage(null) }}>Show all</button></p>}
      {away > 0 && !all && <button type="button" className="act" onClick={() => it.views?.go('closed')}>{away} closed</button>}
    </section>
  )
}

/**
 * One of them: the words over it, and the thread below through the last weeks and the two to come. Run along it and it says
 * what was said there. Its open knot is the next step: pull it to another day, or back over today when it is done.
 */
function Thread({ it, saved, tryout, axis, onKey, open }: { it: Outreach; saved: Lead; tryout: Lead | null; axis: Axis; onKey?: (e: React.KeyboardEvent) => void; open?: boolean }) {
  const { today, day, near, find, burst, setNear } = it
  const [hand, setHand] = useState<{ x: number; date: string; done: boolean } | null>(null)
  const lead = tryout ?? saved
  const trial = trialOf(saved, tryout)
  const step = dueOf(lead, today)
  const planned = lead.next ?? step
  const next = step ? today : lead.next?.date ?? null
  const when = whenText(planned?.date ?? null, today)
  const shut = !isOpen(lead)
  const last = lastTouch(lead)
  const found = useMemo(() => (find.trim() ? foundIn(lead, find) : null), [lead, find])
  const lit = near?.id === lead.id ? near : null
  const told = lit && lit.i !== null && !hand ? inOrder(lead.touches).find((t) => t.i === lit.i) : null
  const band = open ? TALL : BAND
  const later = planned?.date && xOf(axis, planned.date) > axis.width ? dayName(planned.date, today) : when
  const x = told ? xOf(axis, told.date) : 0
  const end = axis.now > 0 && axis.now < axis.width
  const weeks = useMemo(() => linesOf(axis).map((d) => xOf(axis, d) - axis.step / 2), [axis])
  return (
    <div className="s-lead-row" data-row={open ? undefined : lead.id} data-near={lit ? true : undefined} data-due={!!step || undefined} data-held={!!hand || undefined} data-shut={shut || undefined}>
      {!open && (
        <button type="button" className="s-lead-name" data-arrows aria-label={`${lead.name}, ${stageOf(lead.stage).name}${planned ? `. ${planned.what}${when ? `, ${when}` : ''}` : ''}. Open it`} onKeyDown={onKey} onBlur={() => setNear(null)} onClick={() => it.open(lead.id)}>
          <span><b>{lead.name}</b><small>{[stageOf(lead.stage).name, lead.role ?? lead.person].filter(Boolean).join(', ')}</small></span>
          {planned && <span data-new={trial?.next || undefined}><b>{planned.what}</b>{later && <small>{later}</small>}</span>}
          {shut && last && <span><small>{saidWay[last.way]}</small><small>{dayName(last.date, today)}</small></span>}
        </button>
      )}
      <div className="s-lead-band" data-own style={{ height: band }}>
        {weeks.map((x) => <i key={x} className="s-lead-week" style={{ left: x }} />)}
        {end && <i className="s-lead-now" style={{ left: axis.now }} />}
        {day !== today && <i className="s-lead-day" style={{ left: xOf(axis, day) - axis.step / 2, width: axis.step }} />}
        {hand && !hand.done && <i className="s-lead-held" style={{ left: xOf(axis, hand.date) }} />}
        {hand && !hand.done && axis.now > 130 && <span className="s-lead-over" style={{ right: axis.width - axis.now + 14 }}>Let go here: done</span>}
        <Cord
          lead={lead} axis={axis} k={1} height={band} due={!!step} next={next} lit={lit?.i ?? null} found={found} day={trial || day === today ? null : day} trial={trial} wave={burst?.id === lead.id ? burst.key : 0}
          onPoint={(i) => setNear(i === null ? null : lead.id, i)} onClick={open ? undefined : () => it.open(lead.id)}
          knob={trial ? undefined : knobOf(it, lead, (at) => setHand(at && { ...at, x: xOf(axis, at.date) }))}
        />
        {hand && !hand.done && <b className="s-hand" style={{ left: within(hand.x, 190, axis.width) }}>{dayName(hand.date, today)}{daysBetween(today, hand.date) > 1 && `, in ${daysBetween(today, hand.date)} days`}</b>}
        {hand?.done && <b className="s-hand" style={{ left: within(axis.now - 40, 190, axis.width) }}>Done. What happened?</b>}
      </div>
      {told && !open && <p className="s-told" style={{ left: within(x, 270, axis.width) }} aria-live="polite"><b>{saidWay[told.way]}</b><i>{dayName(told.date, today)}</i>{told.text && <span>{told.text}</span>}</p>}
    </div>
  )
}

/** One of them, open: its thread, what is known, and all that was said, the last first. The small box stands under what it is about. */
function Open({ it, lead, links }: { it: Outreach; lead: Lead; links: Links }) {
  const { box, setBox, today } = it
  const width = pageWidth() - 2 * EDGE
  const axis = useMemo(() => axisFor(width, today, 0), [width, today])
  const at = useRef<HTMLDivElement>(null)
  const mine = box?.id === lead.id ? box : null
  const subject = mine && JSON.stringify(mine)
  useEffect(() => {
    if (subject) at.current?.scrollIntoView({ block: 'nearest' })
  }, [subject])
  // One thing at a time: first the small box goes, then all of it.
  return (
    <Sheet label={lead.name} quiet onClose={() => (mine ? setBox(null) : it.open(null))}>
      <div className="of-outreach desk-words s-lead">
        <div className="s-lead-title">
          <input
            key={lead.name} aria-label="Name" defaultValue={lead.name} maxLength={120} spellCheck={false} autoComplete="off"
            onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== lead.name) it.set(lead.id, { name }, `${lead.name} is called ${name} now.`); else e.target.value = lead.name }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
          />
          <button type="button" className="bubble-close" aria-label={`Close ${lead.name}`} onClick={() => it.open(null)}><Cross /></button>
        </div>
        <Thread it={it} saved={lead} tryout={null} axis={axis} open />
        <Dates axis={axis} day={today} />
        <Story it={it} lead={lead} room={9999} onDay={links.day} box={mine && <div ref={at} className="s-lead-box"><LeadBox stage={plainStage()} it={it} box={mine} onDay={links.day} /></div>} />
      </div>
    </Sheet>
  )
}

/** Before there is anyone: a line to write, and what will become of it. */
function Beginning({ it, width }: { it: Outreach; width: number }) {
  const { today } = it
  const axis = useMemo(() => axisFor(width, today, 0), [width, today])
  const sample = useMemo(() => sampleOf(today), [today])
  const names: [number, boolean, string][] = [[-22, false, 'what you sent'], [-12, true, 'what came'], [-6, false, 'a talk'], [6, false, 'what is next']]
  return (
    <div className="s-page headline desk-words s-outreach">
      <Crest><h1 tabIndex={-1}>Who do you want to write to?</h1>
        <p>Write a name first, and what it is about.</p>
        <Write it={it} axis={axis} /></Crest>
      <Empty title="A thread for everyone you write to" tries={TRIES} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('[data-line]')?.focus() }}>
        Every letter and every answer hangs on it on its day, and what comes next is an open knot ahead. This page only remembers: nothing is ever sent from here.
      </Empty>
      {!it.tryout && (
        <div className="s-sample" aria-hidden="true">
          <i className="s-lead-now" style={{ left: axis.now }}><b>Today</b></i>
          <Cord lead={sample} axis={axis} k={1} height={70} due next={addDays(today, 6)} lit={null} day={null} wave={0} />
          {names.map(([days, over, name]) => <span key={name} data-over={over || undefined} style={{ left: within(xOf(axis, addDays(today, days)), 90, width) }}>{name}</span>)}
        </div>
      )}
    </div>
  )
}
