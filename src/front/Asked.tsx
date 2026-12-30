import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { Check } from '../calendar/Icon'
import { skies, SkyIcon } from '../calendar/skies'
import { litres, mlText } from '../daily/useHabits'
import { atText, longText, type Night } from '../daily/sleep'
import { addDays } from '../data/dates'
import { clock } from '../data/derive'
import { kcalText } from '../food/meals'
import { picksInPlace } from '../health/workouts'
import { clamp } from '../motion'
import { valueIn, weightText } from '../weight/trend'
import type { None } from './evening'
import type { Facts } from './facts'
import { fit } from './plan'
import { cut } from './turn'
import type { Way } from './walk'
import { QUESTIONS, type StopId } from './wind'

/*
 * The evening's questions, each in the big words beside the mark, with the answer as the large number on its other side. Every answer
 * is saved at once through the same hooks as everywhere else, so every one can be undone.
 */

export interface AskedProps {
  way: Way<StopId>
  at: number
  world: World
  it: Facts
  /** Where the two halves stand. */
  left: { left: number; top: number; width: number }
  right: { left: number; top: number; width: number; height?: number }
  /** The night as the dial has it, and which end of it lies under the mark. */
  night: { value: Night; part: 'from' | 'to'; usual: boolean; take: (part: 'from' | 'to') => void }
  /** What the wheel and the arrows up and down do here: one notch more or less. */
  notch: RefObject<((by: 1 | -1) => void) | null>
  slim: boolean
}
interface Half { value: ReactNode; under: ReactNode; say: ReactNode; children?: ReactNode; word?: string; run: () => void }

/** Most often one press answers these, so the keys of a phone stay away until you want to type. */
const TELL = new Set<StopId>(['breakfast', 'lunch', 'dinner', 'gym'])
/** Both halves of a question: the answer so far, what is asked, the ways to answer it right there, and what Enter does. */
function Frame({ way: { what, enter, onSkip, onStop }, slim, left, right, value, under, say, children, word = 'Next', run }: AskedProps & Half) {
  const el = useRef<HTMLDivElement>(null)
  // At once, so nothing typed quickly is lost.
  useLayoutEffect(() => ((slim && TELL.has(what) ? null : document.querySelector<HTMLElement>('.dl-ask input, .dl-ask .dl-skies')) ?? el.current)?.focus({ preventScroll: true }), [what, slim])
  const latest = useRef(run)
  latest.current = run
  useEffect(() => {
    const mine = () => latest.current()
    enter.current = mine
    return () => { if (enter.current === mine) enter.current = null }
  }, [enter])
  return (
    <div className="dl-ask" data-ask={what}>
      <div className="dl-hour" style={left}><div className="dl-digits" style={slim ? { fontSize: Math.round(clamp(((left.width > right.width ? left.width / 2 - 24 : left.width) - 34) / 2.4, 36, 62)) } : undefined}>{value}</div><p>{under}</p></div>
      <div ref={el} className="dl-says" role="group" tabIndex={-1} aria-label={QUESTIONS[what]} style={right}>
        {slim ? (() => { const f = fit(QUESTIONS[what], right.width, Math.max(28, (right.height ?? 0) - 144), 50, 2); return <h1 style={{ fontSize: f.size }}>{f.lines.map((l) => <span key={l}>{l} </span>)}</h1> })() : <h1>{QUESTIONS[what]}</h1>}
        <p className="dl-about" role="status">{say}</p>
        <div className="dl-ways">{children}</div>
        <div className="dl-acts">
          <button type="button" data-first {...still} onClick={() => enter.current?.()}>{word}<kbd>Enter</kbd></button>
          <button type="button" data-quiet {...still} onClick={onSkip}>Skip<kbd>Tab</kbd></button>
          <button type="button" data-quiet {...still} onClick={onStop}>Stop<kbd>Esc</kbd></button>
        </div>
      </div>
    </div>
  )
}
const Option = ({ children, on, onClick, title }: { children: ReactNode; on?: boolean; onClick: () => void; title?: string }) => <button type="button" aria-pressed={on} title={title} {...still} onClick={onClick}>{children}</button>
/** A time or a number with its small half. */
export function Digits({ text }: { text: string }) {
  const [, big, small] = text.match(/^(.*?)(?:\s*([AP]M|ml|l|kg|lb))?$/i)!
  return <>{big}{small && <small>{small}</small>}</>
}
type Part = (p: AskedProps) => ReactNode

