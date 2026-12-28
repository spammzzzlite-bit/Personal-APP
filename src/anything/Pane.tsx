import { memo, type CSSProperties, type ReactNode } from 'react'
import type { Meal, Sleep, Steps, Todo, Water, Weight, Workout } from '../data/format'
import { daysBetween, fromKey, LAST, type Span } from '../data/dates'
import { clock } from '../data/derive'
import { Figure } from '../art/Figure'
import { examSpan, examsOf, type Day } from '../calendar/days'
import { aboutLesson, dayName, inDays, longDay, range } from '../calendar/say'
import { SkyIcon, skyOf } from '../calendar/skies'
import { longText, nightOf, nightsTo, spanText } from '../daily/sleep'
import { mlText } from '../daily/useHabits'
import { gramsOf, isRough, kcalOf, macros, mealsOn } from '../food/meals'
import { setText } from '../health/lifts'
import type { Muscle } from '../health/muscles'
import type { Step } from '../health/useUndo'
import { agoText, clockText, durationText, minutesOf, musclesOf, nameFor, tones, trained } from '../health/workouts'
import type { AreaId } from '../modules'
import { boxOf } from '../wall/pieces'
import { PieceArt, posterOf } from '../wall/PieceArt'
import { dayIn, planOf } from '../todos/when'
import { areaOf, roleOf } from '../todos/words'
import { valueIn, weightText } from '../weight/trend'
import type { Look } from './look'
import { before, draftWhen } from './readers'
import type { Row } from './rows'
import { happened, itemOf, type Found, type Thing } from './things'
import { nextClass } from './ways'
import type { World } from './world'

/** The pane is this wide inside. Everything small in it is drawn to that. */
const W = 268
const letter = (date: string) => dayName(fromKey(date).getDay()).slice(0, 1)

