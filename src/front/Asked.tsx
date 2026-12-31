import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { Check } from '../calendar/Icon'
import { skies, SkyIcon } from '../calendar/skies'
import { litres, mlText } from '../daily/useHabits'
import { atText, longText, type Night } from '../daily/sleep'
import { elsewhere, whereOf } from '../anything/belongs'
import { layDone } from '../calendar/line'
import { saidOf, stepsOf } from '../calendar/laid'
import { allOf, type Stroke } from '../calendar/lay'
import { usualMinutes } from '../calendar/days'
import { whatsFor } from '../calendar/pieces'
import { addDays, minutesNow } from '../data/dates'
import type { Todo } from '../data/format'
import { clock } from '../data/derive'
import { kcalText } from '../food/meals'
import { asOne, step } from '../health/useUndo'
import { whyNot } from '../words/tense'
import { clockText, durationText, picksInPlace, timeOf } from '../health/workouts'
import { dayIn } from '../todos/when'
import { endOf, roleOf } from '../todos/words'
import { clamp } from '../motion'
import { valueIn, weightText } from '../weight/trend'
import type { None } from './evening'
import { finish } from './Stroke'
import type { Facts } from './facts'
import { fit } from './plan'
import { cut, hourOf } from './turn'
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
  /** The day it is about: today, or one that wasn't finished. */
  date: string
  /** What was typed into each question and not saved yet. */
  words: RefObject<Map<string, string>>
  /** What you did as the words stand, for the rim. */
  onLay: (strokes: Stroke[] | null) => void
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

/** The words of a question, which wait for you when you go on and come back. */
function useWords({ words, way: { what } }: AskedProps) {
  const [text, set] = useState(() => words.current.get(what) ?? '')
  return [text, (t: string) => { words.current.set(what, t); set(t) }] as const
}
const dayOf = ({ date, world: { today } }: AskedProps) => (date === today ? 'today' : dayIn(date, today))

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
  const { way: { onLog, onDone }, world: { daily }, date, night: { value, part, usual, take } } = p
  return (
    <Frame
      {...p} value={<Digits text={atText(value[part])} />} under={`${part === 'to' ? 'Got up' : 'Fell asleep'}, ${longText(value.to - value.from)} of sleep`} word="That’s right" run={() => { daily.rest(value, { date }); onLog('daily'); onDone() }}
      say={usual ? p.slim ? 'Your usual one. Or turn the dial.' : 'Your usual night. If it was another, turn the dial to when it was.' : 'Turn the dial to when it was.'}
    >
      <Option on={part === 'from'} onClick={() => take('from')}>Fell asleep <b>{atText(value.from)}</b></Option>
      <Option on={part === 'to'} onClick={() => take('to')}>Got up <b>{atText(value.to)}</b></Option>
    </Frame>
  )
}

const Drank: Part = (p) => {
  const { way: { onLog, onDone, onNone }, world: { daily }, date, notch, it } = p
  const [text, setText] = useWords(p)
  const ml = Number(text)
  const setMl = (v: number) => setText(String(v))
  const add = (by: number) => setMl(clamp(ml + by, 0, 9000))
  notch.current = (by) => add(by * 250)
  return (
    <Frame {...p} value={<Digits text={ml < 1000 ? mlText(ml) : litres(ml)} />} under={`of water ${dayOf(p)}`} word={ml ? 'Next' : `None ${dayOf(p)}`} run={() => { if (ml) { daily.put('water', ml, { date }); setMl(0); onLog('daily') } else onNone('water'); onDone() }} say={p.slim ? 'Add up what you drank.' : 'Add up what you drank, or turn the wheel.'}>
      {[250, 500, 1000].map((m) => <Option key={m} onClick={() => add(m)}>{m === 1000 ? '+1 l' : `+${m} ml`}</Option>)}
      <Option onClick={() => setMl(it.glass)}>{`All ${litres(it.glass)}`}</Option>
    </Frame>
  )
}

