import './college-small.css'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { examNote, examWhen } from '../calendar/say'
import { gripOf, piecesOf, pulledTo, takenAt } from '../college/beam'
import { gradeWords, labelOf } from '../college/Beams'
import { CollegeBox } from '../college/CollegeBoxes'
import { About, Older, Overall, Studied, Write } from '../college/CollegePanel'
import { ifText, num, own, within } from '../college/read'
import { studiedText, useStudyBars } from '../college/studyBars'
import { valueOf, type Course, type Ifs, type Part, type Sum } from '../college/sums'
import { Topics } from '../college/Topics'
import type { College } from '../college/useCollege'
import { useNudge } from '../college/useNudge'
import { Empty, Plus, Way } from '../desk/kit'
import { clamp } from '../motion'
import { along } from './along'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { grasp, roomFor } from './narrow'
import { Sheet } from './Sheet'
import { SmallSemesters } from './SmallSemesters'
import { ClassLine } from './SmallTimetable'
import { Strip } from './Strip'
import { byFinger, pageWidth } from './touch'

/** What both sides of the page take away. */
const SIDES = 32
/** How near a finger has to be to the end of a part to mean that end. */
const NEAR = 15

/**
 * College in a narrow window. Every subject is a beam as wide as the page, on the scale that stands above them. What isn't
 * known yet is pulled right there; a tap opens the subject, with its marks one under the other, each to be pulled by itself.
 */
export function SmallCollege({ world }: { world: World }) {
  const { college: it } = world
  const { view, shown, courses } = it
  const page = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  // A subject begins at its top, and coming back you are where you were.
  const list = useRef(0)
  const was = useRef(it.open)
  useEffect(() => {
    const main = page.current!.closest<HTMLElement>('.s-main')
    const keep = () => { if (!was.current) list.current = main!.scrollTop }
    main?.addEventListener('scroll', keep, { passive: true })
    return () => main?.removeEventListener('scroll', keep)
  }, [])
  useLayoutEffect(() => {
    const before = was.current
    if (before === it.open) return
    was.current = it.open
    const main = page.current!.closest('.s-main')
    if (main) main.scrollTop = it.open ? 0 : list.current
    // Whoever is writing goes on writing.
    if (document.activeElement && document.activeElement !== document.body) return
    ;(it.open ? title.current : page.current!.querySelector<HTMLElement>(`[data-course="${CSS.escape(before!)}"] .beam-name`))?.focus({ preventScroll: true })
  }, [it.open])
  const all = view === 'all'
  return (
    <div ref={page} className="s-page headline desk-words s-college" data-list={(!all && !shown && courses.length > 0) || undefined}>
      <Crest>{!all && shown ? <OneTop it={it} course={shown} title={title} />
          : <div className="s-top">{all ? <Overall it={it} title={title} /> : courses.length ? <About it={it} title={title} /> : <><h1 ref={title} tabIndex={-1}>College</h1><p>No subjects yet. They come with your timetable.</p></>}</div>}
        <Write it={it} /></Crest>
      {all ? <><SmallSemesters it={it} /><Older it={it} /></> : shown ? <One key={shown.key} world={world} course={shown} /> : <Every world={world} />}
      {(Object.keys(it.ifs).length > 0 || it.wish !== null) && <Dock><Supposing it={it} /></Dock>}
      <Picked it={it} />
    </div>
  )
}

/** As long as something is supposed: what it comes to with that, always in sight, and the way out of it. */
function Supposing({ it }: { it: College }) {
  const { average: a, all, view } = it
  const range = a.low !== null && a.open.length ? `${a.low.toFixed(2)} to ${a.high!.toFixed(2)}` : null
  // Until what you suppose settles something, only the range moves with your hand.
  const words = view === 'all' ? (all.points === null ? null : `CGPA ${all.points.toFixed(2)}`) : a.supposed && a.points !== null && !range ? `SGPA ${a.points.toFixed(2)}` : range && `SGPA ${range}`
  return (
    <div className="of-college s-supposing">
      <p role="status">{words ? <><small>if</small> <b>{words}</b></> : <b>Only supposed</b>}</p>
      <button type="button" className="act" {...still} onClick={it.clearIfs}>Clear what ifs</button>
    </div>
  )
}