/** Seven days as bars. The last one is the day it is about, and what was there before is marked in it. */
function Bars({ days, values, was, tall = 54, letters = true }: { days: string[]; values: number[]; was?: number; tall?: number; letters?: boolean }) {
  const most = Math.max(1, ...values)
  const [wide, gap] = [W / days.length, days.length > 10 ? 2 : 6]
  const h = (v: number) => (v > 0 ? Math.max(3, (v / most) * tall) : 0)
  return (
    <svg className="any-bars" width={W} height={tall + (letters ? 18 : 2)} aria-hidden="true">
      {values.map((v, i) => {
        const last = i === values.length - 1
        return (
          <g key={days[i]} transform={`translate(${(i * wide).toFixed(1)} 0)`} data-last={last || undefined}>
            <rect className="any-bar" x={gap / 2} y={tall - h(v)} width={wide - gap} height={h(v)} rx={Math.min(3, h(v) / 2)} />
            {last && !!was && was < v && <path className="any-was" d={`M${gap / 2} ${tall - h(was)}h${wide - gap}`} />}
            {!v && <path className="any-none" d={`M${wide / 2 - 4} ${tall - 0.5}h8`} />}
            {letters && <text x={wide / 2} y={tall + 14}>{letter(days[i])}</text>}
          </g>
        )
      })}
    </svg>
  )
}
/** Four weeks as a line, with a mark for each day it was. */
const Strip = ({ days, on }: { days: string[]; on: (date: string) => boolean }) => (
  <svg className="any-strip" width={W} height={14} aria-hidden="true">{days.map((d, i) => <rect key={d} data-on={on(d) || undefined} x={(i * W) / days.length + 1} y={on(d) ? 0 : 5} width={W / days.length - 2} height={on(d) ? 12 : 2} rx={1.5} />)}</svg>
)
/** The nights of a week, hanging from bed to getting up. */
function Nights({ world, date, night }: { world: World; date: string; night?: { from: number; to: number } }) {
  const days = before(date, 7)
  const all = days.map((d, i) => (i === 6 && night ? night : nightsTo(world.daily.sleptBy, d, 1)[0] ?? null))
  const some = all.filter((n) => n !== null)
  const [top, end] = [Math.min(...some.map((n) => n.from), 0), Math.max(...some.map((n) => n.to), 60)]
  const y = (m: number) => ((m - top) / (end - top)) * 54
  const wide = W / 7
  return (
    <svg className="any-bars" width={W} height={72} aria-hidden="true">
      {all.map((n, i) => (
        <g key={days[i]} transform={`translate(${(i * wide).toFixed(1)} 0)`} data-last={i === 6 || undefined}>
          {n ? <rect className="any-bar" x={3} y={y(n.from)} width={wide - 6} height={Math.max(4, y(n.to) - y(n.from))} rx={3} /> : <path className="any-none" d={`M${wide / 2 - 4} 27h8`} />}
          <text x={wide / 2} y={68}>{letter(days[i])}</text>
        </g>
      ))}
    </svg>
  )
}
/** Every weigh-in of four weeks as a dot. The one it is about is filled. */
function Dots({ world, date, value }: { world: World; date: string; value: number }) {
  const { weighed, unit } = world.daily
  const days = before(date, 28)
  const spots = days.flatMap((d, i) => { const w = weighed.get(d); const v = i === 27 ? value : w ? valueIn(w, unit) : null; return v === null ? [] : [{ i, v }] })
  const [low, high] = [Math.min(...spots.map((s) => s.v)) - 0.3, Math.max(...spots.map((s) => s.v)) + 0.3]
  const at = (s: { i: number; v: number }) => [5 + (s.i / 27) * (W - 10), 50 - ((s.v - low) / (high - low)) * 44]
  return (
    <svg className="any-bars" width={W} height={58} aria-hidden="true">
      <path className="any-thread" d={`M${spots.map((s) => at(s).map((x) => x.toFixed(1)).join(' ')).join('L')}`} />
      {spots.map((s) => { const [x, y] = at(s); return <circle key={s.i} className="any-dot" data-last={s.i === 27 || undefined} cx={x} cy={y} r={s.i === 27 ? 4.5 : 2.2} /> })}
    </svg>
  )
}
/** You, twice, with what was trained. */
const Body = memo(function Body({ list, all }: { list?: readonly Muscle[]; all?: Partial<Record<Muscle, string>> }) {
  const shown = all ?? Object.fromEntries((list ?? []).map((m) => [m, 'c0']))
  return (
    <svg className="any-body" width={W} height={196} viewBox="-400 -10 800 820" aria-hidden="true">
      {(['front', 'back'] as const).map((view, i) => <g key={view} transform={`translate(${i ? 205 : -205} 0)`}><Figure view={view} tones={shown} plain /></g>)}
    </svg>
  )
})
/** Where the calories of some meals come from. */
function Split({ foods }: { foods: Meal['foods'] }) {
  const g = gramsOf(foods)
  const all = macros.map((m) => ({ ...m, kcal: g[m.id] * (m.id === 'fat' ? 9 : 4) }))
  const sum = Math.max(1, all.reduce((a, m) => a + m.kcal, 0))
  return (
    <div className="any-split">
      <i>{all.map((m) => <i key={m.id} style={{ width: `${(m.kcal / sum) * 100}%`, background: `var(--flow-${m.id})` }} />)}</i>
      <p>{all.map((m) => <span key={m.id}><b>{Math.round(g[m.id])} g</b> {m.name.toLowerCase()}</span>)}</p>
    </div>
  )
}

const Big = ({ children, then }: { children: ReactNode; then?: ReactNode }) => <p className="any-big">{then ? <><span>{children}</span><i>then</i><b>{then}</b></> : <b>{children}</b>}</p>
const Part = ({ name, children }: { name: string; children: ReactNode }) => <section className="any-part"><h3>{name}</h3>{children}</section>

