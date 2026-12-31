import { useEffect, useMemo } from 'react'
import type { World } from '../anything/world'
import { inkOf, inks } from '../calendar/DayRow'
import { ItemBox, LineBox } from '../calendar/Boxes'
import { Check, Icon } from '../calendar/Icon'
import { pieces } from '../calendar/pieces'
import { skies, SkyIcon, skyOf } from '../calendar/skies'
import { EVENING } from '../calendar/useCalendar'
import { still } from '../calendar/Answers'
import { headline } from '../data/copy'
import { homeLine } from '../calendar/say'
import { clock, derive } from '../data/derive'
import { addDays, dayText, LAST } from '../data/dates'
import { useFacts, wordsNow } from '../front/facts'
import { stepOf } from '../todos/steps'
import { Plus, Switch } from '../desk/kit'
import { kcalText } from '../food/meals'
import { slots, spotsIn } from '../food/slots'
import { durationText, latestStart } from '../health/workouts'
import { Pills, WholeLine } from './figures'
import { SleepFigure, StepsFigure, WaterFigure, WeightFigure } from '../daily/Numbers'
import { rowsOf, type Row } from './rows'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { Sheet } from './Sheet'

/** The day itself, which the Calendar's field on Home opens into: what is now or next, the day as one line from morning to night, and a quick way to write it down. In the evening that comes first. */
export function SmallToday({ world }: { world: World }) {
  const { today, hour, gym, food, todos, calendar: cal } = world
  const { workouts, store } = gym
  const { meals } = food
  const data = useMemo(() => derive(hour, { workouts, meals, weights: store.weights, doses: store.doses, todos: todos.list }, today), [hour, workouts, meals, store.weights, store.doses, todos.list, today])
  const it = useFacts(world, data)
  // The class you are in comes before what is planned, as on Home.
  const words = it.lesson ? { title: it.doing, whole: '', note: headline('home', data).note } : wordsNow(data)
  const { focus } = data
  const tick = !it.lesson && focus?.todo && focus.state !== 'done' ? focus.todo : null
  const step = tick && stepOf(tick)
  const evening = hour >= EVENING
  // Something half said about the day belongs to this page only.
  const { setNoting } = cal
  useEffect(() => () => setNoting(null), [setNoting])
  const day = <TheDay key="day" world={world} focus={focus?.id ?? null} />
  const night = <WriteDown key="night" world={world} evening={evening} />
  return (
    <div className="s-page headline desk-words s-today">
      <Crest className="s-now">
        <div>
          <h1 tabIndex={-1}>{tick ? <button type="button" onClick={() => todos.pick(tick)}>{words.title}</button> : words.title}</h1>
          <p>{words.whole && `${words.whole} `}{homeLine(words.note, cal.days.on(today), cal.days.on(addDays(today, 1)), hour, focus?.id ?? null)}</p>
        </div>
        {tick && <button type="button" className="s-tick big" style={inkOf(tick.kind)} aria-label={`${step ? step.step.text : tick.text} is done`} onClick={() => (step ? todos.tickStep(tick, step.at) : cal.tick(tick))}><Check on={false} size={32} /></button>}
      </Crest>
      {evening ? [night, day] : [day, night]}
      <Dock><AddBar world={world} /></Dock>
      <TodaySheets world={world} />
    </div>
  )
}

/** The one line to add something, always under your thumb. */
function AddBar({ world }: { world: World }) {
  return (
    <div className="s-add">
      <button type="button" onClick={() => world.todos.begin()}><Plus /><span>Add something, like “Rent 8pm”</span></button>
    </div>
  )
}

