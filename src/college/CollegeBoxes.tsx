import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Fact, still } from '../calendar/Answers'
import { Bubble } from '../calendar/Bubble'
import { MonthGrid } from '../calendar/MonthGrid'
import { dayText } from '../data/dates'
import { LIMITS, type Mark } from '../data/format'
import { Cross } from '../desk/kit'
import { byTab } from '../health/useDays'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { fitsScale, MOST_GRADES, USUAL, type Grade } from './grades'
import { own, subjectIn } from './read'
import { SemesterWords } from './Semester'
import { besideClass } from './Under'
import { isRest, stepOf, type Course } from './sums'
import type { Block } from './blocks'
import type { College, Picked } from './useCollege'

/** The one small box beside what you clicked: a mark, a subject, a grade, an earlier semester, or a new subject. */
export function CollegeBoxes({ stage, it }: { stage: Stage; it: College }) {
  const { picked } = it
  const root = document.querySelector('.stage')
  if (!picked || !root) return null
  // Beside the pages and not in this one, so that it stands above the words at the top left.
  return createPortal(<div className="on-desk of-college college-boxes"><CollegeBox key={JSON.stringify(picked)} stage={stage} it={it} picked={picked} /></div>, root)
}
/** What is in it, for a narrow window too. */
export function CollegeBox({ stage, it, picked }: { stage: Stage; it: College; picked: Picked }) {
  const { courses, store } = it
  /** With the keyboard you go into the box, and back to where you were. */
  const [was] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => {
    if (!byTab()) return
    const box = document.querySelector('.college-boxes .bubble')
    if (box && !box.contains(document.activeElement)) box.querySelector<HTMLElement>('input, .fact, .act')?.focus({ preventScroll: true })
    return () => { if (byTab() && was?.isConnected) was.focus({ preventScroll: true }) }
  }, [was])
  const by = (key: string | null) => courses.find((c) => c.key === key)
  const box = (subject: string, selector: string, label: string, children: React.ReactNode) => (
    <Bubble stage={stage} subject={subject} selector={selector} label={label} onAway={() => it.setPicked(null)}>{children}</Bubble>
  )
  const id = (x: string) => CSS.escape(x)
  if (picked.is === 'mark') {
    const m = store.marks.find((x) => x.id === picked.id)
    const c = m && courses.find((x) => x.marks.includes(m))
    return m && c ? box(m.id, `.college-world [data-mark="${id(m.id)}"], .college-world .cl-block[data-on]`, m.name, <MarkBox it={it} mark={m} course={c} />) : null
  }
  if (picked.is === 'rest') {
    const c = by(picked.key)
    return c ? box(`rest${c.key}`, '.college-world .cl-mark[data-rest], .college-world .cl-block[data-on]', `A mark in ${c.name}`, <NewMark it={it} course={c} called={picked.name} part={picked.part} />) : null
  }
  if (picked.is === 'day') {
    const c = by(picked.key)
    const b = c && it.blocks.get(c.key)?.find((x) => x.id === picked.part)
    return c && b ? box(`day${b.id}`, '.college-world [data-day-of]', `When ${b.name} is`, <DayBox it={it} course={c} block={b} />) : null
  }
  if (picked.is === 'semester') return box('semester', '.college-world .semester-say', 'What the semester is made of', <div className="box"><div className="box-name"><h2>{it.over ? 'That semester' : 'This semester'}</h2><Close it={it} /></div><SemesterWords it={it} /></div>)
  if (picked.is === 'grade') return box(`grade${picked.at}${picked.key}`, `.college-world [data-grade="${picked.at}"]`, 'A grade', <GradeBox it={it} at={picked.at} course={by(picked.key) ?? null} />)
  if (picked.is === 'term') {
    const t = store.terms.find((x) => x.id === picked.id)
    return t ? box(t.id, `.college-world [data-term="${id(t.id)}"]`, t.name, <TermBox it={it} id={t.id} />) : null
  }
  return box('new', '.college-world .add-subject', 'A new subject', <NewSubject it={it} />)
}

