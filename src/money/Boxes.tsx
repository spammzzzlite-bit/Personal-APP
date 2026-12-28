import { useEffect, useRef, useState, type ReactNode } from 'react'
import { addDays, dayText } from '../data/dates'
import type { Bill, Spend } from '../data/format'
import { Choice, Fact, still } from '../calendar/Answers'
import { Bubble } from '../calendar/Bubble'
import { MonthGrid } from '../calendar/MonthGrid'
import { Cross } from '../desk/kit'
import { byTab } from '../health/useDays'
import { clockText } from '../health/workouts'
import type { Stage } from '../layout'
import { incomes, kindName, kinds } from './kinds'
import { closing } from './Month'
import { Num } from './Num'
import { dayName, everyText, shareText } from './say'
import { cents, duesOf, evenPart, fold, listText, money, moneyText, nameText, oweText, ownOf, type Balance } from './sums'
import type { Money, Open } from './useMoney'

interface Props { stage: Stage; it: Money }

/** The one small box, beside what you clicked. A click elsewhere only closes it. */
function Box({ stage, it, open, label, children }: Props & { open: Open; label: string; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  // Whoever came with the keyboard goes on in it, and is back where they were afterwards.
  useEffect(() => {
    if (!byTab()) return
    const was = document.activeElement as HTMLElement | null
    el.current?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true })
    return () => { if (was?.isConnected) was.focus({ preventScroll: true }) }
  }, [])
  const own = `[data-${open.is}="${CSS.escape(open.id)}"]`
  return (
    <Bubble
      stage={stage} subject={`${open.is} ${open.id}`} label={label} selector={`.money-world ${open.is === 'spend' ? '.box-anchor' : `button${own}, .money-column ${own}`}`} otherwise={`.money-column ${own}`}
      onAway={() => {
        closing.now = true
        window.addEventListener('pointerup', () => setTimeout(() => (closing.now = false)), { once: true })
        it.setOpen(null)
      }}
    >
      <div ref={el} className="box money-box">{children}</div>
    </Bubble>
  )
}
const Close = ({ it }: { it: Money }) => <button type="button" className="bubble-close" aria-label="Close" onClick={() => it.setOpen(null)}><Cross /></button>
/** Its name, to type over. It counts when you leave it or press Enter. */
function Name({ value, label, onSet }: { value: string; label: string; onSet: (text: string) => void }) {
  return (
    <input
      key={value} defaultValue={value} maxLength={120} spellCheck={false} autoComplete="off" aria-label={label}
      onBlur={(e) => { const t = e.target.value.trim(); if (t && t !== value) onSet(t); else e.target.value = value }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        if (e.key === 'Escape') e.currentTarget.value = value
        e.currentTarget.blur()
      }}
    />
  )
}

/** Something you paid for, or that came in. What you change counts at once. */
export function SpendBox({ stage, it, spend: s }: Props & { spend?: Spend }) {
  const [open, setOpen] = useState<string | null>(null)
  if (!s) return null
  const { sign, today, text } = it
  const own = ownOf(s)
  const out = s.way === 'out'
  const f = { open, setOpen }
  const share = out ? shareText(s, own, sign) : null
  const owed = s.paidBy ? (own ? `You owe ${nameText(s.paidBy)} ${text(own)}` : null) : s.split?.length ? s.split.map((p) => `${nameText(p.who)} owes you ${text(cents(p.part))}`).join(', ') : null
  const withs = [...(s.paidBy && !s.split?.some((p) => fold(p.who) === fold(s.paidBy!)) ? [s.paidBy] : []), ...(s.split ?? []).map((p) => p.who)]
  const facts = [s.time && `At ${clockText(s.time)}`, share, owed].filter(Boolean)
  return (
    <Box stage={stage} it={it} open={{ is: 'spend', id: s.id }} label={s.what}>
      <div className="box-name"><Name value={s.what} label="What it was" onSet={(what) => it.change(s, { what })} /><Close it={it} /></div>
      <div className="asks">
        <div className="facts">
          <Num className="fact-num" value={cents(s.amount)} sign={sign} label={out ? 'All that was paid' : 'What came in'} onSet={(c) => it.change(s, resized(s, c))} />
          <Fact {...f} id="day" label={`Day: ${dayName(s.date, today)}`}>{dayName(s.date, today)}</Fact>
          <Fact {...f} id="kind" label={`What it is: ${kindName(s.kind, s.way)}`}>{kindName(s.kind, s.way)}</Fact>
          {out && <Fact {...f} id="with" label={withs.length ? `Shared with ${listText(withs)}` : 'Not shared'}>{withs.length ? `With ${withs.length > 2 ? `${withs.length} others` : listText(withs)}` : 'Only you'}</Fact>}
        </div>
        {open === 'day' && <MonthGrid value={s.date} today={today} max={today} busy={(d) => it.days.has(d)} onPick={(date) => { setOpen(null); it.change(s, { date }) }} />}
        {open === 'kind' && <div className="choices">{(out ? kinds : incomes).map((k) => <Choice key={k.id} on={s.kind === k.id} onClick={() => { setOpen(null); it.change(s, { kind: k.id }) }}>{k.name}</Choice>)}</div>}
        {open === 'with' && <Sharing it={it} s={s} withs={withs} />}
      </div>
      {facts.length > 0 && <p>{facts.join('. ')}.</p>}
      <div className="acts">
        <button type="button" className="act" onClick={() => it.drop(s)}>Delete</button>
        {out && own > 0 && <button type="button" className="act" onClick={() => { it.setOpen(null); if (it.gone.has(s.id)) it.putBack({ by: 'thing', id: s.id }); else it.lift({ by: 'thing', id: s.id }) }}>{it.gone.has(s.id) ? 'Put back' : 'See the month without it'}</button>}
      </div>
    </Box>
  )
}
/** Another amount for all of it. What was shared evenly stays even. Otherwise the others keep their parts, as far as they fit. */
function resized(s: Spend, all: number): Partial<Spend> {
  const split = s.split
  if (!split?.length) return { amount: money(all) }
  const was = cents(s.amount)
  const even = split.every((p) => cents(p.part) === evenPart(was, split.length))
  const whole = split.length > 0 && ownOf(s) === 0
  const theirs = split.reduce((sum, p) => sum + cents(p.part), 0)
  if (even) return { amount: money(all), split: split.map((p) => ({ ...p, part: money(evenPart(all, split.length)) })) }
  if (!whole && theirs <= all) return { amount: money(all) }
  let left = all
  const parts = split.map((p, i) => { const c = i === split.length - 1 ? left : Math.floor((all * cents(p.part)) / theirs); left -= c; return { ...p, part: money(c) } })
  return { amount: money(all), split: parts }
}