/** What one change does to a day, before and after, drawn like the place it belongs to. */
function Change({ s, world, date, small }: { s: Step; world: World; date: string; small: boolean }) {
  const { daily, food, gym, today } = world
  const days = before(date, 7)
  const day = date === today ? 'today' : dayIn(date, today)
  if (s.list === 'steps' && s.is) {
    const [was, is] = [(s.was as Steps | null)?.count, (s.is as Steps).count]
    return <Part name={`Steps ${day}`}><Big then={was ? is.toLocaleString() : undefined}>{(was || is).toLocaleString()}</Big>{!small && <Bars days={days} values={days.map((d) => (d === date ? is : daily.stepsBy.get(d)?.count ?? 0))} was={was} />}</Part>
  }
  if (s.list === 'water' && s.is) {
    const [was, is] = [(s.was as Water | null)?.ml, (s.is as Water).ml]
    return <Part name={`Water ${day}`}><Big then={was ? mlText(is) : undefined}>{mlText(was || is)}</Big>{!small && <Bars days={days} values={days.map((d) => (d === date ? is : daily.waterBy.get(d)?.ml ?? 0))} was={was} />}</Part>
  }
  if (s.list === 'weights' && s.is) {
    const [was, is] = [s.was as Weight | null, valueIn(s.is as Weight, daily.unit)]
    const say = (v: number) => `${weightText(v)} ${daily.unit}`
    return <Part name={`Weight ${day}`}><Big then={was ? say(is) : undefined}>{say(was ? valueIn(was, daily.unit) : is)}</Big>{!small && <Dots world={world} date={date} value={is} />}</Part>
  }
  if (s.list === 'sleeps' && s.is) {
    const [was, n] = [s.was as Sleep | null, nightOf(s.is as Sleep)]
    return <Part name={`Your night, up ${day}`}><Big then={was ? longText(n.to - n.from) : undefined}>{was ? longText(nightOf(was).to - nightOf(was).from) : longText(n.to - n.from)}</Big><p className="any-note">{spanText(n)}</p>{!small && <Nights world={world} date={date} night={n} />}</Part>
  }
  if (s.list === 'meals' && s.is) {
    const m = s.is as Meal
    const had = mealsOn(food.meals, date).flatMap((x) => x.foods)
    const all = [...had, ...m.foods]
    const say = (foods: Meal['foods']) => `${isRough(foods) ? '~' : ''}${kcalOf(foods).toLocaleString()} kcal`
    return <Part name={`Eaten ${day}`}><Big then={had.length ? say(all) : undefined}>{say(had.length ? had : m.foods)}</Big>{!small && <><h3>{m.name}</h3><Split foods={m.foods} /><p className="any-note">{m.foods.map((f) => [f.amount, f.name.toLowerCase()].filter(Boolean).join(' ')).join(', ')}</p></>}</Part>
  }
  if (s.list === 'workouts' && s.is) {
    const w = s.is as Workout
    const list = musclesOf(w)
    const last = trained(gym.workouts.filter((x) => x.date < date), date)
    const ago = Math.min(...list.map((m) => last[m]?.days ?? Infinity))
    return (
      <Part name={small ? `Gym ${day}` : nameFor(list)}>
        {small ? <Big>{nameFor(list, 2)}</Big> : <Body list={list} />}
        <p className="any-note">{w.rough ? '~' : ''}{clockText(w.start)}, {durationText(w.minutes)}{Number.isFinite(ago) && !small ? `. These were last trained ${ago === 1 ? 'the day before' : `${ago} days before`}.` : ''}</p>
        {!small && w.lifts?.map((l) => <p key={l.name} className="any-pair"><span>{l.name}</span><b>{setText(l)}</b></p>)}
      </Part>
    )
  }
  return null
}
/** What you take, and which of it is in already. */
function Pills({ world, date, now, small }: { world: World; date: string; now: Set<string>; small: boolean }) {
  const had = world.daily.dosesBy.get(date)
  const all = world.daily.list
  if (!all.length) return null
  const n = all.filter((x) => had?.has(x.id) || now.has(x.id)).length
  const [one] = now
  const month = before(date, 28)
  const on = (d: string) => d === date || !!world.daily.dosesBy.get(d)?.has(one)
  return (
    <>
      <Part name={`${n} of ${all.length} taken ${dayIn(date, world.today)}`}>
        <ul className="any-pills">{all.map((x) => <li key={x.id} data-on={now.has(x.id) ? 'now' : had?.has(x.id) || undefined}><i />{x.name}</li>)}</ul>
      </Part>
      {!small && now.size === 1 && <Part name={`${all.find((x) => x.id === one)?.name ?? 'It'}, ${month.filter(on).length} of 28 days`}><Strip days={month} on={on} /></Part>}
    </>
  )
}
function LogPane({ look, world }: { look: Extract<Look, { is: 'log' }>; world: World }) {
  const { date, changes, left } = look
  const taken = new Set(changes.flatMap((s) => (s.list === 'doses' && s.is ? [s.is.supplement] : [])))
  const rest = changes.filter((s) => s.list !== 'doses' && s.list !== 'wall')
  if (!changes.length && !left) return <Sofar world={world} date={date} />
  const small = rest.length + (taken.size ? 1 : 0) > 2
  return (
    <>
      {rest.map((s, i) => <Change key={i} s={s} world={world} date={date} small={small} />)}
      {taken.size > 0 && <Pills world={world} date={date} now={taken} small={small} />}
      {left && <Part name="Not read yet">{left.map((w) => <p key={w} className="any-note">“{w}”</p>)}</Part>}
    </>
  )
}

