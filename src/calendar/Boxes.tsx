import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Lesson, Workout } from '../data/format'
import { addDays, fromKey } from '../data/dates'
import { clock } from '../data/derive'
import { step } from '../health/useUndo'
import { minutesOf, musclesOf, nameFor, timeOf } from '../health/workouts'
import type { Stage } from '../layout'
import { listed, whenText } from '../todos/useTodos'
import { standing } from '../todos/when'
import { roleOf } from '../todos/words'
import { partOf, parts, possible } from '../day/parts'
import { Choice, Exact, Fact, long, still } from './Answers'
import { Bubble } from './Bubble'
import { Check } from './Icon'
import { FirstStep, linkNow, Opens } from './Queue'
import { inkOf } from './DayRow'
import { allOf } from './lay'
import { saidOf } from './laid'
import { Icon } from './Icon'
import { DateToken, MonthGrid } from './MonthGrid'
import { called, calls, lengths, pieceFor, pieceOf, pieces, whatsFor, type PieceId } from './pieces'
import { aboutLesson, breakDates, dayText, daysText, monthDay, onDay } from './say'
import type { Calendar, Change } from './useCalendar'

/** What kind of thing it is, as a small tile in its colour. */
const Tile = ({ id, kind }: { id: string; kind: string }) => <span className="tile" data-kind={id} style={inkOf(kind)}><Icon id={id} kind={kind} size={19} /></span>
const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
const Close = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="bubble-close" aria-label="Close" onClick={onClick}><svg width={14} height={14} viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2L12 12M12 2L2 12" /></svg></button>
)
/** "Gym is then too." */
function clash({ todos: { draft, picked }, days }: Calendar): string | undefined {
  if (!draft?.time || draft.every || draft.past) return
  const from = minutesOf(draft.time) / 60
  const to = from + Math.max(5, draft.minutes ?? 30) / 60
  const day = days.on(draft.dates?.[0] ?? draft.date)
  const hit = [
    ...day.slots.filter((s) => !s.off).map((s) => ({ title: s.lesson.name, at: [s.from, s.to] as const })),
    ...day.blocks.filter((b) => b.id !== picked?.id && !b.workout).map((b) => ({ title: b.title, at: b.did ?? b.plan! })),
  ].find((x) => x.at[0] < to - 0.02 && x.at[1] > from + 0.02)
  return hit && `${hit.title} is at that time too.`
}

