import { useState, type CSSProperties, type ReactNode } from 'react'
import { fromKey } from '../data/dates'
import { Choice, still } from '../calendar/Answers'
import { Line, Way } from '../desk/kit'
import type { PanelProps } from '../desk/module'
import { Drop } from '../health/Drop'
import { deskPlaces } from '../health/places'
import { Said, Unreadable } from '../health/Said'
import { useSomewhere } from '../health/useDays'
import { clockText } from '../health/workouts'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { Roll } from '../Roll'
import { takeHold, useHand, type Hand } from './hand'
import { incomes, kindName, kinds, kindWord } from './kinds'
import { closing } from './Month'
import { Num } from './Num'
import { dayName, shareText, times } from './say'
import { cents, fold, groupsOf, monthName, monthOf, nameText, nth, sameLift, sumOf, type Due, type Lift } from './sums'
import type { Money } from './useMoney'

/** The left of Money: what the month comes to, one line to write in, where it went, who owes whom, and what is still due. */
export function MoneyPanel({ it, stage, title, onBackups }: PanelProps & { it: Money }) {
  const { store, parts, query, pinned, at } = it
  useSomewhere('.money-column h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const none = !it.spends.length && !store.bills.length && !store.settles.length
  return (
    <div className="desk-column money-column" style={{ height: deskPlaces(stage).free.bottom - 82 }}>
      <Head it={it} title={title} />
      <Write it={it} />
      {parts.length > 0 ? <Reads it={it} /> : query ? <Found it={it} /> : pinned ? <DayList it={it} stage={stage} /> : at?.by === 'in' ? <Came it={it} /> : !none && <><Kinds it={it} stage={stage} />{at?.by === 'kind' ? <Places it={it} stage={stage} kind={at.id} /> : <Beside it={it} />}</>}
    </div>
  )
}

export function Head({ it, title }: { it: Money; title: PanelProps['title'] }) {
  // While something is in your hand it says already what the month is without it.
  const hand = useHand()
  const { h1, p } = headOf(it, hand && hand.t > 0.5 ? hand : null)
  return (
    <div className="desk-head">
      <h1 ref={title} tabIndex={-1} data-size={h1.long > 30 ? 'small' : h1.long > 21 ? 'long' : undefined}>{h1.all}</h1>
      <p>{p}</p>
      {!hand && (!it.hovered || it.hovered === it.pinned) && <Said store={it.store} said={it.said} undoable={it.undoable} undo={it.undo} />}
    </div>
  )
}
/** The headline and the line under it. They are about the day you point at, what you look for, or the whole month. */
function headOf(it: Money, hand: Hand | null): { h1: { all: ReactNode; long: number }; p: ReactNode } {
  const { today, hovered, pinned, month, text, total, less, taken, focus, query, lit, things, income, limit, view, sign } = it
  const name = view === 'year' ? month.slice(0, 4) : monthName(month, today)
  const without = taken.length ? ` without ${taken.length === 1 ? outName(it, taken[0].lift) : `${taken.length} things`}` : ''
  const head = (sum: number, words: string) => ({ all: <><Roll value={sum} text={(v) => text(Number.isInteger(v) ? v : Math.round(v / 100) * 100)} />{words}</>, long: text(sum).length + words.length })
  const plain = (words: string) => ({ all: words, long: words.length })
  if (hand) return { h1: head(hand.left, ` without ${taken.length ? `${taken.length + 1} things` : outName(it, hand.lift)}`), p: <><b className="less">{text(total - hand.left)} less</b> in {name}.</> }
  const on = hovered ?? pinned
  if (on) {
    const list = (it.days.get(on) ?? []).filter((t) => !it.gone.has(t.id))
    const sum = sumOf(list)
    const i = Number(on.slice(8)) - 1
    const same = monthOf(on) === month && view === 'month'
    const day = dayName(on, today).replace(/^(To|Yes)/, (c) => c.toLowerCase())
    return {
      h1: sum ? head(sum, day === 'today' || day === 'yesterday' ? ` ${day}` : ` on ${day}`) : plain(`Nothing ${day === 'today' || day === 'yesterday' ? day : `on ${day}`}`),
      p: same ? `${text(it.climb[i])} so far${without}.${taken.length ? '' : compared(it, i)}` : list.length ? `${list.length} thing${list.length > 1 ? 's' : ''}.` : ' ',
    }
  }
  if (query !== null) {
    if (!query) return { h1: plain('What are you looking for?'), p: 'A word, a name, or a kind like food.' }
    const here = things.filter((t) => lit?.has(t.id))
    const all = lit?.size ?? 0
    return { h1: head(sumOf(here), ` for “${it.words.slice(1).trim()}”`), p: `${here.length ? times(here.length).replace(/^./, (c) => c.toUpperCase()) : 'Not'} in ${name}${all > here.length ? `, ${times(all)} in all` : ''}.` }
  }
  if (focus?.by === 'in') return { h1: head(income, ' came in'), p: `In ${name}. It is not mixed into what you spent.` }
  if (focus && lit) {
    const here = things.filter((t) => lit?.has(t.id) && !it.gone.has(t.id))
    const sum = sumOf(here)
    return { h1: head(sum, ` for ${focus.by === 'kind' ? kindWord(focus.id) : it.placeName(focus.id)}`), p: `${here.length ? times(here.length).replace(/^./, (c) => c.toUpperCase()) : 'Not'} in ${name}${sum && total ? `, ${share(sum, total)} of all` : ''}.` }
  }
  if (taken.length) return { h1: head(total - less, without), p: <><b className="less">{text(less)} less</b> in {name}. Only a look, nothing is changed.</> }
  if (!it.spends.length) return { h1: plain('What did you spend?'), p: 'Write it down in one line, as you would say it.' }
  if (!total) return { h1: plain(`Nothing ${month === it.current && view === 'month' ? 'yet ' : ''}in ${name}`), p: income ? <InWord it={it} /> : 'What you write down stands here at once.' }
  const used = limit !== null && view === 'month' ? `${share(total, limit)} of your ${text(limit)} limit.` : ''
  const upto = month === it.current ? Number(today.slice(8)) - 1 : null
  return {
    h1: head(total, ` in ${name}`),
    p: <>{income > 0 ? <><InWord it={it} /> </> : ''}{used}{!it.said && view === 'month' && upto !== null ? compared(it, upto) : ''}{!income && !used && !it.lastClimb.at(-1) ? `${things.length} thing${things.length > 1 ? 's' : ''} written down, in ${sign}.` : ''}</>,
  }
}
const InWord = ({ it }: { it: Money }) => <><button type="button" className="quiet came" onClick={() => it.pick({ by: 'in', id: '' })}>{it.text(it.income)}</button> came in.</>
const share = (part: number, all: number) => { const n = (part / all) * 100; return n > 0 && n < 1 ? 'less than 1%' : `${Math.round(n)}%` }
/** Only a fact, and only when there was a month before. */
function compared(it: Money, i: number): string {
  const last = it.lastClimb.at(-1) ? it.lastClimb[Math.min(i, it.lastClimb.length - 1)] : null
  if (last === null) return ''
  const by = it.climb[i] - last
  return ` ${by ? `${it.text(Math.abs(by))} ${by > 0 ? 'more' : 'less'} than` : 'As much as'} by the ${nth(i + 1)} last month.`
}
const outName = (it: Money, l: Lift) => { const name = it.liftName(l); return l.by === 'kind' ? kindWord(l.id) : l.by === 'day' ? name : name.length > 14 ? `${name.slice(0, 12).trimEnd()}…` : name }

/* ---------- the line ---------- */

export function Write({ it }: { it: Money }) {
  const [open, setOpen] = useState(false)
  const [own, setOwn] = useState('')
  const { sign, query, parts, stuck } = it
  const pick = (value: string) => { if (value.trim()) it.setSign(value.trim().slice(0, 4)); setOpen(false) }
  return (
    <div
      className="money-write" data-long={sign.length > 1 || undefined}
      // Lines from a note stay things of their own.
      onPaste={(e) => {
        const pasted = e.clipboardData.getData('text').trim()
        if (!/\n/.test(pasted) || !(e.target as HTMLElement).matches('[data-line]')) return
        e.preventDefault()
        it.write([it.words.trim(), pasted.replace(/\s*[\r\n]+\s*/g, ', ')].filter(Boolean).join(', ').slice(0, 300))
      }}
    >
      <Line
        value={it.words} onChange={it.write} onEnter={() => {
          if (query === null) return it.enter()
          // Enter leaves what was found standing, the button clears it.
          const el = document.activeElement as HTMLElement | null
          if (el?.matches('[data-line]')) el.blur()
          else it.write('')
        }} label="What you spent, in one line" hint={it.pinned ? 'chai 20, auto 80' : 'chai 20, auto 80, dinner 900 with raj'} button={query === null ? (parts.length > 1 ? 'Log all' : 'Log') : 'Clear'}
        puzzled={stuck && parts.some((p) => p.is === 'puzzle') ? 'Put right what is marked. Nothing is saved until then.' : null}
      />
      <span className="answer sign-pick">
        <button type="button" aria-label={`All amounts are in ${sign}. Change it`} title="Change the currency" aria-expanded={open} {...still} onClick={() => setOpen(!open)}>{sign}</button>
        {open && (
          <Drop label="Currency" onClose={() => setOpen(false)}>
            <div className="choices">
              {['₹', '$', '€', '£', '¥'].map((s) => <Choice key={s} on={s === sign} onClick={() => pick(s)}>{s}</Choice>)}
              <input className="room-field" value={own} maxLength={4} placeholder="Another" aria-label="Another sign" onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); pick(own) } }} />
            </div>
            <p>Only the sign changes. Nothing is converted.</p>
          </Drop>
        )}
      </span>
    </div>
  )
}