/** The dial itself is the answer: turn it until the mark is where you got up, and where you fell asleep. */
const Slept: Part = (p) => {
  const { way: { onLog, onDone }, world: { daily, today }, night: { value, part, usual, take } } = p
  return (
    <Frame
      {...p} value={<Digits text={atText(value[part])} />} under={`${part === 'to' ? 'Got up' : 'Fell asleep'}, ${longText(value.to - value.from)} of sleep`} word="That’s right" run={() => { daily.rest(value, { date: today }); onLog('daily'); onDone() }}
      say={usual ? p.slim ? 'Your usual one. Or turn the dial.' : 'Your usual night. If it was another, turn the dial to when it was.' : 'Turn the dial to when it was.'}
    >
      <Option on={part === 'from'} onClick={() => take('from')}>Fell asleep <b>{atText(value.from)}</b></Option>
      <Option on={part === 'to'} onClick={() => take('to')}>Got up <b>{atText(value.to)}</b></Option>
    </Frame>
  )
}

const Drank: Part = (p) => {
  const { way: { onLog, onDone, onNone }, world: { daily, today }, notch, it } = p
  const [ml, setMl] = useState(0)
  const add = (by: number) => setMl((v) => clamp(v + by, 0, 9000))
  notch.current = (by) => add(by * 250)
  return (
    <Frame {...p} value={<Digits text={ml < 1000 ? mlText(ml) : litres(ml)} />} under="of water today" word={ml ? 'Next' : 'None today'} run={() => { if (ml) { daily.put('water', ml, { date: today }); onLog('daily') } else onNone('water'); onDone() }} say={p.slim ? 'Add up what you drank.' : 'Add up what you drank, or turn the wheel.'}>
      {[250, 500, 1000].map((m) => <Option key={m} onClick={() => add(m)}>{m === 1000 ? '+1 l' : `+${m} ml`}</Option>)}
      <Option onClick={() => setMl(it.glass)}>{`All ${litres(it.glass)}`}</Option>
    </Frame>
  )
}

const typed = (t: string) => { const n = Number(t.replace(/,(?=\d{3}(?!\d))/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0 }
/** One number, typed where the time stands otherwise. The pale one is what is usual. */
function Count({ p, unit, usual, step, none, save, say, no }: { p: AskedProps; unit: string; usual: number; step: number; none: None; save: (v: number) => void; say: string; no: string }) {
  const { way: { onLog, onDone, onNone }, notch } = p
  const [text, setText] = useState('')
  const value = typed(text)
  const shown = usual.toLocaleString(undefined, { maximumFractionDigits: 1 })
  const add = (by: number) => setText(String(Math.max(0, Math.round(((value || usual) + by) * 10) / 10)))
  notch.current = (by) => add(by * step)
  return (
    <Frame
      {...p} under={unit} say={say} word={value ? 'Next' : no} run={() => { if (value) { save(value); onLog('daily') } else onNone(none); onDone() }}
      value={<input inputMode="decimal" autoComplete="off" spellCheck={false} aria-label={unit} value={text} placeholder={shown} onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))} />}
    >
      <Option onClick={() => setText(String(usual))}>As usual, {shown}</Option>
      <Option onClick={() => add(-step)}>−{step.toLocaleString()}</Option>
      <Option onClick={() => add(step)}>+{step.toLocaleString()}</Option>
    </Frame>
  )
}
const Walked: Part = (p) => {
  const { daily, today } = p.world
  const usual = useMemo(() => { const all = Array.from({ length: 13 }, (_, i) => daily.stepsBy.get(addDays(today, i - 13))?.count ?? 0).filter(Boolean).sort((a, b) => a - b); return Math.round((all[all.length >> 1] ?? 7000) / 100) * 100 }, [daily.stepsBy, today])
  return <Count p={p} unit="steps today" usual={usual} step={500} none="steps" no="Not counted" save={(v) => daily.put('steps', v, { date: today })} say="Type them. The pale number is what is usual." />
}
const Weighed: Part = (p) => {
  const { daily, today } = p.world
  return <Count p={p} unit={`${daily.unit} today`} usual={daily.last ? Number(weightText(valueIn(daily.last, daily.unit))) : 70} step={0.1} none="weight" no="Didn’t weigh" save={(v) => daily.weigh(v, { date: today })} say="Type it. The pale number is from last time." />
}