/** The numbers of a day. Only what is there. */
function Numbers({ world, date }: { world: World; date: string }) {
  const { daily, food, calendar } = world
  const day = calendar.days.on(date)
  const foods = mealsOn(food.meals, date).flatMap((m) => m.foods)
  const taken = new Set(day.doses.map((d) => d.supplement)).size
  const all: [string, string][] = [
    ...(day.sleep ? [[longText(nightOf(day.sleep).to - nightOf(day.sleep).from), 'sleep'] as [string, string]] : []),
    ...(foods.length ? [[`${isRough(foods) ? '~' : ''}${kcalOf(foods).toLocaleString()}`, 'kcal'] as [string, string]] : []),
    ...(day.weight ? [[weightText(valueIn(day.weight, daily.unit)), daily.unit] as [string, string]] : []),
    ...(day.steps ? [[day.steps.count.toLocaleString(), 'steps'] as [string, string]] : []),
    ...(day.water ? [[mlText(day.water.ml).replace(/ \S+$/, ''), `${mlText(day.water.ml).split(' ').at(-1)} water`] as [string, string]] : []),
    ...(taken ? [[String(taken), `supplement${taken === 1 ? '' : 's'}`] as [string, string]] : []),
  ]
  return all.length ? <p className="any-numbers">{all.map(([n, what]) => <span key={what}><b>{n}</b> {what}</span>)}</p> : null
}

interface Bit { key: string; at: Span | null; title: string; area: AreaId; as: 'class' | 'done' | 'plan' | 'exam' | 'new' }
/** Everything on a day, in its order. */
function bitsOf(day: Day): Bit[] {
  return [
    ...day.slots.filter((s) => !s.off).map((s): Bit => ({ key: s.lesson.id, at: [s.from, s.to], title: s.lesson.name, area: 'college', as: 'class' })),
    ...day.exams.map((t): Bit => ({ key: t.id, at: examSpan(t), title: t.text, area: 'college', as: 'exam' })),
    ...day.blocks.map((b): Bit => ({ key: b.id, at: b.did ?? b.plan!, title: b.title, area: b.area, as: b.did ? 'done' : 'plan' })),
    ...day.tasks.map((t): Bit => ({ key: t.id, at: null, title: t.text, area: areaOf(t.kind), as: t.done ? 'done' : 'plan' })),
  ].sort((a, b) => (a.at?.[0] ?? 99) - (b.at?.[0] ?? 99))
}
/** A whole day small, from 6 to 6, and what is on it in words. `more` is what would be new on it. */
function Hours({ world, date, more, but }: { world: World; date: string; more?: Bit; but?: string }) {
  const day = world.calendar.days.on(date)
  const bits = [...bitsOf(day).filter((b) => b.key !== but), ...(more ? [more] : [])].sort((a, b) => (a.at?.[0] ?? 99) - (b.at?.[0] ?? 99))
  const x = (h: number) => ((Math.max(6, Math.min(LAST, h)) - 6) / 24) * W
  /** Each goes to the first row where nothing is yet. */
  const ends: number[] = []
  const bars = bits.flatMap((b) => {
    if (!b.at) return []
    const [from, to] = [x(b.at[0]), Math.max(x(b.at[0]) + 6, x(b.at[1]))]
    let lane = ends.findIndex((e) => e <= from + 0.5)
    if (lane < 0) lane = ends.length
    ends[lane] = to
    return lane > 3 ? [] : [{ ...b, from, to, lane }]
  })
  const rows = Math.max(1, Math.min(4, ends.length))
  const now = date === world.today ? x(world.hour) : null
  // What is new is always among them, also on a full day, and today what is on now.
  const at = more ? bits.indexOf(more) : now === null ? 0 : bits.findIndex((b) => !b.at || b.at[1] > world.hour) + 1
  const from = Math.max(0, Math.min(at - 2, bits.length - 6))
  const some = bits.slice(from, from + 6)
  return (
    <>
      <svg className="any-hours" width={W} height={rows * 13 + 22} aria-hidden="true">
        {[6, 12, 18, 24].map((h) => <g key={h}><path d={`M${x(h) + 0.5} 0V${rows * 13 + 6}`} /><text x={x(h) + 3} y={rows * 13 + 18}>{clock(h, true).replace(':00', '')}</text></g>)}
        {bars.map((b) => <rect key={b.key} data-as={b.as} x={b.from + 1} y={b.lane * 13 + 2} width={b.to - b.from - 1} height={10} rx={2.5} style={{ '--full': `var(--${b.area}-full)`, '--line': `var(--${b.area}-line)`, '--tint': `var(--${b.area}-tint)` } as CSSProperties} />)}
        {now !== null && <path className="any-now" d={`M${now.toFixed(1)} 0V${rows * 13 + 6}`} />}
      </svg>
      {some.length > 0 && (
        <ul className="any-day">
          {some.map((b) => <li key={b.key} data-as={b.as}><span>{b.at ? clock(b.at[0], true) : 'Any time'}</span><b>{b.title}</b></li>)}
          {bits.length > some.length && <li><span /><i>and {bits.length - some.length} more</i></li>}
        </ul>
      )}
    </>
  )
}
function DayPane({ date, world, bare, said }: { date: string; world: World; bare?: boolean; said?: { sky: string; text?: string } }) {
  const day = world.calendar.days.on(date)
  const note = said ?? day.note
  const empty = !bitsOf(day).length
  const some = day.sleep || day.meals.length || day.weight || day.steps || day.water || day.doses.length || note
  return (
    <>
      {!bare && <h2>{longDay(date, world.today)}</h2>}
      {day.holiday && <p className="any-note">{day.holiday.text}, no classes.</p>}
      {note && <p className="any-sky"><SkyIcon sky={note.sky} size={26} /><span>{note.text ? `“${note.text}”` : skyOf(note.sky).name}</span></p>}
      <Numbers world={world} date={date} />
      {empty ? <p className="any-note">{date > world.today ? 'Nothing planned yet.' : some ? 'Nothing else is written down for it.' : 'Nothing is written down for it yet.'}</p> : <Hours world={world} date={date} />}
    </>
  )
}
/** Today until now, before anything is chosen. */
const Sofar = ({ world, date }: { world: World; date: string }) => <><h2>{date === world.today ? 'Today' : longDay(date, world.today)}</h2><DayPane date={date} world={world} bare /></>

