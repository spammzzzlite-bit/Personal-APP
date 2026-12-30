import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { World } from '../anything/world'
import { addDays, daysBetween, dayText } from '../data/dates'
import { useDailyBars } from '../daily/dailyBars'
import { ASLEEP, Morning } from '../daily/DailyPanel'
import { Target } from '../daily/Figure'
import { Editor } from '../daily/PillList'
import { LITRES, loopFor, roomFor, STEPS } from '../daily/places'
import { atText, longText, shortAt, steadyText, type Night } from '../daily/sleep'
import { mlText, shows, type Habits } from '../daily/useHabits'
import { Switch } from '../desk/kit'
import { clamp } from '../motion'
import { kmOf, kmText } from '../steps/walks'
import { weightText } from '../weight/trend'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { Pills, SleepFigure, StepsFigure, WaterFigure, WeightFigure, WholeLine } from './figures'
import { Strip } from './Strip'
import { follow, pageWidth, type Move } from './touch'

/** Where the one line comes down the page, and where what is drawn begins and ends. */
const SPINE = 9
const FROM = 26
const QUARTER = 15

/**
 * Daily in a narrow window. The day is still one line: it comes down the page, hangs as your night, runs along your
 * weight, lies on your water and winds up into your steps. What you can pull has a knob, so that the rest scrolls.
 */
export function SmallDaily({ world: { daily: habits } }: { world: World }) {
  const { day, today, pinned, show, editing } = habits
  const bars = useDailyBars(plainStage(), habits)
  const width = pageWidth()
  return (
    <div className="s-page headline desk-words s-daily">
      <Crest><h1 tabIndex={-1}>{habits.morning ? ASLEEP : habits.dayName}</h1>
        {habits.morning ? <Morning habits={habits} /> : <p>{day === today ? 'One line is enough, or fill in what you like below.' : pinned === day ? 'What you write now goes to this day.' : ''}</p>}
        <WholeLine habits={habits} /></Crest>
      <div className="s-thread">
        <Sleep habits={habits} width={width} />
        <Weight habits={habits} width={width} />
        <Water habits={habits} width={width} />
        <Steps habits={habits} width={width} />
      </div>
      {editing ? <Editor habits={habits} /> : <Pills habits={habits} onAdd={() => habits.edit(null)} onChange={(id) => habits.edit(habits.list.find((s) => s.id === id)!)} />}
      <Dock><Strip bars={bars} /><Switch label="What the bars show" at={show} all={shows} onPick={habits.setShow} /></Dock>
    </div>
  )
}

/** One part: its number, and its stretch of the line. */
function Part({ name, head, width, height, note, aim, children, over }: { name: string; head: ReactNode; width: number; height: number; note?: ReactNode; aim?: ReactNode; children: ReactNode; over?: ReactNode }) {
  return (
    <section className="s-part-of" aria-label={name}>
      {head}
      <div className="s-draw" style={{ height }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">{children}</svg>
        {over}
      </div>
      {(note || aim) && <div className="s-foot"><p className="s-note">{note}</p>{aim}</div>}
    </section>
  )
}
/** What you can take hold of. The arrow keys do the same. */
export function Knob({ label, at, value, least, most, says, words, along, water, onMove, onEnd, onKey }: {
  label: string; at: [number, number]; value: number; least: number; most: number; says: string; words: string | null; along: boolean; water?: boolean
  onMove: (m: Move) => void; onEnd: (moved: boolean) => void; onKey: (by: number, far: boolean) => void
}) {
  return (
    <span
      className="s-knob" data-along={along || undefined} data-water={water || undefined} role="slider" tabIndex={0} data-arrows aria-label={label} aria-valuemin={least} aria-valuemax={most} aria-valuenow={value} aria-valuetext={says} style={{ left: at[0], top: at[1] }}
      onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.focus({ preventScroll: true }); follow(e, { move: onMove, end: (_, moved) => onEnd(moved) }) }}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
        if (!by) return
        e.preventDefault()
        e.stopPropagation()
        onKey(by, e.key === 'ArrowUp' || e.key === 'ArrowDown')
      }}
    ><i />{words && <b className="s-hand">{words}</b>}</span>
  )
}