/* ---------- all subjects ---------- */

function Every({ world }: { world: World }) {
  const { college: it, links } = world
  const { courses, sums } = it.seen
  if (!courses.length) {
    return (
      <div className="s-first">
        <Outline />
        <Empty title="Every subject is a beam here" tries={['Physics 4 credits', 'Maths III 3 credits']} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('.s-college [data-line]')?.focus() }}>
          Its marks fill it up, you can pull what you don’t know yet, and it says what a grade takes. The subjects are the names of the classes in your timetable.
        </Empty>
        <button type="button" className="solid" onClick={links.timetable}>Add your timetable</button>
      </div>
    )
  }
  /** One scale for all of them. */
  const most = Math.min(200, Math.max(100, ...courses.map((c) => Math.max(sums.get(c.key)!.weight, sums.get(c.key)!.high))))
  return (
    <>
      <section className="college-world s-courses" aria-label="Your subjects">
        <Cuts it={it} course={null} most={most} />
        {courses.map((c) => <Subject key={c.key} it={it} course={c} most={most} />)}
      </section>
      <div className="s-courses-foot">
        <p className="s-note">{it.guess && courses.some((c) => !c.own) ? 'Cut-offs are a guess until you set them: pull a letter, or tap it. ' : ''}A subject counts once its grade can’t change any more, or once you suppose what is left.</p>
        <button type="button" className="act" onClick={() => it.setPicked({ is: 'new' })}>Add a subject</button>
      </div>
      <Today world={world} />
      <Ahead world={world} course={null} />
      <Hours it={it} world={world} about={null} />
    </>
  )
}

function Subject({ it, course: c, most }: { it: College; course: Course; most: number }) {
  const sum = it.seen.sums.get(c.key)!
  return (
    <section className="s-course" data-course={c.key} aria-label={c.name}>
      <button type="button" className="beam-name s-course-name" aria-label={`${c.name}: ${outcome(it, sum)}. Open it`} onClick={() => it.openOne(c.key)}><b>{c.name}</b><Grade it={it} sum={sum} /></button>
      <div className="s-course-says"><Credits it={it} course={c} /><span>{sum.weight > 100 ? `Its marks count ${own(sum.weight)} of 100 together` : reach(sum)}</span></div>
      <Beam it={it} course={c} most={most} onTap={() => it.openOne(c.key)} />
    </section>
  )
}
const outcome = (it: College, sum: Sum) => (sum.settled || sum.weight > 0 || sum.supposed ? gradeWords(sum, it.seen.scale.map((g) => g.name)) : 'no marks yet')
const reach = (sum: Sum) => (sum.low === sum.high ? `${num(sum.low)} of ${own(Math.max(100, sum.weight))}` : sum.weight > 0 || sum.supposed ? `${num(sum.low)} to ${num(sum.high)}` : '')
/** "A-", or "C to A" while it is open. */
function Grade({ it, sum }: { it: College; sum: Sum }) {
  const { scale } = it.seen
  if (!sum.settled && !sum.weight && !sum.supposed) return <span className="s-grade" data-none>No marks yet</span>
  return (
    <span className="s-grade" data-if={sum.supposed || undefined} data-open={!sum.settled || undefined}>
      {sum.supposed && <small>if</small>}<b key={`from${sum.from}`}>{scale[sum.from].name}</b>{!sum.settled && <><small>to</small><b key={`to${sum.to}`}>{scale[sum.to].name}</b></>}
    </span>
  )
}
const Credits = ({ it, course: c }: { it: College; course: Course }) => (
  <button type="button" className="beam-credits s-credits" data-bare={c.credits === null || undefined} aria-label={`${c.credits === null ? 'Say the credits' : `${own(c.credits)} credits`} of ${c.name}`} onClick={() => it.setPicked({ is: 'subject', key: c.key })}>
    {c.credits === null ? 'Credits?' : `${own(c.credits)} credit${c.credits === 1 ? '' : 's'}`}{c.own && <small>own cut-offs</small>}
  </button>
)

