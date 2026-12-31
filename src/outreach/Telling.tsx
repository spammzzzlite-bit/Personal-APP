import { useMemo, useState } from 'react'
import { addDays, dayText, daysBetween } from '../data/dates'
import type { Lead } from '../data/format'
import { clamp } from '../motion'
import { Cord, type CordProps } from './Cord'
import { frontAxis, layWords } from './lay'
import { answersOf, dayName, dueOf, inOrder, saidWay, shortDay, WRITE } from './leads'
import { knotsOf, xOf } from './strands'
import { TRYOUT, type Outreach } from './useOutreach'

/** What is new on a cord while it is only being typed, or while you point at an answer. */
const trialOf = (saved: Lead, as: Lead | null) => as && {
  i: as.touches.length > (saved.id === TRYOUT ? 0 : saved.touches.length) ? as.touches.length - 1 : null,
  next: saved.id === TRYOUT || (!!as.next && (as.next.date !== saved.next?.date || as.next.what !== saved.next.what)),
}
/** What the open knot of the next step does: another day where it is let go, and before today it is done. */
function knobOf(it: Outreach, lead: Lead, onMove: NonNullable<CordProps['knob']>['onMove']): CordProps['knob'] {
  const { today, setBox } = it
  const planned = lead.next ?? dueOf(lead, today)
  if (!planned) return undefined
  const next = planned.date && planned.date > today ? planned.date : today
  return {
    label: `${planned.what === WRITE ? 'Write to' : `${planned.what},`} ${lead.name}`, value: next === today ? 'Today' : dayName(next, today), onMove,
    onDrop: (date, done) => (done ? it.answer(lead, answersOf({ ...lead, next: { what: planned.what, date: today } }, today).find((a) => a.main)!.way) : date !== next && it.plan(lead.id, { date, what: planned.what })),
    onClick: () => setBox(it.box?.id === lead.id && it.box.what === 'next' ? null : { what: 'next', id: lead.id }),
    onKey: (by) => daysBetween(today, addDays(next, by)) >= 0 && it.plan(lead.id, { date: addDays(next, by), what: planned.what }),
  }
}

/**
 * The cord of the one in front, across the whole width: what came stands above it and what you sent below, each with its day
 * and its words. The open knot ahead is the next step. Pull it to another day, or back over today when it is done.
 * `as` is how it would be, with what you type or point at.
 */
