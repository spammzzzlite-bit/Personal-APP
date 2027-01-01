import { useState } from 'react'
import { still } from '../calendar/Answers'
import { MonthGrid } from '../calendar/MonthGrid'
import { dayText } from '../data/dates'
import { LIMITS, MOST_GROUPS, type Mark, type MarkGroup, type Material, type Topic } from '../data/format'
import { Cross, Plus } from '../desk/kit'
import type { Block } from './blocks'
import { nested } from './blocks'
import { Dial, Name } from './CollegeBoxes'
import { FOLDERS, folderOf } from './material'
import { own } from './read'
import { stepOf, type Course } from './sums'
import { addLinks, Adding, hrefOf, Out, topicLines } from './Under'
import type { College } from './useCollege'

/**
 * Everything of a subject, to change by hand: what it is, what counts and how much, what there is to learn and what to study from.
 * Each thing counts when you leave it, and Ctrl+Z takes it back. Nothing that reads a handout or a mail writes over what was set here.
 */
export function CourseEdit({ it, course: c }: { it: College; course: Course }) {
  const blocks = it.blocks.get(c.key) ?? []
  return (
    <>
      <About it={it} course={c} />
      <Tests it={it} course={c} blocks={blocks} />
      <div className="ce-two">
        <TopicsOf it={it} course={c} blocks={blocks} />
        <MaterialOf it={it} course={c} blocks={blocks} />
      </div>
    </>
  )
}

/** A row with what it is called at its left. */
const Row = ({ name, children }: { name: string; children: React.ReactNode }) => <div className="ce-row"><span>{name}</span><div>{children}</div></div>
/** One line of words that can be empty. */
function Words({ value, label, hint, most = 80, onSet }: { value: string; label: string; hint: string; most?: number; onSet: (text: string) => void }) {
  const [text, setText] = useState<string | null>(null)
  const settle = () => { if (text !== null && text.trim() !== value) onSet(text.trim()); setText(null) }
  return (
    <input
      className="ce-words" value={text ?? value} maxLength={most} placeholder={hint} aria-label={label} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} onBlur={settle}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        if (e.key === 'Escape') setText(null)
        // What it was is there again before the field is left.
        const el = e.currentTarget
        setTimeout(() => el.blur())
      }}
    />
  )
}

function About({ it, course: c }: { it: College; course: Course }) {
  const s = c.subject
  const set = (by: Parameters<College['changeSubject']>[1], words: string) => it.changeSubject(c, by, words, `${c.name} is as it was.`)
  return (
    <section className="ce-part" aria-label="The subject">
      <h3>The subject</h3>
      <div className="cl-scroll" data-scroll>
        <Row name="Name"><Name value={c.name} label="Its name" fixed={c.taught} onSet={(name) => it.rename(c, name)} /></Row>
        <Row name="Short"><Words value={s?.short ?? ''} label="Its short name" hint="PDE" most={20} onSet={(t) => set({ short: t || undefined }, t ? `${c.name} is also ${t}.` : `${c.name} has no short name.`)} /></Row>
        <Row name="Code"><Words value={s?.code ?? ''} label="Its course code" hint="MATH F343" most={20} onSet={(t) => set({ code: t || undefined }, t ? `${c.name} is ${t}.` : `${c.name} has no code.`)} /></Row>
        <Row name="Credits"><Dial value={c.credits} label="Credits" least={0} most={LIMITS.credits} step={1} onSet={(n) => it.setCredits(c, n)} /></Row>
        <Row name="Marks in all"><Dial value={s?.total ?? null} label="How many marks the course has in all" least={1} most={10_000} step={10} onSet={(n) => set({ total: n ?? undefined }, n ? `${c.name}, ${own(n)} marks in all.` : `${c.name} says no total.`)} /></Row>
        <Row name="Drive"><Words value={s?.link ?? ''} label="The link of its Drive folder" hint="Paste its folder’s link" most={2000} onSet={(t) => { if (t && !/^https?:\/\/\S+$/i.test(t)) return it.say('That is no link. It begins with https.'); set({ link: t || undefined }, t ? `${c.name} opens its folder now.` : `${c.name} has no folder.`) }} /></Row>
        <Row name="Note"><Words value={s?.note ?? ''} label="A note" hint="Anything to remember" most={400} onSet={(t) => set({ note: t || undefined }, t ? 'The note is kept.' : 'The note is gone.')} /></Row>
        <Row name="Grades from">
          <span className="ce-cuts">{it.scale.slice(0, -1).map((g, i) => <label key={g.name}>{g.name}<Dial value={c.cuts[i]} label={`${g.name} begins at`} least={0} most={100} step={1} onSet={(n) => n !== null && it.bend(c.key, i, n, true)} /></label>)}</span>
        </Row>
        {c.own && <Row name=""><button type="button" className="quiet" {...still} onClick={() => set({ cuts: undefined }, `${c.name} has the usual cut-offs again.`)}>Use the usual cut-offs</button></Row>}
        {s?.draft && <Row name="Its split"><p>Last year’s ({s.draft}). <button type="button" className="quiet" {...still} onClick={() => set({ draft: undefined }, 'The split is this year’s.')}>It is right for this year</button></p></Row>}
        <Row name=""><button type="button" className="quiet" {...still} onClick={() => it.dropSubject(c)}>{c.taught ? 'Not a subject' : 'Delete the subject'}</button></Row>
      </div>
    </section>
  )
}