/** What a tap on this page or on Home opens. */
export function TodaySheets({ world }: { world: World }) {
  const { calendar: cal, todos } = world
  const { picked, text } = todos
  if (cal.noting) return <Sheet label="A line about the day" quiet onClose={() => cal.setNoting(null)}><LineBox stage={plainStage()} cal={cal} date={cal.noting} /></Sheet>
  if (text === null) return null
  return <Sheet key={picked?.id ?? 'new'} label={picked ? picked.text : 'Something new'} quiet={!!picked || (!!cal.taken && cal.taken !== 'todo' && cal.taken !== 'other')} onClose={() => putAway(world)}><ItemBox stage={plainStage()} cal={cal} home={picked ? () => undefined : undefined} />{!picked && (cal.laid ? cal.laid.turns && !todos.aim && !todos.facing : todos.ways.length > 1) && <button type="button" className="quiet s-more-link" {...still} onClick={todos.flip}>{(cal.laid ? cal.laid.turns === 'done' : todos.draft?.past) ? 'Still to do?' : 'Done already?'}</button>}</Sheet>
}
/** Closes what is being written. What you had typed isn't lost: undo brings it back. */
export function putAway({ todos, calendar: cal }: World) {
  const { text, kind, role, aim, picked, today } = todos
  const mine = !picked && text?.trim() && !cal.taken
  cal.drop()
  if (mine) todos.did('Not added.', 'Here it is again.', () => todos.start({ text: text!, kind, role, aim: aim ?? { date: today } }))
}

/** The day from morning to night. A line runs down it, and now is where you are on it. */
function TheDay({ world, focus }: { world: World; focus: string | null }) {
  const { today, hour, calendar: cal, links } = world
  const day = cal.days.on(today)
  const { before, after } = useMemo(() => rowsOf(day, hour), [day, hour])
  const row = (r: Row, i: number, all: Row[]) => <DayLine key={r.key} row={r} world={world} lit={r.key === focus} first={r.at !== null || !i || all[i - 1].at !== null} />
  return (
    <section className="s-day" aria-label="Your day">
      {hour >= EVENING && <h2 className="s-h2">The day</h2>}
      {before.length > 0 && <ol data-past>{before.map(row)}</ol>}
      <p className="s-mark"><b>{clock(hour, true)}</b><i /></p>
      {after.length > 0 ? <ol>{after.map(row)}</ol> : <p className="s-none">{before.length ? 'Nothing more today.' : 'Nothing on this day yet. Add the first thing below.'}</p>}
      {hour >= 17 && hour < LAST && <button type="button" className="act" onClick={() => { links.go('calendar'); cal.plan(true) }}>Plan tomorrow</button>}
    </section>
  )
}
/** One thing on the line. Its circle says it is done; a tap on it opens it. */
function DayLine({ row: r, world, lit, first }: { row: Row; world: World; lit: boolean; first: boolean }) {
  const { todos, calendar: cal, links, food, gym } = world
  const done = r.as === 'done'
  const canTick = !!r.todo && r.as !== 'exam'
  const open = () => {
    if (r.as === 'class') return links.day(world.today)
    if (r.workout) { links.go('health', 'gym'); return gym.look(r.workout.date) }
    if (r.meal) { links.go('health', 'food'); return food.look(r.meal.date, r.meal.id) }
    if (r.todo) return todos.pick(todos.todos.find((t) => t.id === r.todo!.id) ?? r.todo)
    links.health('daily', world.today)
  }
  const when = r.at === null ? (first ? 'Any time' : '') : `${r.rough ? '~' : ''}${clock(r.at, true)}`
  const small = [r.to !== undefined && r.at !== null ? durationText(Math.round((r.to - r.at) * 60)) : '', r.note ?? '', r.meal ? kcalText(r.meal.foods) : '', r.as === 'due' ? (r.todo && r.todo.date < world.today ? `open, ${dayText(r.todo.date, world.today)}` : 'due today') : r.as === 'exam' ? 'exam' : '', r.todo?.routine ? 'daily' : ''].filter(Boolean).join(', ')
  return (
    <li className="s-line" data-as={r.as} data-off={r.off || undefined} data-lit={lit || undefined} style={inks(r.area)}>
      <time>{when}</time>
      {canTick ? <button type="button" className="s-tick" aria-pressed={done} aria-label={done ? `${r.title} is not done after all` : `${r.title} is done`} onClick={() => cal.tick(r.todo!)}><Check on={done} size={22} /></button> : <i className="s-dot" aria-hidden="true" />}
      <button type="button" className="s-what" onClick={open}><b>{r.title}</b>{small && <small>{small}</small>}</button>
    </li>
  )
}

