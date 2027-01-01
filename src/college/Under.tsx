import { useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { dayText } from '../data/dates'
import type { Material, Topic } from '../data/format'
import { fileUrl } from '../data/store'
import { Plus } from '../desk/kit'
import { hasLink } from '../later/read'
import { durationText } from '../health/workouts'
import { leadOf, needsOf } from './ahead'
import { leaves, materialFor, nested, topicsFor, type Block } from './blocks'
import { folderOf, linkName, ADDRESS } from './material'
import { num, own, within } from './read'
import { isRest, takes, valueOf, type Course, type Part } from './sums'
import type { College } from './useCollege'
import { seenBlocks } from './CourseLine'

interface Props { it: College; course: Course; block: Block }

/** What belongs to the stretch you look at: its marks, what it takes, what there is to learn for it, and what to study from. */
export function Under({ it, course, block, all }: Props & { all: Block[] }) {
  return (
    <>
      <Marks it={it} course={course} block={block} />
      <Takes it={it} course={course} block={block} />
      {!isRest({ id: block.id }) && <ToLearn it={it} course={course} block={block} all={all} />}
      <Study it={it} course={course} block={block} all={all} />
    </>
  )
}

/** "12 above the class": only what is so, and nothing about whether that is good. */
export function besideClass(got: number | null, avg: number | undefined): string | null {
  if (avg === undefined) return null
  if (got === null) return `class ${own(avg)}`
  const by = Math.round((got - avg) * 100) / 100
  return `class ${own(avg)}, ${by === 0 ? 'you the same' : `you ${own(Math.abs(by))} ${by > 0 ? 'above' : 'below'}`}`
}
function Marks({ it, course: c, block: b }: Props) {
  const keep = it.seen.sums.get(c.key)!.keeps?.[b.id]
  const day = it.dayOf(c, b)
  const known = b.parts.filter((p) => p.got !== null).length
  const minutes = it.studiedFor(c, b)
  const pick = (p: Part) => it.setPicked(p.mark ? { is: 'mark', id: p.id } : isRest(p) ? { is: 'rest', key: c.key } : { is: 'rest', key: c.key, name: p.name, part: p.id })
  // Of the ones that are still to come only the next is a row, as long as there are many.
  const open = b.parts.filter((p) => !p.mark)
  const rows = [...b.parts.filter((p) => p.mark), ...open.slice(0, 1)]
  const when = day && (day.date >= it.today ? dayText(day.date, it.today) : `was ${dayText(day.date, it.today)}`)
  return (
    <section className="cl-part cl-marks" aria-label={`The marks of ${b.name}`}>
      <h3>{b.group ? 'Marks' : isRest({ id: b.id }) ? 'Not said yet' : 'Mark'}{b.group && open.length > 1 && <span>{known} of {b.parts.length} in</span>}</h3>
      <ul>
        {rows.map((p) => {
          const has = p.got ?? p.sup
          const beside = besideClass(p.got, p.mark?.avg)
          return (
            <li key={p.id}>
              <button type="button" className="cl-mark" data-mark={p.id} data-out={(p.out && p.got !== null) || undefined} data-rest={!p.mark || undefined} onClick={() => pick(p)}>
                <b>{isRest(p) ? 'Say what else counts' : p.name}</b>
                <span data-if={p.sup !== null || undefined}>{has === null ? (isRest(p) ? <Plus /> : <>of {own(p.most)}</>) : `${p.sup !== null ? 'if ' : ''}${own(has)} of ${own(p.most)}`}</span>
                {(beside || p.got !== null) && <small>{p.out ? 'doesn’t count' : p.got !== null ? `gives ${num(valueOf(p, p.got))} of ${num(p.weight)}` : ''}{beside && `${p.got !== null ? ', ' : ''}${beside}`}</small>}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="cl-says">
        {isRest({ id: b.id }) ? `${own(b.weight)} of 100 aren’t said yet.` : b.group && keep ? `${keep < b.parts.length || b.group.best ? `The best ${keep === 1 ? 'one counts' : `${keep} count`}` : 'All of them count'}, ${own(b.weight)}% together.` : `Counts ${own(b.weight)}%.`}
        {!isRest({ id: b.id }) && <> <button type="button" className="quiet" data-day-of={b.id} onClick={() => it.setPicked({ is: 'day', key: c.key, part: b.id })}>{when ? `${b.group && day.date >= it.today ? 'Next ' : ''}${when}` : 'Say its day'}</button></>}
        {minutes > 0 && <span>{durationText(minutes)} studied for it.</span>}
      </p>
    </section>
  )
}

/** What each grade takes in it, as long as nothing else comes. A click supposes that, and one on the letter says where it begins. */
function Takes({ it, course: c, block: b }: Props) {
  const { scale, sums, ifs } = it.seen
  const sum = sums.get(c.key)!
  const open = b.parts.filter((p) => !p.out && p.got === null)
  const lead = open[0] ?? leadOf(sum, it.line.front.event?.part?.id, c.cuts)
  const list = lead ? needsOf(sum, lead, c.cuts) : []
  const sure = scale.findIndex((_, i) => sum.low >= c.cuts[i] - 1e-6)
  const guess = it.guess && !c.own
  return (
    <section className="cl-part cl-takes" aria-label="What a grade takes">
      <h3>{list.length ? `What it takes in ${lead!.mark || lead!.group ? within(lead!.name) : 'the rest'}` : sum.parts.some((p) => p.got === null) ? 'What it takes in all that is left' : 'Where grades begin'}</h3>
      <ul>
        {scale.slice(0, -1).map((g, i) => {
          const need = list.find((n) => n.at === i)
          const had = sure >= 0 && i >= sure
          const t = takes(sum, c.cuts[i])
          return (
            <li key={g.name} data-had={had || undefined}>
              <button type="button" className="cl-grade" data-grade={i} title={`${g.name} begins at ${own(c.cuts[i])}`} onClick={() => it.setPicked({ is: 'grade', at: i, key: c.key })}>{g.name}<small>{guess && '~'}{own(c.cuts[i])}</small></button>
              {need ? <button type="button" className="cl-need" aria-pressed={lead!.sup === need.got} aria-label={`${g.name} takes ${own(need.got)} of ${own(lead!.most)}. Suppose it`} {...still} onClick={() => { const now = { ...ifs, [lead!.id]: need.got }; it.setIfs(now); it.supposed(c, ifs, now) }}><b>{own(need.got)}</b> of {own(lead!.most)}</button>
                : t.is === 'takes' && !had ? <button type="button" className="cl-need" {...still} title="Suppose it" onClick={() => it.aim(c, i)}><b>{Math.round(t.share * 100)}%</b> {list.length ? 'of all that is left' : ''}</button>
                : <span>{had ? 'yours' : 'out of reach'}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const Box = ({ done }: { done: boolean }) => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="1.500" y="1.500" width="15" height="15" rx="4.500" />{done && <path d="M5 9.300L8 12.200L13.200 6" />}</svg>
/** Each line of what was pasted or typed is a topic. */
export const topicLines = (words: string) => words.split(/\n|;/).map((x) => x.replace(/^\s*(?:[-*•–]|\d{1,2}[.)])\s+/, '').trim()).filter(Boolean)
/** One field that adds: Enter, or a list that is pasted. */
export function Adding({ label, hint, onAdd, data }: { label: string; hint: string; onAdd: (words: string) => void; data?: string }) {
  const [text, setText] = useState('')
  const put = (words: string) => { if (words.trim()) onAdd(words); setText('') }
  return (
    <input
      className="cl-add" data-adds={data} value={text} maxLength={2000} spellCheck={false} autoComplete="off" aria-label={label} placeholder={hint} onChange={(e) => setText(e.target.value)}
      onPaste={(e) => {
        const pasted = e.clipboardData.getData('text')
        if (!pasted.includes('\n')) return
        e.preventDefault()
        put(`${text}${pasted}`)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && text) { e.stopPropagation(); return setText('') }
        if (e.key !== 'Enter') return
        e.preventDefault()
        e.stopPropagation()
        put(text)
      }}
    />
  )
}

/** What there is to learn for it. A tick is having studied it today, and is in the Calendar too. */
function ToLearn({ it, course: c, block: b, all }: Props & { all: Block[] }) {
  const list = topicsFor(c.topics, b.id, all)
  const parts = leaves(list)
  const done = parts.filter((t) => t.done).length
  return (
    <section className="cl-part cl-topics" aria-label={`What there is to learn for ${b.name}`}>
      <h3>To learn{parts.length > 0 && <span>{done} of {parts.length} done</span>}</h3>
      <div className="cl-scroll" data-scroll>
        <ul data-many={list.length > 7 || undefined}>{nested(list).map(({ topic: t, deep }) => <li key={t.id}><Tick it={it} topic={t} deep={deep} parts={list.filter((x) => x.under === t.id)} /></li>)}</ul>
      </div>
      <Adding label={`Add a topic for ${b.name}`} hint={list.length ? 'Add a topic' : 'Add a topic, or paste a list'} onAdd={(words) => it.addTopics(c, topicLines(words), { for: b.id })} data="topic" />
    </section>
  )
}
/** A topic with parts is done when they are, so it has no box of its own. */
function Tick({ it, topic: t, deep, parts }: { it: College; topic: Topic; deep: boolean; parts: Topic[] }) {
  if (parts.length) return <p className="cl-whole" title={t.text}><b>{t.text}</b><span>{parts.filter((x) => x.done).length} of {parts.length}</span></p>
  return <button type="button" className="cl-tick" role="checkbox" aria-checked={!!t.done} data-deep={deep || undefined} data-done={!!t.done || undefined} title={t.done ? `${t.text}, done ${dayText(t.done, it.today)}` : t.text} {...still} onClick={() => it.tick(t)}><Box done={!!t.done} /><span>{t.text}</span></button>
}

export const Out = () => <svg className="cl-out" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 8L8 2M3.200 2H8V6.800" /></svg>
export const hrefOf = (m: Material) => m.link ?? (m.file ? fileUrl(m.file, m.name) : undefined)
const Open = ({ m }: { m: Material }) => <a className="cl-link" href={hrefOf(m)} target="_blank" rel="noopener noreferrer" title={m.name}><span>{m.name}</span><Out /></a>
/** What to study from, by its kind: what is for this exam, and then what is for all of the subject. One click opens it. */
function Study({ it, course: c, block: b, all }: Props & { all: Block[] }) {
  const { own: its, every } = materialFor(c.materials ?? [], b.id, all)
  const file = useRef<HTMLInputElement>(null)
  const kinds = (list: [string, Material[]][]) => list.map(([kind, of]) => <div key={kind} className="cl-kind"><h4>{kind}</h4>{of.map((m) => <Open key={m.id} m={m} />)}</div>)
  return (
    <section className="cl-part cl-study" aria-label={`What to study from for ${b.name}`}>
      <h3>To study from{it.busyFiles && <span role="status">Keeping {it.busyFiles}…</span>}</h3>
      <div className="cl-scroll" data-scroll>
        <div className="cl-kinds">{kinds(its)}{kinds(every)}</div>
        {!its.length && !every.length && <p className="cl-none">Paste a link or drop a file anywhere on this page, and it stands here.</p>}
      </div>
      <div className="cl-adds">
        <Adding label="Add a link" hint="Paste a link" onAdd={(words) => { if (!addLinks(it, c, b, words)) it.say('That is no link. It begins with https.') }} data="link" />
        <button type="button" className="quiet" onClick={() => file.current?.click()}>Choose a file</button>
        <input ref={file} type="file" multiple hidden onChange={(e) => { void it.addFiles(c, b.id, [...(e.target.files ?? [])]); e.target.value = '' }} />
      </div>
    </section>
  )
}
/** Every line with a link in it is one thing, with the words beside it as its name. false when there is none. */
export function addLinks(it: College, c: Course, b: Pick<Block, 'id'> | null, words: string): boolean {
  if (!hasLink(words)) return false
  const made = words.split('\n').flatMap((l) => {
    const link = l.match(ADDRESS)?.[0].replace(/[),.;]+$/, '')
    return link ? [{ name: linkName(link, l.replace(ADDRESS, ' ')), folder: folderOf(l) ?? undefined, for: b && !isRest({ id: b.id }) ? b.id : undefined, link }] : []
  })
  it.addMaterial(c, made)
  return made.length > 0
}

/** Where a subject stands in one sentence, over its line. */
export function soFar(it: College, c: Course): { got: string; of: string } | null {
  const blocks = seenBlocks(it, c)
  const sum = it.seen.sums.get(c.key)!
  const gone = blocks.reduce((n, b) => n + b.parts.filter((p) => !p.out && p.got !== null).reduce((m, p) => m + p.weight, 0), 0)
  return gone > 0 ? { got: num(sum.sure), of: num(gone) } : null
}