const ROOM = 720
const Took: Part = (p) => {
  const { way: { onLog, onDone, onNone }, world: { daily, today }, at } = p
  const left = daily.missing(today)
  // As many as there is room for in one row; the others together.
  let room = (p.slim ? 9999 : ROOM) - 260
  const shown = daily.list.filter((s) => (room -= s.name.length * 8.6 + 62) > 0)
  const rest = daily.list.slice(shown.length)
  const mark = (list: typeof daily.list, on: boolean) => { daily.mark(list.map((s) => ({ id: s.id, date: today })), on); onLog('daily') }
  return (
    <Frame {...p} value={<Digits text={clock(at, true)} />} under="about when you usually do" word={left.length ? (left.length === daily.list.length ? 'Took all' : 'Took the rest') : 'Next'} run={() => { if (left.length) { daily.tookAll(today); onLog('daily') } onDone() }} say={left.length === daily.list.length ? (p.slim ? 'Press only what you had, or all of it.' : 'Press only what you had, or take all of it with Enter.') : left.length ? (p.slim ? 'Skip leaves it as it is.' : 'Tab leaves it as it is.') : 'All of it.'}>
      {shown.map((s) => { const on = !left.includes(s); return <Option key={s.id} on={on} onClick={() => mark([s], !on)}><Check on={on} size={20} />{s.name}</Option> })}
      {rest.length > 0 && (() => { const on = rest.every((s) => !left.includes(s)); return <Option on={on} onClick={() => mark(rest, !on)}><Check on={on} size={20} />{rest.length} more</Option> })()}
      {left.length === daily.list.length && <Option onClick={() => { onNone('supplements'); onDone() }}>None today</Option>}
    </Frame>
  )
}

/** One meal, with the ones you often have then, or in your own words. */
const Ate: Part = (p) => {
  const { way: { what, onLog, onDone, onNone }, world: { food, daily, today }, at } = p
  const [text, setText] = useState('')
  const tell = (t: string) => { setText(t); daily.write(!t.trim() ? '' : /^(breakfast|lunch|dinner|snack)\b/i.test(t.trim()) ? t : `${what} ${t}`) }
  const meal = text.trim() ? daily.parts.find((x) => x.is === 'meal') : undefined
  const guess = meal?.is === 'meal' ? daily.foodsOf(meal) : null
  const puzzle = daily.stuck ? daily.parts.find((x) => x.is === 'puzzle') : undefined
  // What was typed is in: on to the next.
  const was = useRef(daily.text)
  useEffect(() => { if (was.current && !daily.text && text) { setText(''); onLog('daily'); onDone() } was.current = daily.text }, [daily.text, text, onLog, onDone])
  useEffect(() => () => daily.write(''), []) // eslint-disable-line react-hooks/exhaustive-deps
  let room = (p.slim ? 9999 : ROOM) - 130
  const offers = (food.offers[what] ?? []).slice(0, 4).filter((o) => (room -= Math.min(26, o.name.length) * 8.6 + 48) > 0)
  return (
    <Frame
      {...p} value={<Digits text={clock(at, true)} />} under={offers.length ? 'about when you usually have it' : 'about'} word={text.trim() ? 'Write it down' : 'Next'} run={() => { if (text.trim()) daily.enter(); else onDone() }}
      say={(
        <span className="dl-line">
          <input autoComplete="off" spellCheck={false} value={text} aria-label={QUESTIONS[what]} placeholder="In your own words, like 2 rotis and dal" onChange={(e) => tell(e.target.value)} />
          <span>{daily.trouble ?? (puzzle?.is === 'puzzle' ? puzzle.why : daily.asking ? 'Working out what is in it.' : guess?.whole ? `${guess.name}, ${kcalText(guess.foods)}.` : meal ? 'Enter asks Claude what is in it.' : '')}</span>
        </span>
      )}
    >
      {offers.map((o) => <Option key={o.key} title={kcalText(o.foods)} onClick={() => { food.logAgain(o, { date: today, slot: what as 'lunch' }); onLog('food'); onDone() }}>{cut(o.name, 26, 1)}</Option>)}
      <Option onClick={() => { onNone(what as None); onDone() }}>Didn’t have it</Option>
    </Frame>
  )
}