function Sleep({ habits, width }: { habits: Habits; width: number }) {
  const { day, on, nights, usual, offer } = habits
  const night = habits.slept(day)
  const [held, setHeld] = useState<'from' | 'to' | 'all' | null>(null)
  const live = day === on
  /** The scale stands still while a night is in your hand. */
  const [first, end] = useMemo(() => {
    const all = [...nights, ...(night ? [night] : []), ...(offer ? [offer] : [])]
    return [Math.min(-240, ...all.map((n) => Math.floor((n.from - 20) / 60) * 60)), Math.max(13 * 60, ...all.map((n) => Math.ceil((n.to + 20) / 60) * 60))]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nights, offer, !!held])
  const right = width - 20
  const minute = (right - FROM - 8) / (end - first)
  const x = (m: number) => FROM + 8 + (m - first) * minute
  const peg = 30
  const height = 148
  const deep = (n: Night) => Math.min(height - peg - 12, ((n.to - n.from) / 60) * 11.5)
  const dip = (n: Night) => `Q${((x(n.from) + x(n.to)) / 2).toFixed(1)} ${(peg + deep(n) * 2).toFixed(1)} ${x(n.to).toFixed(1)} ${peg}`
  const limit = habits.latestOn(on)
  const start = useRef<Night | null>(null)
  const now = useRef<Night | null>(null)
  const quarter = (m: number) => Math.round(m / QUARTER) * QUARTER
  const pull = (part: 'from' | 'to') => ({
    onMove: ({ dx }: Move) => {
      const was = (start.current ??= night!)
      setHeld(part)
      const m = quarter(was[part] + dx / minute)
      now.current = part === 'from' ? { from: clamp(m, Math.max(first, was.to - 1200), was.to - 60), to: was.to } : { from: was.from, to: clamp(m, Math.max(240, was.from + 60), Math.min(end, limit, was.from + 1200)) }
      habits.rest(now.current, { done: false })
    },
    onEnd: (moved: boolean) => {
      setHeld(null)
      start.current = null
      if (moved && now.current) habits.rest(now.current)
      now.current = null
    },
    onKey: (by: number, far: boolean) => {
      const next = { from: night!.from, to: night!.to, [part]: night![part] + by * (far ? 60 : QUARTER) }
      if (next.to - next.from >= 60 && next.to - next.from <= 1200 && next.to >= 240 && next.to <= limit) habits.rest(next)
    },
  })
  /** An empty night is drawn: along the hours, from one end to the other. */
  const draw = (e: React.PointerEvent) => {
    if (e.button || !live || night) return
    const left = e.currentTarget.getBoundingClientRect().left
    const at = (px: number) => clamp(quarter(first + (px - left - FROM - 8) / minute), first, end)
    const from = at(e.clientX)
    let made: Night | null = null
    follow(e, {
      move: (m) => {
        const [a, b] = [Math.min(from, at(m.x)), clamp(Math.max(from, at(m.x)), 240, Math.min(end, limit))]
        if (b - a < 60) return
        setHeld('all')
        habits.rest((made = { from: a, to: b }), { done: false })
      },
      end: (_, __, off) => { setHeld(null); if (made) habits.rest(off ? null : made) },
    })
  }
  const hours = Array.from({ length: Math.floor((end - first) / 240) + 1 }, (_, i) => Math.ceil(first / 240) * 240 + i * 240).filter((m) => m <= end)
  const shown = night ?? null
  return (
    <Part
      name="Sleep" width={width} height={height} head={<SleepFigure habits={habits} held={!!held} />} note={steadyText(usual) ?? (!night && live ? 'Pull along the hours for a night, or type 1 to 9.' : null)}
      over={(
        <>
          {live && !night && <div className="s-draw-night" data-own onPointerDown={draw} />}
          {live && night && (['from', 'to'] as const).map((p) => (
            <Knob key={p} label={p === 'from' ? 'To bed' : 'Up'} at={[x(night[p]), peg]} value={night[p]} least={first} most={end} says={atText(night[p])} words={held === p ? `${atText(night[p])}, ${longText(night.to - night.from)}` : null} along {...pull(p)} />
          ))}
          {held === 'all' && night && <b className="s-hand" style={{ left: (x(night.from) + x(night.to)) / 2, top: peg }}>{shortAt(night.from)} to {shortAt(night.to)}, {longText(night.to - night.from)}</b>}
        </>
      )}
    >
      {hours.map((m) => <g key={m}><path className="s-hair" d={`M${x(m)} ${peg - 7}V${peg}`} /><text x={x(m)} y={14} textAnchor="middle">{atText(m).replace(':00', '')}</text></g>)}
      {nights.filter((n) => n.date !== day).slice(0, 14).map((n) => <path key={n.date} className="s-faint" d={`M${x(n.from)} ${peg}${dip(n)}`} />)}
      <path className="s-hair" d={`M${FROM + 8} ${peg}H${right}`} />
      {!shown && offer && <path className="s-maybe" d={`M${x(offer.from)} ${peg}${dip(offer)}`} />}
      <path className="s-red" d={`M${SPINE} ${peg - 12}Q${SPINE} ${peg} ${SPINE + 12} ${peg}H${shown ? `${x(shown.from).toFixed(1)}${dip(shown)}H${right}` : right}`} data-none={!shown || undefined} />
    </Part>
  )
}

