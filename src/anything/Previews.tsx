import { aboutOf, nameOf, partName } from '../later/say'
import { siteOf } from '../later/sites'
import { useMemo, type ReactNode } from 'react'
import type { Slip, Bill, Find, Lead, Spend } from '../data/format'
import { addDays, dayText } from '../data/dates'
import { piecesOf } from '../college/beam'
import { num, own } from '../college/read'
import { inDays } from '../college/study'
import { sumOf, type Course, type Ifs } from '../college/sums'
import { clockText } from '../health/workouts'
import { kindName } from '../money/kinds'
import { dayName as moneyDay, everyText, shareText } from '../money/say'
import { cents, duesOf, fold, nameText, oweText, ownOf } from '../money/sums'
import { dayName, inOrder, isOpen, saidWay } from '../outreach/leads'
import { stageOf } from '../outreach/stages'
import { axisFor, hanging, knotsOf, lively, reach, strands, xOf } from '../outreach/strands'
import { stretchOf } from '../patterns/arrange'
import { days as daysText, findingText, moreOrLess, plain, sentence, silence } from '../patterns/say'
import { dayIn } from '../todos/when'
import { Bars, Big, Head, Pair, Part, W } from './bits'
import type { Look } from './look'
import type { World } from './world'

/* What is chosen, or would be saved, for College, Money, Outreach and Patterns: the drawing of their page, small. */

const before = (date: string, days: number) => Array.from({ length: days }, (_, i) => addDays(date, i - days + 1))

/* ---------- Money ---------- */

