import { useEffect, useRef } from 'react'
import { still } from '../calendar/Answers'
import { Cross, Way } from '../desk/kit'
import { clockText } from '../health/workouts'
import type { Stage } from '../layout'
import { Name, resized, SpendFacts } from './Boxes'
import { closing, takeHold } from './hand'
import { kindName } from './kinds'
import { Num } from './Num'
import { dayName, shareText } from './say'
import { cents, fold, money, nameText, ownOf, sumOf } from './sums'
import type { Spend } from '../data/format'
import type { Money } from './useMoney'

/**
 * One day, open in its place: everything on it with its amount to type over and a cross to take it away, also what came in and what was
 * settled. A click on a name shows the rest of it: what it is, with whom, which day.
 */
export function Day({ it, stage, near }: { it: Money; stage: Stage; /** Whether pointing at a row marks it in the stairs. */ near: boolean }) {
  const day = it.pinned!
  const { today, text } = it
  const list = it.days.get(day) ?? []
  const came = it.spends.filter((s) => s.way === 'in' && s.date === day)
  const settled = it.store.settles.filter((s) => s.date === day)
  const root = useRef<HTMLElement>(null)
  const shown = it.open?.is === 'spend' ? it.open.id : null
  // One of many that was opened from somewhere else is in sight.
  useEffect(() => { if (shown) root.current?.querySelector('[data-open]')?.scrollIntoView?.({ block: 'nearest' }) }, [shown])
  return (
    <section ref={root} className="day-things" aria-label={dayName(day, today)}>
      <div className="day-top">
        <h2>{dayName(day, today)}</h2>
        {list.length > 0 && <b>{text(sumOf(list))}</b>}
        <button type="button" className="round-button" aria-label="The day before" {...still} onClick={() => it.walk(-1)}><Way back /></button>
        <button type="button" className="round-button" aria-label="The next day" disabled={day >= today} {...still} onClick={() => it.walk(1)}><Way /></button>
        <button type="button" className="round-button" aria-label="Close the day" {...still} onClick={() => it.pin(null)}><Cross /></button>
      </div>
      {!list.length && !came.length && !settled.length ? <p>Nothing on this day. What you write now goes here.</p> : (
        <ul data-scroll>
          {[...list.map((t) => t.spend), ...came].map((s) => <One key={s.id} it={it} stage={stage} s={s} open={shown === s.id} near={near} />)}
          {settled.map((s) => (
            <li key={s.id}>
              <div className="thing-line">
                <button type="button" className="thing-name" data-person={fold(s.who)} onClick={() => it.setOpen({ is: 'person', id: fold(s.who) })}><b>{s.way === 'got' ? `From ${nameText(s.who)}` : `To ${nameText(s.who)}`}</b><small>Neither spent nor earned</small></button>
                <span className="thing-sum">{text(cents(s.amount))}</span>
                <button type="button" className="lift-drop" aria-label={`Take out ${text(cents(s.amount))} ${s.way === 'got' ? 'from' : 'to'} ${nameText(s.who)}`} {...still} onClick={() => it.dropSettle(s.id)}><Cross /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
function One({ it, stage, s, open, near }: { it: Money; stage: Stage; s: Spend; open: boolean; near: boolean }) {
  const out = s.way === 'out'
  const gone = it.gone.has(s.id)
  const note = [kindName(s.kind, s.way), s.time && clockText(s.time)].filter(Boolean).join(', ')
  return (
    <li data-open={open || undefined} data-gone={gone || undefined} onPointerEnter={() => near && it.setNear(s.id)} onPointerLeave={() => near && it.setNear(null)}>
      <div className="thing-line">
        {open ? <span className="box-name"><Name value={s.what} label="What it was" onSet={(what) => it.change(s, { what })} /></span> : (
          <button type="button" className="thing-name" data-spend={s.id} aria-expanded={false} onPointerDown={(e) => { e.preventDefault(); if (out && !gone) takeHold(e, stage, it, { by: 'thing', id: s.id }) }} onClick={() => !closing.now && it.setOpen({ is: 'spend', id: s.id })}>
            <b>{s.what}</b><small>{[out ? note : `Came in, ${note.toLowerCase()}`, out && shareText(s, ownOf(s), it.sign)?.replace(/^.* paid, (?=.* yours$)/, '')].filter(Boolean).join('. ')}</small>
          </button>
        )}
        <Num value={cents(s.amount)} sign={it.sign} label={`${out ? 'All that was paid for' : 'What came in,'} ${s.what}`} onSet={(c) => it.change(s, out ? resized(s, c) : { amount: money(c) })} />
        <button type="button" className="lift-drop" aria-label={`Delete ${s.what}`} title="Delete" {...still} onClick={() => it.drop(s)}><Cross /></button>
      </div>
      {open && <SpendFacts it={it} spend={s} />}
    </li>
  )
}