interface About {
  id: PieceId
  date: string
  time: string | null
  minutes?: number
  rough: boolean
  did: boolean
  every?: number[]
}
/** Day, time and length, each as one word. The other answers only show when you ask for them. */
function Facts({ cal, about, apply, repeat, trained, first = null }: { cal: Calendar; first?: string | null; about: About; apply: (c: Change) => void; repeat?: boolean; trained?: Workout }) {
  const [open, setOpen] = useState<string | null>(cal.asks ?? first)
  useEffect(() => { if (cal.asks) setOpen(cal.asks) }, [cal.asks])
  const { today } = cal
  const { id, date, time, minutes, rough, did, every } = about
  const big = id === 'exam' || id === 'due'
  const from = time ? minutesOf(time) / 60 : null
  const within = cal.limits(date, did)
  const set = (c: Change) => () => { setOpen(null); apply(c) }
  const dayOf = (d: string) => (d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : d === addDays(today, -1) ? 'Yesterday' : dayText(d, today))
  const when = from === null ? 'Any time' : rough ? parts.find((p) => p.id === partOf(from))!.name : clock(from, true)
  const f = { open, setOpen }
  const own = trained && musclesOf(trained)
  return (
    <div className="asks">
      <div className="facts">
        {own && <Fact {...f} id="what" label={`Trained ${nameFor(own, 2)}`}>{nameFor(own, 1)}</Fact>}
        {!every && <Fact {...f} id="day" label={`Day: ${dayOf(date)}`}>{dayOf(date)}</Fact>}
        <Fact {...f} id="time" label={`Time: ${when}`}>{rough && from !== null ? '~ ' : ''}{when}</Fact>
        {!big && <Fact {...f} id="length" label={`How long: ${minutes ? long(minutes) : 'not said'}`}>{minutes ? long(minutes) : 'How long?'}</Fact>}
        {repeat && <Fact {...f} id="repeat" label="Repeat">{every ? upper(daysText(every)) : 'Once'}</Fact>}
      </div>
      {open === 'what' && own && <div className="choices">{whatsFor('gym', cal.todos.store, today).map((w) => <Choice key={w.name} on={w.muscles!.length === own.length && w.muscles!.every((m) => own.includes(m))} onClick={set({ what: w })}>{w.name}</Choice>)}</div>}
      {open === 'day' && !every && <MonthGrid value={date} today={today} max={did ? today : undefined} busy={cal.busyOn} focus={(cal.asks ?? first) === 'day'} onPick={(d) => set({ date: d })()} />}
      {open === 'time' && (
        <div className="choices">
          {!big && parts.map((p) => <Choice key={p.id} on={rough && from !== null && partOf(from) === p.id} off={!possible(p.id, within)} onClick={set({ part: p.id })}>{p.name}</Choice>)}
          {did && date === today && !trained && <Choice on={false} onClick={set({ part: 'now' })}>Just now</Choice>}
          {!trained && (!did || id === 'todo') && <Choice on={from === null} onClick={set({ part: 'any' })}>Any time</Choice>}
          <Exact value={time ?? (id === 'due' ? '23:59' : '09:00')} label="Exact time" onSet={(t) => set({ hour: minutesOf(t) / 60 })()} />
        </div>
      )}
      {open === 'length' && <div className="choices">{lengths.map((m) => <Choice key={m} on={minutes === m} onClick={set({ minutes: m })}>{long(m)}</Choice>)}</div>}
      {open === 'repeat' && (
        <div className="choices">
          <Choice on={!every} onClick={set({ every: null })}>Once</Choice>
          <Choice on={every?.length === 7} onClick={set({ every: [0, 1, 2, 3, 4, 5, 6] })}>Every day</Choice>
          <Choice on={every?.join() === '1,2,3,4,5'} onClick={set({ every: [1, 2, 3, 4, 5] })}>Weekdays</Choice>
        </div>
      )}
    </div>
  )
}

interface Props {
  stage: Stage
  cal: Calendar
  onGym: (id: string) => void
  /** On the main page: what was changed there says so. */
  home?: () => void
}
const inCalendar = (id: string) => `.calendar-world [data-id="${CSS.escape(id)}"]`

