import { useState, type ReactNode } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { Check } from '../calendar/Icon'
import type { Snapshot } from '../data/derive'
import { shortAt } from '../daily/sleep'
import type { Facts } from '../front/facts'
import { leads } from '../front/facts'
import { lengthOf, type FieldId } from '../front/plan'
import { quickPicks } from '../health/workouts'
import { wayOf } from '../outreach/leads'

/* The one or two things that can be done right in a field of the small Home, once your thumb has made it large. */

/** Rows of 44 and the room between them, and what stands in them in a given width. */
export interface Do { rows: number; show: (w: number) => ReactNode }
interface Of { world: World; it: Facts; data: Snapshot }

/** Words cut to what a button of this width can hold. */
const inside = (text: string, w: number) => {
  let t = text
  while (t.length > 4 && lengthOf(t) * 15.6 > w - 28) t = t.slice(0, -1)
  return t === text ? t : `${t.trimEnd()}…`
}
const Button = ({ text, label, w, main, onClick }: { text: string; label?: string; w: number; main?: boolean; onClick: () => void }) => (
  <button type="button" className="sh-act" data-main={main || undefined} aria-label={label} {...still} onClick={onClick}>{inside(text, w)}</button>
)

export function doesOf({ world, it, data }: Of, open: (id: FieldId) => void, begin: () => void): Record<FieldId, Do> {
  const { today, todos, gym, food, daily, college, outreach, patterns, links } = world
  const { focus } = data
  const { empty } = it
  /** Every large field also says how to get in, for whoever doesn't tap a second time. */
  const into = (id: FieldId, w: number, text = 'Open', main = false) => <Button text={text} label={`Open ${leads[id].name}`} w={w} main={main} onClick={() => open(id)} />
  const row = (...of: ReactNode[]) => <div className="sh-row">{of.map((x, i) => <span key={i}>{x}</span>)}</div>

  const tick = focus?.todo && focus.state !== 'done' ? focus.todo : null
  /** The large words are about it. Over anything else the circle says itself what it is for. */
  const told = !it.lesson && it.loud === 'calendar'
  const write = it.evening && !empty && it.blanks.length > 0
  const add = (w: number) => <Button text={w < 330 && (tick || write) ? 'Add' : 'Add something'} label="Add something" w={w} main={!write} onClick={() => todos.begin()} />
  const usual = it.usual.slice(0, 2)
  const picks = quickPicks(gym.workouts, today, 2)
  const pills = daily.list.length > 0 && daily.missing(today).length > 0
  const night = daily.day === today ? daily.offer : null
  const due = outreach.due.slice(0, 1)
  const coming = college.coming.slice(1, 3)
  const offer = patterns.offers[0]
  return {
    calendar: {
      rows: 1,
      show: (w) => row(
        write && <Button text="Write it down" w={w} main onClick={begin} />,
        tick && !write && <button type="button" className="sh-tick" aria-label={`${tick.text} is done`} {...still} onClick={() => world.calendar.tick(tick)}><Check on={false} size={30} />{told ? 'Done' : inside(tick.text, w - (w < 330 ? 74 : 150) - 24)}</button>,
        add(w),
      ),
    },
    gym: { rows: 2, show: (w) => <>{row(<Button text={`Log ${picks[0].name.toLowerCase()}`} w={w} main onClick={() => { links.go('health', 'gym'); gym.pick(picks[0].muscles) }} />)}{row(into('gym', w))}</> },
    food: {
      rows: usual.length + 1,
      show: (w) => <>{usual.map((u, i) => <div key={u.key} className="sh-row"><Button text={u.name} label={`Log ${u.name}`} w={w} main={!i} onClick={() => food.logAgain(u, { date: today })} /></div>)}{row(into('food', w, usual.length ? 'Something else' : 'Write a meal', !usual.length))}</>,
    },
    daily: {
      rows: night || pills ? 2 : 1,
      show: (w) => {
        const water = <Button text={w < 200 ? '+250' : '+250 ml'} label="Add a glass of water, 250 ml" w={w} main onClick={() => daily.put('water', daily.amount('water', today) + 250, { date: today })} />
        return night ? <>{row(<Button text={`Slept ~${shortAt(night.from)} to ${shortAt(night.to)}`} w={w} main onClick={() => daily.rest(night, { date: today })} />)}{row(water, into('daily', w))}</>
          : pills ? <>{row(water, <Button text="Took all" w={w} main onClick={() => daily.tookAll(today)} />)}{row(into('daily', w))}</> : row(water, into('daily', w))
      },
    },
    wall: { rows: 1, show: (w) => row(into('wall', w, w < 150 ? 'Open' : 'Hang something')) },
    college: {
      rows: coming.length ? 2 : 1,
      show: (w) => <>{coming.length > 0 && <div className="sh-row sh-next">{coming.map((c) => <p key={c.todo.id}><b>{c.days === 0 ? 'Today' : c.days === 1 ? '1 day' : `${c.days} days`}</b> <span>{c.todo.text}</span></p>)}</div>}{row(into('college', w, college.courses.length ? 'Open' : 'Add your timetable', true))}</>,
    },
    money: { rows: 2, show: (w) => <Spend world={world} w={w} into={into('money', w)} /> },
    outreach: {
      rows: due.length + 1,
      show: (w) => <>{due.map(({ lead, what }) => <div key={lead.id} className="sh-row"><Button text={`${wayOf(what) === 'met' ? 'Talked to' : 'Wrote to'} ${lead.name}`} w={w} main onClick={() => outreach.log(lead.id, wayOf(what))} /></div>)}{row(into('outreach', w, outreach.leads.length ? 'Open' : 'Add someone', !due.length))}</>,
    },
    patterns: { rows: offer ? 2 : 1, show: (w) => <>{offer && row(<Button text={offer.name} w={w} main onClick={() => { links.go('patterns'); patterns.open(offer.q) }} />)}{row(into('patterns', w, 'Open', !offer))}</> },
  }
}

/** What you spent, typed right on the field. It takes over the second row once there is something to log. */
function Spend({ world: { money }, w, into }: { world: World; w: number; into: ReactNode }) {
  const [text, setText] = useState('')
  const { reads } = money.readFor(text)
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (money.logLine(text)) setText('') }}>
      <div className="sh-row"><input value={text} autoComplete="off" spellCheck={false} enterKeyHint="done" aria-label="What you spent" placeholder={w > 190 ? 'chai 20, auto 80' : 'chai 20'} onChange={(e) => setText(e.target.value)} /></div>
      <div className="sh-row">{text ? <button type="submit" className="sh-act" data-main disabled={!reads.length}>{reads.length ? `Log ${money.text(reads.reduce((n, r) => n + (r?.amount ?? 0), 0))}` : 'Log'}</button> : into}</div>
    </form>
  )
}