function PlanPane({ look, world }: { look: Extract<Look, { is: 'plan' }>; world: World }) {
  const { draft: d } = look
  const { today } = world
  const off = daysBetween(today, d.date)
  const at = planOf({ ...d, id: 'new', done: null, created: '', changed: '' } as Todo)
  return (
    <>
      <h2>{d.text}</h2>
      <p className="any-note">{draftWhen(d, today)}{d.role === 'exam' && off > 1 ? `, ${inDays(off)}` : ''}{d.past ? ', done' : ''}</p>
      {d.every ? <Weekdays days={d.every} /> : <Hours world={world} date={d.date} more={{ key: 'new', at: d.role === 'exam' && at && !d.minutes ? [at[0], at[0] + 2] : at, title: d.text, area: areaOf(d.kind), as: 'new' }} />}
      {d.role === 'exam' && !d.minutes && at && <p className="any-note">Drawn as two hours, because you didn’t say how long.</p>}
    </>
  )
}
const Weekdays = ({ days }: { days: number[] }) => <p className="any-weekdays">{[1, 2, 3, 4, 5, 6, 0].map((n) => <i key={n} data-on={days.includes(n) || undefined}>{dayName(n).slice(0, 2)}</i>)}</p>

/** How often there was something with this name, and the last days of it, to go to. */
function Times({ found, world, onGo }: { found: Found; world: World; onGo: (t: Thing) => void }) {
  const { today } = world
  const past = happened(found.all, today)
  if (past.length < 2) return null
  const days = before(today, 28)
  const on = new Set(past.map((t) => t.date))
  const seen = [...new Map(past.map((t) => [t.date, t])).values()].filter((t) => t !== found.thing).slice(0, 4)
  return (
    <Part name={`${past.length} times, ${days.filter((d) => on.has(d)).length} of the last 28 days`}>
      <Strip days={days} on={(d) => on.has(d)} />
      <p className="any-times">{seen.map((t) => <button key={t.key} type="button" onClick={() => onGo(t)}>{dayIn(t.date!, today)}</button>)}</p>
    </Part>
  )
}
function ThingPane({ look, world, onGo }: { look: Extract<Look, { is: 'thing' }>; world: World; onGo: (t: Thing) => void }) {
  const { found } = look
  const { thing: t } = found
  const { today, gym: { store }, daily } = world
  const date = t.date ?? today
  const days = before(date, 7)
  const day = t.date ? dayIn(t.date, today) : ''
  const head = (title: ReactNode, note: ReactNode) => <><h2>{title}</h2>{note && <p className="any-note">{note}</p>}</>
  const times = <Times found={found} world={world} onGo={onGo} />
  switch (t.list) {
    case 'workouts': {
      const w = itemOf(store, 'workouts', t.id)
      if (!w) break
      return <>{head(t.title, `${dayIn(w.date, today)}, ${w.rough ? '~' : ''}${clockText(w.start)}, ${durationText(w.minutes)}`)}<Body list={musclesOf(w)} />{w.lifts?.map((l) => <p key={l.name} className="any-pair"><span>{l.name}</span><b>{setText(l)}</b></p>)}{times}</>
    }
    case 'meals': case 'usuals': {
      const m = t.list === 'meals' ? itemOf(store, 'meals', t.id) : itemOf(store, 'usuals', t.id)
      if (!m) break
      return <>{head(t.title, t.list === 'meals' ? `${day}, ${clockText((m as Meal).time)}` : 'A usual meal, not logged yet')}<Big>{isRough(m.foods) ? '~' : ''}{kcalOf(m.foods).toLocaleString()} kcal</Big><Split foods={m.foods} />{m.foods.slice(0, 5).map((f, i) => <p key={i} className="any-pair"><span>{f.name}</span><b>{f.amount}</b></p>)}{times}</>
    }
    case 'weights': { const w = itemOf(store, 'weights', t.id); if (!w) break; return <>{head(t.title, `Weighed ${day}, with the four weeks before`)}<Dots world={world} date={date} value={valueIn(w, daily.unit)} /></> }
    case 'steps': return <>{head(t.title, `${day}, with the week before`)}<Bars days={days} values={days.map((d) => daily.stepsBy.get(d)?.count ?? 0)} /></>
    case 'water': return <>{head(t.title, `${day}, with the week before`)}<Bars days={days} values={days.map((d) => daily.waterBy.get(d)?.ml ?? 0)} /></>
    case 'sleeps': return <>{head(t.title, `${t.sub}, up ${day}`)}<Nights world={world} date={date} /></>
    case 'supplements': case 'doses': {
      const of = t.list === 'supplements' ? t.id : itemOf(store, 'doses', t.id)?.supplement ?? ''
      const month = before(today, 28)
      const on = month.filter((d) => daily.dosesBy.get(d)?.has(of))
      return <>{head(t.title, t.sub)}<Part name={`On ${on.length} of the last 28 days`}><Strip days={month} on={(d) => on.includes(d)} /></Part>{t.date && <p className="any-note">Last taken {agoText(Math.max(0, daysBetween(t.date, today)), t.date, today)}.</p>}</>
    }
    case 'wall': {
      const p = itemOf(store, 'wall', t.id)
      if (!p) break
      const box = boxOf({ ...p, size: 1 })
      return <><div className="any-piece" style={{ height: Math.min(340, (box.h * Math.min(W, box.w * 1.3)) / box.w) }}><PieceArt piece={{ ...p, size: Math.min(W / box.w, 1.3, 340 / box.h) }} /></div><p className="any-note">On your wall since {dayIn(date, today)}.</p></>
    }
    case 'days': return <DayPane date={date} world={world} />
    case 'todos': {
      const x = itemOf(store, 'todos', t.id)
      if (!x) break
      const exam = t.kind === 'To-do' ? null : examsOf(store, today, world.hour).find((e) => e.todo.id === x.id)
      const off = daysBetween(today, date)
      return (
        <>
          {head(t.title, `${t.kind === 'To-do' ? '' : `${t.kind}, `}${day}${x.time && date === x.date ? `, ${x.minutes ? range(...planOf(x)!) : clockText(x.time)}` : ''}${x.done ? ', done' : ''}`)}
          {exam && !exam.over && <Big>{off ? `${off} day${off === 1 ? '' : 's'}` : 'Today'}</Big>}
          {exam && exam.sessions.length > 0 && <p className="any-note">{exam.done} of {exam.sessions.length} study sessions done{exam.next ? `, the next one ${dayIn(exam.next.date, today)}` : ''}.</p>}
          <Hours world={world} date={date} but={found.thing.id} more={{ key: 'this', at: roleSpan(x, date), title: x.text, area: t.area, as: x.done ? 'done' : 'new' }} />
          {times}
        </>
      )
    }
    case 'routines': { const r = itemOf(store, 'routines', t.id); return <>{head(t.title, `${t.sub}${r?.time ? ` at ${clockText(r.time)}` : ''}${r?.until ? `, until ${dayIn(r.until, today)}` : ''}`)}{r && <Weekdays days={r.days} />}</> }
    case 'classes': {
      const l = itemOf(store, 'classes', t.id)
      if (!l) break
      const next = t.open ? nextClass(l, world) : null
      const same = store.classes.filter((c) => c.name === l.name && c.id !== l.id && (!c.until || c.until >= today))
      return <>{head(t.title, aboutLesson(l))}<Weekdays days={[...new Set([l, ...same].flatMap((c) => c.days))]} />{same.map((c) => <p key={c.id} className="any-note">Also {aboutLesson(c)}</p>)}{next && <Part name="Next"><Big>{dayIn(next, today) === 'today' ? 'Today' : dayIn(next, today).replace(/^./, (c) => c.toUpperCase())}</Big></Part>}</>
    }
    case 'breaks': { const b = itemOf(store, 'breaks', t.id); return b ? <>{head(b.text, 'Days without classes')}<Big>{t.sub}</Big><p className="any-note">{daysBetween(b.from, b.until) + 1} days{b.from > today ? `, ${inDays(daysBetween(today, b.from))}` : ''}.</p></> : null }
    case 'leads': {
      const l = itemOf(store, 'leads', t.id)
      if (!l) break
      return <>{head(l.name, [l.person, l.role].filter(Boolean).join(', ') || t.kind)}{l.next && <Part name={`Next, ${dayIn(l.next.date, today)}`}><p className="any-note">{l.next.what}</p></Part>}{l.touches.length > 0 && <Part name="Last">{[...l.touches].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).map((x, i) => <p key={i} className="any-pair"><span>{{ sent: 'You wrote', reply: 'They replied', met: 'You talked', note: 'Your note' }[x.way]}{x.text ? `: ${x.text}` : ''}</span><b>{dayIn(x.date, today)}</b></p>)}</Part>}</>
    }
  }
  return <>{head(t.title, [t.kind, t.sub, day].filter(Boolean).join(', '))}{times}</>
}
/** An hour only counts on the day it was meant for. */
const roleSpan = (x: Todo, date: string): Span | null => (date !== x.date ? null : x.did ? [minutesOf(x.did.start) / 60, (minutesOf(x.did.start) + x.did.minutes) / 60] : roleOf(x) === 'exam' ? examSpan(x) : planOf(x))