const spentOn = ({ money: { days } }: World, date: string) => (days.get(date) ?? []).reduce((sum, t) => sum + t.own, 0)
/** Your own part of each of seven days. `add` is what would be new on them. */
function Week({ world, date, add }: { world: World; date: string; add?: Map<string, number> }) {
  const days = before(date, 7)
  return <Bars days={days} values={days.map((d) => spentOn(world, d) + (add?.get(d) ?? 0))} was={add ? spentOn(world, date) : undefined} />
}
export function MoneyPane({ look: { parts, reads, left }, world }: { look: Extract<Look, { is: 'money' }>; world: World }) {
  const { money: { text }, today } = world
  const add = new Map<string, number>()
  for (const p of parts) if (p.is === 'spend') add.set(p.date, (add.get(p.date) ?? 0) + p.amount - p.split.reduce((sum, x) => sum + x.part, 0))
  const date = [...add.keys()].sort().at(-1)
  const was = date ? spentOn(world, date) : 0
  return (
    <>
      {date && <Part name={`Spent ${dayIn(date, today)}`}><Big then={was ? text(was + add.get(date)!) : undefined}>{text(was || add.get(date)!)}</Big><Week world={world} date={date} add={add} /></Part>}
      {parts.length > 0 && (
        <Part name={date ? 'New' : parts[0].is === 'bill' ? 'A bill' : parts[0].is === 'income' ? 'Came in' : parts[0].is === 'limit' ? 'Your limit' : 'Between you'}>
          {reads.map((r, i) => <div key={i}><Pair name={r.what} strong>{text(r.amount)}</Pair>{(parts.length === 1 || r.notes.length > 1) && <p className="any-note">{r.notes.join(' ')}</p>}</div>)}
        </Part>
      )}
      {left && <Part name="Not read yet">{left.map((w) => <p key={w} className="any-note">“{w}”</p>)}</Part>}
    </>
  )
}
export function SpendPane({ spend: s, world, children }: { spend: Spend; world: World; children?: ReactNode }) {
  const { money: { text, sign }, today } = world
  const shared = shareText(s, ownOf(s), sign)
  const when = [dayIn(s.date, today), s.time && clockText(s.time)].filter(Boolean).join(', ')
  return (
    <>
      <Head title={s.what} note={`${kindName(s.kind, s.way)}, ${when}`} />
      <Big>{s.way === 'in' ? '+' : ''}{text(cents(s.amount))}</Big>
      {shared && <p className="any-note">{shared}.</p>}
      {s.way === 'out' && <Part name={`${text(spentOn(world, s.date))} spent ${dayIn(s.date, today).replace(/^(?=\p{Lu})/u, 'on ')}`}><Week world={world} date={s.date} /></Part>}
      {children}
    </>
  )
}
export function BillPane({ bill: b, world }: { bill: Bill; world: World }) {
  const { money: { text, coming, spends }, today } = world
  const due = coming.find((d) => d.bill.id === b.id)?.date ?? duesOf(b, today, addDays(today, 400)).find((d) => !spends.some((s) => s.bill === b.id && s.due === d))
  const paid = spends.filter((s) => s.bill === b.id).sort((a, z) => z.date.localeCompare(a.date)).slice(0, 4)
  return (
    <>
      <Head title={b.what} note={`A bill, ${everyText(b)}${b.until ? `, until ${dayText(b.until, today)}` : ''}`} />
      <Big>{text(cents(b.amount))}</Big>
      {due && <Part name="Next"><Pair name="Due" strong>{moneyDay(due, today)}</Pair></Part>}
      {paid.length > 0 && <Part name="Paid">{paid.map((s) => <Pair key={s.id} name={moneyDay(s.date, today)}>{text(cents(s.amount))}</Pair>)}</Part>}
    </>
  )
}
export function PersonPane({ who, world }: { who: string; world: World }) {
  const { money: { balances, spends, text, sign }, gym: { store: { settles } }, today } = world
  const key = fold(who)
  const all = [
    ...spends.filter((s) => fold(s.paidBy ?? '') === key || s.split?.some((p) => fold(p.who) === key)).map((s) => ({ id: s.id, date: s.date, what: s.what, amount: s.amount })),
    ...settles.filter((s) => fold(s.who) === key).map((s) => ({ id: s.id, date: s.date, what: s.way === 'got' ? `From ${nameText(who)}` : `To ${nameText(who)}`, amount: s.amount })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  return (
    <>
      <Head title={nameText(who)} note={`${oweText(who, balances.get(key)?.sum ?? 0, sign)}.`} />
      <Part name="Between you">{all.slice(0, 7).map((x) => <Pair key={x.id} name={<>{x.what}<small>{moneyDay(x.date, today)}</small></>}>{text(cents(x.amount))}</Pair>)}</Part>
    </>
  )
}

/* ---------- College ---------- */

/** A subject as its beam: what you have for sure, what is supposed, what is open, and where each grade begins. */
function Beam({ course, ifs, lit, names }: { course: Course; ifs: Ifs; lit?: string; names: string[] }) {
  const sum = sumOf(course, ifs)
  const k = W / Math.max(100, sum.weight, sum.high)
  // Two that begin close to each other share the room of one, and the better one is named.
  let last = Infinity
  return (
    <svg className="any-beam" width={W} height={58} aria-hidden="true">
      {piecesOf(sum, ifs).map((p) => <rect key={`${p.part.id} ${p.kind}`} data-kind={p.kind} data-lit={lit === p.part.id || undefined} data-rest={!p.part.mark || undefined} x={p.x * k + 0.75} y={0.75} width={Math.max(1, p.w * k - 1.5)} height={26} rx={Math.min(4, p.w * k / 3)} />)}
      {course.cuts.map((cut, i) => {
        const x = cut * k
        const named = last - x > 17
        if (named) last = x
        return cut > 0 && <g key={i} data-can={(i >= sum.to && i <= sum.from) || undefined}><path d={`M${x.toFixed(1)} 30v${named ? 7 : 4}`} />{named && <text x={x} y={51}>{names[i]}</text>}</g>
      })}
    </svg>
  )
}
export function BeamPane({ course: c, was, lit, ifs = {}, topics, topic, world }: { course: Course; was?: Course; lit?: string; ifs?: Ifs; topics?: string[]; topic?: string; world: World }) {
  const { college: { scale, coming } } = world
  const names = scale.map((g) => g.name)
  const [sum, old] = [sumOf(c, ifs), was && sumOf(was, {})]
  const exam = coming.find((x) => x.course?.key === c.key)
  const near = lit ? c.marks.findIndex((m) => m.id === lit) : c.marks.length - 1
  const from = Math.max(0, Math.min(near - 3, c.marks.length - 6))
  return (
    <>
      <Head title={c.name} note={[c.credits === null ? '' : `${own(c.credits)} credit${c.credits === 1 ? '' : 's'}`, exam ? `${exam.role === 'exam' ? 'exam' : 'due'} ${inDays(exam.days)}` : ''].filter(Boolean).join(', ')} />
      {topics && <Part name={topics.length === 1 ? 'A new topic' : 'New topics'}>{topics.map((t) => <Pair key={t} name={t} strong />)}</Part>}
      <Part name={sum.supposed ? 'Supposed, of 100' : 'So far, of 100'}><Big then={old && num(old.low) !== num(sum.low) ? num(sum.low) : undefined}>{num(old ? old.low : sum.low)}</Big><Beam course={c} ifs={ifs} lit={lit} names={names} /></Part>
      <p className="any-note">{sum.supposed ? `${sum.settled ? names[sum.from] : `${names[sum.to]} at most`} like that. Nothing of it is saved.` : sum.settled ? `${names[sum.from]}, whatever else comes.` : `${names[sum.to]} is still possible, ${names[sum.from]} is yours already.`}</p>
      {!topics && !topic && c.marks.length > 0 && (
        <Part name="Its marks">
          {c.marks.slice(from, from + 6).map((m) => <Pair key={m.id} name={m.name} strong={m.id === lit}>{m.got !== null ? `${own(m.got)} of ${own(m.most)}` : m.id in ifs ? `if ${own(ifs[m.id])} of ${own(m.most)}` : 'open'}</Pair>)}
          {c.marks.length > 6 && <p className="any-note">and {c.marks.length - 6} more</p>}
        </Part>
      )}
      {!topics && c.topics.length > 0 && (
        <Part name={`${c.topics.filter((t) => t.done).length} of ${c.topics.length} topics done`}>{topic && c.topics.slice(0, 8).map((t) => <Pair key={t.id} name={t.text} strong={t.id === topic}>{t.done ? 'done' : ''}</Pair>)}</Part>
      )}
    </>
  )
}

/** An earlier semester among all of them, and what they come to together. */
export function TermPane({ id, world: { college: { all } } }: { id: string; world: World }) {
  const it = all.steps.find((s) => s.id === id)
  return (
    <>
      <Head title={it?.name ?? 'A semester'} note={it && `${own(it.credits)} credits`} />
      {it && <Big>{it.points.toFixed(2)}</Big>}
      <Part name="All semesters">{all.steps.slice(-8).map((s) => <Pair key={s.id} name={s.name} strong={s.id === id}>{s.points.toFixed(2)}</Pair>)}{all.points !== null && <p className="any-note">Together {all.points.toFixed(2)}, by credits{all.supposed ? ', with what you suppose' : ''}.</p>}</Part>
    </>
  )
}

/* ---------- Outreach ---------- */

const TALL = 78
const short = (t: string) => (t.length > 72 ? `${t.slice(0, 70).trimEnd()}…` : t)
/** The thread of the last four weeks, and two weeks ahead. Above it is what came, below it what you sent. */
function Thread({ lead, today, lit }: { lead: Lead; today: string; lit: number | null }) {
  const axis = axisFor(W, today, 0)
  const [from, to] = reach(lead, axis)
  const next = lead.next && xOf(axis, lead.next.date < today ? today : lead.next.date)
  const mid = TALL / 2 - 6
  return (
    <svg className="any-thread-of" width={W} height={TALL} aria-hidden="true">
      <path className="any-now" d={`M${axis.now.toFixed(1)} 4V${TALL - 16}`} />
      <text x={axis.now} y={TALL - 2}>Today</text>
      <g transform={`translate(0 ${mid})`}>
        {strands(from, isOpen(lead) ? to : Math.min(to, Math.max(from + 4, ...knotsOf(lead, axis, false).map((n) => n.x))), lively(lead, axis), 4, null).map((d, i) => <path key={i} className="any-strand" data-nth={i} d={d} />)}
        {next !== null && next <= W && <><path className="any-ahead" d={hanging(axis.now, next, 9, 6)} /><circle className="any-next" cx={next} cy={9} r={4} /></>}
        {knotsOf(lead, axis, false).map((n) => <g key={n.i} data-way={n.way} data-lit={n.i === lit || undefined}>{n.y !== 0 && <path d={`M${n.x.toFixed(1)} 0V${n.y}`} />}<circle cx={n.x} cy={n.y} r={n.way === 'note' ? 2.4 : 3.6} /></g>)}
      </g>
    </svg>
  )
}
export function LeadPane({ lead: l, was, news, world: { today } }: { lead: Lead; was?: Lead | null; news?: boolean; world: World }) {
  const told = inOrder(l.touches)
  const lit = news ? l.touches.length - 1 : null
  // What is new is always among them, also when it was long ago.
  const last = told.slice(-4)
  const shown = lit !== null && !last.some((t) => t.i === lit) ? [told.find((t) => t.i === lit)!, ...last.slice(1)] : last
  return (
    <>
      <Head title={l.name} note={[l.person, l.role].filter(Boolean).join(', ')} />
      <Thread lead={l} today={today} lit={lit} />
      <p className="any-note">{was && was.stage !== l.stage ? `${stageOf(was.stage).name}, then ${stageOf(l.stage).name.toLowerCase()}` : stageOf(l.stage).name}{l.pay ? `. Pays ${l.pay}` : ''}</p>
      {l.next && <Part name={`Next, ${dayIn(l.next.date, today)}`}><Pair name={l.next.what} strong={was !== undefined && (was?.next?.what !== l.next.what || was?.next.date !== l.next.date)} /></Part>}
      {shown.length > 0 && <Part name="Last">{[...shown].reverse().map((t) => <Pair key={t.i} strong={t.i === lit} name={<>{saidWay[t.way]}{t.text && <small>{short(t.text)}</small>}</>}>{dayName(t.date, today)}</Pair>)}</Part>}
    </>
  )
}

/* ---------- Patterns ---------- */

/** A kept question with its answer, over the days Patterns shows, a year at most. */
export function FindPane({ find: f, world: { patterns: { table, answerTo, shown } } }: { find: Find; world: World }) {
  const { words, all, none, over } = useMemo(() => {
    const q = { rules: f.rules, after: !!f.after }
    const over = stretchOf(table)
    const a = answerTo(table, q, over, shown)
    return { words: plain(sentence(q, a.lit, table)), all: a.clear.slice(0, 4).map((c) => ({ name: moreOrLess(c), ...findingText(c, table) })), none: silence(a, q), over: over.n }
  }, [f, table, answerTo, shown])
  return (
    <>
      <Head title={`${words}${all.length ? ':' : ''}`} note={`From the last ${daysText(over)}`} />
      {all.map((x) => <Part key={x.name} name={x.name}><p className="any-big"><b>{x.lit}</b></p><p className="any-note">{x.others}{x.from && `, ${x.from}`}</p></Part>)}
      {none && <p className="any-note">{none}</p>}
    </>
  )
}

/** Something kept for later, with its parts. */
export const SlipPane = ({ slip: s, world: { today } }: { slip: Slip; world: World }) => (
  <>
    <Head title={nameOf(s)} note={`${aboutOf(s, today)}${s.must ? ', on the side of must learn' : ''}`} />
    {!!s.parts?.length && <Part name="In it">{s.parts.slice(0, 9).map((p, i) => <Pair key={i} name={partName(p)}>{p.done ? 'done' : p.link ? siteOf(p.link).name : ''}</Pair>)}</Part>}
    {s.note && <p className="any-note">{s.note.length > 240 ? `${s.note.slice(0, 238)}…` : s.note}</p>}
    {s.link && <p className="any-note any-link">{s.link}</p>}
  </>
)

export const SeveralPane = ({ look: { all } }: { look: Extract<Look, { is: 'several' }> }) => (
  <>
    <Head title="Each where it belongs" note="Undo takes all of it back together." />
    {all.map((x, i) => <div key={i} className={`any-each${x.area ? ` of-${x.area}` : ''}`}><b>{x.title}</b><p className="any-note">{x.detail}</p></div>)}
  </>
)
