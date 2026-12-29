import { useMemo, useState } from 'react'
import { Choice, still } from '../calendar/Answers'
import { MonthGrid } from '../calendar/MonthGrid'
import { dayName } from '../calendar/say'
import { SkyIcon, skies } from '../calendar/skies'
import { Cross, Line, Switch } from '../desk/kit'
import type { PanelProps } from '../desk/module'
import { Drop } from '../health/Drop'
import { deskPlaces } from '../health/places'
import { Said, Unreadable } from '../health/Said'
import { useSomewhere } from '../health/useDays'
import { sameQuestion, ENOUGH, rulesOn, type Answer, type Compared, type Question } from './ask'
import { stretchOf, useLive } from './live'
import { meant, readValue } from './read'
import { fromNumber, isRow, rowOf, type RowId } from './rows'
import { days, findingText, join, moreOrLess, nameOfQuestion, restText, sentence, shortDate, silence, valueText, WONDERED, wonderedText } from './say'
import { BEGINS, type Patterns } from './usePatterns'

/** The left of Patterns: the question as a sentence you can change word by word, what differs on those days, and what you kept. */
export function PatternsPanel({ stage, title, onBackups, it }: PanelProps & { it: Patterns }) {
  const { live, table, store, begun } = it
  const q = useLive(live, (s) => s.q)
  const span = useLive(live, (s) => s.span)
  const back = useLive(live, (s) => s.back)
  useSomewhere('.patterns h1')
  if (store.problem) return <Unreadable store={store} title={title} onBackups={onBackups} />
  const asking = q.rules.length > 0
  const a = asking ? it.answerTo(table, q, stretchOf(table, span, back), it.shown) : null
  return (
    <div className="desk-column pat-column" style={{ height: deskPlaces(stage).base - 82 }}>
      <div className="desk-head">
        <h1 ref={title} tabIndex={-1} className={asking ? 'pat-asks' : undefined}>{a ? <Sentence it={it} q={q} count={a.lit} /> : 'What goes together?'}</h1>
        {a ? <p>{restText(a, q)} <button type="button" className="quiet" {...still} onClick={it.clear}>Clear</button></p>
          : <p>{!table.written ? 'Here you ask your days a question.' : begun ? `${days(table.written)} written down. Which of them were alike?` : `${days(table.written)} written down so far. From ${BEGINS} on you can ask them something.`}</p>}
        <Said store={store} said={it.said} undoable={it.undoable} undo={it.undo} />
      </div>
      {begun && <>
        <Ask it={it} />
        {a && <Acts it={it} q={q} />}
        {a ? <Findings it={it} a={a} q={q} /> : <Offers it={it} />}
        <Kept it={it} q={q} />
      </>}
    </div>
  )
}

/** A number stays on one line with its unit. */
export const held = (text: string) => text.replace(/ (?=\d)|(?<=\d) /g, '\u00a0')
/** Each part of the question is a word. A click on it shows what else it could be. */
function Sentence({ it, q, count }: { it: Patterns; q: Question; count: number }) {
  const [open, setOpen] = useState<string | null>(null)
  const parts = sentence(q, count, it.table)
  return (
    <>
      {parts.map((p, i) => {
        const space = i && !p.text.startsWith(',') ? ' ' : ''
        if (!p.on) return <span key={i}>{space}{p.text}</span>
        const on = p.on
        return (
          <span key={on}>
            {space}
            <span className="answer">
              <button type="button" className="fact fact-word" aria-expanded={open === on} aria-label={`${p.text}. Change or take away`} {...still} onClick={() => setOpen(open === on ? null : on)}
                onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); it.without(on) } }}
              >{held(p.text)}</button>
              {open === on && <Drop label={`Change ${p.text}`} onClose={() => setOpen(null)}><Change it={it} q={q} on={on} onClose={() => setOpen(null)} /></Drop>}
            </span>
          </span>
        )
      })}
    </>
  )
}

export function Change({ it, q, on, onClose }: { it: Patterns; q: Question; on: string; onClose: () => void }) {
  const rules = rulesOn(q, on)
  const away = <button type="button" className="quiet pat-away" {...still} onClick={() => { it.without(on); onClose() }}>Take it away</button>
  if (on === 'weekday') return <div className="pat-change"><div className="choices week">{[1, 2, 3, 4, 5, 6, 0].map((d) => <Choice key={d} on={rules.some((r) => r.from === d)} onClick={() => it.toggle('weekday', d)}>{dayName(d)}</Choice>)}</div>{away}</div>
  if (on === 'dates') return <div className="pat-change"><DatesChange it={it} from={fromNumber(rules[0].from!)} to={fromNumber(rules[0].to!)} />{away}</div>
  if (!isRow(on)) return away
  if (on === 'sky') {
    const lit = (v: number) => rules.some((r) => (r.from === null || v >= r.from) && (r.to === null || v <= r.to))
    const set = (v: number) => it.rule('sky', skies.map((_, i) => i + 1).filter((x) => (x === v ? !lit(x) : lit(x))).map((x) => ({ from: x, to: x })))
    return <div className="pat-change"><div className="choices pat-skies">{skies.map((s, i) => <Choice key={s.id} on={lit(i + 1)} onClick={() => set(i + 1)}><SkyIcon sky={s.id} size={20} />{s.name.replace(/^An? | day$/g, '')}</Choice>)}</div>{away}</div>
  }
  return <div className="pat-change"><Amount it={it} id={on} from={rules[0].from} to={rules[0].to} />{away}</div>
}