/** What the chosen row is, or what saving it would change. */
export function Pane({ row, world, onGo }: { row: Row | null; world: World; onGo: (t: Thing) => void }) {
  const look: Look = row?.look ?? { is: 'day', date: world.today }
  const body = () => {
    switch (look.is) {
      case 'log': return <LogPane look={look} world={world} />
      case 'plan': return <PlanPane look={look} world={world} />
      case 'thing': return <ThingPane look={look} world={world} onGo={onGo} />
      case 'day': return !row ? <Sofar world={world} date={look.date} /> : <DayPane date={look.date} world={world} said={look.note} />
      case 'line': return <><div className="any-poster" style={posterOf(look.text)}>{look.text}</div><p className="any-note">On your wall.</p></>
      case 'body': return <><h2>Your body today</h2><Body all={tones(trained(world.gym.workouts, world.today))} /><p className="any-note">The stronger, the more recently trained.</p></>
      case 'words': return (
        <>
          <h2>{look.title}</h2>
          {look.note && <p className="any-note">{look.note.replace(/^./, (c) => c.toUpperCase())}</p>}
          {look.days && <Bars days={before(world.today, look.days.length)} values={look.days} letters={look.days.length < 10} />}
          {look.lines?.map(([a, b], i) => <p key={i} className="any-pair"><span>{a}</span><b>{b}</b></p>)}
        </>
      )
    }
  }
  return <div className={`any-pane${row?.area && row.area !== 'health' && row.area !== 'calendar' ? ` of-${row.area}` : ''}`} data-area={row?.area ?? undefined} data-scroll>{body()}</div>
}