function Weight({ habits, width }: { habits: Habits; width: number }) {
  const { day, on, today, unit, spots } = habits
  const heavy = habits.heavy(day)
  const live = day === on
  const aim = habits.aimOn('weight', day)
  const [frozen, setFrozen] = useState<[number, number] | null>(null)
  const DAYS = 28
  const height = 118
  const [top, bottom] = [16, height - 16]
  const right = width - 62
  const oldest = addDays(day, 1 - DAYS)
  const line = Array.from({ length: DAYS }, (_, i) => habits.trendOn(addDays(oldest, i)))
  const dots = spots.filter((s) => s.date >= oldest && s.date <= day && s.date !== day)
  const value = heavy ?? line.at(-1) ?? null
  const [low, high] = frozen ?? (() => {
    const all = [...line.filter((v) => v !== null), ...dots.map((d) => d.value), value ?? 70]
    let [a, b] = [Math.min(...all), Math.max(...all)]
    if (aim !== null && aim > a - (b - a) * 1.2 - 1.5 && aim < b + (b - a) * 1.2 + 1.5) [a, b] = [Math.min(a, aim), Math.max(b, aim)]
    const more = Math.max((b - a) * 0.12, ((unit === 'kg' ? 2.2 : 4.8) - (b - a)) / 2)
    return [Math.floor((a - more) * 5) / 5, Math.ceil((b + more) * 5) / 5]
  })()
  const x = (i: number) => FROM + 8 + (i / (DAYS - 1)) * (right - FROM - 8)
  const y = (v: number) => bottom - ((v - low) / (high - low)) * (bottom - top)
  const known = line.flatMap((v, i) => (v === null ? [] : [{ x: x(i), y: y(v) }]))
  const start = useRef<number | null>(null)
  const now = useRef(value ?? 0)
  const change = line[0] !== null && line.at(-1) !== null && line.at(-1) !== undefined ? line.at(-1)! - line[0]! : null
  const at = known[0]
  return (
    <Part
      name="Weight" width={width} height={height} head={<WeightFigure habits={habits} held={!!frozen} />} aim={spots.length > 0 && <Target habits={habits} what="weight" />}
      note={change !== null && known.length > 1 ? (Math.abs(change) < 0.05 ? 'The line is where it was 4 weeks ago' : `${weightText(Math.abs(change))} ${unit} ${change < 0 ? 'less' : 'more'} than 4 weeks ago`) : !spots.length && live ? 'Type what you weighed. A line comes from the second time on.' : null}
      over={live && value !== null && spots.length > 0 && (
        <Knob
          label="Weight" at={[right, y(value)]} value={value} least={low} most={high} says={`${weightText(value)} ${unit}`} words={frozen ? `${weightText(value)} ${unit}` : null} along={false}
          onMove={({ dy }) => {
            const was = (start.current ??= value)
            setFrozen([low, high])
            now.current = clamp(Math.round((was - (dy / (bottom - top)) * (high - low)) * 10) / 10, low, high)
            habits.weigh(now.current, { done: false })
          }}
          onEnd={(moved) => { setFrozen(null); start.current = null; if (moved) habits.weigh(now.current) }} onKey={(by) => habits.weigh(value + by * 0.1)}
        />
      )}
    >
      {[high, (low + high) / 2, low].map((v) => <g key={v}><path className="s-hair" d={`M${FROM + 8} ${y(v)}H${right}`} />{value !== null && <text x={width - 16} y={y(v) + 4} textAnchor="end">{weightText(v)}</text>}</g>)}
      {aim !== null && aim >= low && aim <= high && <path className="s-aim" d={`M${FROM + 8} ${y(aim)}H${right}`} />}
      {dots.map((d) => { const px = x(daysBetween(oldest, d.date)); const t = habits.trendOn(d.date); return <g key={d.date}>{t !== null && <path className="s-hang" d={`M${px} ${y(t)}V${y(d.value)}`} />}<circle className="s-ink" cx={px} cy={y(d.value)} r={2.4}><title>{`${dayText(d.date, today)}, ${weightText(d.value)}`}</title></circle></g> })}
      {heavy !== null && line.at(-1) != null && <path className="s-hang" d={`M${right} ${y(line.at(-1)!)}V${y(heavy)}`} />}
      {at ? (
        <path className="s-red" d={`M${SPINE} ${Math.max(0, at.y - 14)}Q${SPINE} ${at.y} ${SPINE + 12} ${at.y}L${known.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} />
      ) : <path className="s-red" data-none d={`M${SPINE} ${height / 2 - 12}Q${SPINE} ${height / 2} ${SPINE + 12} ${height / 2}H${right}`} />}
    </Part>
  )
}

function Water({ habits, width }: { habits: Habits; width: number }) {
  const { day, on } = habits
  const ml = habits.amount('water', day)
  const thirst = habits.aimOn('water', day)
  const [sip, setSip] = useState<number | null>(null)
  const live = day === on
  const holds = sip ?? roomFor(Math.max(ml, (thirst ?? 0) * 1.02), LITRES)
  const height = 150
  const [rim, floor] = [16, height - 10]
  const [left, right] = [FROM + 2, width - 18]
  const y = (v: number) => floor - (v / holds) * (floor - rim) * 0.92
  /** The walls lean in a little towards the floor. */
  const lean = (py: number) => ((py - rim) / (floor - rim)) * 9
  const s = y(ml)
  const start = useRef<number | null>(null)
  const now = useRef(ml)
  const round = (py: number) => Math.min(9, (floor - py) / 2, 9)
  const marks = Array.from({ length: Math.floor(holds / 1000) }, (_, i) => (i + 1) * 1000).filter((m) => holds <= 6000 || m % 2000 === 0)
  const glass = (py: number) => `M${left + lean(py)} ${py}L${left + lean(floor - 12)} ${floor - 12}Q${left + 9} ${floor} ${left + 22} ${floor}H${right - 22}Q${right - 9} ${floor} ${right - lean(floor - 12)} ${floor - 12}L${right - lean(py)} ${py}`
  return (
    <Part
      name="Water" width={width} height={height} head={<WaterFigure habits={habits} held={sip !== null} more />} aim={<Target habits={habits} what="water" />}
      over={live && (
        <Knob
          label="Water" water at={[left + (right - left) * 0.5, s]} value={ml} least={0} most={holds} says={mlText(ml)} words={sip !== null ? mlText(ml) : null} along={false}
          onMove={({ dy }) => {
            const was = (start.current ??= ml)
            setSip(holds)
            now.current = clamp(Math.round((was - (dy / ((floor - rim) * 0.92)) * holds) / 50) * 50, 0, holds)
            habits.put('water', now.current, { done: false })
          }}
          onEnd={(moved) => { setSip(null); start.current = null; if (moved) habits.put('water', now.current) }} onKey={(by, far) => habits.put('water', ml + by * (far ? 250 : 50))}
        />
      )}
    >
      {ml > 0 && <path className="s-pool" d={`${glass(Math.min(s, floor - 12.5))}Z`} style={s > floor - 12.5 ? { clipPath: `inset(${s}px 0 0 0)` } : undefined} />}
      <path className="s-glass" d={glass(rim)} />
      {marks.map((m) => <g key={m}><path className="s-hair" d={`M${right - lean(y(m)) - 9} ${y(m)}H${right - lean(y(m))}`} /><text className="on-water" x={right - lean(y(m)) - 14} y={y(m) + 4} textAnchor="end">{mlText(m)}</text></g>)}
      {thirst !== null && thirst <= holds && <path className="s-aim" d={`M${left + lean(y(thirst))} ${y(thirst)}H${right - lean(y(thirst))}`} />}
      <path className="s-blue" d={`M${SPINE} 0Q${SPINE} ${rim - 9} ${left - 6} ${rim - 9}Q${left} ${rim - 9} ${left + 1} ${rim}L${left + lean(s - round(s))} ${s - round(s)}Q${left + lean(s)} ${s} ${left + lean(s) + 9} ${s}H${right - lean(s) - 9}Q${right - lean(s)} ${s} ${right - lean(s - round(s))} ${s - round(s)}L${right - 1} ${rim}Q${right} ${rim - 9} ${right + 6} ${rim - 9}`} />
    </Part>
  )
}

function Steps({ habits, width }: { habits: Habits; width: number }) {
  const { day, on, stepsBy, trip: { now: trip, km, done } } = habits
  const walked = habits.amount('steps', day)
  const goal = habits.aimOn('steps', day)
  const live = day === on
  const [stride, setStride] = useState<number | null>(null)
  /** The same for all days around this one, so that a loop is always as long. */
  const reach = useMemo(() => {
    let most = goal ?? 0
    for (let i = 0; i < 28; i++) most = Math.max(most, stepsBy.get(addDays(day, -i))?.count ?? 0)
    return most
  }, [stepsBy, day, goal])
  const far = stride ?? roomFor(Math.max(walked, reach), STEPS)
  const loop = loopFor(far)
  const height = 96
  const [left, right] = [FROM + 14, width - 26]
  const mid = 38
  const high = 24
  const x = (n: number) => left + (Math.min(n, far) / far) * (right - left)
  const turns = Math.min(walked, far) / loop
  const spot = (t: number): [number, number] => [x(t * loop) + Math.sin(t * 2 * Math.PI) * 10, mid + Math.cos(t * 2 * Math.PI) * high]
  const coil = Array.from({ length: Math.ceil(turns * 18) + 1 }, (_, i) => spot(Math.min(turns, i / 18)))
  const tip = coil.at(-1)!
  const start = useRef<number | null>(null)
  const now = useRef(walked)
  return (
    <Part
      name="Steps" width={width} height={height} head={<StepsFigure habits={habits} held={stride !== null} />} aim={<Target habits={habits} what="steps" />}
      note={[walked > 0 && `About ${kmText(kmOf(walked))} km`, trip && km > 0 && `${trip.name}: ${kmText(km)} of ${kmText(trip.km)} km`, !trip && done.length > 0 && 'Every long walk, end to end'].filter(Boolean).join('. ') || null}
      over={live && (
        <Knob
          label="Steps" at={tip} value={walked} least={0} most={far} says={`${walked.toLocaleString()} steps`} words={stride !== null ? walked.toLocaleString() : null} along
          onMove={({ dx }) => {
            const was = (start.current ??= walked)
            setStride(far)
            now.current = clamp(Math.round((was + (dx / (right - left)) * far) / 50) * 50, 0, far)
            habits.put('steps', now.current, { done: false })
          }}
          onEnd={(moved) => { setStride(null); start.current = null; if (moved) habits.put('steps', now.current) }} onKey={(by, much) => habits.put('steps', walked + by * (much ? 1000 : 100))}
        />
      )}
    >
      {[1, 2, 3, 4, 5].map((i) => <g key={i}><path className="s-hair" d={`M${x((far * i) / 5)} ${mid + high + 8}V${mid + high + 13}`} /><text x={x((far * i) / 5)} y={height - 8} textAnchor={i === 5 ? 'end' : 'middle'} dx={i === 5 ? 10 : 0}>{((far * i) / 5000).toLocaleString()}k</text></g>)}
      {goal !== null && goal <= far && <path className="s-aim" d={`M${x(goal)} 6V${mid + high + 8}`} />}
      <path className="s-red" d={`M${SPINE} 0V${mid + high - 14}Q${SPINE} ${mid + high} ${SPINE + 14} ${mid + high}H${left}${coil.map((p) => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')}`} />
    </Part>
  )
}