/** Or more, or less, or between two numbers, each of which can be typed. */
function Amount({ it, id, from, to }: { it: Patterns; id: Exclude<RowId, 'sky'>; from: number | null; to: number | null }) {
  const bed = id === 'bed'
  const way = from !== null && to !== null ? 'between' : from !== null ? 'from' : 'to'
  const one = from ?? to ?? 0
  const { big } = rowOf(id)
  return (
    <>
      <div className="choices">
        <Choice on={way === 'from'} onClick={() => it.rule(id, [{ from: one, to: null }])}>{bed ? 'Or later' : 'Or more'}</Choice>
        <Choice on={way === 'to'} onClick={() => it.rule(id, [{ from: null, to: to ?? one }])}>{bed ? 'Or earlier' : 'Or less'}</Choice>
        <Choice on={way === 'between'} onClick={() => way !== 'between' && it.rule(id, [way === 'from' ? { from: one, to: one + big } : { from: one - big, to: one }])}>Between</Choice>
      </div>
      <div className="pat-fields">
        {from !== null && <Field key={`from ${from}`} it={it} id={id} value={from} label={way === 'between' ? 'From' : 'How much'} onSet={(v) => it.rule(id, [to !== null && v > to ? { from: to, to: v } : { from: v, to }])} />}
        {way === 'between' && <span>to</span>}
        {to !== null && <Field key={`to ${to}`} it={it} id={id} value={to} label={way === 'between' ? 'To' : 'How much'} onSet={(v) => it.rule(id, [from !== null && v < from ? { from: v, to: from } : { from, to: v }])} />}
      </div>
    </>
  )
}
function Field({ it, id, value, label, onSet }: { it: Patterns; id: RowId; value: number; label: string; onSet: (v: number) => void }) {
  const { table } = it
  const says = valueText(id, value, table, true)
  const [text, setText] = useState(says)
  const got = readValue(text, id, table.unit)
  const done = () => { if (text !== says && got !== null && got !== value) onSet(got) }
  return <input className="room-field" value={text} aria-label={label} aria-invalid={got === null || undefined} autoComplete="off" spellCheck={false} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={done} />
}
function DatesChange({ it, from, to }: { it: Patterns; from: string; to: string }) {
  const [end, setEnd] = useState<'from' | 'to'>('from')
  return (
    <>
      <div className="choices">
        <Choice on={end === 'from'} onClick={() => setEnd('from')}>From {shortDate(from, it.today)}</Choice>
        <Choice on={end === 'to'} onClick={() => setEnd('to')}>To {shortDate(to, it.today)}</Choice>
      </div>
      <MonthGrid key={end} value={end === 'from' ? from : to} today={it.today} min={it.table.start} max={it.today} onPick={(d) => { if (end === 'from') { it.stretch(d, d > to ? d : to); setEnd('to') } else it.stretch(d < from ? d : from, d) }} />
    </>
  )
}

/** The question can be typed, too. What it understood lights up in the rows before Enter. */
export function Ask({ it }: { it: Patterns }) {
  const { live, table, reads } = it
  const q = useLive(live, (s) => s.q)
  const text = useLive(live, (s) => s.text)
  const read = useMemo(() => (text.trim() ? reads(text) : null), [text, reads])
  const stuck = useLive(live, (s) => s.stuck)
  // What you are still in the middle of typing isn't a riddle yet.
  const first = read?.puzzles.find((p) => stuck || !text.toLowerCase().trimEnd().endsWith(p.words))
  const line = text.trim()
  const says = read?.rules.length ? meant(read, q) : null
  return (
    <Line
      value={text} onChange={it.write} onEnter={it.enter} label="Ask your days" hint="slept over 7 h, mondays, no gym" button="Ask"
      reads={read && says ? (
        <>
          <p className="pat-reads">{nameOfQuestion(says, table)}{read.look && `, and ${WONDERED[read.look]} then`}</p>
          {read.half && <p>The line is at your middle. You can pull it anywhere.</p>}
          {q.rules.length > 0 && !read.and && <p>This is a new question. <button type="button" className="quiet" {...still} onClick={() => it.write(`and ${line}`)}>Add it to this one</button></p>}
          {q.rules.length > 0 && read.and && <p>Added to what you asked. <button type="button" className="quiet" {...still} onClick={() => it.write(line.replace(/^(?:(?:and|also|plus|but)\b|[+&,])\s*(?:also\b\s*)?/i, ''))}>Start new</button></p>}
        </>
      ) : first && it.tries.length ? <div className="empty-tries pat-tries"><p>These work with your days:</p>{it.tries.map((t) => <button key={t} type="button" {...still} onClick={() => it.write(t)}>{t}</button>)}</div> : undefined} puzzled={first && (first.why.includes('“') ? first.why : `“${first.words}”: ${first.why}`)}
    />
  )
}

