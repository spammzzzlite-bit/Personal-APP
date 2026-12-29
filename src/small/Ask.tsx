import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { World } from '../anything/world'
import { Figure } from '../art/Figure'
import { still } from '../calendar/Answers'
import { Check } from '../calendar/Icon'
import { skies, SkyIcon } from '../calendar/skies'
import { mlText } from '../daily/useHabits'
import { atText, longText, shortAt, type Night } from '../daily/sleep'
import { addDays } from '../data/dates'
import { kcalText } from '../food/meals'
import { slots } from '../food/slots'
import type { Muscle } from '../health/muscles'
import { nameFor, picksInPlace } from '../health/workouts'
import { clamp } from '../motion'
import { doseText } from '../supplements/kinds'
import { valueIn, weightText } from '../weight/trend'
import { endsIn, flowIn, hangIn, rect } from './drawings'
import type { Blank, None } from '../front/evening'
import type { Facts } from '../front/facts'
import { fit } from '../front/plan'

/*
 * The day, written down in the evening. One field after the other comes forward with one question, and you answer it right
 * there. Every answer is saved at once through the same hooks as everywhere else, so every one can be undone.
 */

export interface Asking {
  what: Blank['id']
  /** What Enter does here, said by whichever question is showing. */
  enter: RefObject<(() => void) | null>
  /** It is written down: on to the next. */
  onDone: () => void
  onSkip: () => void
  onStop: () => void
  /** Something was saved in this field, and may be undone. */
  onLog: (to: Saver) => void
  /** There was none of it today. That is an answer too. */
  onNone: (what: None) => void
}
/** Whose undo it is. */
type Saver = 'daily' | 'food' | 'todos' | 'money' | 'gym'
interface Props extends Asking {
  w: number
  h: number
  k: number
  shown: number
  world: World
  it: Facts
  /** In a narrow window the question has all of it, and everything stands one under the other. */
  slim?: boolean
}
/** What a question draws and lets you do. `say` is what Enter means. */
interface Part { w: number; h: number; k: number; world: World; it: Facts; enter: Asking['enter']; done: () => void; log: Asking['onLog']; none: Asking['onNone']; slim: boolean; top: number }
/** What Enter means right now is written on its button. */
const Word = createContext<(word: string) => void>(() => undefined)

const QUESTIONS: Record<Blank['id'], string> = {
  night: 'When did you sleep?', weight: 'What did you weigh?', water: 'How much did you drink?', steps: 'How many steps?', supplements: 'What did you take?',
  meals: 'What did you eat?', gym: 'What did you train?', spent: 'What did you spend?', sky: 'How was it?',
}
const LEFT = 40

export function Ask({ what, enter, onDone, onSkip, onStop, onLog, onNone, shown, slim = false, ...at }: Props) {
  const Part = parts[what]
  const el = useRef<HTMLDivElement>(null)
  const [word, setWord] = useState('Next')
  // The keyboard is there at once, so nothing typed quickly is lost. On a phone only where there is nothing but a line to type in.
  useLayoutEffect(() => (slim && what === 'meals' ? el.current : el.current!.querySelector<HTMLElement>('input, [role="slider"], [role="radiogroup"]') ?? el.current)?.focus({ preventScroll: true }), [what, slim])
  const head = slim ? fit(QUESTIONS[what], at.w - 44, 104, 50, 2) : null
  const under = head ? 34 + head.lines.length * head.size + 10 : 122
  return (
    <div ref={el} tabIndex={-1} className="ask" role="group" aria-label={QUESTIONS[what]} style={{ opacity: shown, ...(slim ? { '--under': `${under}px` } : {}) } as React.CSSProperties} data-ask={what} data-slim={slim || undefined}>
      <Word value={setWord}><Part key={what} {...at} enter={enter} done={onDone} log={onLog} none={onNone} slim={slim} top={under + 58} /></Word>
      <h2 style={head ? { fontSize: head.size } : undefined}>{head ? head.lines.map((l) => <span key={l}>{l} </span>) : QUESTIONS[what]}</h2>
      <div className="ask-ways">
        <button type="button" className="do main" {...still} onClick={() => enter.current?.()}>{word}<kbd>Enter</kbd></button>
        <button type="button" className="way" {...still} onClick={onSkip}>Skip<kbd>Tab</kbd></button>
        <button type="button" className="way" {...still} onClick={onStop}>Stop<kbd>Esc</kbd></button>
      </div>
    </div>
  )
}
/** What Enter does, always the latest of it. */
function useEnter(enter: Asking['enter'], run: () => void, word = 'Next') {
  const name = useContext(Word)
  useLayoutEffect(() => name(word), [name, word])
  const latest = useRef(run)
  latest.current = run
  useEffect(() => {
    const mine = () => latest.current()
    enter.current = mine
    return () => { if (enter.current === mine) enter.current = null }
  }, [enter])
}
/** Follows a pull in the units of the stage, from where it began. */
function pull(e: React.PointerEvent, k: number, move: (dx: number, dy: number) => void) {
  if (e.button) return
  e.preventDefault()
  const [x, y] = [e.clientX, e.clientY]
  const on = (ev: PointerEvent) => move((ev.clientX - x) / k, (ev.clientY - y) / k)
  const off = () => { window.removeEventListener('pointermove', on); window.removeEventListener('pointerup', off); window.removeEventListener('pointercancel', off) }
  window.addEventListener('pointermove', on)
  window.addEventListener('pointerup', off)
  window.addEventListener('pointercancel', off)
}

