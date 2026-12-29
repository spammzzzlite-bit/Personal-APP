import { useState } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { Check } from '../calendar/Icon'
import { skies, SkyIcon } from '../calendar/skies'
import { clock, type Live, type Snapshot } from '../data/derive'
import { shortAt } from '../daily/sleep'
import { kcalText } from '../food/meals'
import { quickPicks } from '../health/workouts'
import type { Place } from '../health/sides'
import { wayOf } from '../outreach/leads'
import type { Facts } from './facts'
import type { FieldId } from './plan'

/* What can be done right in a field, once it is large enough. One row of it, or a few lines. */

export interface Hand {
  world: World
  it: Facts
  data: Snapshot
  /** How many rows of 38 there is room for. */
  rows: number
  /** Something was logged here, so its words and its undo belong here. */
  onLog: (to: Place | 'todos' | 'money' | 'outreach') => void
}
const short = (t: string, most = 22) => (t.length <= most ? t : `${t.slice(0, most - 1).trimEnd()}…`)

/** What is open today, each with a circle to tick. The first one is what the big words say. */
function Todo({ x, world, onLog, big }: { x: Live; world: World; onLog: Hand['onLog']; big?: boolean }) {
  const { todos } = world
  const todo = x.todo!
  return (
    <span className="todo" data-big={big || undefined}>
      <button type="button" className="tick-it" aria-label={`${todo.text} is done`} {...still} onClick={() => { todos.finish(todo); onLog('todos') }}><Check on={false} size={big ? 34 : 24} />{big && <b>Done</b>}</button>
      {!big && <button type="button" className="open-it" data-id={todo.id} onClick={() => todos.pick(todo)}><b>{short(todo.text, 30)}</b><span>{x.loose || !x.plan ? 'any time' : clock(x.plan[0], true)}</span></button>}
    </span>
  )
}
function Plan({ world, it, data, rows, onLog }: Hand) {
  const { todos, calendar, today } = world
  const { focus } = data
  const first = focus?.todo && focus.state !== 'done' ? focus : null
  const rest = data.today.filter((x) => x.todo && x.state !== 'done' && x !== first).sort((a, b) => Number(!!a.loose) - Number(!!b.loose) || a.plan![0] - b.plan![0])
  const { note } = it.day
  const asks = it.evening && !it.empty
  const free = Math.max(0, rows - 1 - (asks ? 1 : 0))
  return (
    <>
      <div className="row">
        {first && <Todo x={first} world={world} onLog={onLog} big />}
        {first?.todo && <button type="button" className="do" data-id={first.todo.id} onClick={() => todos.pick(first.todo!)}>Change</button>}
        <button type="button" className="do" onClick={() => todos.begin()}>Add something</button>
      </div>
      {asks && rows > 1 && (
        <div className="row skies-row" role="group" aria-label="How the day was">
          <span>{note ? skies.find((s) => s.id === note.sky)?.name : 'How was it?'}</span>
          {skies.map((s) => <button key={s.id} type="button" className="sky" aria-pressed={note?.sky === s.id} aria-label={s.name} title={s.name} onClick={() => calendar.setSky(today, s.id)}><SkyIcon sky={s.id} size={26} /></button>)}
        </div>
      )}
      {rest.slice(0, rest.length > free ? Math.max(0, free) : free).map((x) => <div key={x.id} className="row"><Todo x={x} world={world} onLog={onLog} /></div>)}
    </>
  )
}
function Train({ world: { gym, today, links } }: Hand) {
  return <div className="row">{quickPicks(gym.workouts, today, 3).map((p) => <button key={p.name} type="button" className="do" onClick={() => { links.go('health', 'gym'); gym.pick(p.muscles) }}>{`Log ${p.name.toLowerCase()}`}</button>)}</div>
}
function Eat({ world: { food, today }, it, onLog }: Hand) {
  return (
    <div className="row">
      {it.usual.slice(0, 3).map((u) => <button key={u.key} type="button" className="do" title={`${kcalText(u.foods)}. Logs it now.`} aria-label={`Log ${u.name}`} onClick={() => { food.logAgain(u, { date: today }); onLog('food') }}>{short(u.name)}</button>)}
    </div>
  )
}
function Keep({ world: { daily, today }, onLog }: Hand) {
  const left = daily.missing(today)
  const night = daily.day === today ? daily.offer : null
  const [text, setText] = useState('')
  const parts = daily.day === today && text ? daily.parts : []
  const good = parts.length > 0 && !parts.some((p) => p.is === 'puzzle' || p.is === 'meal')
  return (
    <>
      <div className="row">
        <button type="button" className="do" aria-label="Add a glass of water, 250 ml" onClick={() => { daily.put('water', daily.amount('water', today) + 250, { date: today }); onLog('daily') }}>+250 ml</button>
        {daily.list.length > 0 && left.length > 0 && <button type="button" className="do" onClick={() => { daily.tookAll(today); onLog('daily') }}>Took all</button>}
        {night && <button type="button" className="do" onClick={() => { daily.rest(night, { date: today }); onLog('daily') }}>{`Slept ~${shortAt(night.from)} to ${shortAt(night.to)}`}</button>}
      </div>
      <form className="row write" onSubmit={(e) => { e.preventDefault(); if (good && daily.log(parts, today)) { daily.write(''); setText(''); onLog('daily') } }}>
        <input value={text} autoComplete="off" spellCheck={false} aria-label="Steps, weight, sleep or water" placeholder="8200 steps, 72.4 kg" onChange={(e) => { setText(e.target.value); daily.write(e.target.value) }} />
        {text && <button type="submit" className="do" disabled={!good}>Log</button>}
      </form>
    </>
  )
}
function Spend({ world: { money }, onLog }: Hand) {
  const [text, setText] = useState('')
  const { reads } = money.readFor(text)
  return (
    <form className="row write" onSubmit={(e) => { e.preventDefault(); if (money.logLine(text)) { setText(''); onLog('money') } }}>
      <input value={text} autoComplete="off" spellCheck={false} aria-label="What you spent" placeholder="chai 20, auto 80" onChange={(e) => setText(e.target.value)} />
      {text && <button type="submit" className="do" disabled={!reads.length}>{reads.length ? `Log ${money.text(reads.reduce((n, r) => n + (r?.amount ?? 0), 0))}` : 'Log'}</button>}
    </form>
  )
}
function Write({ world: { outreach }, rows, onLog }: Hand) {
  return (
    <>
      {outreach.due.slice(0, Math.min(3, rows)).map(({ lead, what }) => (
        <div key={lead.id} className="row">
          <button type="button" className="do" onClick={() => { outreach.log(lead.id, wayOf(what)); onLog('outreach') }}>{wayOf(what) === 'met' ? 'We talked' : 'I wrote'}</button>
          <span className="to"><b>{short(lead.name, 28)}</b> {what.toLowerCase()}</span>
        </div>
      ))}
    </>
  )
}
function Learn({ world: { college }, rows }: Hand) {
  return <>{college.coming.slice(1, 1 + Math.min(3, rows)).map((c) => <div key={c.todo.id} className="row to"><b>{c.days === 0 ? 'Today' : c.days === 1 ? '1 day' : `${c.days} days`}</b> {short(c.todo.text, 40)}</div>)}</>
}
function Ask({ world: { patterns, links } }: Hand) {
  return <>{patterns.offers.slice(0, 3).map((o) => <div key={o.id} className="row"><button type="button" className="do" onClick={() => { links.go('patterns'); patterns.open(o.q) }}>{o.name}</button></div>)}</>
}
const Hang = ({ world: { links } }: Hand) => <div className="row"><button type="button" className="do" onClick={() => links.go('health', 'wall')}>Hang something</button></div>

export const tools: Record<FieldId, (p: Hand) => React.ReactNode> = { calendar: Plan, gym: Train, food: Eat, daily: Keep, wall: Hang, college: Learn, money: Spend, outreach: Write, patterns: Ask }
