import { useRef, useState } from 'react'
import { own } from '../college/read'
import type { College } from '../college/useCollege'
import { useWish } from '../college/useWish'
import { Empty } from '../desk/kit'
import { wide } from '../money/flight'
import { clamp } from '../motion'
import { settling, widths } from './narrow'
import { Knob } from './SmallDaily'
import { pageWidth } from './touch'

const [AXIS, END, TOP, HEIGHT, BELOW] = [20, 36, 34, 236, 24]
/** How far beside the steps the end of the line stands, so that both can be taken hold of. */
const OUT = 22

/**
 * All semesters: each is a step as high as its average and as wide as its credits, and the line over them is where the
 * average of all settles. This one and the end of the line have a knob to pull. Below, each is a row to open.
 */
export function SmallSemesters({ it }: { it: College }) {
  const { all, average } = it
  const { best, wish, did, reachFor, setAsked, words } = useWish(it)
  const [hand, setHand] = useState<'now' | 'end' | null>(null)
  /** What was supposed before it was taken, and what it comes to now. */
  const held = useRef<{ was: number | null; start: number; now: number } | null>(null)
  /** This semester is there as an outline too, as long as nothing in it counts. */
  const band = !all.now && all.here && average.all > 0 && average.low !== null ? { low: average.low, high: average.high!, credits: average.all } : null
  if (!all.steps.length && !band) {
    return (
      <div className="s-first">
        <Empty title="All your semesters in one line" tries={['sem 1 8.2 22 credits']} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('.s-college [data-line]')?.focus() }}>
          Each is a step, as high as its average and as wide as its credits, and the line over them is your CGPA. Write down the ones that are over.
        </Empty>
      </div>
    )
  }
  const width = pageWidth() - 32
  const [left, right, base] = [AXIS, width - END, HEIGHT - BELOW]
  const y = (points: number) => base - (points / best) * (base - TOP)
  let end = left
  const places = widths([...all.steps.map((s) => s.credits), ...(band ? [band.credits] : [])], right - left, all.here && average.all > 0 ? 52 : 0).map((w) => { const x = end; end += w; return { x, w } })
  const steps = all.steps.map((s, i) => ({ ...s, ...places[i] }))
  /** Where the outline of this one stands. */
  const still = places.at(-1)!
  const line = settling(all.steps).map((p, i) => `${i ? 'L' : 'M'}${(places[p.step].x + p.along * places[p.step].w).toFixed(1)} ${y(p.points).toFixed(1)}`).join('')
  const now = steps.find((s) => s.now)
  const middle = band ? (band.low + band.high) / 2 : 0
  const pull = (is: 'now' | 'end', value: number) => ({
    onMove: ({ dy }: { dy: number }) => {
      const h = (held.current ??= { was: it.wish, start: value, now: value })
      const by = is === 'now' ? 0.1 : 0.05
      const to = clamp(Math.round((h.start - (dy / (base - TOP)) * best) / by) * by, 0, best)
      setHand(is)
      if (is === 'now') wish(to)
      h.now = is === 'now' ? Math.round(to * 100) / 100 : reachFor(to)
    },
    onEnd: (moved: boolean) => {
      if (moved && held.current) did(held.current.was, held.current.now)
      held.current = null
      setHand(null)
      setAsked(null)
    },
  })
  return (
    <section className="s-semesters" aria-label="All semesters in one line">
      <div className="s-draw" data-own style={{ height: HEIGHT }}>
        <svg width={width} height={HEIGHT} aria-hidden="true">
          {[2, 4, 6, 8, 10].filter((n) => n <= best).map((n) => <g key={n}><path className="s-hair" d={`M${left} ${y(n)}H${right}`} /><text x={left - 7} y={y(n) + 4} textAnchor="end">{n}</text></g>)}
          {steps.map((s) => <g key={s.id} data-if={(s.now && all.supposed) || undefined}><rect className="s-term-body" x={s.x + 1} y={y(s.points)} width={Math.max(1, s.w - 2)} height={base - y(s.points)} /><path className="s-term-top" d={`M${s.x + 1} ${y(s.points)}H${s.x + s.w - 1}`} /></g>)}
          {band && <rect className="s-term-band" x={still.x + 1} y={y(band.high)} width={still.w - 2} height={y(band.low) - y(band.high)} rx={5} />}
          <path className="s-hair" d={`M${left} ${base}H${right}`} />
          {line && <path className="s-settling" d={band ? line : `${line}H${right + OUT}`} />}
          {band && all.points !== null && <path className="s-settling" data-on d={`M${still.x} ${y(all.points)}H${right + OUT}`} />}
          {steps.map((s) => s.w > 30 && <text key={s.id} className="s-term-points" x={s.x + s.w / 2} y={base - 9} textAnchor="middle">{s.points.toFixed(2).replace(/0$/, '')}</text>)}
          {[...steps, ...(band ? [{ id: 'band', name: 'This semester', ...still }] : [])].map((s) => {
            const name = [s.name, s.id === 'band' || s.id === 'now' ? 'Now' : s.name.match(/\d+(?:\s*[-.]\s*\d+)?/)?.[0] ?? ''].find((n) => n && wide(n, 12.5) + 6 < s.w)
            return name && <text key={s.id} x={s.x + s.w / 2} y={base + 17} textAnchor="middle">{name}</text>
          })}
        </svg>
        {(now || band) && (
          <Knob
            label="What if, the average of this semester" at={[now ? now.x + now.w / 2 : still.x + still.w / 2, y(now?.points ?? middle)]} value={now?.points ?? middle} least={0} most={best} along={false}
            says={now ? `${all.supposed ? 'if ' : ''}${now.points.toFixed(2)}` : `still between ${band!.low.toFixed(1)} and ${band!.high.toFixed(1)}`} words={hand === 'now' && now ? `${now.points.toFixed(2)} here` : null}
            {...pull('now', now?.points ?? middle)} onKey={(by) => wish((now?.points ?? middle) + by * 0.1)}
          />
        )}
        {all.points !== null && (all.here && average.all > 0 ? (
          <Knob
            label="What it takes for your CGPA" at={[right + OUT, y(all.points)]} value={all.points} least={0} most={best} along={false} says={all.points.toFixed(2)} words={hand === 'end' && words ? words[0] : null}
            {...pull('end', all.points)} onKey={(by) => { reachFor(clamp(Math.round((all.points! + by * 0.1) * 100) / 100, 0, best)); setAsked(null) }}
          />
        ) : <i className="s-settled" style={{ left: right + OUT, top: y(all.points) }} />)}
      </div>
      {(all.here && average.all > 0) && <p className="s-note">Weighed by credits. Pull this semester, or the end of the line, to see what it takes.</p>}
      <ul className="s-terms-of">
        {steps.map((s) => (
          <li key={s.id}><button type="button" data-term={s.id} aria-label={`${s.name}, average ${s.points.toFixed(2)}, ${own(s.credits)} credits. Open it`} onClick={() => (s.now ? it.show('now') : it.setPicked({ is: 'term', id: s.id }))}>
            <b>{s.name}</b><small>{own(s.credits)} credits{s.now && s.credits < average.all ? ` of ${own(average.all)}` : ''}</small><span>{s.now && all.supposed && <small>if</small>}{s.points.toFixed(2)}</span>
          </button></li>
        ))}
        {band && <li><button type="button" onClick={() => it.show('now')}><b>This semester</b><small>{own(band.credits)} credits, still open</small><span data-open>{band.low.toFixed(1)} to {band.high.toFixed(1)}</span></button></li>}
      </ul>
    </section>
  )
}
