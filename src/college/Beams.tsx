import { useEffect, useMemo, useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { dayText } from '../data/dates'
import { hold } from '../desk/kit'
import type { Stage } from '../layout'
import { roomFor } from '../small/narrow'
import { beamPlaces, gripOf, piecesOf, pulledTo, takenAt, type Piece } from './beam'
import { leadOf, needsOf, shortOf, type Dated } from './ahead'
import { ifText, num, own, takesText } from './read'
import { useSprings, type Springs } from './springs'
import { inDays } from './study'
import { takes, valueOf, type Course, type Ifs, type Part, type Sum } from './sums'
import { ToLearn } from './Topics'
import type { College } from './useCollege'
import { useNudge } from './useNudge'

/** What you point at: a part of a beam, or one of its grade lines by number. */
interface Near {
  key: string
  id: string | number | null
}
interface Hand {
  key: string
  id: string
  /** It was open until now, so it fills up where it stands. */
  fresh: boolean
}
const nameOf = (p: Part) => p.name || 'Not said yet'
const cutsKey = (key: string, i: number) => `c:${key}:${i}`
/**
 * Every subject is one long beam on the same scale, as wide as the window. The one in front is as tall as a hand, with the
 * grades above it and what each of them takes; the others lie below it, and the grade lines run down through all of them.
 * What you have for sure is filled, what you suppose is dashed, and what isn't known is an outline you can pull.
 */
export function Beams({ stage, it, onDay }: { stage: Stage; it: College; onDay: (date: string) => void }) {
  const { bent, line } = it
  const { courses, sums, scale, ifs, trying } = it.seen
  const [near, setNear] = useState<Near | null>(null)
  const [hand, setHand] = useState<Hand | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const front = courses.find((c) => c.key === line.front.course?.key) ?? null
  const lead = front && leadOf(sums.get(front.key)!, line.front.event?.part?.id, front.cuts)
  const rows = line.rows.flatMap((r) => courses.find((c) => c.key === r.course.key) ?? [])
  const count = rows.length + line.loose.length
  const places = useMemo(() => beamPlaces(stage, count, !!front), [stage, count, !!front])
  const placeOf = (c: Course) => (c === front ? places.front : places.rows[rows.indexOf(c)])
  /** More than 100 isn't cut off: then all beams get a little shorter. */
  const most = Math.min(200, Math.max(100, ...courses.map((c) => Math.max(sums.get(c.key)!.weight, sums.get(c.key)!.high))))
  const unit = places.width / most
  const beams = useMemo(() => courses.map((c) => ({ c, sum: sums.get(c.key)!, pieces: piecesOf(sums.get(c.key)!, ifs, hand?.key === c.key && hand.fresh ? hand.id : null, c.key === front?.key ? lead?.id : null) })), [courses, sums, ifs, hand, front?.key, lead?.id])
  const usual = scale.map((g) => g.from)

  /** The mark that was just written down, which is seen dropping into its beam. */
  const [landed, setLanded] = useState<string | null>(null)
  const had = useRef<Map<string, number | null> | null>(null)
  useEffect(() => {
    const now = new Map(it.courses.flatMap((c) => c.marks.map((m) => [m.id, m.got] as const)))
    const fresh = had.current && [...now].filter(([id, got]) => got !== null && had.current!.get(id) !== got)
    had.current = now
    if (fresh?.length !== 1) return
    setLanded(fresh[0][0])
    const wait = setTimeout(() => setLanded(null), 700)
    return () => clearTimeout(wait)
  }, [it.courses])

  /* Where everything should be. The springs bring it there. */
  const to = new Map([['unit', unit]])
  beams.forEach(({ c, sum, pieces }) => {
    const row = placeOf(c)
    to.set(`y:${c.key}`, row.y)
    to.set(`b:${c.key}`, row.beam)
    to.set(`t:${c.key}`, row.thick)
    to.set(`e:${c.key}`, sum.low)
    for (const p of pieces) {
      to.set(`x:${c.key}:${p.part.id}:${p.kind}`, p.x)
      to.set(`w:${c.key}:${p.part.id}:${p.kind}`, p.w)
    }
    for (const p of sum.parts) if (p.got === null) to.set(`g:${c.key}:${p.id}`, gripOf(pieces, p.id) ?? 0)
    c.cuts.forEach((cut, k) => to.set(cutsKey(c.key, k), cut))
  })
  usual.forEach((cut, k) => to.set(cutsKey('', k), cut))
  /** What has just turned into something else goes on from where that was. Everything else runs in from the left. */
  const from = (key: string, now: Springs): number | undefined => {
    const [what, course, ...rest] = key.split(':')
    if (what !== 'x' && what !== 'w') return
    const kind = rest.pop()
    const id = rest.join(':')
    const was = (k: string) => now.at(`${what}:${course}:${id}:${k}`)
    if (what === 'w') return kind === 'gone' ? was('open') ?? 0 : kind === 'open' ? was('if') ?? 0 : kind === 'got' ? was('if') ?? 0 : 0
    return kind === 'gone' ? was('open') ?? undefined : was('if') ?? was('open') ?? was('got') ?? 0
  }
  const taken = hand && `:${hand.key}:${hand.id}`
  const write = (now: Springs) => {
    const el = root.current
    if (!el) return
    const get = (key: string) => now.at(key) ?? 0
    const unit = get('unit')
    const f = (n: number) => n.toFixed(1)
    for (const x of el.querySelectorAll<HTMLElement>('[data-x]')) x.style.transform = `translateX(${(get(x.dataset.x!) * unit).toFixed(2)}px)`
    for (const x of el.querySelectorAll<HTMLElement>('[data-w]')) x.style.width = `${Math.max(0, get(x.dataset.w!) * unit).toFixed(2)}px`
    for (const { c } of beams) {
      const row = el.querySelector<HTMLElement>(`[data-course="${CSS.escape(c.key)}"]`)
      if (!row) continue
      row.style.transform = `translateY(${get(`y:${c.key}`).toFixed(2)}px)`
      row.style.setProperty('--beam', `${get(`b:${c.key}`).toFixed(2)}px`)
      row.style.setProperty('--thick', `${get(`t:${c.key}`).toFixed(2)}px`)
    }
    // Each grade line goes straight down through a beam, and bends between two where they don't agree.
    usual.forEach((_, k) => {
      let x = get(cutsKey(front?.key ?? '', k)) * unit
      el.querySelector(`[data-front-cut="${k}"]`)?.setAttribute('d', `M${f(x)} ${places.front.beam - 9}V${places.band}`)
      let y = places.band + (front ? 0 : 40)
      let d = `M${f(x)} ${y}`
      for (const c of rows) {
        const top = get(`y:${c.key}`) + get(`b:${c.key}`)
        const next = get(cutsKey(c.key, k)) * unit
        const [a, b] = [top - 3, top + get(`t:${c.key}`) + 3]
        // One that is on its way down from the front isn't in the row yet.
        if (a < y) continue
        d += Math.abs(next - x) < 0.3 ? `V${f(b)}` : `C${f(x)} ${f((y + a) / 2)} ${f(next)} ${f((y + a) / 2)} ${f(next)} ${f(a)}V${f(b)}`
        x = next
        y = b
      }
      el.querySelector(`[data-cut="${k}"]`)?.setAttribute('d', d)
    })
  }
  useSprings(to, { from, write, held: (key) => (!!taken && key.includes(taken)) || (!!hand && key === `e:${hand.key}`) || (!!bent && key.startsWith('c:') && key.endsWith(`:${bent.at}`)) })

  /* Hands */
  const xOf = (e: { clientX: number }) => e.clientX / stage.k - places.x
  /** The part of a beam under the pointer. What can be pulled is easier to hit than what can't. */
  const partAt = (pieces: Piece[], sum: Sum, x: number): { part: Part; grip: boolean } | null => {
    const grips = sum.parts.filter((p) => p.got === null).map((part) => ({ part, far: Math.abs((gripOf(pieces, part.id) ?? -99) * unit - x) })).sort((a, b) => a.far - b.far)
    if (grips[0]?.far < 9) return { part: grips[0].part, grip: true }
    const p = pieces.find((p) => x / unit >= p.x && x / unit < p.x + p.w)
    return p ? { part: p.part, grip: false } : null
  }
  const grab = (e: React.PointerEvent, c: Course, sum: Sum, pieces: Piece[]) => {
    const x = xOf(e)
    const hit = partAt(pieces, sum, x)
    if (!hit || hit.part.got !== null) return
    const { part, grip } = hit
    const [start, per] = [takenAt(pieces, part, x / unit, grip), (part.weight * unit) / part.most]
    const was: Ifs = ifs
    let now = was
    it.setPicked(null)
    hold(e, stage.k, {
      cursor: 'ew',
      move: ({ dx, shift }) => {
        now = { ...now, [part.id]: pulledTo(part, start + dx / per, shift) }
        it.setIfs(now)
        setHand((h) => h ?? { key: c.key, id: part.id, fresh: part.sup === null })
        setNear({ key: c.key, id: part.id })
      },
      end: () => {
        setHand(null)
        setNear(null)
        if (now[part.id] !== was[part.id]) it.supposed(c, was, now)
      },
      cancel: () => {
        setHand(null)
        setNear(null)
        it.setIfs(was)
      },
    })
  }
  const pick = (c: Course, part: Part) => it.setPicked(part.mark ? { is: 'mark', id: part.id } : { is: 'rest', key: c.key })

  const { nudge, settle } = useNudge(it)
  const slide = (c: Course, sum: Sum, part: Part) => ({
    role: 'slider', tabIndex: 0, 'data-arrows': true, 'aria-label': `What if, ${nameOf(part)} in ${c.name}`, 'aria-valuemin': 0, 'aria-valuemax': part.most, 'aria-valuenow': part.sup ?? 0,
    'aria-valuetext': part.sup === null ? 'nothing supposed' : `if ${ifText(part.name, part.sup, part.most)}, ${gradeWords(sum, scale.map((g) => g.name))}`,
    onKeyDown: (e: React.KeyboardEvent) => { if (nudge(e, c, sum, part)) setNear({ key: c.key, id: part.id }) }, onFocus: () => setNear({ key: c.key, id: part.id }), onBlur: () => { settle(); setNear(null) },
  })

  return (
    <div className="beams" ref={root} style={{ left: places.x - 12, width: places.width + 24, height: places.foot }} data-hand={!!hand || undefined} data-scroll={places.long || undefined}>
      {!front && <Letters stage={stage} it={it} course={null} unit={unit} lead={null} top={places.band - 14} />}
      <svg className="grade-lines" width={places.width} height="1" aria-hidden="true">{scale.slice(0, -1).map((g, k) => <path key={g.name} data-cut={k} />)}</svg>
      {beams.map(({ c, sum, pieces }) => {
        const first = c === front
        const on = near?.key === c.key ? near : null
        const line1 = typeof on?.id === 'number' ? on.id : null
        const lit = typeof on?.id === 'string' ? sum.parts.find((p) => p.id === on.id) ?? null : null
        const event = first ? null : line.rows.find((r) => r.course.key === c.key)?.event ?? null
        const said = sum.settled || sum.weight > 0 || sum.supposed
        const outcome = !said ? <span className="outcome" data-none>No marks yet</span> : (
          <span className="outcome" data-if={sum.supposed || undefined} data-open={!sum.settled || undefined}>
            <b>{sum.supposed && <small>if</small>}<span key={sum.from}>{scale[sum.from].name}</span>{!sum.settled && <><small>to</small><span key={`to${sum.to}`}>{scale[sum.to].name}</span></>}</b>
            <small>{sum.low === sum.high ? `${num(sum.low)} of ${own(Math.max(100, sum.weight))}` : `${num(sum.low)} to ${num(sum.high)}`}</small>
          </span>
        )
        return (
          <section key={c.key} data-course={c.key} aria-label={c.name} data-front={first || undefined} className={first ? 'on-field' : undefined} style={{ height: placeOf(c).h }} onPointerEnter={() => !hand && setNear({ key: c.key, id: null })} onPointerLeave={() => !hand && setNear(null)}>
            {first ? <svg className="grade-lines" width={places.width} height="1" aria-hidden="true">{scale.slice(0, -1).map((g, k) => <path key={g.name} data-front-cut={k} />)}</svg>
              : <button type="button" className="beam-air" tabIndex={-1} aria-hidden="true" onClick={() => it.openOne(c.key)} />}
            <div className="beam-head">
              <button type="button" className="beam-name" aria-expanded={first} onClick={() => it.openOne(first && it.open ? null : c.key)}>{c.name}</button>
              {event && <EventWords event={event} course={c} it={it} onDay={onDay} />}
              {(first || c.credits === null) && <button type="button" className="beam-credits" data-credits={c.key} data-bare={c.credits === null || undefined} onClick={() => it.setPicked({ is: 'subject', key: c.key })}>{c.credits === null ? 'Credits?' : `${own(c.credits)} credit${c.credits === 1 ? '' : 's'}`}</button>}
              {first && c.own && <button type="button" className="beam-credits" onClick={() => it.setPicked({ is: 'subject', key: c.key })}>own cut-offs</button>}
              {sum.weight > 100 && <span className="beam-over">Its marks count {own(sum.weight)} of 100 together</span>}
            </div>
            {outcome}
            {first && <Letters stage={stage} it={it} course={c} unit={unit} lead={lead} top={places.front.beam - 60} />}
            <div
              className="ray" onPointerDown={(e) => grab(e, c, sum, pieces)}
              onPointerMove={(e) => {
                if (hand || (e.target as Element).closest('.cut-spot')) return
                const hit = partAt(pieces, sum, xOf(e))
                if (on?.id !== (hit?.part.id ?? null)) setNear({ key: c.key, id: hit?.part.id ?? null })
              }}
              onClick={(e) => {
                if ((e.target as Element).closest('.cut-spot')) return
                // With the keyboard it is the part you are on.
                const id = (e.target as HTMLElement).dataset.id
                const part = id ? sum.parts.find((p) => p.id === id) : partAt(pieces, sum, xOf(e))?.part
                if (part) pick(c, part)
              }}
              data-pull={(lit && lit.got === null) || undefined}
            >
              {pieces.map((p) => {
                const key = `${c.key}:${p.part.id}:${p.kind}`
                const at = { 'data-kind': p.kind, 'data-rest': !p.part.mark || undefined, 'data-try': (p.part.id === trying && p.kind === 'got') || undefined, 'data-id': p.part.id, 'data-landed': (p.part.id === landed && p.kind === 'got') || undefined, 'data-near': lit === p.part || undefined, 'data-x': `x:${key}`, 'data-w': `w:${key}`, className: 'stretch' }
                return first && p.kind !== 'gone' ? <button key={key} type="button" {...at} aria-label={`${nameOf(p.part)}: ${partWords(p.part).join(', ')}. Change it`}><Words piece={p} room={p.w * unit} /></button> : <i key={key} {...at} />
              })}
              {sum.low > 0 && <i className="beam-end" data-x={`e:${c.key}`} />}
              {scale.slice(0, -1).map((g, k) => (
                <button
                  key={g.name} type="button" className="cut-spot" tabIndex={-1} aria-label={`What ${g.name} takes in ${c.name}`} data-x={cutsKey(c.key, k)} data-near={line1 === k || undefined}
                  onPointerEnter={() => !hand && setNear({ key: c.key, id: k })} onPointerLeave={() => !hand && setNear({ key: c.key, id: null })} onClick={() => it.aim(c, k)}
                />
              ))}
              {sum.parts.filter((p) => p.got === null).map((p) => <i key={p.id} className="handle" data-x={`g:${c.key}:${p.id}`} data-if={p.sup !== null || undefined} data-near={lit === p || undefined} {...slide(c, sum, p)} />)}
              {line1 !== null && !hand && <Tip x={c.cuts[line1] * unit} width={places.width}><b>{takesText(scale[line1].name, takes(sum, c.cuts[line1]))}</b>{takes(sum, c.cuts[line1]).is === 'takes' && <span>Click to suppose it</span>}</Tip>}
              {lit && !it.picked && <Tip x={tipAt(pieces, lit, !!hand) * unit} width={places.width} hand={!!hand}>{hand?.id === lit.id ? <HandWords part={lit} sum={sum} names={scale.map((g) => g.name)} guess={it.guess && !c.own} /> : <PartWords part={lit} />}</Tip>}
            </div>
            {first && <ToLearn it={it} course={c} width={places.width} top={places.front.beam + places.front.thick + 15} />}
          </section>
        )
      })}
      {line.loose.map((e, i) => (
        <button key={e.todo.id} type="button" className="beam-loose" style={{ transform: `translateY(${places.rows[rows.length + i].y}px)` }} onClick={() => onDay(e.todo.date)}><b>{e.todo.text}</b><span>{dayText(e.todo.date, it.today)}{e.days > 0 && `, ${inDays(e.days)}`}</span></button>
      ))}
    </div>
  )
}

/** What a subject has a day for, beside its name: a click goes there. When it is over, its mark can be put in from here. */
function EventWords({ event: e, course, it, onDay }: { event: Dated; course: Course; it: College; onDay: (date: string) => void }) {
  if (e.waits) return <button type="button" className="beam-event" {...still} onClick={() => { it.openOne(course.key); it.setDoing('mark', e.todo.id) }}>{shortOf(e, course)} was {dayText(e.todo.date, it.today)}. <b>Put in the mark</b></button>
  return <button type="button" className="beam-event" title="Open that day" onClick={() => onDay(e.todo.date < it.today ? it.today : e.todo.date)}>{shortOf(e, course)} {dayText(e.todo.date, it.today)}{e.todo.date >= it.today && `, ${inDays(e.days)}`}</button>
}

/**
 * Where the grades begin, above a beam, and what each of them takes in the part that comes next. Pull a letter to move it in
 * this subject, click it for its number. A click on what it takes supposes that.
 */
function Letters({ stage, it, course, unit, lead, top }: { stage: Stage; it: College; course: Course | null; unit: number; lead: Part | null; top: number }) {
  const { scale } = it.seen
  const { bent } = it
  const key = course?.key ?? null
  const cuts = course?.cuts ?? scale.map((g) => g.from)
  const sum = course && it.seen.sums.get(course.key)!
  const [touched, setTouched] = useState<number | null>(null)
  const guess = it.guess && !course?.own
  const sign = guess ? '~' : ''
  const needs = new Map(sum && lead ? needsOf(sum, lead, cuts).map((n) => [n.at, n.got]) : [])
  const letters = scale.slice(0, -1)
  const words = letters.map((_, i) => (needs.has(i) ? `${sign}${own(needs.get(i)!)} of ${own(lead!.most)}` : ''))
  const all = [...letters.keys()].filter((i) => words[i])
  const room = roomFor(all.map((i) => cuts[i] * unit), (k) => words[all[k]].length * 7.6, 12)
  const numbers = roomFor(letters.map((_, i) => cuts[i] * unit), (i) => letters[i].name.length * 10 + (sign + own(cuts[i])).length * 7.4 + 8, 4)
  const bendBy = (e: React.PointerEvent, i: number) => {
    const from = cuts[i]
    let to = from
    hold(e, stage.k, {
      cursor: 'ew',
      move: ({ dx, shift }) => it.bend(key, i, (to = shift ? Math.round((from + dx / unit) * 2) / 2 : Math.round(from + dx / unit)), false),
      end: () => it.bend(key, i, to, true),
      cancel: () => it.bend(key, i, from, true),
    })
  }
  return (
    <div className="letters" style={{ top }}>
      {letters.map((g, i) => {
        const held = bent?.key === key && bent.at === i
        const spare = all.indexOf(i)
        return (
          <div key={g.name} className="grade-at" data-x={cutsKey(key ?? '', i)} data-had={(!!sum && sum.low >= cuts[i] - 1e-6) || undefined} data-if={(!!sum && sum.supposed && sum.sure < cuts[i] - 1e-6) || undefined}>
            {spare >= 0 && room[spare] && course && <button type="button" className="need" aria-label={`${g.name} takes ${words[i]} in ${lead!.name || 'what isn’t said yet'}. Suppose it`} {...still} onClick={() => { const now = { ...it.ifs, [lead!.id]: needs.get(i)! }; it.setIfs(now); it.supposed(course, it.ifs, now) }}><b>{sign}{own(needs.get(i)!)}</b> of {own(lead!.most)}</button>}
            <button
              type="button" className="grade-letter" data-grade={i} role="slider" data-arrows aria-valuemin={0} aria-valuemax={100} aria-valuenow={cuts[i]} aria-label={`${g.name} begins at ${own(cuts[i])}${course ? ` in ${course.name}` : ' in every subject'}`} data-held={held || undefined}
              onPointerDown={(e) => bendBy(e, i)} onClick={() => it.setPicked({ is: 'grade', at: i, key })} onPointerEnter={() => setTouched(i)} onPointerLeave={() => setTouched(null)} onFocus={() => setTouched(i)} onBlur={() => setTouched(null)}
              onKeyDown={(e) => {
                const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
                if (!by) return
                e.preventDefault()
                e.stopPropagation()
                it.bend(key, i, cuts[i] + (e.shiftKey ? by / 2 : by), true)
              }}
            ><b>{g.name}</b>{(numbers[i] || held) && <span>{sign}{own(cuts[i])}</span>}</button>
            {(touched === i || held) && !it.picked && <div className="beam-tip" data-side={cuts[i] * unit > unit * 84 ? 'right' : undefined}><b>{g.name} from {own(cuts[i])}{held && course ? `, in ${course.name}` : ''}</b>{!held && <span>{guess ? 'A guess. Pull it to where it is, or click' : 'Pull it, or click it'}</span>}</div>}
          </div>
        )
      })}
    </div>
  )
}

/** "A-", or "C to A" while it is open. */
export const gradeWords = (sum: Sum, names: string[]) => (sum.settled ? names[sum.from] : `${names[sum.from]} to ${names[sum.to]}`)
/** Where a part is spoken of: at its end while it is pulled, else in its middle. */
function tipAt(pieces: Piece[], part: Part, end: boolean): number {
  if (end) return gripOf(pieces, part.id) ?? 0
  const p = pieces.find((p) => p.part === part)
  return p ? p.x + p.w / 2 : 0
}
/** As much of its name and number as fits. A number never stands there without saying what it is. */
export function labelOf(p: Piece, room: number): string {
  const { part, kind } = p
  if (kind === 'gone') return ''
  const score = kind === 'got' ? `${own(part.got!)}/${own(part.most)}` : kind === 'if' ? `${own(part.sup!)}/${own(part.most)}` : ''
  const all = !part.mark ? (kind === 'if' ? [`if ${own(part.sup!)} of the rest`, `if ${own(part.sup!)}`, 'if'] : [`${own(part.weight)} not said yet`, `${own(part.weight)} left`]) : kind === 'open' ? [`${part.name}, counts ${own(part.weight)}`, part.name] : kind === 'if' ? [`if ${part.name} ${score}`, `if ${part.name}`, 'if'] : [`${part.name} ${score}`, part.name]
  // The shortest sign of a name takes less room: "Quiz 1" is Q1. A letter by itself that is a grade, too, would say something else.
  const [first, number] = [part.name[0]?.toUpperCase() ?? '', part.name.match(/\d+$/)?.[0] ?? '']
  const sign = part.mark && kind !== 'if' && (number || !/[A-F]/.test(first)) ? first + number : ''
  return all.find((t) => t.length * 7.3 + 18 < room) ?? (sign.length * 8 + 6 < room ? sign : '')
}
/** What you got, and what it gives. */
function partWords(p: Part): string[] {
  const has = p.got ?? p.sup
  if (!p.mark) return p.sup === null ? [] : [`if ${own(p.sup)} of it`]
  return has === null ? [`worth ${own(p.weight)}`] : [`${p.sup !== null ? 'if ' : ''}${own(has)} of ${own(p.most)}`, `${num(valueOf(p, has))} of its ${own(p.weight)}`]
}
/** The words in a stretch of the large beam: its name, what you got, and what that gives. A number never stands there without its name. */
function Words({ piece, room }: { piece: Piece; room: number }) {
  const { part: p, kind } = piece
  const fits = (t: string, per: number) => t.length * per + 24 < room
  const sign = p.name.match(/^(\p{L}).*?(\d+)$/u)
  if (!p.mark) return <span><b>{[`${own(p.weight)} not said yet`, `${own(p.weight)} left`].find((t) => fits(t, 8.8))}</b>{partWords(p).filter((t) => fits(t, 7.6)).map((t) => <small key={t}>{t}</small>)}</span>
  const tight = !fits(p.name, 8.8)
  const name = !tight ? p.name : sign && room > 36 ? `${sign[1].toUpperCase()}${sign[2]}` : room > 62 ? p.name : null
  if (!name) return null
  const lines = partWords(p).filter((t) => fits(t, 7.6))
  const short = kind === 'open' ? '' : `${own((p.got ?? p.sup)!)}/${own(p.most)}`
  return <span data-tight={tight || undefined}><b>{name}</b>{lines.length ? lines.map((t) => <small key={t}>{t}</small>) : short.length * 7.6 + 12 < room && <small>{short}</small>}</span>
}
/** In the hand: what it is, and what it comes to like that. */
export function HandWords({ part: p, sum, names, guess }: { part: Part; sum: Sum; names: string[]; guess: boolean }) {
  return <><b>{own(p.sup ?? 0)} of {own(p.most)}</b><span>{p.mark ? '' : 'not said yet '}gives {sum.settled ? '' : 'at least '}{guess && '~'}{names[sum.from]}, {num(sum.low)} in all</span></>
}
/** What a part is, under the pointer. */
function PartWords({ part: p }: { part: Part }) {
  const has = p.got ?? p.sup
  if (!p.mark) return <><b>{p.sup === null ? `${own(p.weight)} not said yet` : `If ${own(p.sup)} of the ${own(p.weight)} not said yet`}</b><span>{p.sup === null ? 'Pull to suppose, click to say what it is' : 'Not saved'}</span></>
  if (has === null) return <><b>{p.name}, not known yet</b><span>worth {own(p.weight)}. Pull to suppose, click to fill in</span></>
  return <><b>{p.sup !== null && 'If '}{p.name} {p.sup !== null && 'gives '}{own(has)} of {own(p.most)}</b><span>{num(valueOf(p, has))} of its {own(p.weight)}{p.sup !== null && ', not saved'}</span></>
}
/** The words beside a spot on a beam. They stay on the page. */
function Tip({ x, width, hand, children }: { x: number; width: number; hand?: boolean; children: React.ReactNode }) {
  const side = x < 150 ? 'left' : x > width - 190 ? 'right' : undefined
  return <div className="beam-tip" data-side={side} data-hand={hand || undefined} style={{ left: side === 'left' ? Math.max(0, x - 40) : side === 'right' ? Math.min(width, x + 100) : x }} role={hand ? 'status' : undefined}>{children}</div>
}