const WHEN = [{ id: 'same', name: 'Those days' }, { id: 'after', name: 'The day after' }] as const
export function Acts({ it, q }: { it: Patterns; q: Question }) {
  const kept = it.finds.some((f) => sameQuestion({ rules: f.rules, after: !!f.after }, q))
  return (
    <div className="acts pat-acts">
      <Switch label="Which days to look at" at={q.after ? 'after' : 'same'} all={WHEN} onPick={(id) => it.setAfter(id === 'after')} />
      {kept ? <button type="button" className="act" {...still} onClick={it.hang}>Hang on the Wall</button> : <button type="button" className="act" {...still} onClick={it.keep}>Keep this</button>}
    </div>
  )
}

/** The two or three rows that differ most clearly, with both numbers and both counts. Or that there are none. */
function Findings({ it, a, q }: { it: Patterns; a: Answer; q: Question }) {
  const { live, table } = it
  const look = useLive(live, (s) => s.look)
  const wondered = look && a.rows.get(look)
  const quiet = silence(a, q)
  const none = wondered && a.lit >= ENOUGH && a.others >= ENOUGH ? null : quiet
  const list: Compared[] = none ? [] : [...(wondered ? [wondered] : []), ...a.clear.filter((c) => c !== wondered)].slice(0, 3)
  const seen = [...a.rows.values()].filter((c) => !c.asked && !c.few).length
  const few = a.lit < ENOUGH || a.others < ENOUGH || !seen
  return (
    <section className="pat-found" aria-live="polite">
      {none ? <p className="pat-none">{none}</p> : (
        <ul>
          {list.map((c) => {
            const f = c === wondered ? wonderedText(c, a, table) : { what: moreOrLess(c), ...findingText(c, table) }
            return (
              <li key={c.id}>
                <button
                  type="button" className={`pat-finding of-${rowOf(c.id).area}`} {...still} onPointerEnter={() => live.set({ near: c.id })} onPointerLeave={() => live.set({ near: null })} onFocus={() => live.set({ near: c.id })} onBlur={() => live.set({ near: null })}
                  onClick={() => live.set({ about: { row: c.id, held: true } })}
                >
                  <b>{f.what}</b>{f.lit && <span className="pat-both"><b>{f.lit}</b>, {f.others}</span>}
                  {f.from && <small>{f.from}</small>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {!few && <p className="pat-why">{!a.clear.length ? `Looked at ${seen === 1 ? 'one other row' : `${seen} other rows`}.` : 'What went together. It can’t say why.'}</p>}
    </section>
  )
}

/** Ways to begin, made from your own days. A click draws the line. */
function Offers({ it }: { it: Patterns }) {
  if (!it.offers.length) return null
  return (
    <section className="pat-offers">
      <h2>To begin with</h2>
      {it.offers.map((o) => <button key={o.id} type="button" className="pat-offer" {...still} onClick={() => it.play(o)}><b>{o.name}</b><span>{days(o.lit)}</span></button>)}
    </section>
  )
}

/** The questions you kept, each with how it stands today. Pointing at one shows it in the rows, a click asks it. */
export function Kept({ it, q }: { it: Patterns; q: Question }) {
  const { finds, table, live, shown, answerTo } = it
  const span = useLive(live, (s) => s.span)
  const list = useMemo(() => [...finds].sort((a, b) => a.created.localeCompare(b.created)).map((f) => {
    const own: Question = { rules: f.rules, after: !!f.after }
    const known = f.rules.every((r) => isRow(r.row) || r.row === 'weekday' || r.row === 'dates')
    const a = answerTo(table, own, stretchOf(table, span, 0), shown)
    const none = silence(a, own)
    return { f, own, known, name: known ? nameOfQuestion(own, table) : f.text, says: !known ? 'This version can’t ask that.' : !a.lit ? 'No day like that in these.' : a.lit < ENOUGH || a.others < ENOUGH ? `${days(a.lit)}, too few to say` : none ? `${days(a.lit)}, nothing clearly different` : `${days(a.lit)}: ${join(a.clear.slice(0, 2).map((c) => moreOrLess(c).toLowerCase()))}` }
  }), [finds, table, span, shown, answerTo])
  if (!list.length) return null
  return (
    <section className="pat-kept">
      <h2>Kept</h2>
      <ul data-scroll>
        {list.map(({ f, own, known, name, says }) => (
          <li key={f.id} data-on={sameQuestion(own, q) || undefined}>
            <button type="button" className="pat-line-kept" disabled={!known} aria-pressed={sameQuestion(own, q)} {...still} onPointerEnter={() => live.set({ tryout: own })} onPointerLeave={() => it.write(live.state.text)} onClick={() => it.open(own)}><b>{name}</b><span>{says}</span></button>
            <button type="button" className="lift-drop" aria-label={`Don’t keep ${name}`} {...still} onClick={() => it.letGo(f)}><Cross /></button>
          </li>
        ))}
      </ul>
    </section>
  )
}