const typed = (t: string) => { const n = Number(t.replace(/,(?=\d{3}(?!\d))/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0 }
/** One number, typed where the time stands otherwise. The pale one is what is usual. */
function Count({ p, unit, usual, step, none, save, say, no }: { p: AskedProps; unit: string; usual: number; step: number; none: None; save: (v: number) => void; say: string; no: string }) {
  const { way: { onLog, onDone, onNone }, notch } = p
  const [text, setText] = useWords(p)
  const value = typed(text)
  const shown = usual.toLocaleString(undefined, { maximumFractionDigits: 1 })
  const add = (by: number) => setText(String(Math.max(0, Math.round(((value || usual) + by) * 10) / 10)))
  notch.current = (by) => add(by * step)
  return (
    <Frame
      {...p} under={unit} say={say} word={value ? 'Next' : no} run={() => { if (value) { save(value); setText(''); onLog('daily') } else onNone(none); onDone() }}
      value={<input inputMode="decimal" autoComplete="off" spellCheck={false} aria-label={unit} value={text} placeholder={shown} onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))} />}
    >
      <Option onClick={() => setText(String(usual))}>As usual, {shown}</Option>
      <Option onClick={() => add(-step)}>−{step.toLocaleString()}</Option>
      <Option onClick={() => add(step)}>+{step.toLocaleString()}</Option>
    </Frame>
  )
}
const Walked: Part = (p) => {
  const { world: { daily }, date } = p
  const usual = useMemo(() => { const all = Array.from({ length: 13 }, (_, i) => daily.stepsBy.get(addDays(date, i - 13))?.count ?? 0).filter(Boolean).sort((a, b) => a - b); return Math.round((all[all.length >> 1] ?? 7000) / 100) * 100 }, [daily.stepsBy, date])
  return <Count p={p} unit={`steps ${dayOf(p)}`} usual={usual} step={500} none="steps" no="Not counted" save={(v) => daily.put('steps', v, { date })} say="Type them. The pale number is what is usual." />
}
const Weighed: Part = (p) => {
  const { world: { daily }, date } = p
  return <Count p={p} unit={`${daily.unit} ${dayOf(p)}`} usual={daily.last ? Number(weightText(valueIn(daily.last, daily.unit))) : 70} step={0.1} none="weight" no="Didn’t weigh" save={(v) => daily.weigh(v, { date })} say="Type it. The pale number is from last time." />
}

const ROOM = 720
const Took: Part = (p) => {
  const { way: { onLog, onDone, onNone }, world: { daily }, date, at } = p
  const left = daily.missing(date)
  const asked = daily.untaken(date)
  // As many as there is room for in one row; the others together.
  let room = (p.slim ? 9999 : ROOM) - 260
  const shown = daily.list.filter((s) => (room -= s.name.length * 8.6 + 62) > 0)
  const rest = daily.list.slice(shown.length)
  const mark = (list: typeof daily.list, on: boolean) => { daily.mark(list.map((s) => ({ id: s.id, date })), on); onLog('daily') }
  return (
    <Frame {...p} value={<Digits text={clock(hourOf(at), true)} />} under="about when you usually do" word={asked.length ? (asked.length === daily.list.length ? 'Took all' : 'Took the rest') : 'Next'} run={() => { if (asked.length) { daily.tookAll(date); onLog('daily') } onDone() }} say={left.length === daily.list.length ? (p.slim ? 'Press only what you had, or all of it.' : 'Press only what you had, or take all of it with Enter.') : left.length ? (p.slim ? 'Skip leaves it as it is.' : 'Tab leaves it as it is.') : 'All of it.'}>
      {shown.map((s) => { const on = !left.includes(s); return <Option key={s.id} on={on} onClick={() => mark([s], !on)}><Check on={on} size={20} />{s.name}</Option> })}
      {rest.length > 0 && (() => { const on = rest.every((s) => !left.includes(s)); return <Option on={on} onClick={() => mark(rest, !on)}><Check on={on} size={20} />{rest.length} more</Option> })()}
      {left.length === daily.list.length && <Option onClick={() => { onNone('supplements'); onDone() }}>None {dayOf(p)}</Option>}
    </Frame>
  )
}

