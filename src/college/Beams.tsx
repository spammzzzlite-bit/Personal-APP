import { useMemo, useRef, useState } from 'react'
import { hold, Plus } from '../desk/kit'
import { durationText } from '../health/workouts'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { beamPlaces, gripOf, piecesOf, slotsOf, type Piece } from './beam'
import { ifText, num, own, takesText } from './read'
import { useSprings, type Springs } from './springs'
import { minutesIn } from './study'
import { stepOf, takes, valueOf, type Course, type Ifs, type Part, type Sum } from './sums'
import { Topics } from './Topics'
import type { College } from './useCollege'

/** What you point at: a part of a beam, or one of its grade lines. `x` is where it is said, in points or, in the row of marks, in units. */
export interface Near {
  key: string
  id: string | number | null
  slot?: boolean
}
interface Hand {
  key: string
  id: string
  /** It was open until now, so it fills up where it stands. */
  fresh: boolean
  slot: boolean
}
/** Room between two marks when a subject is open, and how wide one has to be to be read. */
const [GAP, READ] = [10, 104]
const nameOf = (p: Part) => p.name || 'Not said yet'
const cutsKey = (key: string, i: number) => `c:${key}:${i}`

/**
 * Every subject is one long beam on the same scale, one under the other. What you have for sure is filled, what you suppose
 * is dashed, and what isn't known is an outline you can pull. The grade lines run down through all of them, and step aside
 * where a subject has its own. Open one and its beam comes apart into its marks.
 */
