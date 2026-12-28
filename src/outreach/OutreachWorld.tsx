import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { addDays, dayText, daysBetween, fromKey } from '../data/dates'
import type { Lead } from '../data/format'
import type { Links } from '../desk/module'
import { Empty } from '../desk/kit'
import { Bars, type BarsProps } from '../health/Bars'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { Cord, type CordProps } from './Cord'
import { countText, dayName, dueOf, foundIn, inOrder, isOpen, saidWay, whenText, WRITE } from './leads'
import { LeadBox } from './LeadBox'
import { stageOf } from './stages'
import { Story } from './Story'
import { ALL, axisFor, xOf, type Axis } from './strands'
import { TRYOUT, type Outreach } from './useOutreach'

/** How wide the names are, and what is between them and the threads. */
const [NAMES, GAP] = [238, 18]
/** A row, the slim one beside something open, the story itself, and the line under the last row. */
const [LOW, HIGH, SLIM, STORY, FOOT] = [46, 66, 23, 330, 34]
/** The words of a step may go a little further than the days do. */
const BRIM = 36
export const TRIES = ['Kite Labs growth intern', 'wrote to Kite Labs', 'Kite Labs replied, wants a call friday 4pm', 'follow up Kite Labs in 5 days']

/** Everything of Outreach but its words: who is in the picture, a thread for each through six weeks, and the letters of each day. */
export function OutreachWorld({ stage, it, links }: { stage: Stage; it: Outreach; hour: number; links: Links }) {
  const { free } = deskPlaces(stage)
  const { leads, list, today, back, day, box } = it
  const width = free.right - free.left
  const axis = useMemo(() => axisFor(width - NAMES - GAP, today, back), [width, today, back])
  const [hand, setHand] = useState<{ id: string; x: number; y: number; date: string; done: boolean } | null>(null)
  const bars = useBars(stage, it)
  if (it.store.problem) return null
  return (
    <div className="outreach-world" data-holding={!!hand || undefined}>
      {leads.length || it.tryout ? (
        <>
          {leads.length > 0 && <Sorts it={it} left={free.left} right={stage.w - free.right} top={free.top - 6} />}
          <Days axis={axis} left={free.left + NAMES + GAP} top={free.top + 38} height={free.bottom - free.top - 38} day={day} hand={hand} empty={!list.length} />
          <Threads stage={stage} it={it} axis={axis} top={free.top + 66} height={free.bottom - free.top - 60} left={free.left} width={width} held={hand?.id ?? null} setHand={setHand} onDay={links.day} />
          {hand && (
            <div className="in-hand" style={{ transform: `translate(${Math.min(hand.x + 18, stage.w - 190).toFixed(0)}px, ${(hand.y - 58).toFixed(0)}px)` }}>
              <b>{hand.done ? 'Done' : dayName(hand.date, today)}</b><span>{hand.done ? 'and say what happened' : daysBetween(today, hand.date) > 1 ? `in ${daysBetween(today, hand.date)} days` : hand.date === today ? 'it waits for you' : 'the next day'}</span>
            </div>
          )}
        </>
      ) : (
        <Beginning it={it} stage={stage} axis={axis} left={free.left} top={free.top} />
      )}
      <Bars {...bars} />
      {box && <LeadBox key={`${box.what} ${box.id}`} stage={stage} it={it} box={box} onDay={links.day} />}
    </div>
  )
}

/** The letters and answers of each day. */
export function useBars(stage: Stage, it: Outreach): BarsProps {
  const { done, today, back, day, pinned, choose, setHovered, setBack, burst } = it
  const bar = useCallback((date: string) => {
    const n = done.get(date)
    const value = n ? n.sent + n.reply + n.met : 0
    return { value, words: n ? countText(n) : '', ...(n && value ? { parts: [n.sent / value, (n.sent + n.reply) / value] as [number, number] } : {}) }
  }, [done])
  return {
    stage, today, back, day, pinned, bar, floor: 3, burst: burst?.date ? burst : null, onHover: setHovered, onChoose: choose, onRun: setHovered, onBack: setBack, label: 'Letters and answers, one bar a day',
  }
}