/** Something being put up, or something that is there: its name, when it is, and what you can do with it. */
export function ItemBox({ stage, cal, home, line }: Omit<Props, 'onGym'> & { /** It stands beside the line at the top, which has the words. */ line?: boolean }) {
  const { todos, today, tomorrow, planning, left, taken } = cal
  const { text, draft, aim, picked, store } = todos
  const { laid } = cal
  const [kinds, setKinds] = useState(false)
  /** "Another day" was pressed: the month opens. */
  const [asked, setAsked] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  // At once, so that nothing typed quickly is lost. The name a piece comes with goes as soon as you type.
  useLayoutEffect(() => {
    const el = input.current
    if (!el || cal.asks) return
    el.focus({ preventScroll: true })
    if (taken && el.value === pieceOf(taken).text) el.select()
    else el.setSelectionRange(el.value.length, el.value.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked?.id, aim, taken])

  const r = picked && todos.routineOf(picked)
  /** Between today and tomorrow, it is about where it goes tomorrow. */
  const goes = !!picked && planning && left.some((l) => l.todo.id === picked.id)
  const held = picked && (goes ? { ...picked, date: tomorrow, time: null, did: undefined, rough: undefined } : standing(picked, today))
  const renamed = !!picked && text?.trim() !== picked.text
  const id = laid ? null : picked ? pieceFor(picked.kind, roleOf(picked)) : taken ?? (draft ? pieceFor(draft.kind, draft.role) : null)
  const did = picked ? !!picked.done : draft ? !!draft.past : !!(aim ?? todos.facing)?.done
  const now = draft ?? aim ?? todos.facing ?? { date: today }
  const about: About | null = !id ? null : picked
    ? { id, date: held!.date, time: held!.did?.start ?? held!.time, minutes: held!.did?.minutes ?? held!.minutes, rough: !!held!.rough, did }
    : { id: id === 'other' ? 'todo' : id, date: now.date, time: now.time ?? null, minutes: now.minutes, rough: !!now.rough, did, every: draft?.every ?? aim?.every }
  const big = id === 'exam' || id === 'due'

  /** Your own subjects and workouts, to save typing. Once it has a name of its own they are gone. */
  const ideas = () => {
    if (picked || !id || !(taken || (id === 'gym' && did)) || id === 'todo' || id === 'other' || id === 'class' || id === 'meal') return []
    const list = whatsFor(id, store, today).map((w) => (big ? { ...w, text: `${w.name} ${calls[id]![0]}` } : w))
    const said = text?.trim().toLowerCase() ?? ''
    const plain = !said || said === pieceOf(id).text.toLowerCase() || list.some((w) => w.text.toLowerCase() === said || (big && called(id, said).of === w.name.toLowerCase()))
    if (!plain && !(id === 'gym' && did && cal.muscles)) return []
    return list.map((w) => ({ w, on: w.text.toLowerCase() === said }))
  }
  const list = ideas()
  const other = laid ? undefined : clash(cal)
  const all = laid?.strokes.reduce((sum, s) => sum + s.minutes, 0) ?? 0
  const things = laid ? allOf(laid) : []
  const change = (c: Change) => {
    if (picked) {
      cal.change(c)
      home?.()
    } else cal.refine(c)
  }
  const close = () => cal.drop()
  const strange = draft && (draft.dates || (draft.every && !aim?.every))
  const spots = pieces.filter((p) => (p.in as readonly string[]).includes((aim ?? todos.facing)?.done ? 'did' : 'plan') && p.id !== 'class' && p.id !== 'meal')
  const remove = () => { todos.remove(picked!); home?.() }
  const body = (
      <form
        className="box" data-line={line || undefined} data-piece={id ?? undefined} data-laid={!!laid || undefined} onSubmit={(e) => {
          e.preventDefault()
          if (picked && home) {
            todos.add()
            home()
          } else cal.putUp()
        }}
      >
        {line ? id && <button type="button" className="box-kind" aria-label="It is something else" title="Something else?" {...still} onClick={() => setKinds(!kinds)}><Tile id={id} kind={draft?.kind ?? todos.kind ?? 'plain'} /></button> : <div className="box-name">
          {id && (picked
            ? <Tile id={id} kind={picked.kind} />
            : <button type="button" className="box-kind" aria-label="It is something else" title="Something else?" {...still} onClick={() => setKinds(!kinds)}><Tile id={id} kind={draft?.kind ?? todos.kind ?? 'plain'} /></button>)}
          <input
            ref={input} data-todo value={text ?? ''} maxLength={picked ? 160 : 400} spellCheck={false} autoComplete="off" aria-label={picked ? 'Its name' : 'What it is'} placeholder={id === 'exam' ? 'Which exam?' : id === 'due' ? 'Which one?' : 'What is it?'} onChange={(e) => todos.setText(e.target.value)}
            onKeyDown={(e) => {
              const el = e.currentTarget
              if (e.key !== 'Delete' || !picked || renamed || el.selectionStart !== el.value.length || el.selectionEnd !== el.value.length) return
              e.preventDefault()
              remove()
            }}
          />
          <Close onClick={close} />
        </div>}
        {laid && (
          <>
            <p>{laid.strokes.length > 0 && <><b>{laid.strokes.length === 1 ? 'One thing' : `${laid.strokes.length} things`}, {long(all)}</b>{laid.loose.length > 0 && <>, and </>}</>}{laid.loose.length > 0 && <>{laid.loose.map((x) => x.text).join(', ')} any time</>}{laid.strokes.length + laid.loose.length > 0 && <>{laid.date !== today && `, ${onDay(laid.date, today)}`}. </>}{laid.kept.length > 0 && <>{laid.kept.map((x, i) => <Fragment key={i}>{i ? ', ' : ''}<b>{x.text}</b>, {x.every ? daysText(x.every) : x.dates ? listed(x.dates, x, today) : whenText(x, today)}</Fragment>)}. </>}{laid.strokes.length > 0 && <span className="laid-pull">Pull one, and what follows it comes along.</span>}</p>
            {things.some((x) => x.past) && things.some((x) => !x.past) && <p>{saidOf(laid, today)[0]}</p>}
            {laid.nots.length > 0 && <p>“{laid.nots.join(', ')}” isn’t kept: it didn’t happen.</p>}
            {laid.left.length > 0 && <p>Stays in the line: “{laid.left.join(', ')}”. A night is written in Daily.</p>}
            <div className="acts"><button type="submit" className="solid" {...still}>{things.every((s) => s.past) ? (things.length === 1 ? 'I did this' : 'I did these') : things.length === 1 ? 'Add' : `Add ${things.length}`}</button></div>
          </>
        )}
        {!laid && todos.why && <p role="status">{todos.why}</p>}
        {!laid && !id && !picked && aim && <p>{upper(whenText({ ...aim, time: aim.time ?? null }, today))}</p>}
        {!laid && (!id || kinds) && !picked && !todos.why && <div className="choices kinds">{spots.map((p) => <button key={p.id} type="button" className="choice" aria-pressed={p.id === id} style={inkOf(p.kind)} {...still} onClick={() => { setKinds(false); cal.turn(p.id) }}><Icon id={p.id} kind={p.kind} /><span>{p.name}</span></button>)}</div>}
        {id === 'gym' && did && !picked && !cal.muscles && <p>What did you train?</p>}
        {list.length > 0 && !kinds && <div className="choices ideas">{fitting(list).map(({ w, on }) => <Choice key={w.name} on={on} onClick={() => cal.refine({ what: w })}>{w.name}</Choice>)}</div>}
        {laid ? null : strange
          ? <p>{upper(draft.every ? `${daysText(draft.every)}${draft.time ? whenText({ ...draft, date: today }, today).replace(/^(?:today|tonight)/, '') : ''}` : listed(draft.dates!, draft, today))}</p>
          : renamed && draft ? <p>{upper(whenText(draft, today))}</p>
            : about && <Facts key={`${picked?.id ?? id} ${asked}`} first={asked ? 'day' : null} cal={cal} about={about} apply={change} repeat={!picked && !did && id === 'todo'} />}
        {picked && !picked.done && !big && !renamed && (
          <div className="box-steps">
            {picked.steps?.map((x, i) => (
              <span key={i} className="box-step" data-done={x.done || undefined}>
                <button type="button" aria-pressed={x.done} aria-label={`${x.text} is ${x.done ? 'not done after all' : 'done'}`} {...still} onClick={() => todos.tickStep(picked, i)}><Check on={x.done} size={18} /></button>
                <span>{x.text}</span>
                <button type="button" className="step-out" aria-label={`Take out ${x.text}`} {...still} onClick={() => todos.setSteps(picked, picked.steps!.filter((_, j) => j !== i), `${x.text}, no step any more.`, `${x.text} is a step again.`)}><svg width={10} height={10} viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2L12 12M12 2L2 12" /></svg></button>
              </span>
            ))}
            <FirstStep cal={cal} todo={picked} />
          </div>
        )}
        {picked && !renamed && linkNow(picked) && <p className="box-opens"><Opens link={linkNow(picked)} /></p>}
        {r && <p>{upper(daysText(r.days))}. A change is only for this day.</p>}
        {(!picked || renamed) && other && <p>{other}</p>}
        {(picked || id) && <div className="acts">
          {!picked ? <button type="submit" className="solid" {...still} disabled={!draft}>{did ? 'I did this' : 'Add'}</button>
            : renamed ? <button type="submit" className="solid" {...still}>Save</button> : (
              <>
                {id !== 'exam' && !goes && <button type="button" className="solid" onClick={() => { if (home) { todos.finish(picked); home(); return close() } cal.tick(picked); if (picked.kind !== 'gym' || picked.done) close() }}>{picked.done ? 'Not done' : 'Done'}</button>}
                {big && !home && cal.exams.some((e) => e.todo.id === picked.id) && <button type="button" className="act" onClick={() => cal.setHold('study')}>Find study time</button>}
                {!big && !picked.done && !r && held!.date <= today && <button type="button" className="act" onClick={() => { todos.move(held!, { date: tomorrow, time: held!.time, ...(held!.rough ? { rough: true } : {}) }); close(); home?.() }}>Tomorrow</button>}
                {!big && !picked.done && !r && !held!.time && <button type="button" className="act" onClick={() => setAsked((n) => n + 1)}>Another day</button>}
                {!big && !home && held!.time && <button type="button" className="act" onClick={() => cal.setHold('move')}>Move</button>}
                <button type="button" className="act" onClick={remove}>{r ? 'Not this day' : 'Delete'}</button>
                {r && <button type="button" className="act" onClick={() => { todos.stop(r); home?.() }}>Stop for good</button>}
              </>
            )}
        </div>}
      </form>
  )
  if (line) return body
  return (
    <Bubble
      stage={stage} subject={picked?.id ?? 'new'} label={picked ? picked.text : 'Something new'} onAway={(at) => {
        // Open air is answered by the Calendar: what is new goes there, and what is there is put down.
        if (at.closest('.air')) return
        if (picked ? !at.closest('.pull, .tick, .bar-tick') : !at.closest('.cal-line, header') && (!text?.trim() || (taken && text === pieceOf(taken).text))) close()
      }}
      selector={picked ? `${inCalendar(picked.id)}, .dl [data-id="${CSS.escape(picked.id)}"]` : laid ? '.calendar-world .laid-frame' : '.calendar-world .bar.ghost[data-sure], .calendar-world .task.ghost, .calendar-world .mini-task.ghost'}
    >
      {body}
    </Bubble>
  )
}
/** As many as there is room for in two lines, the chosen one always among them. */
function fitting<T extends { w: { name: string }; on: boolean }>(list: T[]): T[] {
  let left = 640
  return list.filter((x) => {
    left -= x.w.name.length * 8.5 + 34
    return left > 0 || x.on
  })
}

/** A workout that is there. */
export function WorkoutBox({ stage, cal, workout: w, onGym }: Props & { workout: Workout }) {
  const name = nameFor(musclesOf(w), 2)
  return (
    <Bubble stage={stage} subject={w.id} label={name} selector={inCalendar(w.id)} onAway={(at) => { if (!at.closest('.air, .pull')) cal.drop() }}>
      <div className="box">
        <div className="box-name"><Tile id="gym" kind="gym" /><h2>{name}</h2><Close onClick={cal.drop} /></div>
        <Facts cal={cal} about={{ id: 'gym', date: w.date, time: w.start, minutes: w.minutes, rough: !!w.rough, did: true }} apply={cal.change} trained={w} />
        <div className="acts">
          <button type="button" className="act" onClick={() => cal.setHold('move')}>Move</button>
          <button type="button" className="act" onClick={() => { cal.drop(); cal.todos.act([step('workouts', w, null)], `${name} deleted.`, `${name} is back.`) }}>Delete</button>
          <button type="button" className="act" onClick={() => onGym(w.id)}>Open in Gym</button>
        </div>
      </div>
    </Bubble>
  )
}
/** One class on one day. */
export function LessonBox({ stage, cal, lesson: l, date }: { stage: Stage; cal: Calendar; lesson: Lesson; date: string }) {
  const off = l.off.includes(date)
  return (
    <Bubble stage={stage} subject={`${l.id}-${date}`} label={l.name} selector={inCalendar(l.id)} onAway={(at) => { if (!at.closest('.air')) cal.drop() }}>
      <div className="box">
        <div className="box-name"><Tile id="class" kind="plain" /><h2>{l.name}</h2><Close onClick={cal.drop} /></div>
        <p>{aboutLesson(l)}</p>
        <div className="acts">
          <button type="button" className="act" onClick={() => cal.cancelClass(l, date)}>{off ? `On after all` : `Not ${onDay(date, cal.today)}`}</button>
          <button type="button" className="act" onClick={() => { cal.show('timetable'); cal.timetable.pick(l) }}>Change</button>
          <button type="button" className="act" onClick={() => { cal.drop(); cal.timetable.remove(l) }}>Delete class</button>
        </div>
      </div>
    </Bubble>
  )
}
/** The line about a day, once you said how it was. */
export function LineBox({ stage, cal, date }: { stage: Stage; cal: Calendar; date: string }) {
  const { note } = cal.days.on(date)
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => input.current?.focus({ preventScroll: true }), [date])
  const close = () => cal.setNoting(null)
  return (
    <Bubble stage={stage} subject={`line-${date}`} label="A line about the day" selector=".skies button[aria-pressed='true']" onAway={(at) => { if (!at.closest('.skies, .air')) close() }}>
      <form className="box" onSubmit={(e) => { e.preventDefault(); cal.setLine(date, input.current!.value) }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close() } }}>
        <div className="box-name"><input ref={input} defaultValue={note?.text ?? ''} maxLength={400} spellCheck={false} autoComplete="off" aria-label="A line about the day" placeholder="A line about it?" /><Close onClick={close} /></div>
        <div className="acts">
          <button type="submit" className="solid">Keep it</button>
          {note && <button type="button" className="act" onClick={() => cal.clearSky(date)}>Remove it</button>}
        </div>
      </form>
    </Bubble>
  )
}