/** A number with what it is called, where there is no line of names over them. */
const Num = ({ is, children }: { is: string; children: React.ReactNode }) => <label className="ce-num"><small>{is}</small>{children}</label>
const Drop = ({ label, onClick }: { label: string; onClick: () => void }) => <button type="button" className="ce-drop" aria-label={label} title="Delete" {...still} onClick={onClick}><Cross /></button>
/** What counts: each test with what it counts, out of how many it is, what you got, the class and its day. */
function Tests({ it, course: c, blocks }: { it: College; course: Course; blocks: Block[] }) {
  const sum = it.sums.get(c.key)!
  const [day, setDay] = useState<string | null>(null)
  const all = sum.weight
  const named = (b: Block) => blocks.filter((x) => x.mark || x.group).includes(b)
  const days = (b: Pick<Block, 'id' | 'parts'>, name: string, m: Mark | null) => {
    const was = it.dayOf(c, b)
    const its = was?.date ?? m?.date ?? null
    return {
      button: <button type="button" className="ce-day" aria-expanded={day === b.id} data-none={!its || undefined} {...still} onClick={() => setDay(day === b.id ? null : b.id)}>{its ? dayText(its, it.today) : 'day'}</button>,
      month: day === b.id && (
        <div className="ce-month">
          <MonthGrid value={its} today={it.today} onPick={(d) => { it.putDay(c, b, name, d); setDay(null) }} />
          {its && <button type="button" className="quiet" {...still} onClick={() => { it.putDay(c, b, name, null); setDay(null) }}>No day</button>}
        </div>
      ),
    }
  }
  const got = (m: Mark) => <Num is="you got"><Dial value={m.got} label={`What you got in ${m.name}`} least={-10_000} most={m.most * 2} step={stepOf(m.most)} onSet={(n) => it.changeMark(m, { got: n })} /></Num>
  const avg = (m: Mark) => <Num is="class"><Dial value={m.avg ?? null} label={`The average of the class in ${m.name}`} least={0} most={m.most * 2} step={stepOf(m.most)} onSet={(n) => it.changeMark(m, { avg: n })} /></Num>
  const most = (m: Mark) => <Num is="out of"><Dial value={m.most} label={`Out of how many ${m.name} is`} least={0.5} most={10_000} step={5} onSet={(n) => n && it.changeMark(m, { most: n, got: m.got === null ? null : Math.min(m.got, n * 2) })} /></Num>
  const fresh = (base: string) => { for (let n = 1; ; n++) { const name = n === 1 ? base : `${base} ${n}`; if (![...c.marks.map((m) => m.name), ...(c.subject?.groups ?? []).map((g) => g.name)].some((x) => x.toLowerCase() === name.toLowerCase())) return name } }
  return (
    <section className="ce-part ce-tests" aria-label="What counts">
      <h3>What counts<span data-off={Math.abs(all - 100) > 1e-6 || undefined}>{own(all)}% in all</span></h3>
      <div className="ce-head" aria-hidden="true"><span /><span>%</span><span>out of</span><span>you got</span><span>class</span><span>day</span></div>
      <div className="cl-scroll" data-scroll>
        {blocks.filter(named).map((b) => {
          const d = days(b, b.name, b.mark)
          if (b.mark) {
            const m = b.mark
            return (
              <div key={b.id} className="ce-test">
                <Name value={m.name} label="Its name" onSet={(name) => it.changeMark(m, { name })} />
                <Num is="%"><Dial value={m.weight} label={`How much ${m.name} counts, of 100`} least={0} most={100} step={1} onSet={(n) => n !== null && it.changeMark(m, { weight: n })} /></Num>
                {most(m)}{got(m)}{avg(m)}{d.button}<Drop label={`Delete ${m.name}`} onClick={() => it.dropMark(m)} />{d.month}
              </div>
            )
          }
          return <Group key={b.id} it={it} course={c} group={b.group!} block={b} day={d} row={(m) => { const own1 = days({ id: m.id, parts: b.parts.filter((p) => p.id === m.id) }, m.name, m); return <>{most(m)}{got(m)}{avg(m)}{own1.button}<Drop label={`Delete ${m.name}`} onClick={() => it.dropMark(m)} />{own1.month}</> }} />
        })}
        <div className="ce-more">
          <button type="button" className="act" {...still} onClick={() => it.putMark(c, { name: fresh('Test'), got: null, most: 20, weight: Math.min(10, Math.max(0, 100 - all)) || 10 }, null)}><Plus /> A test</button>
          <button type="button" className="act" disabled={(c.subject?.groups?.length ?? 0) >= MOST_GROUPS} {...still} onClick={() => it.setGroup(c, { id: crypto.randomUUID(), name: fresh('Quizzes'), one: 'Quiz', weight: Math.min(10, Math.max(0, 100 - all)) || 10, of: 3, best: 2, most: 10 }, null)}><Plus /> Several, of which the best count</button>
        </div>
        {Math.abs(all - 100) > 1e-6 && <p className="ce-says">{all < 100 ? `${own(100 - all)}% aren’t said yet.` : `That is ${own(all - 100)}% more than 100.`} It can stay like that.</p>}
      </div>
    </section>
  )
}
/** Quizzes, tutorials: how many there are, how many count, and those that are written down. */
function Group({ it, course: c, group: g, block: b, day, row }: { it: College; course: Course; group: MarkGroup; block: Block; day: { button: React.ReactNode; month: React.ReactNode }; row: (m: Mark) => React.ReactNode }) {
  const set = (by: Partial<MarkGroup>) => it.setGroup(c, { ...g, ...by }, g)
  const marks = b.parts.flatMap((p) => p.mark ?? [])
  const keep = g.best ?? (g.of ? Math.max(1, g.of - (g.drop ?? 0)) : null)
  return (
    <div className="ce-group">
      <div className="ce-test">
        <Name value={g.name} label="What they are called" onSet={(name) => set({ name })} />
        <Num is="%"><Dial value={g.weight} label={`How much ${g.name} count together, of 100`} least={0} most={100} step={1} onSet={(n) => n !== null && set({ weight: n })} /></Num>
        <Num is="out of"><Dial value={g.most ?? null} label={`Out of how many one of ${g.name} is`} least={0.5} most={10_000} step={5} onSet={(n) => set({ most: n ?? undefined })} /></Num>
        <span className="ce-best">best <Dial value={keep} label={`How many of ${g.name} count`} least={1} most={g.of ?? 60} step={1} onSet={(n) => set({ best: n ?? undefined, drop: undefined })} /> of <Dial value={g.of ?? null} label={`How many ${g.name} there are`} least={1} most={60} step={1} onSet={(n) => set({ of: n ?? undefined, ...(n && g.best && g.best > n ? { best: n } : {}) })} /></span>
        {day.button}<Drop label={`Delete ${g.name}`} onClick={() => it.dropGroup(c, g)} />{day.month}
      </div>
      {marks.map((m) => <div key={m.id} className="ce-test" data-in><Name value={m.name} label="Its name" onSet={(name) => it.changeMark(m, { name })} /><span />{row(m)}</div>)}
      <button type="button" className="quiet ce-one" {...still} onClick={() => it.putMark(c, { name: `${g.one} ${marks.length + 1}`, got: null, most: g.most ?? marks.at(-1)?.most ?? 10, weight: 0, group: g.id }, null)}>Write down {g.one.toLowerCase()} {marks.length + 1}</button>
    </div>
  )
}