/** Last night hangs from a line of hours. Your usual one hangs there already: Enter takes it, or you pull its two ends. */
function Slept({ w, h, k, world: { daily, today }, it, enter, done, log, slim, top }: Part) {
  const latest = daily.latestOn(today)
  const [night, setNight] = useState<Night>(() => daily.offer ?? { from: Math.min(60, latest - 420), to: Math.min(480, latest), rough: true })
  useEnter(enter, () => { daily.rest(night, { date: today }); log('daily'); done() }, 'That’s right')
  const [first, last] = [-240, 15 * 60]
  const [x0, x1] = slim ? [30, w - 30] : [LEFT + 20, w - 60]
  const each = (x1 - x0) / (last - first)
  const x = (m: number) => x0 + (m - first) * each
  const y = slim ? top + 46 : Math.max(226, h * 0.34)
  const deep = (n: Night) => ((n.to - n.from) / 660) * (h - y - (slim ? 210 : 130)) + 20
  const set = (part: 'from' | 'to', to: number) => {
    const m = Math.round(to / 15) * 15
    setNight((n) => (part === 'from' ? { from: clamp(m, first, n.to - 60), to: n.to } : { from: n.from, to: clamp(m, Math.max(240, n.from + 60), Math.min(last, latest)) }))
  }
  const end = (part: 'from' | 'to') => (
    <div
      key={part} className="ask-end" role="slider" tabIndex={0} data-arrows aria-label={part === 'from' ? 'Fell asleep' : 'Got up'} aria-valuemin={first} aria-valuemax={last} aria-valuenow={night[part]} aria-valuetext={atText(night[part])} style={{ left: x(night[part]), top: y }}
      onPointerDown={(e) => { const was = night[part]; pull(e, k, (dx) => set(part, was + dx / each)) }}
      onKeyDown={(e) => { const by = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15 }[e.key]; if (by) { e.preventDefault(); set(part, night[part] + by) } }}
    ><b data-side={part}>{atText(night[part])}</b></div>
  )
  return (
    <>
      <svg className="ask-pic" width={w} height={h} aria-hidden="true">
        {it.spans.map((n, i) => n && i < 6 && <path key={i} className="night" strokeWidth={4.5} d={hangIn({ from: x(n.from), to: x(n.to), deep: deep(n) }, y)} />)}
        <path className="night" strokeWidth={4.5} d={`M0 ${y}H${w}`} />
        <path className="night last" strokeWidth={8} d={hangIn({ from: x(night.from), to: x(night.to), deep: deep(night) }, y)} />
      </svg>
      {end('from')}{end('to')}
      <b className="ask-huge" style={slim ? { left: 22, bottom: 104, fontSize: 76 } : { left: (x(night.from) + x(night.to)) / 2, top: y + deep(night) * 0.42, transform: 'translate(-50%, -50%)', fontSize: Math.min(116, (x(night.to) - x(night.from)) * 0.2) }}>{longText(night.to - night.from)}</b>
      <p className="ask-say">{daily.offer && night === daily.offer ? `Your usual night, ~${shortAt(night.from)} to ${shortAt(night.to)}. Pull an end if it was another.` : 'Pull the two ends.'}</p>
    </>
  )
}