const Close = ({ it }: { it: College }) => <button type="button" className="bubble-close" aria-label="Close" onClick={() => it.setPicked(null)}><Cross /></button>

/** The name of something. It counts when you leave it or press Enter. */
export function Name({ value, label, fixed, onSet }: { value: string; label: string; fixed?: boolean; onSet: (name: string) => void }) {
  const [text, setText] = useState(value)
  const left = useRef(false)
  useEffect(() => setText(value), [value])
  if (fixed) return <h2>{value}</h2>
  return (
    <input
      value={text} maxLength={80} spellCheck={false} autoComplete="off" aria-label={label} onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        if (!left.current && text.trim() && text.trim() !== value) onSet(text.trim())
        else setText(value)
        left.current = false
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        left.current = e.key === 'Escape'
        e.currentTarget.blur()
      }}
    />
  )
}

/** A number in a sentence. Type over it, step it with the arrow keys, or pull it sideways. It counts when you let go or leave it. */
export function Dial({ value, label, least, most, step, onSet, focus, live }: { value: number | null; label: string; least: number; most: number; step: number; onSet: (value: number | null) => void; focus?: boolean; live?: boolean }) {
  const [text, setText] = useState<string | null>(null)
  const el = useRef<HTMLInputElement>(null)
  const left = useRef(false)
  const shown = text ?? (value === null ? '' : own(value))
  const fit = (n: number) => clamp(Math.round(n * 100) / 100, least, most)
  const read = (t: string) => t.replace(',', '.').match(/-?\d+(?:\.\d+)?|-?\.\d+/)?.[0]
  useEffect(() => { if (focus) el.current?.focus({ preventScroll: true }) }, [focus])
  const settle = () => {
    if (!left.current && text !== null) {
      const n = read(text)
      if (n !== undefined && fit(Number(n)) !== value) onSet(fit(Number(n)))
      else if (!text.trim() && value !== null) onSet(null)
    }
    left.current = false
    setText(null)
  }
  const write = (t: string) => {
    setText(t)
    if (live) onSet(read(t) === undefined ? null : fit(Number(read(t))))
  }
  return (
    <input
      ref={el} className="dial" inputMode="decimal" autoComplete="off" aria-label={label} value={shown} placeholder="–" style={{ width: Math.max(38, shown.length * 9 + 20) }}
      onFocus={(e) => e.target.select()} onChange={(e) => write(e.target.value)} onBlur={settle}
      onKeyDown={(e) => {
        const by = { ArrowUp: step, ArrowDown: -step }[e.key]
        if (by) {
          e.preventDefault()
          write(own(fit(Number(read(shown) ?? 0) + by)))
        } else if (e.key === 'Enter' || e.key === 'Escape') {
          // What is new is added with Enter. Everything else is taken when you leave the field.
          if (live && e.key === 'Enter') return
          e.preventDefault()
          e.stopPropagation()
          left.current = e.key === 'Escape'
          e.currentTarget.blur()
        }
      }}
      onDragStart={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button || document.activeElement === el.current) return
        // A press may be the start of a pull. Only a click goes into the field.
        e.preventDefault()
        const start = { x: e.clientX, value: value ?? 0 }
        let to: number | null = null
        const move = (ev: PointerEvent) => {
          if (to === null && Math.abs(ev.clientX - start.x) < 5) return
          if (to === null) document.documentElement.classList.add('pulling-dial')
          to = fit(start.value + Math.round((ev.clientX - start.x) / 5) * step)
          setText(own(to))
          if (live) onSet(to)
        }
        const end = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', end)
          window.removeEventListener('pointercancel', end)
          document.documentElement.classList.remove('pulling-dial')
          if (to === null) return el.current?.focus({ preventScroll: true })
          setText(null)
          if (to !== value) onSet(to)
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', end)
        window.addEventListener('pointercancel', end)
      }}
    />
  )
}