export function Beams({ stage, it, near, setNear }: { stage: Stage; it: College; near: Near | null; setNear: (near: Near | null) => void }) {
  const { bent } = it
  const { courses, sums, scale, ifs, trying } = it.seen
  const shown = courses.find((c) => c.key === it.open) ?? null
  const [hand, setHand] = useState<Hand | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const at = shown ? courses.indexOf(shown) : -1
  const places = useMemo(() => beamPlaces(stage, courses.length, at), [stage, courses.length, at])
  /** More than 100 isn't cut off: then all beams get a little shorter. */
  const most = Math.min(200, Math.max(100, ...courses.map((c) => Math.max(sums.get(c.key)!.weight, sums.get(c.key)!.high))))
  const unit = places.width / most
  const beams = useMemo(() => courses.map((c) => ({ c, sum: sums.get(c.key)!, pieces: piecesOf(sums.get(c.key)!, ifs, hand?.key === c.key && hand.fresh ? hand.id : null) })), [courses, sums, ifs, hand])
  const slots = shown ? slotsOf(sums.get(shown.key)!.parts, places.width, GAP, READ) : []
  const usual = scale.map((g) => g.from)

  /* Where everything should be. The springs bring it there. */
  const to = new Map<string, number>()
  beams.forEach(({ c, sum, pieces }, i) => {
    const row = places.rows[i]
    to.set(`y:${c.key}`, row.y - places.top)
    to.set(`b:${c.key}`, row.beam)
    to.set(`t:${c.key}`, row.thick)
    to.set(`h:${c.key}`, row.h)
    to.set(`e:${c.key}`, sum.low)
    for (const p of pieces) {
      to.set(`x:${c.key}:${p.part.id}:${p.kind}`, p.x)
      to.set(`w:${c.key}:${p.part.id}:${p.kind}`, p.w)
    }
    for (const p of sum.parts) if (p.got === null) to.set(`g:${c.key}:${p.id}`, gripOf(pieces, p.id) ?? 0)
    c.cuts.forEach((cut, k) => to.set(cutsKey(c.key, k), cut))
  })
  usual.forEach((cut, k) => to.set(cutsKey('', k), cut))
  if (shown) for (const s of slots) {
    to.set(`sx:${s.part.id}`, s.x)
    to.set(`sw:${s.part.id}`, s.w)
    to.set(`sf:${s.part.id}`, clamp((s.part.got ?? s.part.sup ?? 0) / s.part.most))
  }
  /** What has just turned into something else goes on from where that was. Everything else runs in from the left. */
  const from = (key: string, now: Springs): number | undefined => {
    const [what, course, ...rest] = key.split(':')
    if (what === 'sx' || what === 'sw') {
      const id = key.slice(3)
      const kind = ['got', 'if', 'open', 'gone'].find((k) => now.at(`x:${shown!.key}:${id}:${k}`) !== undefined)
      const was = kind === undefined ? undefined : now.at(`${what[1]}:${shown!.key}:${id}:${kind}`)
      return was === undefined ? undefined : was * unit
    }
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
    for (const x of el.querySelectorAll<HTMLElement>('[data-x]')) x.style.transform = `translateX(${(get(x.dataset.x!) * (x.dataset.unit ? 1 : unit)).toFixed(2)}px)`
    for (const x of el.querySelectorAll<HTMLElement>('[data-w]')) x.style.width = `${Math.max(0, get(x.dataset.w!) * (x.dataset.unit ? 1 : unit)).toFixed(2)}px`
    for (const x of el.querySelectorAll<HTMLElement>('[data-share]')) x.style.width = `${(get(x.dataset.share!) * 100).toFixed(2)}%`
    for (const { c } of beams) {
      const row = el.querySelector<HTMLElement>(`[data-course="${CSS.escape(c.key)}"]`)
      if (!row) continue
      row.style.transform = `translateY(${get(`y:${c.key}`).toFixed(2)}px)`
      row.style.setProperty('--beam', `${get(`b:${c.key}`).toFixed(2)}px`)
      row.style.setProperty('--thick', `${get(`t:${c.key}`).toFixed(2)}px`)
    }
    // Each grade line goes straight down through a beam, and bends between two where they don't agree.
    usual.forEach((_, k) => {
      const path = el.querySelector(`[data-cut="${k}"]`)
      if (!path) return
      const f = (n: number) => n.toFixed(1)
      let y = -10
      let x = get(cutsKey('', k)) * unit
      let d = `M${f(x)} ${y}`
      beams.forEach(({ c }) => {
        const top = get(`y:${c.key}`) + get(`b:${c.key}`)
        const next = get(cutsKey(c.key, k)) * unit
        // An open one has its letters above its beam, and its lines begin there.
        if (c === shown) {
          d += `M${f(next)} ${f(top - 6)}`
          x = next
        }
        const [a, b] = [top - (get(`t:${c.key}`) < 20 ? 3 : 7), top + get(`t:${c.key}`) + (get(`t:${c.key}`) < 20 ? 3 : 7)]
        d += Math.abs(next - x) < 0.3 ? `V${f(b)}` : `C${f(x)} ${f((y + a) / 2)} ${f(next)} ${f((y + a) / 2)} ${f(next)} ${f(a)}V${f(b)}`
        x = next
        y = b
        // Below an open one there is something else first.
        if (c === shown) {
          y = Math.max(b, get(`y:${c.key}`) + get(`h:${c.key}`) - 6)
          d += `M${f(x)} ${f(y)}`
        }
      })
      path.setAttribute('d', d)
    })
    // From each mark to its part of the beam
    if (shown) {
      const [y0, y1] = [get(`y:${shown.key}`) + get(`b:${shown.key}`) + get(`t:${shown.key}`) + 3, get(`y:${shown.key}`) + places.slots - 3]
      const m = (y0 + y1) / 2
      for (const path of el.querySelectorAll<SVGPathElement>('[data-ribbon]')) {
        const [id, kind] = [path.dataset.ribbon!, path.dataset.kind!]
        const [x, w] = [get(`x:${shown.key}:${id}:${kind}`) * unit, get(`w:${shown.key}:${id}:${kind}`) * unit]
        const [sx, sw] = [get(`sx:${id}`), get(`sw:${id}`) * (kind === 'open' ? 1 : get(`sf:${id}`))]
        const f = (n: number) => n.toFixed(1)
        path.setAttribute('d', `M${f(x + 1)} ${f(y0)}C${f(x + 1)} ${f(m)} ${f(sx)} ${f(m)} ${f(sx)} ${f(y1)}H${f(sx + sw)}C${f(sx + sw)} ${f(m)} ${f(x + w - 1)} ${f(m)} ${f(x + w - 1)} ${f(y0)}Z`)
      }
    }
  }
  useSprings(to, { from, write, held: (key) => (!!taken && key.includes(taken)) || (!!hand && (key === `e:${hand.key}` || key === `sf:${hand.id}`)) || (!!bent && key.startsWith('c:') && key.endsWith(`:${bent.at}`)) })

  /* Hands */
  const xOf = (e: { clientX: number }) => e.clientX / stage.k - places.x
  /** The part of a beam under the pointer. What can be pulled is easier to hit than what can't. */
  const partAt = (pieces: Piece[], sum: Sum, x: number): { part: Part; grip: boolean } | null => {
    const grips = sum.parts.filter((p) => p.got === null).map((part) => ({ part, far: Math.abs((gripOf(pieces, part.id) ?? -99) * unit - x) })).sort((a, b) => a.far - b.far)
    if (grips[0]?.far < 9) return { part: grips[0].part, grip: true }
    const p = pieces.find((p) => x / unit >= p.x && x / unit < p.x + p.w)
    return p ? { part: p.part, grip: false } : null
  }
  const pull = (e: React.PointerEvent, c: Course, part: Part, start: number, per: number, slot: boolean) => {
    const was: Ifs = ifs
    let now = was
    const fresh = part.sup === null && !slot
    it.setPicked(null)
    hold(e, stage.k, {
      cursor: 'ew',
      move: ({ dx, shift }) => {
        const by = shift ? 0.1 : stepOf(part.most)
        now = { ...now, [part.id]: clamp(Math.round((start + dx / per) / by) * by, 0, part.most) }
        it.setIfs(now)
        setHand((h) => h ?? { key: c.key, id: part.id, fresh, slot })
        setNear({ key: c.key, id: part.id, slot })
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
  const grab = (e: React.PointerEvent, c: Course, sum: Sum, pieces: Piece[]) => {
    const x = xOf(e)
    const hit = partAt(pieces, sum, x)
    if (!hit || hit.part.got !== null) return
    const { part, grip } = hit
    // Taken by its end it starts from there. Taken in the open, its end comes to your hand.
    const open = pieces.find((p) => p.part === part && p.kind === 'open')
    const start = part.sup ?? (grip || !open ? 0 : ((x / unit - open.x) / part.weight) * part.most)
    pull(e, c, part, start, (part.weight * unit) / part.most, false)
  }
  const pick = (c: Course, part: Part) => it.setPicked(part.mark ? { is: 'mark', id: part.id } : { is: 'rest', key: c.key })

  /** A row of small steps with the keys is one step to undo. */
  const typed = useRef<{ was: Ifs; now: Ifs; c: Course; wait: number } | null>(null)
  const settle = () => {
    const t = typed.current
    typed.current = null
    if (!t) return
    clearTimeout(t.wait)
    it.supposed(t.c, t.was, t.now)
  }
  const nudge = (e: React.KeyboardEvent, c: Course, sum: Sum, part: Part) => {
    const has = part.sup ?? 0
    const by = e.shiftKey ? 0.1 : stepOf(part.most)
    /** To where the next grade begins, or the one before. */
    const jump = (way: 1 | -1) => {
      const base = sum.low - (part.sup === null ? 0 : valueOf(part, part.sup))
      const all = c.cuts.map((cut) => Math.ceil((((cut - base) / part.weight) * part.most) / stepOf(part.most) - 1e-6) * stepOf(part.most)).filter((v) => v >= 0 && v <= part.most && (v - has) * way > 1e-6)
      return all.length ? (way > 0 ? Math.min(...all) : Math.max(...all)) : has
    }
    const next = { ArrowRight: has + by, ArrowUp: has + by, ArrowLeft: has - by, ArrowDown: has - by, Home: 0, End: part.most, PageUp: jump(1), PageDown: jump(-1), Delete: null, Backspace: null }[e.key]
    if (next === undefined) return
    e.preventDefault()
    e.stopPropagation()
    const now: Record<string, number> = { ...ifs }
    if (next === null) delete now[part.id]
    else now[part.id] = clamp(Math.round(next * 10) / 10, 0, part.most)
    clearTimeout(typed.current?.wait)
    typed.current = { was: typed.current?.was ?? ifs, now, c, wait: window.setTimeout(settle, 700) }
    it.setIfs(now)
    setNear({ key: c.key, id: part.id })
  }
  const slide = (c: Course, sum: Sum, part: Part) => ({
    role: 'slider', tabIndex: 0, 'data-arrows': true, 'aria-label': `What if, ${nameOf(part)} in ${c.name}`, 'aria-valuemin': 0, 'aria-valuemax': part.most, 'aria-valuenow': part.sup ?? 0,
    'aria-valuetext': part.sup === null ? 'nothing supposed' : `if ${ifText(part.name, part.sup, part.most)}, ${gradeWords(sum, scale.map((g) => g.name))}`,
    onKeyDown: (e: React.KeyboardEvent) => nudge(e, c, sum, part), onFocus: () => setNear({ key: c.key, id: part.id }), onBlur: () => { settle(); setNear(null) },
  })

  /** A grade line taken by its letter: of all subjects, or of the one that is open. */
  const bendBy = (e: React.PointerEvent, key: string | null, i: number, from: number) => {
    let to = from
    hold(e, stage.k, {
      cursor: 'ew',
      move: ({ dx, shift }) => it.bend(key, i, (to = shift ? Math.round((from + dx / unit) * 2) / 2 : Math.round(from + dx / unit)), false),
      end: () => it.bend(key, i, to, true),
      cancel: () => it.bend(key, i, from, true),
    })
  }
  const letters = (key: string | null, cuts: number[]) => scale.slice(0, -1).map((g, i) => (
    <button
      key={g.name} type="button" className="grade-letter" data-x={cutsKey(key ?? '', i)} data-grade={i} role="slider" data-arrows aria-valuemin={0} aria-valuemax={100} aria-valuenow={cuts[i]} aria-label={`${g.name} begins at ${own(cuts[i])}${key ? '' : ' in every subject'}`}
      data-held={(bent?.key === key && bent.at === i) || undefined}
      onPointerDown={(e) => bendBy(e, key, i, cuts[i])} onClick={() => it.setPicked({ is: 'grade', at: i, key })}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
        if (!by) return
        e.preventDefault()
        e.stopPropagation()
        it.bend(key, i, cuts[i] + (e.shiftKey ? by / 2 : by), true)
      }}
    ><b>{g.name}</b><span>{own(cuts[i])}</span></button>
  ))

  return (
    <div className="beams" ref={root} style={{ left: places.x, top: 0, width: places.width }} data-open={!!shown || undefined} data-hand={!!hand || undefined}>
      <div className="letters" style={{ top: places.top - 30 }} inert={!!shown}>{letters(null, usual)}</div>
      <div className="beam-rows" data-scroll={places.long || undefined} style={{ top: places.top, height: (shown ? places.end : places.foot) - places.top }}>
        <svg className="grade-lines" width={places.width} height="1" aria-hidden="true">{scale.slice(0, -1).map((g, k) => <path key={g.name} data-cut={k} />)}{beams.flatMap(({ c, pieces }) => (c !== shown ? [] : pieces.filter((p) => p.kind !== 'gone').map((p) => <path key={`${p.part.id}${p.kind}`} className="ribbon" data-ribbon={p.part.id} data-kind={p.kind} data-near={near?.id === p.part.id || undefined} />)))}</svg>
        {beams.map(({ c, sum, pieces }, i) => {
          const row = places.rows[i]
          const on = near?.key === c.key ? near : null
          const line = typeof on?.id === 'number' ? on.id : null
          const lit = typeof on?.id === 'string' ? sum.parts.find((p) => p.id === on.id) ?? null : null
          const isOpen = c === shown
          return (
            <section key={c.key} data-course={c.key} aria-label={c.name} data-slim={row.slim || undefined} data-opened={isOpen || undefined} data-below={(places.long && !i) || undefined} style={{ height: row.h }} onPointerEnter={() => !hand && setNear({ key: c.key, id: null })} onPointerLeave={() => !hand && setNear(null)}>
              {!isOpen && <button type="button" className="beam-air" tabIndex={-1} aria-hidden="true" onClick={() => it.openOne(c.key)} />}
              <div className="beam-head" inert={row.slim}>
                <button type="button" className="beam-name" aria-expanded={isOpen} title={isOpen ? 'Close it (Esc)' : undefined} onClick={() => it.openOne(isOpen ? null : c.key)}>{c.name}</button>
                <button type="button" className="beam-credits" data-credits={c.key} data-bare={c.credits === null || undefined} onClick={() => it.setPicked({ is: 'subject', key: c.key })}>{c.credits === null ? 'Credits?' : `${own(c.credits)} credit${c.credits === 1 ? '' : 's'}`}</button>
                {c.own && <button type="button" className="beam-credits" onClick={() => it.setPicked({ is: 'subject', key: c.key })}>Own cut-offs</button>}
                {sum.weight > 100 && <span className="beam-over">Its marks count {own(sum.weight)} of 100 together</span>}
                {isOpen && <Studied it={it} course={c} />}
              </div>
              {isOpen && <div className="letters own" inert={it.picked?.is === 'mark'}>{letters(c.key, c.cuts)}</div>}
              <div
                className="ray" onPointerDown={row.slim ? undefined : (e) => grab(e, c, sum, pieces)}
                onPointerMove={(e) => {
                  if (hand || row.slim || (e.target as Element).closest('.cut-spot')) return
                  const hit = partAt(pieces, sum, xOf(e))
                  if (on?.id !== (hit?.part.id ?? null) || on?.slot) setNear({ key: c.key, id: hit?.part.id ?? null })
                }}
                onClick={(e) => {
                  if (row.slim || (e.target as Element).closest('.cut-spot')) return
                  const hit = partAt(pieces, sum, xOf(e))
                  if (hit) pick(c, hit.part)
                }}
                data-pull={(lit && lit.got === null) || undefined}
              >
                {pieces.map((p) => {
                  const key = `${c.key}:${p.part.id}:${p.kind}`
                  const room = p.w * unit
                  return (
                    <i key={key} className="stretch" data-kind={p.kind} data-rest={!p.part.mark || undefined} data-try={(p.part.id === trying && p.kind === 'got') || undefined} data-id={p.part.id} data-near={lit === p.part || undefined} data-x={`x:${key}`} data-w={`w:${key}`}>
                      {!row.slim && <span>{labelOf(p, room)}</span>}
                    </i>
                  )
                })}
                {!row.slim && sum.low > 0 && <i className="beam-end" data-x={`e:${c.key}`} />}
                {!row.slim && scale.slice(0, -1).map((g, k) => (
                  <button
                    key={g.name} type="button" className="cut-spot" tabIndex={-1} aria-label={`What ${g.name} takes in ${c.name}`} data-x={cutsKey(c.key, k)} data-near={line === k || undefined}
                    onPointerEnter={() => !hand && setNear({ key: c.key, id: k })} onPointerLeave={() => !hand && setNear({ key: c.key, id: null })} onClick={() => it.aim(c, k)}
                  />
                ))}
                {!row.slim && sum.parts.filter((p) => p.got === null).map((p) => <i key={p.id} className="handle" data-x={`g:${c.key}:${p.id}`} data-if={p.sup !== null || undefined} data-near={lit === p || undefined} {...(isOpen ? {} : slide(c, sum, p))} />)}
                {line !== null && !hand && <Tip x={c.cuts[line] * unit} width={places.width}><b>{takesText(scale[line].name, takes(sum, c.cuts[line]))}</b>{takes(sum, c.cuts[line]).is === 'takes' && <span>Click to suppose it</span>}</Tip>}
                {lit && !on!.slot && !row.slim && it.picked?.is !== 'mark' && <Tip x={tipAt(pieces, lit, !!hand) * unit} width={places.width} hand={!!hand}><PartWords part={lit} sum={sum} hand={hand?.id === lit.id} /></Tip>}
              </div>
              <button type="button" className="outcome" tabIndex={-1} style={{ left: places.width + 20 }} aria-label={`${c.name}: ${gradeWords(sum, scale.map((g) => g.name))}`} onClick={() => it.openOne(isOpen ? null : c.key)}>
                {row.slim && !sum.settled ? null : sum.settled || sum.weight > 0 || sum.supposed ? (
                  <b data-if={sum.supposed || undefined} data-open={!sum.settled || undefined}>{sum.supposed && <small>if</small>}{sum.settled ? <span key={sum.from}>{scale[sum.from].name}</span> : <><span key={sum.from}>{scale[sum.from].name}</span><em>to</em><span key={`to${sum.to}`}>{scale[sum.to].name}</span></>}</b>
                ) : <b className="none">No marks yet</b>}
                <span className="outcome-words">{row.slim ? c.name : sum.low === sum.high ? `${num(sum.low)} of ${own(Math.max(100, sum.weight))}` : sum.weight > 0 || sum.supposed ? `${num(sum.low)} to ${num(sum.high)}` : ''}</span>
              </button>
              {isOpen && (
                <div className="opened">
                  <ul className="mark-row" style={{ top: places.slots }} aria-label={`The marks of ${c.name}`}>
                    {slots.map(({ part: p, w }) => {
                      const per = w / p.most
                      const has = p.got ?? p.sup
                      const narrow = w < 88
                      return (
                        <li key={p.id} data-x={`sx:${p.id}`} data-w={`sw:${p.id}`} data-unit data-kind={p.got !== null ? 'got' : p.sup !== null ? 'if' : 'open'} data-rest={!p.mark || undefined} data-try={p.id === trying || undefined} data-near={lit === p || undefined} data-slot={p.id}>
                          <button
                            type="button" className="slot-box" style={{ height: places.slotHeight }} aria-label={`Change ${nameOf(p)}`} data-pull={p.got === null || undefined}
                            onPointerEnter={() => !hand && setNear({ key: c.key, id: p.id, slot: true })} onPointerLeave={() => !hand && setNear({ key: c.key, id: null })}
                            onPointerDown={(e) => p.got === null && pull(e, c, p, p.sup ?? 0, per, true)} onClick={() => pick(c, p)}
                          >
                            <i data-share={`sf:${p.id}`} />
                          </button>
                          {p.got === null && <span className="slot-grip" data-share={`sf:${p.id}`} style={{ height: places.slotHeight }}><i {...slide(c, sum, p)} onPointerDown={(e) => pull(e, c, p, p.sup ?? 0, per, true)} /></span>}
                          {hand?.slot && hand.id === p.id && <Tip x={clamp((p.sup ?? 0) / p.most) * w} width={w} hand free><PartWords part={p} sum={sum} hand /></Tip>}
                          {p.mark ? (
                            <button type="button" className="slot-words" tabIndex={-1} onClick={() => pick(c, p)}>
                              <b>{p.name}</b>
                              <span data-if={p.sup !== null || undefined}>{has === null ? `${narrow ? '' : 'out '}of ${own(p.most)}` : `${p.sup !== null ? 'if ' : ''}${own(has)} of ${own(p.most)}`}</span>
                              <small>{has === null ? `counts ${own(p.weight)}` : `${num(valueOf(p, has))} of ${narrow ? '' : 'its '}${own(p.weight)}`}</small>
                            </button>
                          ) : (
                            <button type="button" className="slot-words" onClick={() => pick(c, p)}>
                              <b className="add"><Plus /> Mark</b>
                              <span data-if={p.sup !== null || undefined}>{p.sup !== null ? `if ${own(p.sup)} of ${own(p.weight)}` : `${own(p.weight)} ${narrow ? 'left' : 'not said yet'}`}</span>
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                  <Topics it={it} course={c} style={{ top: places.below, height: Math.max(90, row.h - places.below), width: places.width + 168 }} />
                </div>
              )}
            </section>
          )
        })}
      </div>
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
/** As much of its name and number as fits. */
function labelOf(p: Piece, room: number): string {
  const { part, kind } = p
  if (kind === 'gone') return ''
  const score = kind === 'got' ? `${own(part.got!)}/${own(part.most)}` : kind === 'if' ? `${own(part.sup!)}/${own(part.most)}` : ''
  const all = !part.mark ? (kind === 'if' ? [`if ${own(part.sup!)} of the rest`, `${own(part.sup!)}`] : [`${own(part.weight)} not said yet`, own(part.weight)]) : kind === 'open' ? [`${part.name}, counts ${own(part.weight)}`, part.name] : [`${kind === 'if' ? 'if ' : ''}${part.name} ${score}`, part.name, score]
  return all.find((t) => t.length * 7.3 + 18 < room) ?? ''
}
/** What a part is, in the hand or under it. */
function PartWords({ part: p, sum, hand }: { part: Part; sum: Sum; hand: boolean }) {
  const has = p.got ?? p.sup
  if (hand) return <><b>{own(p.sup ?? 0)} of {own(p.most)}</b><span>{p.mark ? `${p.name}, ` : 'of the rest, '}{num(sum.low)} in all</span></>
  if (!p.mark) return <><b>{p.sup === null ? `${own(p.weight)} not said yet` : `If ${own(p.sup)} of the ${own(p.weight)} not said yet`}</b><span>{p.sup === null ? 'Pull to suppose, click to say what it is' : 'Not saved'}</span></>
  if (has === null) return <><b>{p.name}, not known yet</b><span>counts {own(p.weight)}. Pull to suppose, click to fill in</span></>
  return <><b>{p.sup !== null && 'If '}{p.name} {p.sup !== null && 'gives '}{own(has)} of {own(p.most)}</b><span>{num(valueOf(p, has))} of its {own(p.weight)}{p.sup !== null && ', not saved'}</span></>
}
/** The words above a spot on a beam. They stay on the page. */
function Tip({ x, width, hand, free, children }: { x: number; width: number; hand?: boolean; free?: boolean; children: React.ReactNode }) {
  const side = free ? undefined : x < 150 ? 'left' : x > width - 60 ? 'right' : undefined
  return <div className="beam-tip" data-side={side} data-hand={hand || undefined} style={{ left: side === 'left' ? Math.max(0, x - 40) : side === 'right' ? Math.min(width + 160, x + 100) : x }} role={hand ? 'status' : undefined}>{children}</div>
}
/** How long you studied for it in the last four weeks. The days are the bars below. */
function Studied({ it, course }: { it: College; course: Course }) {
  const list = it.studied.filter((s) => s.course?.key === course.key && it.dayIn(s.date))
  if (!list.length) return null
  return <span className="beam-studied">{durationText(minutesIn(list))} studied in {it.back ? 'those' : 'the last'} 4 weeks</span>
}