/** Which exam something is for. */
const For = ({ value, blocks, label, onSet }: { value: string | undefined; blocks: Block[]; label: string; onSet: (id: string | undefined) => void }) => (
  <select className="ce-for" aria-label={label} value={blocks.some((b) => b.id === value) ? value : ''} onChange={(e) => onSet(e.target.value || undefined)}>
    <option value="">All of it</option>
    {blocks.filter((b) => b.mark || b.group).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
  </select>
)
function TopicsOf({ it, course: c, blocks }: { it: College; course: Course; blocks: Block[] }) {
  /** Where the next one goes, so that a part can be added to a topic. */
  const [under, setUnder] = useState<string | null>(null)
  const at = c.topics.find((t) => t.id === under && !t.under) ?? null
  const line = ({ topic: t, deep }: { topic: Topic; deep: boolean }) => (
    <li key={t.id} data-deep={deep || undefined}>
      <Name value={t.text} label="Its name" onSet={(text) => it.changeTopic(t, { text })} />
      {!deep && <button type="button" className="ce-sub" aria-pressed={under === t.id} title="Add a part of it" aria-label={`Add a part to ${t.text}`} {...still} onClick={() => setUnder(under === t.id ? null : t.id)}><Plus /></button>}
      {!deep && <For value={t.for} blocks={blocks} label={`What ${t.text} is for`} onSet={(id) => it.changeTopic(t, { for: id })} />}
      <Drop label={`Delete ${t.text}`} onClick={() => it.dropTopic(t)} />
    </li>
  )
  return (
    <section className="ce-part" aria-label="What there is to learn">
      <h3>To learn{c.topics.length > 0 && <span>{c.topics.length}</span>}</h3>
      <div className="cl-scroll" data-scroll><ul className="ce-list">{nested(c.topics).map(line)}</ul></div>
      <Adding label={at ? `Add a part to ${at.text}` : 'Add a topic'} hint={at ? `Add a part of ${at.text}` : 'Add a topic, or paste a list'} onAdd={(w) => it.addTopics(c, topicLines(w), at ? { under: at.id, ...(at.for ? { for: at.for } : {}) } : {})} data="topic" />
    </section>
  )
}
function MaterialOf({ it, course: c, blocks }: { it: College; course: Course; blocks: Block[] }) {
  const list = c.materials ?? []
  const kinds = [...new Set([...FOLDERS, ...list.flatMap((m) => m.folder ?? [])])]
  const line = (m: Material) => (
    <li key={m.id}>
      <Name value={m.name} label="Its name" onSet={(name) => it.changeMaterial(m, { name })} />
      <select className="ce-for" aria-label={`Which kind ${m.name} is`} value={m.folder ?? ''} onChange={(e) => it.changeMaterial(m, { folder: e.target.value || undefined })}><option value="">More</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
      <For value={m.for} blocks={blocks} label={`What ${m.name} is for`} onSet={(id) => it.changeMaterial(m, { for: id })} />
      {m.folder === 'Handout' && /\.(?:pdf|docx)$/.test(m.file ?? '') && <button type="button" className="quiet ce-read" {...still} onClick={() => void it.openHandout(c, m.file!)}>Read</button>}
      <a className="ce-open" href={hrefOf(m)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${m.name}`}><Out /></a>
      <Drop label={`Take out ${m.name}`} onClick={() => it.dropMaterial(m)} />
    </li>
  )
  return (
    <section className="ce-part" aria-label="What to study from">
      <h3>To study from{list.length > 0 && <span>{list.length}</span>}</h3>
      <div className="cl-scroll" data-scroll><ul className="ce-list">{list.map(line)}</ul></div>
      <Adding label="Add a link" hint="Paste a link, or drop a file" onAdd={(words) => { if (!addLinks(it, c, null, words)) it.say(folderOf(words) ? 'Its link is missing.' : 'That is no link. It begins with https.') }} data="link" />
    </section>
  )
}