/** With whom, who paid, and what everyone's part is. */
function Sharing({ it, s, withs }: { it: Money; s: Spend; withs: string[] }) {
  const [typed, setTyped] = useState('')
  const all = cents(s.amount)
  const own = ownOf(s)
  const evenly = (who: string[]) => (who.length ? who.map((w) => ({ who: w, part: money(evenPart(all, who.length)) })) : undefined)
  const set = (who: string[]) => it.change(s, { split: evenly(who), paidBy: s.paidBy && who.some((w) => fold(w) === fold(s.paidBy!)) ? s.paidBy : undefined })
  const toggle = (who: string) => set(withs.some((w) => fold(w) === fold(who)) ? withs.filter((w) => fold(w) !== fold(who)) : [...withs, who])
  const add = () => {
    const who = typed.trim().slice(0, 40)
    setTyped('')
    if (who && !withs.some((w) => fold(w) === fold(who))) set([...withs, it.people.find((p) => fold(p) === fold(who)) ?? who])
  }
  const list = [...withs, ...it.people.filter((p) => !withs.some((w) => fold(w) === fold(p)))].slice(0, Math.max(6, withs.length))
  const parts = s.split ?? []
  const part = (who: string, c: number) => {
    const others = parts.reduce((sum, p) => sum + (p.who === who ? 0 : cents(p.part)), 0)
    it.change(s, { split: parts.map((p) => (p.who === who ? { ...p, part: money(Math.min(c, all - others)) } : p)).filter((p) => p.part > 0) })
  }
  const mine = (c: number) => {
    const rest = all - Math.min(c, all)
    const each = Math.floor(rest / parts.length)
    it.change(s, { split: rest ? parts.map((p, i) => ({ ...p, part: money(i ? each : rest - each * (parts.length - 1)) })) : undefined })
  }
  return (
    <div className="sharing">
      <div className="choices">
        {list.map((p) => <Choice key={fold(p)} on={withs.includes(p)} onClick={() => toggle(p)}>{nameText(p)}</Choice>)}
        <input
          className="room-field" value={typed} maxLength={40} placeholder={list.length ? 'Someone else' : 'A name'} aria-label="With whom" autoComplete="off" spellCheck={false} onChange={(e) => setTyped(e.target.value)} onBlur={add}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); add() } }}
        />
      </div>
      {withs.length > 0 && (
        <>
          <div className="parts-row">
            <span>You<Num none value={own} sign={it.sign} label="Your part" onSet={mine} /></span>
            {parts.map((p) => <span key={fold(p.who)}>{nameText(p.who)}<Num none value={cents(p.part)} sign={it.sign} label={`The part of ${nameText(p.who)}`} onSet={(c) => part(p.who, c)} /></span>)}
          </div>
          <div className="choices"><small>Paid by</small><Choice on={!s.paidBy} onClick={() => it.change(s, { paidBy: undefined })}>You</Choice>{withs.map((w) => <Choice key={fold(w)} on={!!s.paidBy && fold(s.paidBy) === fold(w)} onClick={() => it.change(s, { paidBy: w })}>{nameText(w)}</Choice>)}</div>
        </>
      )}
    </div>
  )
}

