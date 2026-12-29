import { useState } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { Check } from '../calendar/Icon'
import { clock, type Live, type Snapshot } from '../data/derive'
import { shortAt } from '../daily/sleep'
import { kcalText } from '../food/meals'
import { quickPicks } from '../health/workouts'
import type { Place } from '../health/sides'
import { clamp } from '../motion'
import { wayOf } from '../outreach/leads'
import type { Facts } from './facts'
import { finish, Stroke } from './Hands'
import { ROW } from './setting'
import type { FieldId } from './plan'

/* What can be done right in a field, once it is large enough. One row of it, or a few lines. */

export interface Hand {
  world: World
  it: Facts
  data: Snapshot
  /** How many rows there is room for. */
  rows: number
  /** How wide the field is. */
  w: number
  /** How large the stage is drawn. */
  k: number
  /** The big words are about something else for a moment. */
  saying: boolean
  /** In the evening: begins with what isn't written down yet. */
  onWrite: (() => void) | null
  /** Something was logged here, so its words and its undo belong here. */
  onLog: (to: Place | 'todos' | 'money' | 'outreach') => void
}
const short = (t: string, most = 22) => (t.length <= most ? t : `${t.slice(0, most - 1).trimEnd()}…`)

/** The to-do that the big words are about. */
export const firstOf = ({ focus }: Snapshot) => (focus?.todo && focus.state !== 'done' ? focus : null)
const openIn = (data: Snapshot, but: Live | null) => data.today.filter((x) => x.todo && x.state !== 'done' && x !== but).sort((a, b) => Number(!!b.loose) - Number(!!a.loose) || a.plan![0] - b.plan![0])
/** What is still open today, first what has no hour, because the rest stands on the hours below. Draw a stroke through a name, or press its circle. */
function Plan({ world, it, data, rows, w, k, saying, onLog, onWrite }: Hand) {
  const { todos, links } = world
  const first = firstOf(data)
  const said = it.loud === 'calendar' && !onWrite && !saying && !it.lesson ? first : null
  const rest = openIn(data, said)
  const done = (x: Live) => { finish(world, x.todo!); onLog('todos') }
  const across = w > 620 ? 2 : 1
  const shown = rest.slice(0, Math.max(0, rows - 1) * across)
  const more = rest.length - shown.length
  return (
    <>
      <div className="row">
        {onWrite && <button type="button" className="do main" onClick={onWrite}>Write it down<kbd>Enter</kbd></button>}
        {said && <button type="button" className="tick-it" aria-label={`${said.todo!.text} is done`} {...still} onClick={() => done(said)}><Check on={false} size={34} /><b>Done</b></button>}
        {said && <button type="button" className="do" data-id={said.todo!.id} onClick={() => todos.pick(said.todo!)}>Change</button>}
        <button type="button" className="do" onClick={() => todos.begin()}>Add something</button>
        {more > 0 && <button type="button" className="more" onClick={() => links.go('calendar')}>{more} more today</button>}
      </div>
      {shown.length > 0 && (
        <div className="todos" style={{ '--across': across, width: Math.min(w - 44, across * 330) } as React.CSSProperties}>
          {shown.map((x) => (
            <div key={x.id} className="row todo">
              <button type="button" className="tick-it" aria-label={`${x.todo!.text} is done`} {...still} onClick={() => done(x)}><Check on={false} size={24} /></button>
              <Stroke rows={[short(x.todo!.text, 24)]} className="open-it" k={k} label={`${x.todo!.text}, ${x.loose || !x.plan ? 'any time' : clock(x.plan[0], true)}`} onDone={() => done(x)} onOpen={() => todos.pick(x.todo!)}>
                {!x.loose && x.plan && <em>{clock(x.plan[0], true)}</em>}
              </Stroke>
            </div>
          ))}
        </div>
      )}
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
function Keep({ world: { daily, today }, rows, onLog }: Hand) {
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
      {rows > 1 && <form className="row f-write" onSubmit={(e) => { e.preventDefault(); if (good && daily.log(parts, today)) { daily.write(''); setText(''); onLog('daily') } }}>
        <input value={text} autoComplete="off" spellCheck={false} aria-label="Steps, weight, sleep or water" placeholder="8200 steps, 72.4 kg" onChange={(e) => { setText(e.target.value); daily.write(e.target.value) }} />
        {text && <button type="submit" className="do" disabled={!good}>Log</button>}
      </form>}
    </>
  )
}
function Spend({ world: { money }, onLog }: Hand) {
  const [text, setText] = useState('')
  const { reads } = money.readFor(text)
  return (
    <form className="row f-write" onSubmit={(e) => { e.preventDefault(); if (money.logLine(text)) { setText(''); onLog('money') } }}>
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

/** How many rows a field has to show, for as much height as is left over. */
export function rowsFor(id: FieldId, { world, it, data }: Pick<Hand, 'world' | 'it' | 'data'>, spare: number): number {
  if (it.empty) return id === 'calendar' || id === 'money' || id === 'daily' ? 1 : 0
  // The hours below need their room, and something above them.
  if (id === 'calendar') return clamp(Math.floor((spare - 132) / ROW), 0, 1 + openIn(data, null).length)
  const most = { gym: 1, food: Math.min(1, it.usual.length), daily: 2, wall: 1, money: 1, outreach: Math.min(3, world.outreach.due.length), college: Math.min(3, Math.max(0, world.college.coming.length - 1)), patterns: Math.min(3, world.patterns.offers.length) }[id]
  return clamp(Math.floor((spare - 90) / ROW), 0, most)
}