const Trained: Part = (p) => {
  const { way: { onLog, onDone, onNone }, world: { gym, daily, today }, at } = p
  const picks = useMemo(() => picksInPlace(gym.workouts, today, 4), [gym.workouts, today])
  const [text, setText] = useState('')
  const [stuck, setStuck] = useState(false)
  const save = (muscles: typeof picks[number]['muscles'], minutes: number | null = null) => { daily.log([{ is: 'gym', words: '', muscles, minutes, part: null, time: null, lifts: [] }], today); onLog('daily'); onDone() }
  const read = daily.parts.find((x) => x.is === 'gym')
  useEffect(() => () => daily.write(''), []) // eslint-disable-line react-hooks/exhaustive-deps
  const run = () => {
    if (!text.trim()) { onNone('gym'); return onDone() }
    if (read?.is === 'gym' && read.muscles.length) return save(read.muscles, read.minutes)
    setStuck(true)
  }
  return (
    <Frame
      {...p} value={<Digits text={clock(at, true)} />} under="about when you usually go" word={text.trim() ? 'Write it down' : 'Didn’t go'} run={run}
      say={(
        <span className="dl-line">
          <input autoComplete="off" spellCheck={false} value={text} aria-label="What you trained" placeholder="In your own words, like chest and triceps 50 min" onChange={(e) => { setText(e.target.value); setStuck(false); daily.write(e.target.value.trim() ? `gym ${e.target.value}` : '') }} />
          <span>{stuck ? 'Which muscles? Like chest and triceps.' : ''}</span>
        </span>
      )}
    >
      {picks.map((x) => <Option key={x.name} onClick={() => save(x.muscles)}>{x.name}</Option>)}
    </Frame>
  )
}

const Spent: Part = (p) => {
  const { way: { onLog, onDone, onNone }, world: { money } } = p
  const [text, setText] = useState('')
  const [stuck, setStuck] = useState(false)
  const { reads } = useMemo(() => money.readFor(text), [money, text])
  const sum = reads.reduce((n, r) => n + (r?.amount ?? 0), 0)
  return (
    <Frame
      {...p} value={money.text(sum)} under="spent today" word={text.trim() ? 'Next' : 'Nothing'} run={() => { if (!text.trim()) { onNone('spent'); return onDone() } if (money.logLine(text)) { onLog('money'); onDone() } else setStuck(true) }}
      say={stuck ? 'What was it, and how much? Like chai 20.' : 'All of it in one line, with commas.'}
    >
      <span className="dl-line"><input autoComplete="off" spellCheck={false} value={text} aria-label="What you spent" placeholder="chai 20, auto 80" onChange={(e) => { setText(e.target.value); setStuck(false) }} /></span>
    </Frame>
  )
}

/** Five skies. A number, the arrows or a click. */
const Sky: Part = (p) => {
  const { way: { onLog, onDone }, world: { calendar, today }, at, notch } = p
  const [on, setOn] = useState<number | null>(null)
  const put = (i: number) => { calendar.setSky(today, skies[i].id); calendar.setNoting(null); onLog('todos'); onDone() }
  notch.current = (by) => setOn((v) => clamp((v ?? 2) + (v === null ? 0 : by), 0, 4))
  return (
    <Frame {...p} value={<Digits text={clock(at, true)} />} under="All of the day" run={() => (on === null ? onDone() : put(on))} say={p.slim ? 'Press the one it was.' : '1 to 5, or press one.'}>
      <span className="dl-skies" role="radiogroup" aria-label="How the day was" tabIndex={0} data-arrows onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key] as 1 | -1 | undefined
        if (by) { e.preventDefault(); e.stopPropagation(); notch.current?.(by) }
        if (/^[1-5]$/.test(e.key)) { e.stopPropagation(); put(Number(e.key) - 1) }
      }}>
        {skies.map((s, i) => <button key={s.id} type="button" role="radio" aria-checked={i === on} tabIndex={-1} {...still} onClick={() => put(i)}><SkyIcon sky={s.id} size={26} />{s.name.replace(/^An? /, '').replace(/ day$/, '').replace(/^./, (c) => c.toUpperCase())}</button>)}
      </span>
    </Frame>
  )
}

const parts: Record<StopId, Part> = { night: Slept, weight: Weighed, water: Drank, steps: Walked, supplements: Took, breakfast: Ate, lunch: Ate, dinner: Ate, gym: Trained, spent: Spent, sky: Sky }
export function Asked(props: AskedProps) {
  const One = parts[props.way.what]
  return <One key={props.way.what} {...props} />
}