/** What was understood, before anything is saved. The kind is one click, everything supposed is said. */
export function Reads({ it }: { it: Money }) {
  const [open, setOpen] = useState<number | null>(null)
  const sum = it.parts.reduce((n, p) => n + (p.is === 'spend' ? p.amount - p.split.reduce((s, x) => s + x.part, 0) : 0), 0)
  return (
    <div className="reads" data-scroll role="status" aria-label="What it was read as">
      <ul>
        {it.parts.map((p, i) => {
          const said = it.reads[i]
          if (p.is === 'puzzle' || !said) return <li key={i} data-puzzle><div><b>{p.words}</b></div><small>{p.is === 'puzzle' && p.why}{p.is === 'puzzle' && it.spends.some((s) => fold(s.what).includes(fold(p.words)) && fold(p.words)) && <button type="button" className="quiet" {...still} onClick={() => it.write(`/${p.words}`)}>Look for it instead</button>}</small></li>
          const { kind } = said
          return (
            <li key={i}>
              <div>
                <b>{said.what}</b>
                {kind && <button type="button" className="read-kind" aria-expanded={open === i} aria-label={`${kindName(kind.id, kind.way)}. Change what it is`} {...still} onClick={() => setOpen(open === i ? null : i)}>{kindName(kind.id, kind.way)}<svg width={9} height={6} viewBox="0 0 10 7" aria-hidden="true"><path d="M1 1.2L5 5.4L9 1.2" /></svg></button>}
                <span>{it.text(said.amount)}</span>
              </div>
              {open === i && kind && <div className="choices">{(kind.way === 'in' ? incomes : kinds).map((k) => <Choice key={k.id} on={k.id === kind.id} onClick={() => { it.putKind(kind.way, said.what, k.id); setOpen(null) }}>{k.name}</Choice>)}</div>}
              {said.notes.length > 0 && <small>{said.notes.join(' ')}{p.is === 'spend' && !p.paidBy && p.split.filter((x) => !it.people.some((w) => fold(w) === fold(x.who))).map((x) => <button key={x.who} type="button" className="quiet" {...still} onClick={() => it.noOne(x.who)}>{nameText(x.who)} isn’t a person</button>)}</small>}
            </li>
          )
        })}
      </ul>
      {it.parts.filter((p) => p.is === 'spend').length > 1 && <p className="reads-sum">{it.text(sum)} yours, all together. Enter writes it down.</p>}
    </div>
  )
}