/** The day of a test. It is in the Calendar and on Home too. */
function DayBox({ it, course: c, block: b }: { it: College; course: Course; block: Block }) {
  const was = it.dayOf(c, b)
  const date = was?.date ?? b.mark?.date ?? null
  return (
    <div className="box">
      <div className="box-name"><h2>{b.name}</h2><Close it={it} /></div>
      <MonthGrid value={date} today={it.today} focus={byTab()} onPick={(d) => { it.putDay(c, b, b.group ? b.group.one : b.name, d); it.setPicked(null) }} />
      <div className="acts">{date ? <button type="button" className="act" {...still} onClick={() => { it.putDay(c, b, b.name, null); it.setPicked(null) }}>No day</button> : <p>It goes into your Calendar too.</p>}</div>
    </div>
  )
}

function MarkBox({ it, mark: m, course }: { it: College; mark: Mark; course: Course }) {
  const [open, setOpen] = useState<string | null>(null)
  const part = it.sums.get(course.key)!.parts.find((p) => p.id === m.id)!
  const { today } = it
  const f = { open, setOpen }
  const its = { id: m.id, parts: [part] }
  const on = it.dayOf(course, its)?.date ?? m.date ?? null
  const date = on ? dayText(on, today) : 'No day'
  const beside = m.got !== null ? besideClass(m.got, m.avg) : null
  return (
    <div className="box">
      <div className="box-name"><Name value={m.name} label="Its name" onSet={(name) => it.changeMark(m, { name })} /><Close it={it} /></div>
      <p className="says">
        <span>Got <Dial value={m.got} label="What you got" least={-10_000} most={m.most * 2} step={stepOf(m.most)} focus={m.got === null} onSet={(got) => { it.changeMark(m, { got }); if (got !== null) it.suppose(m.id, null) }} />
        of <Dial value={m.most} label="Out of" least={0.5} most={10_000} step={5} onSet={(most) => most !== null && most > 0 && it.changeMark(m, { most, got: m.got === null ? null : Math.min(m.got, most * 2) })} /></span>
        {!part.group && <span>Counts <Dial value={m.weight} label="How much it counts, of 100" least={0} most={100} step={1} onSet={(weight) => weight !== null && it.changeMark(m, { weight })} />%</span>}
        <span>The class got <Dial value={m.avg ?? null} label="The average of the class" least={0} most={m.most * 2} step={stepOf(m.most)} onSet={(avg) => it.changeMark(m, { avg })} /></span>
      </p>
      {beside && <p>{beside.replace(/^class [\d.]+, you /, 'You are ').replace('are the same', 'are right at the average')}{/above|below/.test(beside) && ' the average'}.</p>}
      <div className="facts"><Fact {...f} id="day" label={`When it is: ${date}`}>{date}</Fact>{open === 'day' && on && <button type="button" className="quiet" onClick={() => { it.putDay(course, its, m.name, null); setOpen(null) }}>No day</button>}</div>
      {open === 'day' && <MonthGrid value={on} today={today} onPick={(d) => { it.putDay(course, its, m.name, d); setOpen(null) }} />}
      <div className="acts">
        {part.sup !== null && <button type="button" className="solid" {...still} onClick={() => it.real(part)}>I really got {own(part.sup)}</button>}
        {part.sup !== null && <button type="button" className="act" {...still} onClick={() => { const { [m.id]: _, ...now } = it.ifs; it.setIfs(now); it.supposed(course, it.ifs, now) }}>Suppose nothing</button>}
        <button type="button" className="act" {...still} onClick={() => it.dropMark(m)}>Delete</button>
      </div>
    </div>
  )
}