/** One meal, with the ones you often have then, or in your own words. */
const Ate: Part = (p) => {
  const { way: { what, onLog, onDone, onNone }, world, date, at } = p
  const { food, daily } = world
  const [text, setText] = useWords(p)
  const tell = (t: string) => { setText(t); daily.write(!t.trim() ? '' : /^(breakfast|lunch|dinner|snack)\b/i.test(t.trim()) ? t : `${what} ${t}`) }
  const meal = text.trim() ? daily.parts.find((x) => x.is === 'meal') : undefined
  const guess = meal?.is === 'meal' ? daily.foodsOf(meal) : null
  const puzzle = daily.stuck ? daily.parts.find((x) => x.is === 'puzzle') : undefined
  // What was typed is in: on to the next.
  const was = useRef(daily.text)
  useEffect(() => { if (was.current && !daily.text && text) { setText(''); onLog('daily'); onDone() } was.current = daily.text }, [daily.text, text, onLog, onDone])
  // The words go to the line of Daily, on the day this is about, and stand there again when you come back to them.
  useEffect(() => { daily.look(date); if (text) tell(text); return () => { daily.write(''); daily.look(world.today) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  /** Claude can't answer, or takes long: the meal is kept with its words alone. */
  const keep = () => { food.keepNamed(text.trim(), timeOf(Math.round(hourOf(at) * 60)), date); setText(''); was.current = ''; daily.write(''); onLog('food'); onDone() }
  let room = (p.slim ? 9999 : ROOM) - 130
  const offers = (food.offers[what] ?? []).slice(0, 4).filter((o) => (room -= Math.min(26, o.name.length) * 8.6 + 48) > 0)
  return (
    <Frame
      {...p} value={<Digits text={clock(hourOf(at), true)} />} under={offers.length ? 'about when you usually have it' : 'about'} word={text.trim() ? 'Write it down' : 'Next'} run={() => { if (text.trim()) daily.enter(); else onDone() }}
      say={(
        <span className="dl-line">
          <input autoComplete="off" spellCheck={false} value={text} aria-label={QUESTIONS[what]} placeholder="In your own words, like 2 rotis and dal" onChange={(e) => tell(e.target.value)} />
          <span>{daily.trouble ?? (puzzle?.is === 'puzzle' ? puzzle.why : daily.asking ? 'Working out what is in it.' : guess?.whole ? `${guess.name}, ${kcalText(guess.foods)}.` : meal ? 'Enter asks Claude what is in it.' : '')}</span>
        </span>
      )}
    >
      {text.trim() && (daily.trouble || daily.asking) ? <Option onClick={keep}>Keep it, numbers later</Option> : null}
      {offers.map((o) => <Option key={o.key} title={kcalText(o.foods)} onClick={() => { food.logAgain(o, { date, slot: what as 'lunch' }); onLog('food'); onDone() }}>{cut(o.name, 26, 1)}</Option>)}
      <Option onClick={() => { onNone(what as None); onDone() }}>Didn’t have it</Option>
    </Frame>
  )
}

const Trained: Part = (p) => {
  const { way: { onLog, onDone, onNone }, world: { gym, daily, today }, date, at } = p
  const picks = useMemo(() => picksInPlace(gym.workouts, date, 4), [gym.workouts, date])
  const [text, setText] = useWords(p)
  const [stuck, setStuck] = useState(false)
  const save = (muscles: typeof picks[number]['muscles'], minutes: number | null = null) => { daily.log([{ is: 'gym', words: '', muscles, minutes, part: null, time: null, lifts: [] }], date); setText(''); onLog('daily'); onDone() }
  const read = daily.parts.find((x) => x.is === 'gym')
  useEffect(() => { daily.look(date); if (text) daily.write(`gym ${text}`); return () => { daily.write(''); daily.look(today) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const run = () => {
    if (!text.trim()) { onNone('gym'); return onDone() }
    if (read?.is === 'gym' && read.muscles.length) return save(read.muscles, read.minutes)
    setStuck(true)
  }
  return (
    <Frame
      {...p} value={<Digits text={clock(hourOf(at), true)} />} under="about when you usually go" word={text.trim() ? 'Write it down' : 'Didn’t go'} run={run}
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
  const { way: { onLog, onDone, onNone }, world: { money, today }, date } = p
  const [text, setText] = useWords(p)
  const [stuck, setStuck] = useState(false)
  // Said in front, a day is for all of the line.
  const line = date === today || !text.trim() ? text : `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${text}`
  const { reads } = useMemo(() => money.readFor(line), [money, line])
  const sum = reads.reduce((n, r) => n + (r?.amount ?? 0), 0)
  return (
    <Frame
      {...p} value={money.text(sum)} under={`spent ${dayOf(p)}`} word={text.trim() ? 'Next' : 'Nothing'} run={() => { if (!text.trim()) { onNone('spent'); return onDone() } if (money.logLine(line)) { setText(''); onLog('money'); onDone() } else setStuck(true) }}
      say={stuck ? 'What was it, and how much? Like chai 20.' : 'All of it in one line, with commas.'}
    >
      <span className="dl-line"><input autoComplete="off" spellCheck={false} value={text} aria-label="What you spent" placeholder="chai 20, auto 80" onChange={(e) => { setText(e.target.value); setStuck(false) }} /></span>
    </Frame>
  )
}

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')

const HOW_DID = 'What was it? Like played cricket 5 to 7.'
/** What isn't asked by name: what you planned, one press each, and the rest in one line. Every thing lies on the rim before it is saved. */
const Did: Part = (p) => {
  const { way: { onLog, onDone, onNone }, world, date, onLay } = p
  const { calendar, todos, today, gym: { store } } = world
  const [text, setText] = useWords(p)
  const [stuck, setStuck] = useState(false)
  const typed = text.replace(/[\s,;]+$/, '')
  // Money, steps and all that is another page's is read as Home's own line reads it. What is only a meal nobody knows is something you did.
  const there = useMemo(() => {
    if (!typed.trim()) return null
    const r = elsewhere({ by: 'todos', text: typed, day: date, clear: () => undefined, home: true }, { ...world, asked: date })
    return r && !['Open', 'Show'].includes(r.verb ?? '') ? r : null
  }, [typed, date, world])
  const laid = useMemo(() => (typed.trim() && !there ? layDone(typed, { today, now: minutesNow(), date }, store, calendar.days) : null), [typed, there, today, date, store, calendar.days])
  useEffect(() => { onLay(laid?.strokes ?? null) }, [laid, onLay])
  useEffect(() => () => onLay(null), [onLay])
  /** What was open when it was asked stays here, so that a press can be taken back. */
  const [open] = useState(() => {
    const day = calendar.days.on(date)
    const all = date === today ? [...day.blocks.flatMap((b) => (b.todo && !b.did && b.plan![0] <= world.hour ? [b.todo] : [])), ...day.tasks.filter((t) => !t.done)] : todos.todos.filter((t) => t.date === date && !t.done)
    // The gym has a question of its own.
    return all.filter((t) => !roleOf(t) && t.kind !== 'gym').map((t) => t.id)
  })
  const press = (t: Todo) => {
    if (t.done || date === today) (t.done ? todos.finish(t) : finish(world, t))
    // Done on its own day, and not on the one you say it.
    else todos.act([step('todos', store.todos.find((x) => x.id === t.id) ?? null, { ...t, done: { date, time: t.time ? timeOf(endOf(t)) : '12:00' }, changed: new Date().toISOString() })], `${t.text}, done.`, `${t.text} is open again.`)
    onLog('todos')
  }
  let room = p.slim ? 9999 : p.right.width - 20
  const fits = (t: string, more: number) => { const w = Math.min(24, t.length) * 8.6 + more; if (w > room) return false; room -= w; return true }
  const plans = open.flatMap((id) => todos.list.find((t) => t.id === id) ?? []).slice(0, 3).filter((t) => fits(t.text, 66))
  const kinds = [{ name: 'Study', kind: 'study' }, { name: 'Backchodi', kind: 'fun' }, ...whatsFor('fun', store, today).map((w) => ({ name: w.name, kind: 'fun' }))].slice(0, 5).filter((k) => !plans.some((t) => t.text === k.name) && fits(k.name, 48))
  const run = () => {
    if (!text.trim()) { onNone('did'); return onDone() }
    if (there) {
      asOne(() => { there.does() })
      setText('')
      return onLog(there.by[0] === 'todos' ? 'todos' : there.by[0] === 'money' ? 'money' : there.by[0] === 'food' ? 'food' : 'daily')
    }
    if (!laid || laid.left.length) return setStuck(true)
    const [one] = laid.strokes
    const [words, undone] = allOf(laid).length > 1 || !one ? saidOf(laid, today) : [`${one.text}, written down.`, `${one.text} taken back.`]
    todos.act(stepsOf(laid, store, today), words, undone)
    setText('')
    onLog('todos')
  }
  const says = there ? there.key === 'several' ? there.names : `In ${whereOf(there)}: ${there.title}${there.detail ? `, ${there.detail}` : ''}` : laid && allOf(laid).map((x) => `${cut(x.text, 20, 1)} ${x.date === date ? '' : `${dayIn(x.date, today)} `}${x.rough ? 'around ' : ''}${x.time ? clockText(x.time) : ''}${x.past ? '' : ', to do'}`.trim()).concat(laid.nots.map((x) => `“${cut(x, 20, 1)}” isn’t kept`)).join(', ')
  const counted = laid?.strokes.filter((s) => s.past) ?? []
  return (
    <Frame
      {...p} value={counted.length ? durationText(counted.reduce((n, s) => n + s.minutes, 0)).replace(/ min$/, 'm').replace(' h', 'h') : <Digits text={clock(hourOf(p.at), true)} />} under={counted.length ? 'of it so far' : `anything ${dayOf(p)}`} word={text.trim() ? 'Write it down' : 'Nothing else'} run={run}
      say={(
        <span className="dl-line">
          <input autoComplete="off" spellCheck={false} value={text} aria-label={QUESTIONS.did} placeholder="studied dbms 1h, gaming 40 min" onChange={(e) => { setText(e.target.value); setStuck(false) }} />
          <span>{!there && !laid && typed ? whyNot(typed) ?? (stuck ? HOW_DID : '') : stuck ? HOW_DID : says ?? ''}</span>
        </span>
      )}
    >
      {plans.map((t) => <Option key={t.id} on={!!t.done} onClick={() => press(t)}><Check on={!!t.done} size={20} />{cut(t.text, 24, 1)}</Option>)}
      {kinds.map((k) => <Option key={k.name} onClick={() => { setStuck(false); setText(`${text.trim() ? `${text.trim().replace(/,$/, '')}, ` : ''}${k.name.toLowerCase()} ${durationText(usualMinutes(store, k.kind)).replace(/ h ?/, 'h ').trim()}, `); if (!p.slim) document.querySelector<HTMLElement>('.dl-ask input')?.focus({ preventScroll: true }) }}>{k.name}</Option>)}
    </Frame>
  )
}

/** Five skies. A number, the arrows or a click. */
const Sky: Part = (p) => {
  const { way: { onLog, onDone }, world: { calendar }, date, at, notch } = p
  const [text, setText] = useWords(p)
  const on = text ? Number(text) : null
  const setOn = (to: (v: number | null) => number) => setText(String(to(on)))
  const put = (i: number) => { calendar.setSky(date, skies[i].id); calendar.setNoting(null); setText(''); onLog('todos'); onDone() }
  notch.current = (by) => setOn((v) => clamp((v ?? 2) + (v === null ? 0 : by), 0, 4))
  return (
    <Frame {...p} value={<Digits text={clock(hourOf(at), true)} />} under="All of the day" run={() => (on === null ? onDone() : put(on))} say={p.slim ? 'Press the one it was.' : '1 to 5, or press one.'}>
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

const parts: Record<StopId, Part> = { night: Slept, weight: Weighed, water: Drank, steps: Walked, supplements: Took, breakfast: Ate, lunch: Ate, dinner: Ate, gym: Trained, did: Did, spent: Spent, sky: Sky }
export function Asked(props: AskedProps) {
  const One = parts[props.way.what]
  return <One key={props.way.what} {...props} />
}