/* ---------- lists ---------- */

/** Something with an amount: a click opens or lights it, and it can be pulled out of the month from here too. */
function Row({ it, stage, lift, name, note, more, sum, most, on, id, onClick, onPoint }: {
  it: Money; stage: Stage; lift: Lift; name: string; note?: string; more?: string | null; sum: number; most?: number; on?: boolean; id?: string; onClick: () => void; onPoint?: (on: boolean) => void
}) {
  const out = it.lifts.some((l) => sameLift(l, lift))
  const gone = out || (id ? it.gone.has(id) : false)
  return (
    <li className="money-row" data-on={on || undefined} data-gone={gone || undefined} data-lined={most !== undefined || undefined} onPointerEnter={() => onPoint?.(true)} onPointerLeave={() => onPoint?.(false)}>
      <button type="button" className={more ? 'row-main two' : 'row-main'} data-spend={id} aria-pressed={on} onPointerDown={(e) => { e.preventDefault(); if (!gone) takeHold(e, stage, it, lift) }} onFocus={() => onPoint?.(true)} onBlur={() => onPoint?.(false)} onClick={onClick}>
        <b><u>{name}</u></b>
        {most !== undefined && <i className="measure" aria-hidden="true"><i style={{ width: `${Math.max(0.6, (sum / Math.max(1, most)) * 100)}%` }} /></i>}
        {note && !more && <small>{note}</small>}
        <span>{it.text(sum)}</span>
        {more && <small>{[note, more].filter(Boolean).join('. ')}</small>}
      </button>
      {sum > 0 && <button type="button" className="row-lift" aria-label={out ? `Put ${name} back` : `See it without ${name}`} title={out ? 'Put it back' : 'See it without this'} {...still} disabled={gone && !out} onClick={() => (out ? it.putBack(lift) : it.lift(lift))}><svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true"><path d={out ? 'M7.5 2V9.500M4.200 6.400L7.500 9.700L10.800 6.400M2.500 13H12.500' : 'M7.500 9.700V2.200M4.200 5.500L7.500 2.200L10.800 5.500M2.500 13H12.500'} /></svg></button>}
    </li>
  )
}

/** Where the money went, the most first. */
export function Kinds({ it, stage }: { it: Money; stage: Stage }) {
  const groups = groupsOf(it.things.filter((t) => t.own > 0), (t) => t.kind, (t) => kindName(t.kind))
  const most = groups[0]?.sum
  /** Low enough that all of them are there without scrolling, also in a low window. */
  const row = clamp((deskPlaces(stage).free.bottom - 82 - 174 - 160) / Math.max(1, groups.length), 23, 32)
  if (!groups.length) return null
  return (
    <ul className="money-list kinds-list" data-scroll aria-label="Where it went" style={{ '--row': `${row}px` } as CSSProperties}>
      {groups.map((g) => (
        <Row key={g.key} it={it} stage={stage} lift={{ by: 'kind', id: g.key }} name={g.name} sum={g.sum} most={most} on={it.at?.by === 'kind' && it.at.id === g.key} onClick={() => it.pick({ by: 'kind', id: g.key })} onPoint={(on) => it.setPointed(on ? { by: 'kind', id: g.key } : null)} />
      ))}
    </ul>
  )
}
/** The names behind a kind. */
export function Places({ it, stage, kind }: { it: Money; stage: Stage; kind: string }) {
  const groups = groupsOf(it.things.filter((t) => t.kind === kind && t.own > 0), (t) => it.place(t.what), (t) => it.placeName(it.place(t.what)))
  return (
    <section className="money-part places-part">
      <h2>Most of {kindWord(kind)}</h2>
      <ul className="money-list" data-scroll>
        {groups.map((g) => <Row key={g.key} it={it} stage={stage} lift={{ by: 'name', id: g.key }} name={g.name} note={times(g.times)} sum={g.sum} onClick={() => it.write(`/${g.name}`)} onPoint={(on) => it.setPointed(on ? { by: 'name', id: g.key } : null)} />)}
      </ul>
    </section>
  )
}

/** One day: everything on it, also what came in and what was settled. */
export function DayList({ it, stage }: { it: Money; stage: Stage }) {
  const day = it.pinned!
  const list = it.days.get(day) ?? []
  const came = it.spends.filter((s) => s.way === 'in' && s.date === day)
  const settled = it.store.settles.filter((s) => s.date === day)
  return (
    <section className="money-part day-part">
      <button type="button" className="back-to" onClick={() => it.pin(null)}><Way back />{monthName(it.month, it.today)}</button>
      {!list.length && !came.length && !settled.length && <p className="money-none">Nothing on this day. What you write now goes here.</p>}
      <ul className="money-list" data-scroll>
        {list.map((t) => <Row key={t.id} it={it} stage={stage} id={t.id} lift={{ by: 'thing', id: t.id }} name={t.what} note={[kindName(t.kind), t.spend.time && clockText(t.spend.time)].filter(Boolean).join(', ')} more={shareText(t.spend, t.own, it.sign)} sum={t.own} onClick={() => !closing.now && it.setOpen({ is: 'spend', id: t.id })} onPoint={(on) => it.setNear(on ? t.id : null)} />)}
        {came.map((s) => <Plain key={s.id} it={it} id={s.id} name={s.what} note="Came in" sum={`+${it.text(cents(s.amount))}`} />)}
        {settled.map((s) => <li key={s.id} className="money-row"><button type="button" className="row-main" data-person={fold(s.who)} onClick={() => it.setOpen({ is: 'person', id: fold(s.who) })}><b>{s.way === 'got' ? `From ${nameText(s.who)}` : `To ${nameText(s.who)}`}</b><small>Neither spent nor earned</small><span>{it.text(cents(s.amount))}</span></button></li>)}
      </ul>
    </section>
  )
}
const Plain = ({ it, id, name, note, sum }: { it: Money; id: string; name: string; note: string; sum: string }) => (
  <li className="money-row"><button type="button" className="row-main" data-spend={id} onPointerEnter={() => it.setNear(id)} onPointerLeave={() => it.setNear(null)} onClick={() => !closing.now && it.setOpen({ is: 'spend', id })}><b>{name}</b><small>{note}</small><span>{sum}</span></button></li>
)
/** Everything your words are found in, the latest first. */
export function Found({ it }: { it: Money }) {
  const list = it.spends.filter((s) => it.lit?.has(s.id)).sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))
  if (!list.length) return <p className="money-none">Nothing has these words.</p>
  return <ul className="money-list" data-scroll>{list.slice(0, 80).map((s) => <Plain key={s.id} it={it} id={s.id} name={s.what} note={`${dayName(s.date, it.today)}${s.split || s.paidBy ? `, ${it.text(cents(s.amount))} in all` : ''}`} sum={`${s.way === 'in' ? '+' : ''}${it.text(s.way === 'in' ? cents(s.amount) : it.all.find((t) => t.id === s.id)?.own ?? 0)}`} />)}</ul>
}
/** What came in. */
export const Came = ({ it }: { it: Money }) => (
  <section className="money-part day-part">
    <button type="button" className="back-to" onClick={() => it.pick(null)}><Way back />{it.view === 'year' ? it.month.slice(0, 4) : monthName(it.month, it.today)}</button>
    {!it.came.length && <p className="money-none">Nothing came in. Like “got 5000 from papa”.</p>}
    <ul className="money-list" data-scroll>{it.came.map((s) => <Plain key={s.id} it={it} id={s.id} name={s.what} note={`${dayName(s.date, it.today)}, ${kindName(s.kind, 'in').toLowerCase()}`} sum={it.text(cents(s.amount))} />)}</ul>
  </section>
)