/* ---------- pulling ---------- */

/** Supposing by hand and with the keys, for a part of a beam and for a mark by itself. */
function useSupposing(it: College) {
  const [hand, setHand] = useState<{ id: string; fresh: boolean } | null>(null)
  const { nudge, settle } = useNudge(it)
  /** `per` is how many pixels one point of it is wide. */
  const pull = (e: React.PointerEvent, c: Course, part: Part, start: number, per: number, fresh: boolean) => {
    const was: Ifs = it.seen.ifs
    let now = was
    along(e, {
      move: ({ dx }, shift) => {
        now = { ...now, [part.id]: pulledTo(part, start + dx / per, shift) }
        it.setIfs(now)
        setHand((h) => h ?? { id: part.id, fresh })
      },
      end: () => { setHand(null); if (now[part.id] !== was[part.id]) it.supposed(c, was, now) },
      cancel: () => { setHand(null); it.setIfs(was) },
    })
  }
  const slider = (c: Course, sum: Sum, part: Part) => ({
    role: 'slider', tabIndex: 0, 'data-arrows': true, 'aria-label': `What if, ${part.name || 'what isn’t said yet'} in ${c.name}`, 'aria-valuemin': 0, 'aria-valuemax': part.most, 'aria-valuenow': part.sup ?? 0,
    'aria-valuetext': part.sup === null ? 'nothing supposed' : `if ${ifText(part.name, part.sup, part.most)}, ${gradeWords(sum, it.seen.scale.map((g) => g.name))}`,
    onKeyDown: (e: React.KeyboardEvent) => void nudge(e, c, sum, part), onBlur: settle,
  })
  return { hand, pull, slider }
}

/** One subject as a beam: sure, supposed and open, and where its grades begin. What is open is pulled right here. */
function Beam({ it, course: c, most, onTap }: { it: College; course: Course; most: number; onTap: (part: Part | null) => void }) {
  const { ifs, sums, scale, trying } = it.seen
  const sum = sums.get(c.key)!
  const { hand, pull, slider } = useSupposing(it)
  const width = pageWidth() - SIDES
  const unit = width / most
  const pieces = piecesOf(sum, ifs, hand?.fresh ? hand.id : null)
  const open = sum.parts.filter((p) => p.got === null)
  const at = (e: { clientX: number; currentTarget: Element }) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    const near = open.map((part) => ({ part, far: Math.abs((gripOf(pieces, part.id) ?? -99) * unit - x) })).sort((a, b) => a.far - b.far)[0]
    const on = pieces.find((p) => x / unit >= p.x && x / unit < p.x + p.w)?.part ?? null
    // On a thing that can be pulled it is that one, also close to the end of another.
    const grip = near && near.far < (on && on.got === null && on !== near.part ? 6 : NEAR)
    return { x, part: grip ? near.part : on, grip: !!grip }
  }
  const held = hand && sum.parts.find((p) => p.id === hand.id)
  return (
    <div
      className="s-beam" data-own data-hand={!!hand || undefined} data-pull={open.length > 0 || undefined}
      onPointerDown={(e) => {
        const { x, part, grip } = at(e)
        if (part?.got === null) pull(e, c, part, takenAt(pieces, part, x / unit, grip), (part.weight * unit) / part.most, part.sup === null)
      }}
      onClick={(e) => onTap(at(e).part)}
    >
      {scale.slice(0, -1).map((g, i) => <i key={g.name} className="s-cut" data-has={sum.low >= c.cuts[i] - 1e-6 || undefined} style={{ left: c.cuts[i] * unit }} />)}
      {pieces.map((p) => (
        <i key={`${p.part.id}:${p.kind}`} className="stretch" data-kind={p.kind} data-rest={!p.part.mark || undefined} data-try={(p.part.id === trying && p.kind === 'got') || undefined} style={{ left: p.x * unit, width: p.w * unit }}><span data-sign={labelOf(p, p.w * unit).length < 3 || undefined}>{labelOf(p, p.w * unit)}</span></i>
      ))}
      {sum.low > 0 && <i className="s-beam-end" style={{ left: sum.low * unit }} />}
      {open.map((p) => <i key={p.id} className="s-beam-grip" data-if={p.sup !== null || undefined} style={{ left: (gripOf(pieces, p.id) ?? 0) * unit }} {...slider(c, sum, p)} />)}
      {held && <b className="s-hand" role="status" style={{ left: clamp((gripOf(pieces, held.id) ?? 0) * unit, 64, width - 64) }}>{own(held.sup ?? 0)} of {own(held.most)}{held.mark ? '' : ' left'}</b>}
    </div>
  )
}