/** Something that comes again and again. */
export function BillBox({ stage, it, bill: b }: Props & { bill?: Bill }) {
  const [open, setOpen] = useState<string | null>(null)
  if (!b) return null
  const { today, sign } = it
  const due = it.coming.find((d) => d.bill.id === b.id)
  const next = due?.date ?? duesOf(b, today, addDays(today, 400))[0]
  const f = { open, setOpen }
  return (
    <Box stage={stage} it={it} open={{ is: 'bill', id: b.id }} label={b.what}>
      <div className="box-name"><Name value={b.what} label="Name of the bill" onSet={(what) => it.changeBill(b, { what })} /><Close it={it} /></div>
      <div className="asks">
        <div className="facts">
          <Num className="fact-num" value={cents(b.amount)} sign={sign} label="How much it is" onSet={(c) => it.changeBill(b, { amount: money(c) })} />
          <Fact {...f} id="every" label={`How often: every ${b.every}`}>{{ week: 'Every week', month: 'Every month', year: 'Every year' }[b.every]}</Fact>
          {next && <Fact {...f} id="next" label={`Due ${dayText(next, today)}`}>{dayName(next, today)}</Fact>}
          <Fact {...f} id="kind" label={`What it is: ${kindName(b.kind)}`}>{kindName(b.kind)}</Fact>
        </div>
        {open === 'every' && <div className="choices">{(['week', 'month', 'year'] as const).map((e) => <Choice key={e} on={b.every === e} onClick={() => { setOpen(null); it.changeBill(b, { every: e, ...(next ? { from: next } : {}) }) }}>{{ week: 'Every week', month: 'Every month', year: 'Every year' }[e]}</Choice>)}</div>}
        {open === 'next' && <MonthGrid value={next} today={today} min={addDays(today, -25)} onPick={(from) => { setOpen(null); it.changeBill(b, { from, off: [] }) }} />}
        {open === 'kind' && <div className="choices">{kinds.map((k) => <Choice key={k.id} on={b.kind === k.id} onClick={() => { setOpen(null); it.changeBill(b, { kind: k.id }) }}>{k.name}</Choice>)}</div>}
      </div>
      <p>{everyText(b).replace(/^./, (c) => c.toUpperCase())}. What you change here holds from the next time on.</p>
      <div className="acts">
        {due && <button type="button" className="solid" onClick={() => it.pay(due)}>Paid</button>}
        {due && <button type="button" className="act" onClick={() => it.skip(due)}>Not this time</button>}
        <button type="button" className="act" onClick={() => it.stop(b)}>Stop for good</button>
      </div>
    </Box>
  )
}

/** What is open between you and someone, what it is made of, and settling it. */
export function PersonBox({ stage, it, balance: b }: Props & { balance?: Balance }) {
  const [part, setPart] = useState<number | null>(null)
  if (!b) return null
  const { sign, today, text } = it
  const open = Math.abs(b.sum)
  const amount = part ?? open
  const got = b.sum > 0
  return (
    <Box stage={stage} it={it} open={{ is: 'person', id: fold(b.who) }} label={oweText(b.who, b.sum, sign)}>
      <div className="box-name"><h2>{oweText(b.who, b.sum, sign)}</h2><Close it={it} /></div>
      <ul className="owes-of" data-scroll>
        {b.of.slice(0, 40).map((x) => {
          const spend = it.spends.find((s) => s.id === x.id)
          return (
            <li key={x.id}>
              <button type="button" disabled={!spend} onClick={() => spend && it.setOpen({ is: 'spend', id: x.id })}><b>{x.what}</b><small>{dayName(x.date, today)}</small><span>{x.by > 0 ? '+' : ''}{moneyText(x.by, sign)}</span></button>
              {!spend && <button type="button" className="lift-drop" aria-label={`Take out ${x.what}`} onClick={() => it.dropSettle(x.id)}><Cross /></button>}
            </li>
          )
        })}
      </ul>
      {open > 0 && (
        <div className="acts">
          <Num className="fact-num" value={amount} sign={sign} label={got ? 'What you got back' : 'What you gave back'} onSet={setPart} />
          <button type="button" className="solid" {...still} onClick={() => it.settle(b.who, amount, got ? 'got' : 'gave')}>{amount === open ? 'Settled' : amount < open ? `${text(amount)} of it settled` : `${text(amount)} settled`}</button>
        </div>
      )}
      {open === 0 && <p>Nothing is open.</p>}
    </Box>
  )
}