/** What isn't said yet becomes a mark. What it counts is what is left, until you say less. One of a group counts what all of them do. */
function NewMark({ it, course, called = '', part }: { it: College; course: Course; called?: string; part?: string }) {
  const { unsaid, parts } = it.sums.get(course.key)!
  const slot = parts.find((p) => p.id === part && p.group && !isRest(p)) ?? null
  const [name, setName] = useState(called)
  const [got, setGot] = useState<number | null>(slot?.sup ?? null)
  const [most, setMost] = useState<number | null>(slot?.most ?? null)
  const [weight, setWeight] = useState<number | null>(unsaid)
  const [avg, setAvg] = useState<number | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (!slot) input.current?.focus({ preventScroll: true }) }, [])
  const out = most ?? (slot ? null : weight)
  const fine = !!name.trim() && (!!slot || !!weight) && !!out && (got === null || got <= out * 2)
  const twice = course.marks.some((m) => m.name.toLowerCase() === name.trim().toLowerCase())
  const save = () => {
    it.setPicked(null)
    it.putMark(course, { name: name.trim().replace(/^./, (x) => x.toUpperCase()), got, most: out!, weight: slot ? 0 : weight!, ...(slot ? { group: slot.group } : {}), ...(avg === null ? {} : { avg }) }, null)
    if (slot) it.suppose(slot.id, null)
  }
  return (
    <form className="box" onSubmit={(e) => { e.preventDefault(); if (fine && !twice) save() }}>
      <div className="box-name"><input ref={input} value={name} maxLength={80} placeholder="Quiz 1, midsem, lab" spellCheck={false} autoComplete="off" aria-label="Its name" onChange={(e) => setName(e.target.value)} /><Close it={it} /></div>
      <p className="says">
        <span>Got <Dial live focus={!!slot} value={got} label="What you got" least={-10_000} most={10_000} step={0.5} onSet={setGot} />
        of <Dial live value={out} label="Out of" least={0.5} most={10_000} step={5} onSet={setMost} /></span>
        {!slot && <span>Counts <Dial live value={weight} label="How much it counts, of 100" least={0} most={100} step={1} onSet={setWeight} />%</span>}
        <span>The class got <Dial live value={avg} label="The average of the class" least={0} most={10_000} step={0.5} onSet={setAvg} /></span>
      </p>
      <p>{twice ? 'There is one with that name already.' : got === null ? 'Leave empty what you don’t know yet.' : slot ? `One of ${course.subject?.groups?.find((g) => g.id === slot.group)?.name.toLowerCase() ?? 'them'}.` : weight !== null && weight > unsaid ? `Only ${own(unsaid)} of 100 are left.` : `${course.name}, ${own(unsaid)} of 100 not said yet.`}</p>
      <div className="acts"><button type="submit" className="solid" disabled={!fine || twice}>Add</button></div>
    </form>
  )
}

function GradeBox({ it, at, course }: { it: College; at: number; course: Course | null }) {
  const { scale } = it
  const g = scale[at]
  if (!g) return null
  const cuts = course?.cuts ?? scale.map((x) => x.from)
  const put = (to: Grade[], words: string) => { if (fitsScale(to)) it.setScale(to, words) }
  const swap = (by: Partial<Grade>) => scale.map((x, i) => (i === at ? { ...x, ...by } : x))
  const more = () => {
    const under = scale[at + 1]?.from ?? 0
    const name = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'E', 'F'].find((n) => !scale.some((x) => x.name === n))
    if (!name || g.from - under < 2) return
    const fresh = { name, points: Math.round(((g.points + (scale[at + 1]?.points ?? 0)) / 2) * 10) / 10, from: Math.round((g.from + under) / 2) }
    put([...scale.slice(0, at + 1), fresh, ...scale.slice(at + 1)], `${name} stands below ${g.name}. Click it to change it.`)
    it.setPicked({ is: 'grade', at: at + 1, key: null })
  }
  return (
    <div className="box">
      <div className="box-name"><Name value={g.name} label="The grade" fixed={!!course} onSet={(name) => put(swap({ name: name.replace(/[\s,]/g, '').slice(0, 4) }), `${g.name} is called ${name} now.`)} /><Close it={it} /></div>
      <p className="says">
        <span>Begins at <Dial value={cuts[at]} label="Begins at, of 100" least={0} most={100} step={1} onSet={(n) => n !== null && it.bend(course?.key ?? null, at, n, true)} /> of 100</span>
        {!course && <span>Is <Dial value={g.points} label="Grade points" least={0} most={LIMITS.points} step={1} onSet={(points) => points !== null && put(swap({ points }), `${g.name} is ${own(points)} points.`)} /> points</span>}
      </p>
      <p>{course ? `Only in ${course.name}.${course.own ? '' : it.guess ? ' A guess until you set it.' : ''}` : it.guess ? 'In every subject without its own cut-offs. A guess until you set it.' : 'In every subject without its own cut-offs.'}</p>
      <div className="acts">
        {course && <button type="button" className="act" {...still} onClick={() => it.setPicked({ is: 'grade', at, key: null })}>In every subject</button>}
        {course?.own && <button type="button" className="act" {...still} onClick={() => { it.setPicked(null); it.changeSubject(course, { cuts: undefined }, `${course.name} has the usual cut-offs again.`, `${course.name} has its own cut-offs again.`) }}>Use the usual ones</button>}
        {!course && scale.length < MOST_GRADES && <button type="button" className="act" {...still} onClick={more}>Add one below</button>}
        {!course && scale.length > 2 && <button type="button" className="act" {...still} onClick={() => { it.setPicked(null); put(scale.filter((_, i) => i !== at), `${g.name} is gone.`) }}>Delete</button>}
        {!course && !it.guess && <button type="button" className="act" {...still} onClick={() => { it.setPicked(null); it.setScale(null, `The usual grades again, ${USUAL[0].name} from ${USUAL[0].from}.`) }}>Start over</button>}
      </div>
    </div>
  )
}