/** The whole field is the glass. */
function Drank({ w, h, k, world: { daily, today }, it, enter, done, log, none, slim, top }: Part) {
  const [ml, setMl] = useState(0)
  useEnter(enter, () => { if (ml) { daily.put('water', ml, { date: today }); log('daily') } else none('water'); done() }, ml ? 'Next' : 'None today')
  const most = Math.ceil(Math.max(it.glass * 1.2, 3000) / 500) * 500
  const above = slim ? top : 110
  const tall = slim ? h - top - 20 : h - 176
  const y = h - (ml / most) * tall
  const at = (v: number) => clamp(Math.round(v / 50) * 50, 0, most)
  const marks = Array.from({ length: Math.floor(most / 500) }, (_, i) => (i + 1) * 500)
  return (
    <>
      <svg className="ask-pic" width={w} height={h} aria-hidden="true">
        <path className="water" d={rect(0, y, w, h - y)} />
        {marks.map((m) => <g key={m}><path className="mark" d={`M${w - (m % 1000 ? 22 : 40)} ${h - (m / most) * tall}H${w}`} />{m % 1000 === 0 && <text x={w - 50} y={h - (m / most) * tall + 6} textAnchor="end">{`${m / 1000} l`}</text>}</g>)}
      </svg>
      <div
        className="ask-level" role="slider" tabIndex={0} data-arrows aria-label="Water today" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={most} aria-valuenow={ml} aria-valuetext={mlText(ml)} style={{ top: above }}
        onPointerDown={(e) => {
          // Where you press the water comes to, and it follows from there.
          const r = e.currentTarget.getBoundingClientRect()
          const from = at((1 - (e.clientY - r.top) / (r.height || 1)) * (h - above) / tall * most)
          setMl(from)
          pull(e, k, (_dx, dy) => setMl(at(from - (dy / tall) * most)))
        }}
        onKeyDown={(e) => { const by = { ArrowUp: 250, ArrowRight: 250, ArrowDown: -250, ArrowLeft: -250 }[e.key]; if (by) { e.preventDefault(); setMl((v) => at(v + by)) } }}
      ><i style={{ top: y - above }} /></div>
      <b className="ask-huge" style={slim ? { left: 22, bottom: 166, fontSize: 88 } : { left: LEFT, bottom: 148 }}>{mlText(ml)}</b>
      <div className="ask-more" style={{ bottom: slim ? 104 : 96 }}>{[250, 500, 1000].map((m) => <button key={m} type="button" className="do" {...still} onClick={() => setMl((v) => at(v + m))}>{m === 1000 ? '+1 l' : `+${m} ml`}</button>)}</div>
      <p className="ask-say">Pull the water up as far as you drank.</p>
    </>
  )
}