/** Who owes whom, and what is still due. What there is none of isn't mentioned. */
export function Beside({ it }: { it: Money }) {
  const open = [...it.balances.values()].filter((b) => b.sum).sort((a, b) => Math.abs(b.sum) - Math.abs(a.sum))
  if (!open.length && !it.coming.length) return null
  return (
    <div className="money-beside" data-one={!open.length || !it.coming.length || undefined}>
      {open.length > 0 && (
        <section className="money-part">
          <h2>Who owes whom</h2>
          <ul className="money-list" data-scroll>
            {open.map((b) => <li key={fold(b.who)} className="money-row"><button type="button" className="row-main two" data-person={fold(b.who)} onClick={() => !closing.now && it.setOpen({ is: 'person', id: fold(b.who) })}><b>{b.sum > 0 ? nameText(b.who) : 'You'}</b><span>{it.text(Math.abs(b.sum))}</span><small>{b.sum > 0 ? 'owes you' : `owe ${nameText(b.who)}`}</small></button></li>)}
          </ul>
        </section>
      )}
      {it.coming.length > 0 && (
        <section className="money-part">
          <h2>Coming up</h2>
          <ul className="money-list" data-scroll>{it.coming.map((d) => <Coming key={`${d.bill.id} ${d.date} ${d.bill.amount}`} it={it} due={d} />)}</ul>
        </section>
      )}
    </div>
  )
}
/** A bill that is open. Its amount can be typed over for this one time. */
function Coming({ it, due }: { it: Money; due: Due }) {
  const [amount, setAmount] = useState(cents(due.bill.amount))
  const date = fromKey(due.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return (
    <li className="money-row coming">
      <button type="button" className="row-main two" data-bill={due.bill.id} aria-label={`${due.bill.what}, due ${date}. Open it`} onClick={() => !closing.now && it.setOpen({ is: 'bill', id: due.bill.id })}><b>{due.bill.what}</b><small>{due.date === it.today ? 'Today' : date}</small></button>
      <Num value={amount} sign={it.sign} label={`What ${due.bill.what} is this time`} onSet={setAmount} />
      <button type="button" className="paid" aria-label={`${due.bill.what} is paid`} {...still} onClick={() => it.pay(due, amount / 100)}>Paid</button>
    </li>
  )
}