/** The kinds and the stages there are, with how many. A click leaves only those. And a field to look for someone. */
function Sorts({ it, left, right, top }: { it: Outreach; left: number; right: number; top: number }) {
  const { sorts, kind, stage, find } = it
  const word = (x: { id: string; name: string; n: number }, chosen: string | null, set: (id: string | null) => void) => (
    <button key={x.id} type="button" aria-pressed={chosen === x.id} {...still} onClick={() => set(chosen === x.id ? null : x.id)}>{x.name}<i>{x.n}</i></button>
  )
  return (
    <div className="sorts" style={{ left: left - 10, right, top }}>
      {/* One word alone leaves nothing out. */}
      {(sorts.kinds.length > 1 || kind) && <div role="group" aria-label="Only this kind">{sorts.kinds.map((x) => word(x, kind, it.setKind))}</div>}
      {(sorts.stages.length > 1 || stage) && <div role="group" aria-label="Only this far">{sorts.stages.map((x) => word(x, stage, it.setStage))}</div>}
      <label className="sorts-find" data-on={!!find || undefined}>
        <svg className="sign" width="15" height="15" viewBox="0 0 17 17" aria-hidden="true"><circle cx="7.500" cy="7.500" r="5" /><path d="M11.300 11.300L15 15" /></svg>
        <input data-find value={find} maxLength={80} placeholder="Find" aria-label="Find by name, person, role or what was said" autoComplete="off" spellCheck={false} onChange={(e) => it.setFind(e.target.value)} />
        {find ? <button type="button" aria-label="Show all again" {...still} onClick={() => it.setFind('')}><svg className="sign" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button> : <kbd className="keycap">/</kbd>}
      </label>
    </div>
  )
}