function TermBox({ it, id }: { it: College; id: string }) {
  const t = it.store.terms.find((x) => x.id === id)!
  const inside = it.store.semesters.some((s) => s.id === id)
  const best = Math.max(10, ...it.scale.map((g) => g.points))
  return (
    <div className="box">
      <div className="box-name"><Name value={t.name} label="Its name" onSet={(name) => it.putTerm({ ...t, name: name.slice(0, 60) }, t)} /><Close it={it} /></div>
      <p className="says">
        <span>Average <Dial value={t.points} label="Average" least={0} most={best} step={0.1} onSet={(points) => points !== null && it.putTerm({ ...t, points }, t)} /></span>
        <span>From <Dial value={t.credits} label="Credits" least={0} most={1000} step={1} onSet={(credits) => credits !== null && it.putTerm({ ...t, credits }, t)} /> credits</span>
      </p>
      <div className="acts">
        {inside && <button type="button" className="act" {...still} onClick={() => it.into(id)}>Open its subjects</button>}
        <button type="button" className="act" {...still} onClick={() => it.dropTerm(t)}>Delete</button>
      </div>
    </div>
  )
}

function NewSubject({ it }: { it: College }) {
  const [name, setName] = useState('')
  const [credits, setCredits] = useState<number | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus({ preventScroll: true }), [])
  const typed = subjectIn(name)
  const words = typed.name.replace(/^./, (x) => x.toUpperCase())
  const has = typed.credits !== null && typed.credits <= LIMITS.credits ? typed.credits : credits
  const twice = it.courses.some((c) => c.key === words.toLowerCase())
  return (
    <form className="box" onSubmit={(e) => { e.preventDefault(); if (!words || twice) return; it.setPicked(null); it.addSubject(words, has) }}>
      <div className="box-name"><input ref={input} value={name} maxLength={80} placeholder="Design project" spellCheck={false} autoComplete="off" aria-label="Its name" onChange={(e) => setName(e.target.value)} /><Close it={it} /></div>
      <p className="says"><span>Has <Dial live value={has} label="Credits" least={0} most={LIMITS.credits} step={1} onSet={(n) => { setCredits(n); if (typed.credits !== null) setName(typed.name) }} /> credits</span></p>
      <p>{twice ? 'There is one with that name already.' : 'For something without a class. The names in your timetable are here by themselves.'}</p>
      <div className="acts">
        <button type="submit" className="solid" disabled={!words || twice}>Add</button>
        {it.outs.map((s) => <button key={s.id} type="button" className="act" {...still} onClick={() => { it.setPicked(null); it.bringBack(s) }}>Bring back {s.name}</button>)}
      </div>
    </form>
  )
}