/** The day written down in under a minute: one tap for what was as usual, one number for the rest. What you never used isn't asked. */
function WriteDown({ world, evening }: { world: World; evening: boolean }) {
  const { today, daily, food, calendar: cal, links } = world
  const has = !!(food.usuals.length || food.meals.length)
  const note = cal.days.on(today).note
  const { mode } = cal
  // What was looked at in Daily before is another day's.
  if (daily.day !== today) return null
  return (
    <section className="s-write" aria-label="Write it down">
      <h2 className="s-h2">{evening ? 'Tonight, in a minute' : 'Write it down'}</h2>
      <WholeLine habits={daily} />
      {daily.used && <SleepFigure habits={daily} />}
      {daily.used && <WaterFigure habits={daily} />}
      {daily.used && <StepsFigure habits={daily} />}
      {daily.last && <WeightFigure habits={daily} />}
      {daily.list.length > 0 && <Pills habits={daily} />}
      {has && <Meals world={world} />}
      <section className="s-did" aria-label="What you did or plan">
        <div className="s-row-head">
          <h2>{mode === 'did' ? 'What did you do?' : 'What is planned?'}</h2>
          <Switch label="What you put up" at={mode} all={[{ id: 'plan', name: 'Plan' }, { id: 'did', name: 'I did' }]} onPick={cal.setMode} />
        </div>
        <div className="s-chips">
          {pieces.filter((p) => (p.in as readonly string[]).includes(mode) && p.id !== 'class' && p.id !== 'meal').map((p) => (
            <button key={p.id} type="button" className="offer-piece" style={inkOf(p.kind)} onClick={() => cal.start(p.id)}><Icon id={p.id} kind={p.kind} /><span>{p.name}</span></button>
          ))}
        </div>
      </section>
      {(evening || note) && (
        <section className="s-skies" aria-label="How the day was">
          <div className="s-row-head"><h2>{note ? skyOf(note.sky).name : 'How was it?'}</h2></div>
          <div className="skies">{skies.map((s) => <button key={s.id} type="button" aria-pressed={note?.sky === s.id} aria-label={s.name} onClick={() => cal.setSky(today, s.id)}><SkyIcon sky={s.id} size={28} /></button>)}</div>
          {note?.text && <button type="button" className="s-quote" onClick={() => cal.setNoting(today)}>“{note.text}”</button>}
        </section>
      )}
      <button type="button" className="quiet s-more-link" onClick={() => links.go('health', 'daily')}>All of it in Daily</button>
    </section>
  )
}

/** What you usually eat at each time of day that has begun. A tap logs it at its usual hour; one that is there opens. */
function Meals({ world }: { world: World }) {
  const { food, today, links } = world
  const over = latestStart(today)
  const rows = slots.filter((s) => s.from * 60 <= over).map((s) => ({ s, spots: spotsIn(s.id, food.offers[s.id], food.meals, today, 3) }))
  if (!rows.length) return null
  return (
    <section className="s-meals" aria-label="Meals">
      <div className="s-row-head"><h2>Meals</h2><button type="button" className="pour" onClick={() => links.go('health', 'food')}>Something else</button></div>
      {rows.map(({ s, spots }) => spots.length > 0 && (
        <div key={s.id} className="s-meal-row">
          <span>{s.name}</span>
          <div className="s-slide" data-own>
            {spots.map(({ key, meal, offer }) => (
              <button
                key={key} type="button" className="s-meal" data-had={!!meal || undefined} aria-label={meal ? `${meal.name}, logged. Open it` : `Log ${offer!.name}`} {...still}
                onClick={() => { if (!meal) return food.logAgain(offer!, { date: today, slot: s.id, at: offer!.time }); links.go('health', 'food'); food.look(today, meal.id) }}
              ><b>{(meal ?? offer!).name}</b><small>{kcalText((meal ?? offer!).foods)}</small></button>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