/** The days the threads run through: a line for each Monday, one for today, and the day you point at. */
function Days({ axis, left, top, height, day, hand, empty }: { axis: Axis; left: number; top: number; height: number; day: string; hand: { date: string; done: boolean } | null; empty: boolean }) {
  const mondays = useMemo(() => Array.from({ length: ALL }, (_, i) => addDays(axis.from, i)).filter((d) => fromKey(d).getDay() === 1), [axis])
  const at = (x: number) => x > -1 && x < axis.width + 1
  const held = hand && !hand.done ? xOf(axis, hand.date) : null
  const past = day !== axis.today ? xOf(axis, day) : null
  let month = ''
  return (
    <div className="thread-days" style={{ left, top, width: axis.width, height }} aria-hidden="true" data-empty={empty || undefined}>
      {past !== null && at(past) && <i className="day-band" style={{ left: past - axis.step / 2, width: axis.step }} />}
      {mondays.map((d) => {
        const x = xOf(axis, d)
        const own = fromKey(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        const text = own.replace(/[^\d\s]+/g, '').trim() && month === d.slice(0, 7) ? String(fromKey(d).getDate()) : own
        const hidden = Math.abs(x - axis.now) < 46 || (held !== null && Math.abs(x - held) < 56) || (hand && x < axis.now && x > axis.now - 200)
        if (!hidden) month = d.slice(0, 7)
        return <i key={d} className="day-line" style={{ left: x - axis.step / 2 }}>{!hidden && <span style={{ left: axis.step / 2 }}>{text}</span>}</i>
      })}
      {at(axis.now) && <i className="day-now" style={{ left: axis.now }}><b>Today</b></i>}
      {held !== null && held > axis.now + 1 && <i className="day-held" style={{ left: held }}><b>{dayText(hand!.date, axis.today)}</b></i>}
      {hand && at(axis.now) && <span className="day-over" data-on={hand.done || undefined} style={{ right: axis.width - axis.now + 36 }}>Let go here: done</span>}
    </div>
  )
}

interface ThreadsProps { stage: Stage; it: Outreach; axis: Axis; left: number; top: number; width: number; height: number; held: string | null; setHand: (at: { id: string; x: number; y: number; date: string; done: boolean } | null) => void; onDay: (date: string) => void }
/** All the threads, in the one order there is. The one you open grows in its place, and the others make themselves slim. */
function Threads({ stage, it, axis, left, top, width, height, held, setHand, onDay }: ThreadsProps) {
  const { list, inView, leads, opened, near, find, day, today, view, burst, tryout } = it
  const scroller = useRef<HTMLDivElement>(null)
  const [scroll, setScroll] = useState(0)
  const away = view === 'open' ? leads.filter((l) => !isOpen(l)).length : 0
  const foot = away || list.length < inView.length ? FOOT : 0
  const one = list.some((l) => l.id === opened)
  const row = one ? SLIM : clamp((height - foot - 6) / Math.max(1, list.length), LOW, HIGH)
  /** As high as what was said needs, as long as there is room. */
  const said = leads.find((l) => l.id === opened)?.touches.reduce((n, t) => n + 10 + 22 * Math.ceil(Math.max(1, (t.text?.length ?? 0) / 70)), 150) ?? 0
  const story = Math.max(STORY, Math.min(said, height - foot - 10 - (list.length - 1) * SLIM))
  let sum = 0
  const places = list.map((l) => {
    const tall = one && l.id === opened ? story : row
    const y = sum
    sum += tall
    return { y, tall }
  })
  const all = sum + foot

  // What you opened is in sight, wherever it stands.
  const nth = one ? list.findIndex((l) => l.id === opened) : -1
  useLayoutEffect(() => {
    if (nth < 0 || !scroller.current) return
    const { y, tall } = places[nth]
    const from = scroller.current.scrollTop
    const to = y + tall - from > height ? y + tall - height : y < from ? y : from
    scroller.current.scrollTop = clamp(to, 0, Math.max(0, all - height))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, nth])
  const nearRow = near && !one ? list.findIndex((l) => l.id === near.id) : -1
  // Pointing at it in the words on the left brings it into sight as well.
  useEffect(() => {
    if (nearRow < 0 || near?.i !== null || !scroller.current || scroller.current.matches(':hover')) return
    const { y, tall } = places[nearRow]
    const el = scroller.current
    if (y < el.scrollTop) el.scrollTop = y
    else if (y + tall > el.scrollTop + height) el.scrollTop = y + tall - height
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearRow])

  const key = (e: React.KeyboardEvent, i: number) => {
    const names = [...scroller.current!.querySelectorAll<HTMLElement>('.lead-name')]
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      return names[clamp(i + (e.key === 'ArrowDown' ? 1 : -1), 0, names.length - 1)]?.focus()
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    // Along the thread, from one thing said to the next.
    e.preventDefault()
    const told = inOrder(list[i].touches)
    if (!told.length) return
    const at = near?.id === list[i].id && near.i !== null ? told.findIndex((t) => t.i === near.i) : told.length - 1
    it.setNear(list[i].id, told[clamp(at + (e.key === 'ArrowRight' ? 1 : -1), 0, told.length - 1)].i)
  }
  return (
    <>
      <div ref={scroller} className="threads" data-scroll={all > height + 1 || undefined} data-one={one || undefined} role="list" aria-label="Everyone you are in touch with" style={{ left: left - 12, top, width: width + 12 + BRIM, height }} onScroll={(e) => setScroll(e.currentTarget.scrollTop)}>
        <div style={{ height: all, width: width + 12 }}>
          {list.map((l, i) => (
            <Row
              key={l.id} it={it} lead={l} tryout={tryout?.id === l.id ? tryout : null} axis={axis} k={stage.k} y={places[i].y} tall={places[i].tall} as={l.id === opened ? 'open' : one ? 'slim' : 'row'} setHand={setHand} onDay={onDay} onKey={(e) => key(e, i)}
              lit={near?.id === l.id ? near : null} words={find} day={day === today ? null : day} wave={burst?.id === l.id ? burst.key : 0} held={held === l.id}
            />
          ))}
          {!list.length && <p className="threads-none">{find || it.kind || it.stage ? 'No one fits that.' : view === 'closed' ? 'No one is closed.' : 'No one is open.'}{(find || it.kind || it.stage) && <button type="button" className="quiet" onClick={() => { it.setFind(''); it.setKind(null); it.setStage(null) }}>Show all</button>}</p>}
          {foot > 0 && (
            <p className="threads-foot" style={{ transform: `translateY(${sum + (list.length ? 0 : 60)}px)` }}>
              {away > 0 && <button type="button" onClick={() => it.views?.go('closed')}>{away} closed</button>}
              {list.length < inView.length && list.length > 0 && <span>{inView.length - list.length} more don’t fit what you chose.</span>}
            </p>
          )}
        </div>
      </div>
      {nearRow >= 0 && <Told lead={list[nearRow]} i={near!.i} axis={axis} today={today} left={left + NAMES + GAP} y={top + places[nearRow].y - scroll} tall={row} floor={top + height} />}
    </>
  )
}

/** What is new on a thread while it is only being typed. */
export const trialOf = (saved: Lead, tryout: Lead | null) => tryout && {
  i: tryout.touches.length > (saved === tryout ? 0 : saved.touches.length) ? tryout.touches.length - 1 : null,
  next: saved === tryout || (!!tryout.next && (tryout.next.date !== saved.next?.date || tryout.next.what !== saved.next.what)),
}
/** What the open knot of the next step does: another day where it is let go, and before today it is done. Nothing if nothing is planned. */
export function knobOf(it: Outreach, lead: Lead, onMove: NonNullable<CordProps['knob']>['onMove']): CordProps['knob'] {
  const { today, setBox } = it
  const step = dueOf(lead, today)
  const planned = lead.next ?? step
  if (!planned) return undefined
  const next = step ? today : lead.next!.date
  return {
    label: `${planned.what === WRITE ? 'Write to' : `${planned.what},`} ${lead.name}`, value: next === today ? 'Today' : dayName(next, today), onMove,
    onDrop: (date, done) => (done ? setBox({ what: 'happened', id: lead.id }) : date !== next && it.plan(lead.id, { date, what: planned.what })),
    onClick: () => setBox(it.box?.id === lead.id && it.box.what === 'next' ? null : { what: 'next', id: lead.id }),
    onKey: (by) => (daysBetween(today, addDays(next, by)) < 0 ? setBox({ what: 'happened', id: lead.id }) : it.plan(lead.id, { date: addDays(next, by), what: planned.what })),
  }
}

interface RowProps {
  it: Outreach
  lead: Lead
  /** How it would be with what is being typed. */
  tryout: Lead | null
  axis: Axis
  k: number
  y: number
  tall: number
  as: 'row' | 'open' | 'slim'
  lit: { id: string; i: number | null } | null
  words: string
  day: string | null
  wave: number
  held: boolean
  setHand: ThreadsProps['setHand']
  onDay: (date: string) => void
  onKey: (e: React.KeyboardEvent) => void
}
function Row({ it, lead: saved, tryout, axis, k, y, tall, as, lit, words, day, wave, held, setHand, onDay, onKey }: RowProps) {
  const { today, setNear, setBox } = it
  const lead = tryout ?? saved
  const trial = trialOf(saved, tryout)
  const fresh = saved.id === TRYOUT
  const step = dueOf(lead, today)
  const next = step ? today : lead.next?.date ?? null
  const planned = lead.next ?? step
  const found = useMemo(() => (words.trim() ? foundIn(lead, words) : null), [lead, words])
  const band = as === 'open' ? 62 : tall
  const open = as === 'open'
  const x = next === null ? null : xOf(axis, next)
  const about = [stageOf(lead.stage).name, lead.role ?? lead.person].filter(Boolean).join(', ')
  const when = whenText(planned?.date ?? null, today)
  /** The words stand on the right of the open knot. Where that ends they stand over the way to it. */
  const room = x === null ? 0 : axis.width - x - 16 + BRIM
  const wide = (planned?.what.length ?? 0) * 7 + when.length * 6.7 + 8
  const flip = x !== null && wide > room && x - axis.now > Math.min(wide, 120)
  return (
    <div className="lead-row" data-row={lead.id} data-as={as} data-due={!!step || undefined} data-shut={!isOpen(lead) || undefined} data-near={!!lit || undefined} data-held={held || undefined} data-trial={!!trial || undefined} inert={fresh} role="listitem" style={{ width: NAMES + GAP + 12 + axis.width, height: tall, transform: `translateY(${y}px)` }}>
      {open ? (
        <span className="lead-title">
          <input
            key={lead.name} aria-label="Name" defaultValue={lead.name} maxLength={120} spellCheck={false} autoComplete="off"
            onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== lead.name) it.set(lead.id, { name }, `${lead.name} is called ${name} now.`); else e.target.value = lead.name }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
          />
          <button type="button" className="bubble-close" aria-label={`Close ${lead.name}`} onClick={() => it.open(null)}><svg className="sign" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button>
        </span>
      ) : (
        <button
          type="button" className="lead-name" style={{ width: NAMES + 12 }} data-arrows aria-label={`${lead.name}, ${about}${planned ? `. ${planned.what}${when ? `, ${when}` : ''}` : ''}. Open it`}
          onPointerDown={(e) => e.preventDefault()} onPointerEnter={() => setNear(lead.id)} onPointerLeave={() => setNear(null)} onFocus={(e) => e.target.matches(':focus-visible') && setNear(lead.id)} onBlur={() => setNear(null)} onKeyDown={onKey}
          onClick={(e) => {
            it.open(lead.id)
            // With the keyboard you go on in what opened.
            if (!e.detail) setTimeout(() => document.querySelector<HTMLElement>('[data-say]')?.focus({ preventScroll: true }))
          }}
        >
          <b>{lead.name}</b>{as === 'row' && <span>{about}</span>}
        </button>
      )}
      {open && axis.now < axis.width && <i className="story-now" style={{ left: NAMES + GAP + 12 + axis.now }} />}
      <div className="lead-thread" style={{ left: NAMES + GAP + 12, width: axis.width, height: band }}>
        <Cord
          lead={lead} axis={axis} k={k} height={band} slim={as === 'slim'} due={!!step} next={next} lit={lit?.i ?? null} found={found} day={trial ? null : day} trial={trial} wave={wave}
          onPoint={as === 'slim' ? undefined : (i) => setNear(lead.id, i)} onClick={open ? undefined : () => it.open(lead.id)}
          knob={as === 'slim' || !planned || trial ? undefined : knobOf(it, lead, (at) => setHand(at && { id: lead.id, ...at }))}
        />
        <i className="cord-end" style={{ left: clamp(axis.now, 0, axis.width) - 8, top: band / 2 - 8 }} />
        {as !== 'slim' && (planned && x !== null && x <= axis.width ? x >= 0 && (flip || room >= Math.min(wide, 90)) && (
          <span className="next-words" data-flip={flip || undefined} style={flip ? { top: band / 2 - 21, right: axis.width - x - 7, width: x - axis.now - 2 } : { top: band / 2 + 3, left: x + 16, width: room }}><b>{planned.what}</b>{when && <i>{when}</i>}</span>
        ) : planned && x !== null ? axis.width - axis.now > 120 && <span className="next-words" data-flip style={{ top: band / 2 - 21, right: 0, width: Math.max(0, axis.width - axis.now - 8) }}><b>{planned.what}</b><i>{dayName(planned.date!, today)}</i></span>
          : isOpen(lead) && !trial && axis.now < axis.width && <button type="button" className="next-none" data-fact style={{ left: axis.now + 14, top: band / 2 - 13 }} onClick={() => setBox({ what: 'next', id: lead.id })}>Nothing planned</button>)}
      </div>
      {open && <Story it={it} lead={lead} room={tall - 82} onDay={onDay} />}
    </div>
  )
}