const WEEK = [1, 2, 3, 4, 5, 6, 0]
/** A class or days off in the timetable, new or there already. */
export function TimetableBox({ stage, cal }: { stage: Stage; cal: Calendar }) {
  const { timetable: tt, today } = cal
  const { about, picked, rest, reads } = tt
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState<string | null>(null)
  const key = picked?.id ?? rest?.id ?? 'new'
  useLayoutEffect(() => {
    const el = input.current!
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
  }, [key])
  const read = reads[0]?.read
  const set = (c: Parameters<typeof tt.fill>[0]) => () => { setOpen(null); tt.fill(c) }
  const from = about?.start ? minutesOf(about.start) / 60 : null
  const f = { open, setOpen }
  return (
    <Bubble
      stage={stage} subject={key} label={picked?.name ?? rest?.text ?? 'A new class'} selector=".school-class.ghost, .school-class[data-picked], .terms [data-picked]"
      onAway={(at) => { if (!at.closest('header') && (picked || rest || !tt.text?.trim())) tt.cancel() }}
    >
      <form className="box" onSubmit={(e) => { e.preventDefault(); tt.add() }}>
        <div className="box-name">
          <input
            ref={input} data-lesson value={tt.text ?? ''} maxLength={200} spellCheck={false} autoComplete="off" aria-label="A class or a break" placeholder={about?.off ? 'Winter break' : 'Which class?'} onChange={(e) => tt.setText(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text').replace(/\r/g, '').trim()
              if (!pasted.includes('\n')) return
              e.preventDefault()
              tt.setText(pasted)
            }}
          />
          <Close onClick={tt.cancel} />
        </div>
        {!about ? <p>{read?.what === 'class' && read.slots.map((s) => aboutLesson({ ...s, name: read.name } as never)).join('. ')}</p> : about.off ? (
          <div className="facts asks">
            <DateToken value={about.off.from} text={monthDay(about.off.from, today)} label="First day off" today={today} onSet={(d) => tt.fill({ off: { from: d, until: about.off!.until < d ? d : about.off!.until } })} /> to{' '}
            <DateToken value={about.off.until} text={monthDay(about.off.until, today)} label="Last day off" today={today} min={about.off.from} onSet={(d) => tt.fill({ off: { from: about.off!.from, until: d } })} />
          </div>
        ) : (
          <div className="asks">
            <div className="choices week">{WEEK.map((d) => <Choice key={d} on={about.days.includes(d)} onClick={() => tt.fill({ days: about.days.includes(d) ? about.days.filter((x) => x !== d) : [...about.days, d].sort() })}>{fromKey(addDays('2026-03-01', d)).toLocaleDateString(undefined, { weekday: 'short' })}</Choice>)}</div>
            <div className="facts">
              <Fact {...f} id="time" label="When it starts">{from === null ? 'Starts at?' : clock(from, true)}</Fact>
              <Fact {...f} id="length" label="How long it is">{long(about.minutes)}</Fact>
              <input className="room-field" data-lesson value={about.place} placeholder="Room" maxLength={40} spellCheck={false} autoComplete="off" aria-label="Room" onChange={(e) => tt.fill({ place: e.target.value })} />
            </div>
            {open === 'time' && <div className="choices">{[8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((h) => <Choice key={h} on={from === h} onClick={set({ start: timeOf(h * 60) })}>{clock(h, true).replace(/:00/, '')}</Choice>)}<Exact value={about.start ?? '09:00'} label="Another start" onSet={(start) => set({ start })()} /></div>}
            {open === 'length' && <div className="choices">{[60, 90, 120, 180].map((m) => <Choice key={m} on={about.minutes === m} onClick={set({ minutes: m })}>{long(m)}</Choice>)}</div>}
          </div>
        )}
        {read?.what === 'break' && !about?.off && <p>{breakDates({ ...read } as never, today)}</p>}
        <div className="acts">
          <button type="submit" className="solid" {...still} disabled={!read}>{picked || rest ? 'Save' : 'Add'}</button>
          {(picked || rest) && <button type="button" className="act" onClick={tt.drop}>Delete</button>}
        </div>
      </form>
    </Bubble>
  )
}

/** Whatever is open in the Calendar, in its one small box. */
export function Boxes(props: Omit<Props, 'home'> & { /** In a narrow window it lies in a sheet, and what is written too. */ sheet?: boolean }) {
  const { cal, stage } = props
  const { picked, todos } = cal
  if (cal.view === 'timetable') return cal.timetable.text !== null && !cal.timetable.text.includes('\n') ? <TimetableBox stage={stage} cal={cal} /> : null
  if (cal.hold) return null
  if (cal.noting) return <LineBox stage={stage} cal={cal} date={cal.noting} />
  if (todos.text !== null) return todos.picked || cal.beside || props.sheet ? <ItemBox {...props} /> : null
  const workout = picked?.what === 'workout' && todos.store.workouts.find((x) => x.id === picked.workout.id)
  if (workout) return <WorkoutBox {...props} workout={workout} />
  return picked?.what === 'lesson' ? <LessonBox stage={stage} cal={cal} lesson={picked.lesson} date={picked.date} /> : null
}
