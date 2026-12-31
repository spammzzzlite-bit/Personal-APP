import { useState, type ReactNode } from 'react'
import { Choice, still } from '../calendar/Answers'
import { Cross, Line } from '../desk/kit'
import type { PanelProps } from '../desk/module'
import { Drop } from '../health/Drop'
import { Said, Unreadable } from '../health/Said'
import { useSomewhere } from '../health/useDays'
import { Roll } from '../Roll'
import { EDGE } from './flight'
import { useHand, type Hand } from './hand'
import { incomes, kindName, kinds, kindWord } from './kinds'
import { forDays } from './now'
import { dayName, times } from './say'
import { cents, fold, monthName, monthOf, nameText, nth, sumOf, type Lift } from './sums'
import type { Money } from './useMoney'

/** The ground of Money: what is left and until when, one line to write in, and what you buy at this hour. */
export function MoneyPanel({ it, stage, title, onBackups }: PanelProps & { it: Money }) {
  useSomewhere('.money-band h1')
  if (it.store.problem) return <Unreadable store={it.store} title={title} onBackups={onBackups} />
  return (
    <div className="money-band" style={{ width: stage.w - 2 * EDGE }}>
      <Head it={it} title={title} />
      <div className="money-say">
        <Write it={it} />
        <Under it={it} />
      </div>
    </div>
  )
}
/** Under the line: what it was read as, what was found, or what you often buy at this hour. */
export const Under = ({ it }: { it: Money }) => (it.parts.length ? <Reads it={it} /> : it.query ? <Found it={it} /> : it.query === null && !it.words.trim() ? <Usuals it={it} /> : null)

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
  if (!total && !it.left) return { h1: plain(`Nothing ${month === it.current && view === 'month' ? 'yet ' : ''}in ${name}`), p: income ? <InWord it={it} /> : 'What you write down stands here at once.' }
  const { left } = it
  const upto = month === it.current ? Number(today.slice(8)) - 1 : null
  const inWord = income > 0 && <><InWord it={it} /> </>
  // What is still to come this month is known: it is on your list.
  const to = month === it.current && view === 'month' && it.due > 0 ? ` ${it.ahead.length < 3 ? `${it.ahead.map((d) => `${d.bill.what} ${text(cents(d.bill.amount))}`).join(' and ')} ${it.ahead.length > 1 ? 'are' : 'is'}` : `${text(it.due)} of bills is`} still to come.` : ''
  if (left && view === 'month' && left.sum > 0) return { h1: head(left.sum, ` ${forDays(left.days)}`), p: <>{inWord}{left.of === 'limit' ? `${text(total)} of ${text(left.pot)} spent.` : `${text(total)} spent.`}{to}</> }
  const used = limit !== null && view === 'month' ? (total > limit ? `${text(total - limit)} over your limit of ${text(limit)}.` : `All of your ${text(limit)} limit.`) : ''
  return {
    h1: head(total, ` in ${name}`),
    p: <>{inWord}{used}{to || (!used && !it.said && view === 'month' && upto !== null) ? to || compared(it, upto!) : ''}{!income && !used && !to && !it.lastClimb.at(-1) ? `${things.length} thing${things.length > 1 ? 's' : ''} written down, in ${sign}.` : ''}</>,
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
      className="money-write" data-long={sign.length > 1 || undefined} data-day={(it.pinned && it.pinned !== it.today) || undefined}
      // From the empty line down to what you often buy.
      onKeyDown={(e) => { if (e.key === 'ArrowDown' && !it.words) { e.preventDefault(); (e.currentTarget.parentElement?.querySelector('.usuals button') as HTMLElement | null)?.focus() } }}
      // Lines from a note stay things of their own.
      onPaste={(e) => {
        const pasted = e.clipboardData.getData('text').trim()
        if (!/\n/.test(pasted) || !(e.target as HTMLElement).matches('[data-line]')) return
        e.preventDefault()
        it.write([it.words.trim(), pasted.replace(/\s*[\r\n]+\s*/g, ', ')].filter(Boolean).join(', ').slice(0, 300))
      }}
    >
      {it.pinned && it.pinned !== it.today && <button type="button" className="write-for" aria-label={`For ${dayName(it.pinned, it.today)}. Back to today`} {...still} onClick={() => it.pin(null)}>{dayName(it.pinned, it.today)}<Cross /></button>}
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

/** What you buy again and again, at this hour. One click writes it down, and Undo takes it back. */
export function Usuals({ it }: { it: Money }) {
  if (!it.usuals.length) return null
  return (
    <div className="usuals" role="group" aria-label="What you often buy. A click writes it down">
      {it.usuals.map((u) => <button key={u.key} type="button" title="Write it down" onClick={() => it.again(u)}><b>{u.what}</b><span>{it.text(u.amount)}</span></button>)}
    </div>
  )
}

/** What was understood, before anything is saved. The kind is one click, everything supposed is said. */
export function Reads({ it }: { it: Money }) {
  const [open, setOpen] = useState<number | null>(null)
  const sum = it.parts.reduce((n, p) => n + (p.is === 'spend' ? p.amount - p.split.reduce((s, x) => s + x.part, 0) : 0), 0)
  const shown = it.parts.map((p, i) => ({ p, i, said: it.reads[i] }))
  return (
    <div className="reads" data-many={it.parts.length > 3 || undefined} data-scroll role="status" aria-label="What it was read as">
      <ul>
        {shown.map(({ p, i, said }) => {
          if (p.is === 'puzzle' || !said) return <li key={i} data-puzzle><div><b>{p.words}</b></div><small>{p.is === 'puzzle' && p.why}{p.is === 'puzzle' && it.spends.some((s) => fold(s.what).includes(fold(p.words)) && fold(p.words)) && <button type="button" className="quiet" {...still} onClick={() => it.write(`/${p.words}`)}>Look for it instead</button>}</small></li>
          const { kind } = said
          return (
            <li key={i}>
              <div>
                <b>{said.what}</b>
                <span>{it.text(said.amount)}</span>
                {kind && <button type="button" className="read-kind" aria-expanded={open === i} aria-label={`${kindName(kind.id, kind.way)}. Change what it is`} {...still} onClick={() => setOpen(open === i ? null : i)}>{kindName(kind.id, kind.way)}<svg width={9} height={6} viewBox="0 0 10 7" aria-hidden="true"><path d="M1 1.2L5 5.4L9 1.2" /></svg></button>}
              </div>
              {open === i && kind && <div className="choices">{(kind.way === 'in' ? incomes : kinds).map((k) => <Choice key={k.id} on={k.id === kind.id} onClick={() => { it.putKind(kind.way, said.what, k.id); setOpen(null) }}>{k.name}</Choice>)}</div>}
              {said.notes.length > 0 && <small>{said.notes.join(' ')}{p.is === 'spend' && !p.paidBy && p.split.filter((x) => !it.people.some((w) => fold(w) === fold(x.who))).map((x) => <button key={x.who} type="button" className="quiet" {...still} onClick={() => it.noOne(x.who)}>{nameText(x.who)} isn’t a person</button>)}</small>}
            </li>
          )
        })}
      </ul>
      {it.parts.filter((p) => p.is === 'spend').length > 1 && <p className="reads-sum">{it.text(sum)} yours, all together.</p>}
    </div>
  )
}

/** Everything your words are found in, the latest first. A click opens its day. */
export function Found({ it }: { it: Money }) {
  const list = it.spends.filter((s) => it.lit?.has(s.id)).sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))
  return (
    <ul className="found" data-scroll aria-label="Where these words are">
      {!list.length && <li className="money-none">Nothing has these words.</li>}
      {list.slice(0, 80).map((s) => <li key={s.id}><button type="button" onClick={() => it.see(s.id)}><b>{s.what}</b><small>{dayName(s.date, it.today)}{s.split || s.paidBy ? `, ${it.text(cents(s.amount))} in all` : ''}</small><span>{s.way === 'in' ? '+' : ''}{it.text(s.way === 'in' ? cents(s.amount) : it.all.find((t) => t.id === s.id)?.own ?? 0)}</span></button></li>)}
    </ul>
  )
}