/** What was said there, beside the knot. Pointing at a name says the last of it. */
function Told({ lead, i, axis, today, left, y, tall, floor }: { lead: Lead; i: number | null; axis: Axis; today: string; left: number; y: number; tall: number; floor: number }) {
  const told = inOrder(lead.touches)
  const t = i === null ? told.at(-1) : told.find((x) => x.i === i)
  if (!t) return null
  const x = clamp(xOf(axis, t.date), 0, axis.width)
  const up = y + tall / 2 + 122 > floor
  return (
    <div className="lead-words" data-up={up || undefined} style={{ left: clamp(left + x - 150, left - 20, left + axis.width - 320), ...(up ? { top: y + tall / 2 - 26 } : { top: y + tall / 2 + 26 }) }} aria-live="polite">
      <b>{saidWay[t.way]}</b><i>{dayName(t.date, today)}</i>{t.text && <p>{t.text}</p>}
    </div>
  )
}

/** Nobody: a thread that only shows what hangs on one. */
export const sampleOf = (today: string): Lead => ({
  id: 'sample', name: '', kind: 'other', stage: 'talking', next: null, created: `${addDays(today, -22)}T12:00:00`, changed: '',
  touches: ([[22, 'sent'], [12, 'reply'], [10, 'sent'], [6, 'met']] as const).map(([ago, way]) => ({ date: addDays(today, -ago), way })),
})
/** Before there is anyone: what this page will show, over the days it will show it on. The thread names its parts and is nobody's. */
function Beginning({ it, stage, axis, left, top }: { it: Outreach; stage: Stage; axis: Axis; left: number; top: number }) {
  const sample = useMemo(() => sampleOf(axis.today), [axis.today])
  const wide = useMemo(() => axisFor(axis.width + 180, axis.today, 0), [axis])
  const y = top + 118 + Math.max(0, (stage.h - 778) / 4)
  const names: [number, boolean, string][] = [[-22, false, 'what you sent'], [-12, true, 'what came back'], [-6, false, 'a talk'], [5, false, 'what comes next']]
  return (
    <>
      <div className="thread-sample" style={{ left: left + 40, top: y - 40, width: wide.width }}>
        <Cord lead={sample} axis={wide} k={stage.k} height={80} due next={addDays(axis.today, 5)} lit={null} day={null} wave={0} />
        <i className="day-now" style={{ left: wide.now }}><b>Today</b></i>
        {names.map(([days, over, name]) => <span key={name} style={{ left: xOf(wide, addDays(axis.today, days)), top: over ? -2 : days === -6 ? 52 : 64 }}>{name}</span>)}
      </div>
      <div className="outreach-empty" style={{ left: left + 40, top: y + 96 }}>
        <Empty title="A thread for everyone you write to" tries={TRIES} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('[data-line]')?.focus() }}>
          Where you both write it winds into a cord, and where nothing happens it runs thin. This page only remembers: nothing is ever sent from here.
        </Empty>
      </div>
    </>
  )
}