/** One number, as large as the field. The two weeks before stand beside it, and today's rises as you type. */
function Count({ w, h, slim, top, level, placeholder, unit, before, value, text, setText, say, step }: { w: number; h: number; slim: boolean; top: number; level?: boolean; placeholder: string; unit: string; before: (number | null)[]; value: number; text: string; setText: (t: string) => void; say: string; step: number }) {
  const known = before.filter((v): v is number => v !== null)
  // A weight is a level and no amount, so it is a mark and doesn't stand on the ground.
  const [least, most] = level ? [Math.min(value || Infinity, ...known) - 1, Math.max(value, ...known) + 0.3] : [0, Math.max(value, ...known, 1)]
  const [left, tall, base] = slim ? [0, h - top - 230, h - 104] : [w * 0.5, h - 250, h]
  const each = (w - left) / (before.length + 1.6)
  const high = (v: number) => (clamp((v - least) / (most - least || 1)) * tall)
  return (
    <>
      <svg className="ask-pic" width={w} height={h} aria-hidden="true">
        {before.map((v, i) => (v === null ? null : <path key={i} className="was" d={rect(left + i * each, base - high(v), each - 4, level ? 7 : high(v))} />))}
        {value > 0 && <path className="is" d={rect(left + before.length * each, base - high(value), each * 1.6 + 2, level ? 12 : high(value))} />}
      </svg>
      <label className="ask-count" style={slim ? { top: top - 4, width: w - 44 } : { width: w * 0.5 - LEFT - 20 }}>
        <input
          inputMode="decimal" autoComplete="off" spellCheck={false} value={text} placeholder={placeholder} aria-label={unit} style={{ fontSize: slim ? 78 : Math.min(150, (w * 0.5 - 70) / 3.4) }} onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))}
          onKeyDown={(e) => { const by = { ArrowUp: step, ArrowDown: -step }[e.key]; if (by) { e.preventDefault(); const from = value || Number(placeholder.replace(/,/g, '')); setText(String(Math.round((from + by) * 10) / 10)) } }}
        /><span>{unit}</span>
      </label>
      <p className="ask-say">{say}</p>
    </>
  )
}
const typed = (t: string) => { const n = Number(t.replace(/,(?=\d{3}(?!\d))/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0 }
function Walked({ w, h, world: { daily, today }, enter, done, log, none, slim, top }: Part) {
  const [text, setText] = useState('')
  const value = typed(text)
  const before = useMemo(() => Array.from({ length: 13 }, (_, i) => daily.stepsBy.get(addDays(today, i - 13))?.count ?? null), [daily.stepsBy, today])
  const known = before.filter((v): v is number => v !== null).sort((a, b) => a - b)
  const usual = Math.round((known[known.length >> 1] ?? 7000) / 100) * 100
  useEnter(enter, () => { if (value) { daily.put('steps', value, { date: today }); log('daily') } else none('steps'); done() }, value ? 'Next' : 'Not counted')
  return <Count w={w} h={h} slim={slim} top={top} unit="steps" placeholder={usual.toLocaleString()} before={before} value={value} text={text} setText={setText} step={500} say="Type how many steps. The pale number is what is usual." />
}
function Weighed({ w, h, world: { daily, today, gym }, enter, done, log, none, slim, top }: Part) {
  const [text, setText] = useState('')
  const value = typed(text)
  const by = useMemo(() => new Map(gym.store.weights.map((x) => [x.date, valueIn(x, daily.unit)])), [gym.store.weights, daily.unit])
  const before = useMemo(() => Array.from({ length: 13 }, (_, i) => by.get(addDays(today, i - 13)) ?? null), [by, today])
  useEnter(enter, () => { if (value) { daily.weigh(value, { date: today }); log('daily') } else none('weight'); done() }, value ? 'Next' : 'Didn’t weigh')
  return <Count w={w} h={h} slim={slim} top={top} level unit={daily.unit} placeholder={daily.last ? weightText(valueIn(daily.last, daily.unit)) : '70'} before={before} value={value} text={text} setText={setText} step={0.1} say="Type it. The pale number is from last time." />
}

/** Everything on your list. Enter took all of it. */
function Took({ world: { daily, today }, enter, done, log, none, slim }: Part) {
  const left = daily.missing(today)
  useEnter(enter, () => { if (left.length) { daily.tookAll(today); log('daily') } done() }, left.length ? 'Took all' : 'Next')
  return (
    <>
      <div className="ask-list">
        {daily.list.map((s) => {
          const on = !left.includes(s)
          return <button key={s.id} type="button" className="ask-item" aria-pressed={on} {...still} onClick={() => { daily.mark([{ id: s.id, date: today }], !on); log('daily') }}><Check on={on} size={38} /><b>{s.name}</b><span>{doseText(s).replace(s.name, '').replace(/^[,\s]+/, '')}</span></button>
        })}
        {left.length === daily.list.length && <button type="button" className="way" {...still} onClick={() => { none('supplements'); done() }}>None today</button>}
      </div>
      <p className="ask-say">{slim ? (left.length ? 'Press what you had.' : 'All of it.') : left.length === daily.list.length ? 'Enter took all of it. Or press only what you had.' : left.length ? 'Enter takes the rest as well. Tab leaves it as it is.' : 'All of it.'}</p>
    </>
  )
}

/** Each meal that isn't there yet, with the ones you often have then. Anything else in your own words. */
function Ate({ w, h, world: { food, daily, today }, it, enter, done, log, none, slim }: Part) {
  const [open] = useState(() => it.left.split(' '))
  /** Which one the narrow window is about. */
  const [one, setOne] = useState(open[0])
  const no = it.none.split(' ')
  const writes = slim ? '' : ' Enter writes it down.'
  const [text, setText] = useState('')
  const left = open.filter((s) => it.left.split(' ').includes(s))
  const about = left.includes(one) ? one : left[0]
  const tell = (t: string) => {
    setText(t)
    // It belongs to the first meal that is still missing, unless you say which.
    daily.write(!t.trim() ? '' : about && !/^(breakfast|lunch|dinner|snack)\b/i.test(t.trim()) ? `${slim ? about : left[0]} ${t}` : t)
  }
  const meal = text.trim() ? daily.parts.find((p) => p.is === 'meal') : undefined
  const guess = meal && meal.is === 'meal' ? daily.foodsOf(meal) : null
  useEnter(enter, () => { if (!text.trim()) return done(); daily.enter() }, text.trim() ? 'Write it down' : 'Next')
  // What was typed is in: the line is empty again.
  const was = useRef(daily.text)
  useEffect(() => { if (was.current && !daily.text && text) { setText(''); log('daily') } was.current = daily.text }, [daily.text, text, log])
  // Nothing is missing any more.
  const all = !it.left
  useEffect(() => { if (!all) return; const timer = setTimeout(done, 300); return () => clearTimeout(timer) }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => daily.write(''), []) // eslint-disable-line react-hooks/exhaustive-deps
  // What you have had so far, and every meal you add runs in.
  const from = 176 + open.length * 62 + 130
  const flow = useMemo(() => flowIn(endsIn({ x: w * 0.4, y: from, w: w * 0.6, h: Math.max(20, h - from - 24) }, it.plate), it.plate, 40), [w, h, from, it.plate])
  const puzzle = daily.stuck ? daily.parts.find((p) => p.is === 'puzzle') : undefined
  return (
    <>
      <div className="ask-meals">
        {open.map((id) => {
          const slot = slots.find((s) => s.id === id)!
          const had = it.eaten.find((m) => !left.includes(id) && (m.time >= '00') && food.offers[slot.id]?.some((o) => o.name === m.name))
          return (
            <div key={id} className="ask-meal" data-had={!left.includes(id) || undefined} data-about={(slim && about === id) || undefined}>
              {slim && left.includes(id) && about !== id ? <button type="button" className="ask-one" {...still} onClick={() => setOne(id)}><b>{slot.name}</b></button> : <b>{slot.name}</b>}
              {slim && left.includes(id) && about !== id ? null : left.includes(id) ? <>{(food.offers[slot.id] ?? []).slice(0, w > 1000 ? 4 : 3).map((u) => <button key={u.key} type="button" className="do" title={kcalText(u.foods)} {...still} onClick={() => { food.logAgain(u, { date: today, slot: slot.id }); log('food') }}>{u.name.length > 26 ? `${u.name.slice(0, 25)}…` : u.name}</button>)}<button type="button" className="way" {...still} onClick={() => none(id as None)}>Didn’t have it</button></> : <span>{had ? had.name : no.includes(id) ? 'Not today.' : 'Written down.'}</span>}
            </div>
          )
        })}
        <div className="ask-line">
          <input autoComplete="off" spellCheck={false} value={text} aria-label="What you ate" placeholder="2 rotis, dal and curd" onChange={(e) => tell(e.target.value)} />
          <p>{daily.trouble ?? (puzzle?.is === 'puzzle' ? puzzle.why : daily.asking ? 'Working out what is in it.' : guess?.whole ? `${guess.name}, ${kcalText(guess.foods)}.${writes}` : meal ? `${slim ? 'The button' : 'Enter'} asks Claude what is in it.` : `Or in your own words${slim ? '' : ', and Enter'}.`)}</p>
        </div>
      </div>
      {it.eaten.length > 0 && h > 560 && !slim && <svg className="ask-pic" width={w} height={h} aria-hidden="true">{(['protein', 'carbs', 'fat'] as const).map((k) => <path key={k} className={`thread ${k}`} d={flow[k]} strokeWidth={Math.max(1, flow.step * 0.7).toFixed(2)} />)}</svg>}
    </>
  )
}

/** You, twice. Press the muscles, or a day you often have. */
function Trained({ w, h, world: { gym, daily, today }, enter, done, log, none, slim, top }: Part) {
  const picks = useMemo(() => picksInPlace(gym.workouts, today, 4), [gym.workouts, today])
  const [mine, setMine] = useState<Muscle[]>([])
  const [over, setOver] = useState<Muscle[] | null>(null)
  const put = (list: Muscle[]) => { daily.log([{ is: 'gym', words: '', muscles: list, minutes: null, part: null, time: null, lifts: [] }], today); log('daily'); done() }
  useEnter(enter, () => { if (mine.length) return put(mine); none('gym'); done() }, mine.length ? 'Next' : 'Didn’t go')
  const shown = over ?? mine
  const lit = useMemo(() => Object.fromEntries(shown.map((m) => [m, 'c0'])), [shown])
  const s = slim ? Math.min((h - top - 104 - 118) / 800, (w - 12) / 800) : Math.min((h - 40) / 800, (w * 0.62) / 800)
  const [middle, base] = slim ? [w / 2 + 200 * s, h - 104] : [w - 36 - 200 * s, h - 20]
  const press = (m: Muscle) => setMine((all) => (all.includes(m) ? all.filter((x) => x !== m) : [...all, m]))
  return (
    <>
      <svg className="ask-pic live" width={w} height={h}>
        {(['front', 'back'] as const).map((view, i) => <g key={view} transform={`translate(${(middle - (i ? 0 : 400 * s)).toFixed(1)} ${base}) scale(${s.toFixed(4)}) translate(0 -800)`}><Figure view={view} tones={lit} onPress={press} onStroke={(m) => setMine((all) => (all.includes(m) ? all : [...all, m]))} onNear={() => undefined} /></g>)}
      </svg>
      <div className="ask-picks">
        {picks.map((p) => <button key={p.name} type="button" {...still} onPointerEnter={() => setOver(p.muscles)} onPointerLeave={() => setOver(null)} onFocus={() => setOver(p.muscles)} onBlur={() => setOver(null)} onClick={() => put(p.muscles)}>{p.name}</button>)}
      </div>
      <p className="ask-say">{mine.length ? `${nameFor(mine, 4)}.${slim ? '' : ' Enter writes it down.'}` : 'Press one, or the muscles.'}</p>
    </>
  )
}

function Spent({ w, h, world: { money }, enter, done, log, none, slim, top }: Part) {
  const [text, setText] = useState('')
  const { reads } = useMemo(() => money.readFor(text), [money, text])
  const sum = reads.reduce((n, r) => n + (r?.amount ?? 0), 0)
  const [stuck, setStuck] = useState(false)
  useEnter(enter, () => { if (!text.trim()) { none('spent'); return done() } if (money.logLine(text)) { log('money'); done() } else setStuck(true) }, text.trim() ? 'Next' : 'Nothing')
  const days = useMemo(() => { const last = money.stairs.steps; return last.map((v, i) => v - (last[i - 1] ?? 0)) }, [money.stairs])
  const most = Math.max(...days, 0.001)
  const [left, base] = slim ? [0, h - 104] : [w * 0.42, h]
  const each = (w - left) / Math.max(1, days.length)
  return (
    <>
      <svg className="ask-pic" width={w} height={h} aria-hidden="true">{days.map((v, i) => <path key={i} className={i === days.length - 1 ? 'is' : 'was'} d={rect(left + i * each, base - (v / most) * h * 0.36, each - (slim ? 2 : 4), (v / most) * h * 0.36)} />)}</svg>
      <div className="ask-line wide" style={slim ? { top: top - 40 } : undefined}>
        <input autoComplete="off" spellCheck={false} value={text} aria-label="What you spent" placeholder="chai 20, auto 80" onChange={(e) => { setText(e.target.value); setStuck(false) }} />
        <p>{stuck ? 'What was it, and how much? Like chai 20.' : sum ? `${money.text(sum)} today.${slim ? '' : ' Enter writes it down.'}` : 'In one line, with commas.'}</p>
      </div>
    </>
  )
}

/** Five skies. A number, an arrow or a click. */
function Sky({ w, world: { calendar, today }, enter, done, log, slim, top }: Part) {
  const [at, setAt] = useState(2)
  const [touched, setTouched] = useState(false)
  const put = (id: string) => { calendar.setSky(today, id); log('todos'); done() }
  // Only what you pointed at or walked to. Enter alone goes on without an answer.
  useEnter(enter, () => (touched ? put(skies[at].id) : done()))
  const size = slim ? 46 : Math.min(150, (w - 160) / 7)
  return (
    <>
      <div className="ask-skies" style={slim ? { top: top - 50 } : undefined} role="radiogroup" tabIndex={0} aria-label="How the day was" data-arrows onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
        if (by) { e.preventDefault(); setTouched(true); setAt((v) => clamp(v + by, 0, 4)) }
        if (/^[1-5]$/.test(e.key)) put(skies[Number(e.key) - 1].id)
      }}>
        {skies.map((s, i) => <button key={s.id} type="button" role="radio" aria-checked={i === at} tabIndex={-1} data-on={(touched && i === at) || undefined} {...still} onPointerEnter={() => { setAt(i); setTouched(true) }} onClick={() => put(s.id)}><SkyIcon sky={s.id} size={size} /><b>{s.name}</b></button>)}
      </div>
      {!slim && <p className="ask-say">1 to 5, or the arrows and Enter.</p>}
    </>
  )
}
const parts: Record<Blank['id'], (p: Part) => React.ReactNode> = { night: Slept, weight: Weighed, water: Drank, steps: Walked, supplements: Took, meals: Ate, gym: Trained, spent: Spent, sky: Sky }