/** Where the grades begin, above the beams: for all of them, or for the one that is open. Pull a letter, or tap it for its number. */
function Cuts({ it, course, most }: { it: College; course: Course | null; most: number }) {
  const { scale, bent } = it
  const key = course?.key ?? null
  const cuts = (course ? it.courses.find((c) => c.key === course.key) ?? course : null)?.cuts ?? scale.map((g) => g.from)
  const letters = scale.slice(0, -1)
  const unit = (pageWidth() - SIDES) / most
  const at = letters.map((_, i) => cuts[i] * unit)
  const named = roomFor(at, (i) => letters[i].name.length * 8.4, 2)
  const said = roomFor(at, (i) => own(cuts[i]).length * 7, 4)
  const nearest = (e: { clientX: number; currentTarget: Element }) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    return at.reduce((best, a, i) => (Math.abs(a - x) < Math.abs(at[best] - x) ? i : best), 0)
  }
  const all = course ? '' : ' in every subject'
  return (
    <div
      className="s-cuts" data-own data-one={!!course || undefined}
      onPointerDown={(e) => {
        const i = nearest(e)
        const from = cuts[i]
        let to = from
        along(e, {
          move: ({ dx }, shift) => it.bend(key, i, (to = shift ? Math.round((from + dx / unit) * 2) / 2 : Math.round(from + dx / unit)), false),
          end: () => it.bend(key, i, to, true), cancel: () => it.bend(key, i, from, true),
        })
      }}
      onClick={(e) => it.setPicked({ is: 'grade', at: nearest(e), key })}
    >
      {letters.map((g, i) => {
        const held = bent?.key === key && bent.at === i
        return (
          <span
            key={g.name} role="slider" tabIndex={0} data-arrows data-grade={i} data-held={held || undefined} aria-label={`${g.name} begins at ${own(cuts[i])}${all}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={cuts[i]} style={{ left: at[i] }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); return it.setPicked({ is: 'grade', at: i, key }) }
              const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
              if (!by) return
              e.preventDefault()
              e.stopPropagation()
              it.bend(key, i, cuts[i] + (e.shiftKey ? by / 2 : by), true)
            }}
          >
            {(named[i] || held) && <b>{g.name}</b>}{(said[i] || held) && <small>{own(cuts[i])}</small>}
            {held && <em className="s-hand">{g.name} from {own(cuts[i])}</em>}
          </span>
        )
      })}
    </div>
  )
}

/* ---------- one subject ---------- */

function OneTop({ it, course: c, title }: { it: College; course: Course; title: React.Ref<HTMLHeadingElement> }) {
  const seen = it.seen.courses.find((x) => x.key === c.key) ?? c
  const sum = it.seen.sums.get(seen.key)!
  return (
    <div className="s-top s-one-top">
      <button type="button" className="s-back" onClick={() => it.openOne(null)}><Way back />All subjects</button>
      <div className="s-one-name"><h1 ref={title} tabIndex={-1} className={c.name.length > 24 ? 'long' : undefined}>{c.name}</h1><Grade it={it} sum={sum} /></div>
      <div className="s-course-says"><Credits it={it} course={c} /><span>{sum.weight > 100 ? `Its marks count ${own(sum.weight)} of 100 together` : reach(sum)}</span></div>
    </div>
  )
}

function One({ world, course }: { world: World; course: Course }) {
  const { college: it } = world
  const c = it.seen.courses.find((x) => x.key === course.key) ?? course
  const sum = it.seen.sums.get(c.key)!
  const most = Math.min(200, Math.max(100, sum.weight, sum.high))
  return (
    <>
      <section className="s-one-beam" aria-label={`What ${c.name} comes to`}>
        <Cuts it={it} course={c} most={most} />
        <Beam it={it} course={c} most={most} onTap={(part) => part && it.setPicked(part.mark ? { is: 'mark', id: part.id } : { is: 'rest', key: c.key })} />
      </section>
      <Grasp it={it} course={c} sum={sum} />
      <Marks it={it} course={c} sum={sum} />
      <Topics it={it} course={course} style={{}} />
      <Ahead world={world} course={c} />
      <Hours it={it} world={world} about={c.key} />
    </>
  )
}

/** What every grade takes that can still be had. A tap supposes it. */
function Grasp({ it, course: c, sum }: { it: College; course: Course; sum: Sum }) {
  const { scale } = it.seen
  const list = grasp(sum, c.cuts)
  if (!list.length) return null
  const one = list.every((x) => x.takes.parts.length === 1 && x.takes.parts[0].id === list[0].takes.parts[0].id) ? list[0].takes.parts[0] : null
  return (
    <section className="s-grasp" aria-label="What a grade takes">
      <h2 className="s-h2">What it takes {one ? (one.mark ? `in ${within(one.name)}` : 'of what isn’t said yet') : 'of what is left'}</h2>
      <div className="s-slide" data-own>
        {list.map(({ at, takes: t }) => (
          <button key={at} type="button" aria-pressed={sum.supposed && sum.settled && sum.from === at} aria-label={`Suppose ${scale[at].name}`} {...still} onClick={() => it.aim(c, at)}>
            <b>{scale[at].name}</b><span>{t.parts.length === 1 ? `${own(t.ifs[t.parts[0].id])} of ${own(t.parts[0].most)}` : `${Math.ceil(t.share * 100 - 1e-6)} %`}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

/** The marks one under the other. A known one is a thin bar; what isn't known is one to take hold of. */
function Marks({ it, course: c, sum }: { it: College; course: Course; sum: Sum }) {
  const { hand, pull, slider } = useSupposing(it)
  const width = pageWidth() - SIDES
  const pick = (p: Part) => it.setPicked(p.mark ? { is: 'mark', id: p.id } : { is: 'rest', key: c.key })
  return (
    <section className="s-marks" aria-label={`The marks of ${c.name}`}>
      <h2 className="s-h2">Marks</h2>
      <ul>
        {sum.parts.map((p) => {
          const has = p.got ?? p.sup
          const full = clamp((has ?? 0) / p.most)
          return (
            <li key={p.id} data-kind={p.got !== null ? 'got' : p.sup !== null ? 'if' : 'open'} data-try={p.id === it.seen.trying || undefined} data-hand={hand?.id === p.id || undefined}>
              <button type="button" className="s-mark-line" onClick={() => pick(p)}>
                <b>{p.mark ? p.name : <><Plus />Add a mark</>}</b>
                <span>{has === null ? (p.mark ? `out of ${own(p.most)}` : '') : `${p.sup !== null ? 'if ' : ''}${own(has)} of ${own(p.most)}`}</span>
                <small>{p.mark ? (has === null ? `counts ${own(p.weight)}, not known yet` : `${num(valueOf(p, has))} of its ${own(p.weight)}`) : `${own(p.weight)} of 100 not said yet`}</small>
              </button>
              {p.got !== null ? <i className="s-mark-bar"><i style={{ width: `${full * 100}%` }} /></i> : (
                <div className="s-mark-slot" data-own data-hand={hand?.id === p.id || undefined} onPointerDown={(e) => pull(e, c, p, p.sup ?? 0, width / p.most, false)}>
                  <i style={{ width: full * width }} />
                  <span className="s-mark-grip" style={{ left: full * width }} {...slider(c, sum, p)} />
                  {hand?.id === p.id && <b className="s-hand" style={{ left: clamp(full * width, 34, width - 34) }}>{own(p.sup ?? 0)} of {own(p.most)}</b>}
                  {p.sup === null && !hand && <em>{byFinger() ? 'Slide' : 'Pull'} to see what it would come to</em>}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ---------- from the Calendar ---------- */

function Today({ world: { calendar: cal, today, links } }: { world: World }) {
  const { slots } = cal.days.on(today)
  if (!slots.length) return null
  return (
    <section className="s-school-part" aria-label="Classes today">
      <h2 className="s-h2">Classes today</h2>
      {slots.map((s) => <button key={s.lesson.id} type="button" className="s-class" onClick={() => links.day(today)}><ClassLine start={s.lesson.start} minutes={s.lesson.minutes} name={s.lesson.name} note={s.off ? 'Not this time' : s.lesson.place} /></button>)}
    </section>
  )
}
/** The exams and deadlines ahead, of all subjects or of the one that is open. */
function Ahead({ world: { college: it, calendar: cal, today, links }, course }: { world: World; course: Course | null }) {
  if (it.over) return null
  const of = course && new Set(it.coming.filter((c) => c.course?.key === course.key).map((c) => c.todo.id))
  const list = cal.exams.filter((e) => !of || of.has(e.todo.id))
  return (
    <section className="s-school-part" aria-label="Ahead">
      <h2 className="s-h2">Ahead</h2>
      {!list.length && <p className="s-note">No exam or deadline ahead{course ? ` in ${course.name}` : ''}. Those you put in the Calendar show here.</p>}
      {list.map((e) => (
        <button key={e.todo.id} type="button" className="s-ahead" data-role={e.role} onClick={() => { links.day(e.todo.date); cal.pickUp(e.todo) }}>
          <span>{e.days ? <><b>{e.days}</b><small>{e.days === 1 ? 'day' : 'days'}</small></> : <b style={{ fontSize: 17 }}>{e.todo.date < today ? 'Open' : 'Today'}</b>}</span><span><b>{e.todo.text}</b><small>{examWhen(e.todo, today)}. {examNote(e)}</small></span>
        </button>
      ))}
    </section>
  )
}

/** How long you studied, as on the large page, but where you come to it and not along the bottom: the beams need that room. */
function Hours({ it, world, about }: { it: College; world: World; about: string | null }) {
  const bars = useStudyBars(plainStage(), it, about)
  return (
    <section className="s-school-part s-hours-of" aria-label="Studied">
      <h2 className="s-h2">Studied</h2>
      <p className="s-note">{studiedText(it, about)}{it.studied.length ? '.' : ''}</p>
      {it.studied.length > 0 && <Strip bars={bars} />}
      {it.pinned && <Studied it={it} links={world.links} />}
    </section>
  )
}

/* ---------- what opens ---------- */

function Picked({ it }: { it: College }) {
  const { picked, scale } = it
  if (!picked) return null
  const label = { mark: 'A mark', rest: 'A new mark', subject: 'A subject', grade: 'Where the grades begin', term: 'A semester', new: 'A new subject' }[picked.is]
  return (
    <Sheet label={label} quiet={picked.is !== 'rest' && picked.is !== 'new'} onClose={() => it.setPicked(null)}>
      <div className="on-desk of-college college-boxes s-college-sheet">
        {picked.is === 'grade' && (
          <div className="s-grades" role="group" aria-label="Which grade">{scale.map((g, i) => <button key={g.name} type="button" className="choice" aria-pressed={picked.at === i} {...still} onClick={() => it.setPicked({ ...picked, at: i })}>{g.name}</button>)}</div>
        )}
        <CollegeBox key={JSON.stringify(picked)} stage={plainStage()} it={it} picked={picked} />
      </div>
    </Sheet>
  )
}

/** A beam without anything in it, so that you see what will be there. */
const Outline = () => <div className="s-outline" aria-hidden="true"><i style={{ flexGrow: 36 }} /><i style={{ flexGrow: 17 }} /><i style={{ flexGrow: 47 }} data-open /></div>
