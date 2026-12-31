import { useMemo, useState, type CSSProperties } from 'react'
import { fromKey } from '../data/dates'
import { still } from '../calendar/Answers'
import { Way } from '../desk/kit'
import { Drop } from '../health/Drop'
import type { Stage } from '../layout'
import { wide } from './flight'
import { closing, takeHold } from './hand'
import { kindName } from './kinds'
import { fitting, smallName, stripOf } from './now'
import { Num } from './Num'
import { times } from './say'
import { cents, fold, groupsOf, nameText, sameLift, type Balance, type Due, type Lift } from './sums'
import type { Money } from './useMoney'

/* What stands under the stairs: where it went, as one strip, and what is open between you and others. */

/** What of the month or the year is spent on what, the most first. A click goes into one, a pull takes it out of the month. */
function useStrip(it: Money, width: number, two: boolean) {
  const { things, at, text, deep, near } = it
  const inside = at?.by === 'kind' ? at.id : null
  const groups = useMemo(() => {
    const own = things.filter((t) => t.own > 0 && (!inside || t.kind === inside))
    return inside ? groupsOf(own, (t) => it.place(t.what), (t) => it.placeName(it.place(t.what))) : groupsOf(own, (t) => t.kind, (t) => kindName(t.kind))
  }, [things, inside, it.place, it.placeName]) // eslint-disable-line react-hooks/exhaustive-deps
  const { all, small } = useMemo(() => stripOf(groups, width, text, deep, two), [groups, width, text, deep, two])
  const by = inside ? ('name' as const) : ('kind' as const)
  /** What isn't out of the month, also not with something it belongs to. */
  const left = useMemo(() => new Set(things.filter((t) => t.own > 0 && !it.gone.has(t.id)).map((t) => (inside ? it.place(t.what) : t.kind))), [things, it.gone, inside, it.place]) // eslint-disable-line react-hooks/exhaustive-deps
  const thing = near ? things.find((t) => t.id === near) : undefined
  /** The stretch the thing under the pointer belongs to. */
  const meant = thing ? (inside ? it.place(thing.what) : thing.kind) : null
  return { inside, groups, all, small, by, meant, here: left }
}
/** What the way back takes of the strip. */
const BACK = 134
export function Where({ it, stage, width, two = false }: { it: Money; stage: Stage; width: number; /** Narrow: the amount under its name, and the way back above. */ two?: boolean }) {
  const back = it.at?.by === 'kind' || it.deep > 0
  const room = back && !two ? width - BACK : width
  const { inside, all, small, by, meant, here } = useStrip(it, room, two)
  if (!all.length) return null
  return (
    <section className="where" aria-label="Where it went">
      {back && <button type="button" className="where-back" aria-label={it.deep ? 'Back to the larger ones' : 'Back to everything'} {...still} onClick={() => (it.deep ? it.setDeep(0) : it.pick(null))}><Way back />{inside ? kindName(inside) : 'All'}</button>}
      <ul style={{ width: room }}>
        {all.map((s, i) => {
          const g = s.group
          const lift: Lift | null = g && { by, id: g.key }
          const out = !!lift && it.lifts.some((l) => sameLift(l, lift))
          const name = g?.name ?? smallName
          const point = (on: boolean) => g && it.setPointed(on ? { by, id: g.key } : null)
          const go = () => (!g ? it.setDeep(small) : by === 'kind' ? it.pick({ by, id: g.key }) : it.write(`/${g.name}`))
          return (
            <li key={g?.key ?? '*'} data-gone={(!!g && !here.has(g.key)) || undefined} data-meant={(!!g && meant === g.key) || undefined} data-last={(i === all.length - 1 && i > 0) || undefined} style={{ left: s.x, width: s.wide } as CSSProperties} onPointerEnter={() => point(true)} onPointerLeave={() => point(false)}>
              <button type="button" className="went" data-kind={g?.key} aria-label={`${name}, ${it.text(s.sum)}${g && by === 'name' ? `, ${times(g.times)}. Show each time` : g ? '. Go into it' : '. Show them'}`}
                onPointerDown={(e) => { e.preventDefault(); if (lift && !out) takeHold(e, stage, it, lift) }} onClick={go} onFocus={() => point(true)} onBlur={() => point(false)}
                onKeyDown={(e) => { if (e.key === ' ' && lift) { e.preventDefault(); if (out) it.putBack(lift); else it.lift(lift) } }}
              ><i /><span><b>{name}</b> {it.text(s.sum)}</span></button>
              {lift && (out || here.has(g!.key)) && <button type="button" className="went-out" aria-label={out ? `Put ${name} back` : `See it without ${name}`} title={out ? 'Put it back' : 'See it without this'} {...still} onClick={() => (out ? it.putBack(lift) : it.lift(lift))}><svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true"><path d={out ? 'M7.5 2V9.500M4.200 6.400L7.500 9.700L10.800 6.400M2.500 13H12.500' : 'M7.500 9.700V2.200M4.200 5.500L7.500 2.200L10.800 5.500M2.500 13H12.500'} /></svg></button>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Someone, and what is open between you. One click settles all of it; type over the amount for a part. */
export function Friend({ it, b }: { it: Money; b: Balance }) {
  const open = Math.abs(b.sum)
  const [part, setPart] = useState<number | null>(null)
  const got = b.sum > 0
  const amount = Math.min(part ?? open, 10 ** 12)
  const pay = (c: number) => { setPart(null); it.settle(b.who, c, got ? 'got' : 'gave') }
  return (
    <span className="open-one">
      <button type="button" className="open-name" data-person={fold(b.who)} aria-label={`${nameText(b.who)}. What it is made of`} onClick={() => !closing.now && it.setOpen({ is: 'person', id: fold(b.who) })}>{got ? <><b>{nameText(b.who)}</b> owes you</> : <>You owe <b>{nameText(b.who)}</b></>}</button>
      <Num value={amount} sign={it.sign} label={got ? `What ${nameText(b.who)} gave back` : `What you gave ${nameText(b.who)} back`} onSet={setPart} onEnter={pay} />
      <button type="button" className="open-do" aria-label={got ? `${nameText(b.who)} paid it back` : `You paid ${nameText(b.who)} back`} {...still} onClick={() => pay(amount)}>Paid back</button>
    </span>
  )
}
export const friendsOf = (it: Money) => [...it.balances.values()].filter((b) => b.sum).sort((a, b) => Math.abs(b.sum) - Math.abs(a.sum))

/** A bill that is open. Its amount can be typed over for this one time. */
export function Bill({ it, due, day }: { it: Money; due: Due; /** Say which day it is due, where nothing else does. */ day?: boolean }) {
  const [amount, setAmount] = useState(cents(due.bill.amount))
  const date = due.date === it.today ? 'Today' : fromKey(due.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const { what } = due.bill
  return (
    <span className="open-one">
      <button type="button" className="open-name" data-bill={due.bill.id} title={what} aria-label={`${what}, due ${date}. Open it`} onClick={() => !closing.now && it.setOpen({ is: 'bill', id: due.bill.id })}><b>{what.length > 24 ? `${what.slice(0, 22).trimEnd()}…` : what}</b>{day && ` ${date}`}</button>
      <Num value={amount} sign={it.sign} label={`What ${what} is this time`} onSet={setAmount} />
      <button type="button" className="open-do" aria-label={`${what} is paid`} {...still} onClick={() => it.pay(due, amount / 100)}>Paid</button>
    </span>
  )
}
/** The bills the stairs don't show, because they are due after this month or you are looking at another one. */
export const laterOf = (it: Money) => it.coming.filter((d) => it.view === 'year' || !it.ahead.some((a) => a.bill.id === d.bill.id && a.date === d.date))

const BESIDE = 118
/** Who owes whom, and what is due after this month, on one line. Those there is no room for are one click away. */
export function Between({ it, room }: { it: Money; room: number }) {
  const [open, setOpen] = useState(false)
  const friends = friendsOf(it)
  const bills = laterOf(it)
  const all = [
    ...friends.map((b) => ({ key: `p ${fold(b.who)}`, wide: wide(`${b.sum > 0 ? '' : 'You owe '}${nameText(b.who)}${b.sum > 0 ? ' owes you' : ''} ${it.text(Math.abs(b.sum))}`, 15) + BESIDE, is: <Friend it={it} b={b} />, bill: false })),
    ...bills.map((d) => ({ key: `b ${d.bill.id} ${d.date} ${d.bill.amount}`, wide: wide(`${d.bill.what.slice(0, 24)} Dec 22 ${it.text(cents(d.bill.amount))}`, 15) + BESIDE - 36, is: <Bill it={it} due={d} day />, bill: true })),
  ]
  if (!all.length) return null
  const n = fitting(all.map((x) => x.wide), room, 34)
  return (
    <div className="open-row" role="group" aria-label="Who owes whom, and what is still due">
      {all.slice(0, n).map((x, i) => <span key={x.key} className="open-row-one" data-first={(x.bill && !all[i - 1]?.bill) || undefined}>{x.is}</span>)}
      {n < all.length && (
        <span className="answer">
          <button type="button" className="quiet" aria-expanded={open} {...still} onClick={() => setOpen(!open)}>Others</button>
          {open && <Drop label="The others" onClose={() => setOpen(false)}><div className="other-ones" data-scroll>{all.slice(n).map((x) => <div key={x.key}>{x.is}</div>)}</div></Drop>}
        </span>
      )}
    </div>
  )
}