export function Telling({ it, lead, as, k, width, height, past, plain }: { it: Outreach; lead: Lead; as: Lead | null; k: number; width: number; height: number; past?: number; /** Without the words around it. */ plain?: boolean }) {
  const { today, near, setNear, burst } = it
  const [hand, setHand] = useState<{ x: number; date: string; done: boolean } | null>(null)
  const axis = useMemo(() => frontAxis(width, lead, today, past), [width, lead, today, past])
  const is = as ?? lead
  const trial = trialOf(lead, as)
  const due = dueOf(is, today)
  const planned = is.next ?? due
  const next = due ? today : is.next?.date ?? null
  const x = next === null ? null : xOf(axis, next)
  const seen = x !== null && x < axis.width - 8
  const told = useMemo(() => inOrder(is.touches), [is.touches])
  const busy = !!next && told.some((t) => t.way === 'sent' && t.date === next)
  const words = useMemo(() => {
    if (plain) return []
    const knots = knotsOf(is, axis, false, true)
    return layWords(knots.map((n) => { const t = is.touches[n.i]; return { ...n, long: Math.max(t.text?.length ?? 0, 34) } }), axis, x !== null && next! > today ? x - 6 : null)
  }, [is, axis, x, next, today, plain])
  const lit = near?.id === lead.id ? near.i : null
  const day = (date: string) => (date === today ? 'Today' : dayText(date, today))
  /** The one you point at, when its words aren't all there. */
  const more = lit === null ? null : told.find((t) => t.i === lit) ?? null
  const place = more && words.find((w) => w.i === lit)
  const up = more ? more.way === 'reply' || more.way === 'met' : false
  /** In a low window there is room for two lines of each, between what stands above the cord and the answers below it. */
  const low = height <= 230
  const rows = low ? 2 : 3
  return (
    <div className="o-telling" data-plain={plain || undefined} data-holding={!!hand || undefined} style={{ width, height }}>
      <i className="o-today" style={{ left: axis.now }}><b>Today</b></i>
      <div className="o-ahead" aria-hidden="true" data-on={!!hand || undefined}>
        {Array.from({ length: Math.floor((width - axis.now) / axis.step) }, (_, i) => addDays(today, i + 1)).map((d, i) => <i key={d} style={{ left: axis.now + (i + 1) * axis.step }}>{(axis.step > 34 || i % 2 === 1) && axis.now + (i + 1) * axis.step < width - 20 && <span>{shortDay(d)}</span>}</i>)}
      </div>
      <Cord
        lead={is} axis={axis} k={k} height={height} large due={!!due} next={next} lit={lit} trial={trial} wave={burst?.id === lead.id ? burst.key : 0}
        onPoint={(i) => setNear(i === null ? null : lead.id, i)} knob={trial ? undefined : knobOf(it, lead, (at) => setHand(at && { x: at.x, date: at.date, done: at.done }))}
      />
      <div className="o-words" aria-hidden="true">
        {words.map((w) => {
          const t = is.touches[w.i]
          return (
            <p key={w.i} data-way={t.way} data-up={w.up || undefined} data-last={t === told.at(-1) || undefined} data-back={(lit !== null && lit !== w.i) || undefined} data-trial={trial?.i === w.i || undefined} style={{ left: w.left, width: w.width, maxHeight: (rows + 1) * 20, ...(w.up ? { bottom: height / 2 + 40 } : { top: height / 2 + 40 }) }}>
              <b>{t.way === 'reply' ? 'They' : t.way === 'met' ? 'You talked' : t.way === 'sent' ? 'You' : 'Note'}<i>{day(t.date)}</i></b>
              {t.text && <span style={{ WebkitLineClamp: rows, lineClamp: rows, maxHeight: rows * 20 }}>{t.text}</span>}
            </p>
          )
        })}
        {planned && !hand && !plain && seen && (next! > today
          ? <p className="o-step-at" style={{ left: Math.min(x! - 7, width - 150), top: height / 2 + 40 }}><b>{planned.what}<i>{day(next!)}</i></b></p>
          : !trial && <p className="o-pull" style={{ left: x! + (busy ? 54 : 24), top: height / 2 + 8 }}>{width - x! > 200 ? 'Pull it to another day' : 'Pull it'}</p>)}
        {planned && !seen && x !== null && <p className="o-pull" style={{ right: 24, top: height / 2 + 20 }}>{planned.what}, {day(next!)}</p>}
      </div>
      {more && !hand && (plain || !place || (more.text?.length ?? 0) * 6.9 > place.width * (rows - 0.3)) && (
        <p className="o-more" aria-live="polite" style={{ left: clamp(xOf(axis, more.date) - (low ? 310 : 160), 20, width - (low ? 640 : 340)), ...(low && !plain ? { maxWidth: 620, maxHeight: 80, overflow: 'hidden' } : {}), ...(up || height < 150 ? { bottom: height / 2 + 34 } : { top: height / 2 + 34 }) }}><b>{saidWay[more.way]}</b><i>{day(more.date)}</i>{more.text && <span style={low && !plain ? { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: rows, lineClamp: rows, overflow: 'hidden' } : undefined}>{more.text}</span>}</p>
      )}
      {hand && <b className="o-hand" data-done={hand.done || undefined} style={{ left: clamp(hand.x, 90, width - 90), bottom: height / 2 + 30 }}>{hand.done ? 'Done' : dayName(hand.date, today)}<span>{hand.done ? '' : daysBetween(today, hand.date) > 1 ? `in ${daysBetween(today, hand.date)} days` : ''}</span></b>}
    </div>
  )
}
