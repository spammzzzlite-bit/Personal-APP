import { useRef, useState } from 'react'
import { hold } from '../desk/kit'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { own } from './read'
import { useSprings } from './springs'
import { overall, wanted } from './sums'
import type { College } from './useCollege'

/** Room on the right for where it settles, and below for the names. */
const [END, BELOW, AXIS] = [176, 56, 30]
/**
 * All semesters in one line of points: each is a step as high as its average and as wide as its credits. The ink line is
 * the average over all of them at every point, so you see where it settles. Pull the last step, or where it ends.
 */
export function Semesters({ stage, it }: { stage: Stage; it: College }) {
  const { all, average, scale } = it
  const { free } = deskPlaces(stage)
  const [hand, setHand] = useState<'now' | 'end' | null>(null)
  /** What was asked for by pulling the end, also when it can't be. */
  const [asked, setAsked] = useState<number | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const best = Math.max(10, ...scale.map((g) => g.points))
  const [x0, x1] = [free.left + AXIS, free.right - END]
  const [top, base] = [free.top + 26, free.bottom - BELOW]
  const y = (points: number) => base - (points / best) * (base - top)
  /** This semester is there as an outline too, as long as nothing in it counts. */
  const band = !all.now && all.here && average.all > 0 && average.low !== null ? { low: average.low, high: average.high!, credits: average.all } : null
  const total = all.steps.reduce((n, s) => n + s.credits, 0) + (band?.credits ?? 0)
  const unit = total ? (x1 - x0) / total : 0
  const reach = all.here && average.all > 0

  const to = new Map<string, number>()
  let x = 0
  for (const s of all.steps) {
    to.set(`x:${s.id}`, x)
    to.set(`w:${s.id}`, s.credits * unit)
    to.set(`p:${s.id}`, s.points)
    x += s.credits * unit
  }
  if (all.points !== null) to.set('end', all.points)
  useSprings(to, {
    held: (key) => !!hand && (key === 'p:now' || key === 'end'), from: (key) => (key.startsWith('p:') ? 0 : undefined),
    write: (now) => {
      const el = root.current
      if (!el) return
      const get = (key: string) => now.at(key) ?? 0
      let d = ''
      let [sum, credits] = [0, 0]
      for (const s of all.steps) {
        const [left, w, p] = [get(`x:${s.id}`), get(`w:${s.id}`), get(`p:${s.id}`)]
        const step = el.querySelector<HTMLElement>(`[data-term="${CSS.escape(s.id)}"]`)
        if (step) Object.assign(step.style, { transform: `translateX(${(x0 + left).toFixed(2)}px)`, width: `${w.toFixed(2)}px`, top: `${y(p).toFixed(2)}px`, height: `${(base - y(p) + BELOW).toFixed(2)}px` })
        // What the average is after every credit of it.
        for (let i = d ? 1 : 0; i <= 16; i++) {
          const c = (s.credits * i) / 16
          const at = credits + c ? (sum + c * p) / (credits + c) : p
          d += `${d ? 'L' : 'M'}${(x0 + left + (w * i) / 16).toFixed(1)} ${y(at).toFixed(1)}`
        }
        sum += s.credits * p
        credits += s.credits
      }
      const grip = el.querySelector<HTMLElement>('.term-grip')
      if (grip) grip.style.transform = `translate(${(x0 + get('x:now') + get('w:now') / 2).toFixed(2)}px, ${y(get('p:now')).toFixed(2)}px)`
      const [line, on] = el.querySelectorAll('.settling path')
      line?.setAttribute('d', d)
      on?.setAttribute('d', band && all.points !== null ? `M${(x0 + x).toFixed(1)} ${y(all.points).toFixed(1)}H${x1}` : '')
      el.querySelector<HTMLElement>('.settled')?.style.setProperty('transform', `translateY(${y(get('end')).toFixed(2)}px)`)
    },
  })

  const at = (e: { clientY: number }) => clamp(((base - e.clientY / stage.k) / (base - top)) * best, 0, best)
  const wish = (points: number) => it.setWish(clamp(Math.round(points * 100) / 100, 0, best))
  const did = (was: number | null, now: number) => {
    const words = `If this semester comes to ${own(now)}, your CGPA is ${overall([...all.before, { credits: average.all, points: now }])!.toFixed(2)}.`
    if (was !== now) it.did(words, 'What you suppose is as it was.', () => it.setWish(was))
  }
  const pullNow = (e: React.PointerEvent) => {
    const was = it.wish
    let now = all.now?.points ?? at(e)
    const start = now
    hold(e, stage.k, {
      cursor: 'ns',
      move: ({ dy, shift }) => {
        const by = shift ? 0.01 : 0.1
        now = clamp(Math.round((start - (dy / (base - top)) * best) / by) * by, 0, best)
        setHand('now')
        wish(now)
      },
      end: () => { setHand(null); did(was, Math.round(now * 100) / 100) },
      cancel: () => { setHand(null); it.setWish(was) },
    })
  }
  /** The other way round: where all of it should end, and what this semester has to be for that. */
  const reachFor = (points: number): number => {
    setAsked(points)
    const need = clamp(wanted(points, all.before, average.all) ?? 0, 0, best)
    wish(need)
    return Math.round(need * 100) / 100
  }
  const pullEnd = (e: React.PointerEvent) => {
    const was = it.wish
    const start = all.points!
    let now = was ?? 0
    hold(e, stage.k, {
      cursor: 'ns',
      move: ({ dy, shift }) => {
        const by = shift ? 0.01 : 0.05
        setHand('end')
        now = reachFor(clamp(Math.round((start - (dy / (base - top)) * best) / by) * by, 0, best))
      },
      end: () => { setHand(null); setAsked(null); did(was, now) },
      cancel: () => { setHand(null); setAsked(null); it.setWish(was) },
    })
  }
  const keys = (value: number, set: (v: number) => void) => (e: React.KeyboardEvent) => {
    const by = e.shiftKey ? 0.01 : 0.1
    const next = { ArrowUp: value + by, ArrowRight: value + by, ArrowDown: value - by, ArrowLeft: value - by, Home: 0, End: best }[e.key]
    if (next === undefined && e.key !== 'Delete' && e.key !== 'Backspace') return
    e.preventDefault()
    e.stopPropagation()
    if (next === undefined) return it.setWish(null)
    set(clamp(Math.round(next * 100) / 100, 0, best))
  }
  const need = asked === null ? null : wanted(asked, all.before, average.all)
  const slider = { role: 'slider', tabIndex: 0, 'data-arrows': true, 'aria-valuemin': 0, 'aria-valuemax': best }
  if (!all.steps.length && !band) {
    return (
      <div className="college-empty" style={{ left: free.left + 40, top: free.top + (free.bottom - free.top) * 0.24 }}>
        <div className="empty">
          <h2>All your semesters in one line</h2>
          <p>Each is a step, as high as its average and as wide as its credits, and the line through them is your CGPA. Write down the ones that are over.</p>
          <div className="empty-tries"><button type="button" onClick={() => { it.write('sem 1 8.2 22 credits'); document.querySelector<HTMLElement>('.headline input[data-line]')?.focus() }}>sem 1 8.2 22 credits</button></div>
        </div>
      </div>
    )
  }
  return (
    <div className="semesters" ref={root}>
      {[2, 4, 6, 8, 10].filter((n) => n <= best).map((n) => <i key={n} className="points" style={{ top: y(n), left: x0, width: x1 - x0 }}><span>{n}</span></i>)}
      <i className="points base" style={{ top: base, left: x0, width: x1 - x0 }} />
      {all.steps.map((s, i) => (
        <button
          key={s.id} type="button" className="term" data-term={s.id} data-if={(s.now && all.supposed) || undefined} data-now={s.now || undefined} data-end={(i === all.steps.length - 1 && !band) || undefined} data-narrow={s.credits * unit < 84 || undefined} aria-label={`${s.name}, average ${s.points.toFixed(2)}, ${own(s.credits)} credits`}
          onPointerDown={(e) => s.now && pullNow(e)} onClick={() => (s.now ? it.show('now') : it.setPicked({ is: 'term', id: s.id }))}
        >
          <b>{s.now && all.supposed && <small>if</small>}{s.points.toFixed(2).replace(/0$/, '')}</b>
          <span className="term-name" style={{ height: BELOW }}><b>{s.name}</b><small>{own(s.credits)} credits{s.now && s.credits < average.all ? ` of ${own(average.all)}` : ''}</small></span>
        </button>
      ))}
      {band && (
        <button type="button" className="term band" style={{ transform: `translateX(${x0 + x}px)`, width: band.credits * unit, top: y(band.high), height: y(band.low) - y(band.high) }} aria-label={`This semester can still end between ${band.low.toFixed(1)} and ${band.high.toFixed(1)}. Open it`} onPointerDown={pullNow} onClick={() => it.show('now')}>
          <b>{band.low.toFixed(1)} to {band.high.toFixed(1)}</b>
          <span className="term-name" style={{ top: base - y(band.high), height: BELOW }}><b>This semester</b><small>{own(band.credits)} credits, still open</small></span>
        </button>
      )}
      {all.now && <i className="term-grip" data-if={all.supposed || undefined} {...slider} aria-label="What if, the average of this semester" aria-valuenow={all.now.points} aria-valuetext={`${all.supposed ? 'if ' : ''}${all.now.points.toFixed(2)}`} onPointerDown={pullNow} onKeyDown={keys(all.now.points, wish)} />}
      {all.points !== null && <svg className="settling" width={stage.w} height={stage.h} aria-hidden="true"><path /><path /></svg>}
      {all.points !== null && (
        <div className="settled" style={{ left: x1 }} data-if={all.supposed || undefined}>
          <i {...(reach ? { ...slider, 'aria-label': 'What it takes for your CGPA', 'aria-valuenow': all.points, 'aria-valuetext': all.points.toFixed(2), onPointerDown: pullEnd, onKeyDown: keys(all.points, reachFor), onBlur: () => setAsked(null) } : {})} data-pull={reach || undefined} />
          <b>{all.supposed && <small>if</small>}{all.points.toFixed(2)}</b><span>CGPA</span>
          {hand === 'end' && asked !== null && need !== null && <div className="beam-tip" data-side="right" data-hand>{need > best ? <><b>{asked.toFixed(2)} is out of reach</b><span>{own(best)} everywhere gives {all.points.toFixed(2)}</span></> : need < 0 ? <b>{asked.toFixed(2)} is yours already</b> : <><b>{asked.toFixed(2)} takes {(Math.ceil(need * 100 - 1e-6) / 100).toFixed(2)}</b><span>this semester</span></>}</div>}
        </div>
      )}
    </div>
  )
}
