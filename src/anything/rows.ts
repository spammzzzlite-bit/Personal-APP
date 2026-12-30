import { addDays, daysBetween } from '../data/dates'
import { clock } from '../data/derive'
import { save } from '../data/store'
import { examsOf } from '../calendar/days'
import { dayLine, inDays, longDay } from '../calendar/say'
import { durationText } from '../health/workouts'
import type { AreaId } from '../modules'
import { cents } from '../money/sums'
import { dayIn, standing, whenText } from '../todos/when'
import { answerTo, isAsked } from './answers'
import { datesIn, dayAside } from './dated'
import { likely, TRIES } from './likely'
import type { Look } from './look'
import { find, indexOf, type Index } from './match'
import { readAll, type Reading, type Undoer } from './readers'
import { fold, timesOf, type Found, type Thing } from './things'
import { goTo, waysOf, wayTo, type Way } from './ways'
import type { World } from './world'

/** What came of choosing a row: a sentence and the way back, or nothing when it took you somewhere. */
export interface Outcome {
  said?: string
  by?: Undoer[]
  /** Stay open: with these words in the line, with more of a group, or with all the keys. */
  write?: string
  widen?: string
  keys?: boolean
}
export interface Row {
  key: string
  area: AreaId | null
  title: string
  detail: string
  /** At the right: its day. */
  aside: string
  times?: number
  /** The typed letters are marked in it. */
  marks?: boolean
  verb: string
  look: Look
  run: () => Outcome | Promise<Outcome>
}
export interface Section {
  id: string
  name: string
  /** How likely its first row is meant. */
  sure: number
  rows: Row[]
}

const names: Record<AreaId, string> = { health: 'Health', college: 'College', calendar: 'Calendar', money: 'Money', outreach: 'Outreach', patterns: 'Patterns', later: 'Later' }
/** As many of one area as are shown before you ask for more. */
const SOME = 4
const LEAST = 0.38

const reading = (r: Reading & { by: Undoer[] }): Row => ({
  key: `read/${r.key}`, area: r.area, title: r.title, detail: r.detail, aside: '', verb: r.verb ?? 'Log', look: r.look ?? { is: 'words', title: r.title, note: r.detail },
  run: () => { const said = r.does(); return said ? { said, by: r.by } : {} },
})
const gone = (way: Way, world: World): Row => ({
  key: `way/${way.key}`, area: way.area, title: way.title, detail: way.about(world), aside: '', marks: true, verb: way.verb ?? 'Go', look: way.look?.(world) ?? { is: 'words', title: way.title, note: way.about(world) },
  run: async () => { if (way.verb === undefined) opened(`way/${way.key}`, world); const said = await way.run(world); return said ? { said } : {} },
})
const found = (f: Found, world: World, marks = true): Row => ({
  key: `found/${f.thing.key}`, area: f.thing.area, title: f.thing.title, detail: f.thing.sub || f.thing.kind, aside: marks && f.thing.date ? dayIn(f.thing.date, world.today) : '', ...(timesOf(f.all, world.today) > 1 ? { times: timesOf(f.all, world.today) } : {}), marks,
  verb: wayTo(f.thing), look: { is: 'thing', found: f }, run: () => { opened(`found/${f.thing.key}`, world); goTo(f.thing, world); return {} },
})
const dated = (date: string, world: World): Row => {
  const { today, calendar: { days }, hour } = world
  const off = daysBetween(today, date)
  return {
    key: `day/${date}`, area: 'calendar', title: longDay(date, today), detail: dayLine(days.on(date), days.on(addDays(date, 1)), hour), aside: off < -1 ? `${-off} days ago` : off < 0 ? 'yesterday' : inDays(off), verb: 'Open in the Calendar', look: { is: 'day', date },
    run: () => { opened(`day/${date}`, world); world.links.day(date); return {} },
  }
}
const keys: Row = { key: 'keys', area: null, title: 'All keys', detail: 'what the keyboard does on each page', aside: '', marks: true, verb: 'Show', look: { is: 'words', title: 'Keys', note: 'Everything the keyboard can do, page by page. You can also type ? here.' }, run: () => ({ keys: true }) }

/** What you opened last is kept as a choice, by name: the newest first, as many as fit. */
const LAST = 'opened'
function opened(key: string, { gym: { store } }: World) {
  const was = store.settings.find((s) => s.id === LAST)?.value ?? ''
  const all = [key, ...was.split(' ').filter((k) => k && k !== key)]
  while (all.join(' ').length > 200) all.pop()
  if (/\s/.test(key) || all.join(' ') === was || store.problem) return
  save('settings', { id: LAST, value: all.join(' '), changed: new Date().toISOString() })
}

/** What can be looked through. Made once, and again only when something is saved. */
export interface Known {
  things: Index<Thing>
  ways: Index<Way>
}
export const knownFrom = (things: Thing[], world: World): Known => ({ things: indexOf(things), ways: indexOf(waysOf(world)) })

/** From this many hours before it begins a class is said. */
const SOON = 1.5
/** What this day still holds: an exam or a class, a bill, and who waits for you. At most one of each, and nothing that is only late. */
function ahead(known: Known, world: World): Row[] {
  const { today, hour, calendar, money, outreach, gym: { store } } = world
  const row = (key: string, detail: string, title?: string): Row[] => {
    const thing = known.things.things.find((t) => t.key === key)
    return thing ? [{ ...found({ thing, score: 1, all: [thing] }, world, false), detail, marks: false, ...(title ? { title } : {}) }] : []
  }
  const exam = examsOf(store, today, hour).filter((e) => !e.over && !e.todo.done && e.todo.date >= today && e.days <= 1).sort((a, b) => a.days - b.days)[0]
  const slot = calendar.days.on(today).slots.filter((s) => !s.off && s.from > hour - 0.25 && s.from - hour <= SOON).sort((a, b) => a.from - b.from)[0]
  const min = slot && Math.round((slot.from - hour) * 60)
  const out = exam ? row(`todos/${exam.todo.id}`, `${exam.role === 'exam' ? 'exam' : 'due'} ${whenText(standing(exam.todo, today), today)}`)
    : slot ? row(`classes/${slot.lesson.id}`, [`class ${min > 0 ? `in ${durationText(min)}` : 'now'}, at ${clock(slot.from, true)}`, slot.lesson.place].filter(Boolean).join(', ')) : []
  const bill = money.coming.find((d) => d.date >= today && d.date <= addDays(today, 1))
  if (bill) {
    const text = money.text(cents(bill.bill.amount))
    out.push({
      key: `pay/${bill.bill.id}`, area: 'money', title: `Paid ${bill.bill.what}, ${text}`, detail: `due ${dayIn(bill.date, today)}`, aside: '', verb: 'Log', look: { is: 'bill', bill: bill.bill },
      run: () => { money.pay(bill); return { said: `${bill.bill.what}, ${text}, paid today.`, by: ['money'] } },
    })
  }
  const [first, ...more] = outreach.due.filter((d) => d.lead.next)
  if (first) out.push(...row(`leads/${first.lead.id}`, `${first.what}, ${first.when}${more.length ? `, and ${more.length} more` : ''}`))
  return out
}

/** Before anything is typed: what is likely now, what this day still holds, and what you opened last. */
export function atRest(known: Known, world: World): Section[] {
  const { hour, gym: { store } } = world
  const way = (key: string) => { const w = known.ways.things.find((x) => x.key === key); return w ? [gone(w, world)] : [] }
  // With a file that can't be read there is nothing to write to.
  if (store.problem) return [{ id: 'more', name: 'Go to', sure: 0, rows: [...way('restore'), keys] }]
  if (!known.things.things.length && !store.supplements.length) {
    return [
      { id: 'try', name: 'Write something like', sure: 1, rows: TRIES.map((line): Row => ({ key: `try/${line}`, area: null, title: line, detail: '', aside: '', verb: 'Put it in the line', look: { is: 'words', title: 'One line for everything', note: 'Write what you did, what you plan, or what you are looking for. It says what it understood, and nothing is saved before you press Enter.' }, run: () => ({ write: line }) })) },
      { id: 'more', name: 'Go to', sure: 0, rows: [...way('page-health'), ...way('page-calendar'), ...way('timetable'), keys] },
    ]
  }
  const late = hour >= 20
  const now = [...(late ? way('did') : []), ...likely(world).map(reading), ...(late ? way('plan') : [])]
  const next = ahead(known, world)
  const last = (store.settings.find((s) => s.id === LAST)?.value ?? '').split(' ').flatMap((key): Row[] => {
    if (key.startsWith('way/')) return way(key.slice(4))
    if (key.startsWith('day/')) return [dated(key.slice(4), world)]
    const thing = key.startsWith('found/') && known.things.things.find((t) => t.key === key.slice(6))
    return thing ? [found({ thing, score: 1, all: known.things.things.filter((t) => t.fold === thing.fold).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')) }, world)] : []
  }).filter((r) => ![...now, ...next].some((n) => n.key === r.key)).slice(0, Math.max(1, Math.min(4, 8 - now.length - next.length)))
  const more = [...way('timetable'), ...(late ? [] : way('plan')), ...way('back-up')].filter((r) => ![...now, ...next, ...last].some((x) => x.key === r.key)).slice(0, Math.max(1, 8 - now.length - next.length - last.length))
  return [
    { id: 'now', name: late ? 'Tonight' : 'Now', sure: 1, rows: now },
    { id: 'ahead', name: 'Today', sure: 0, rows: next },
    { id: 'last', name: 'Opened last', sure: 0, rows: last },
    { id: 'more', name: 'Also here', sure: 0, rows: [...more, keys] },
  ].filter((s) => s.rows.length)
}

/** Everything the words can mean, in groups, the likeliest group first. `wide` are the groups that were opened to show all. */
export function rowsFor(text: string, known: Known, world: World, wide: ReadonlySet<string>): Section[] {
  const { today, gym: { store: { problem } } } = world
  const out: Section[] = []
  const answer = answerTo(text, world)
  if (answer) {
    const { area, title, note, lines, days, look, where, go } = answer
    out.push({ id: 'answer', name: 'Answer', sure: 0.99, rows: [{ key: 'answer', area, title, detail: note, aside: '', verb: `Open ${where}`, look: look ?? { is: 'words', title, note, ...(lines ? { lines } : {}), ...(days ? { days } : {}) }, run: () => { go(world); return {} } }] })
  }
  // A question nobody here knows is no meal either.
  const reads = problem || answer ? [] : readAll(text, world).filter((r) => r.key !== 'to-food' || !isAsked(text))

  const dates = problem ? [] : datesIn(text, today)
  if (dates.length) out.push({ id: 'day', name: dates.length > 1 ? 'Days' : 'Day', sure: text.trim().length > 4 ? 0.94 : 0.7, rows: dates.map((d) => dated(d, world)) })

  const whole = text.trim().toLowerCase()
  const ways = find(known.ways, text).map(({ of, score }) => ({ of, sure: score === 1 || of.names?.includes(whole) ? 0.97 : /^(?:page-|gym$|food$|daily$|wall$)/.test(of.key) && score > 0.73 ? score * 0.96 : score * 0.78 })).filter((w) => w.sure >= 0.46).sort((a, b) => b.sure - a.sure)
  const help = 'keys keyboard shortcuts help'.split(' ').some((w) => whole.length > 2 && w.startsWith(whole))
  const paths = [...(help ? [keys] : []), ...ways.slice(0, wide.has('go') ? 12 : help ? 2 : 3).map((w) => gone(w.of, world))]
  if (paths.length) out.push({ id: 'go', name: 'Go to', sure: help ? 0.9 : ways[0].sure, rows: paths })

  const by = new Map<AreaId, Found[]>()
  // "dal rice yesterday" is looked for on that day, if it is there.
  const aside = dates.length || problem ? null : dayAside(text, today)
  const onDay = aside && find(known.things, aside.rest).filter((h) => h.of.date === aside.date)
  // A date is everything on that day, and no number that looks like it.
  const hits = dates.length ? known.things.things.filter((t) => t.date === dates[0] && t.list !== 'days').map((of) => ({ of, score: 0.6 })) : onDay?.length ? onDay : find(known.things, text)
  // One letter fits nearly everything, and beside something that fits well the far-fetched only is in the way.
  const least = whole.length < 2 ? 0.7 : hits.some((h) => h.score > 0.75) ? 0.45 : LEAST
  for (const f of fold(hits.filter((h) => h.score >= least), today)) by.set(f.thing.area, [...(by.get(f.thing.area) ?? []), f])
  for (const [area, all] of by) {
    const some = wide.has(area) ? all.slice(0, 60) : all.length <= SOME + 1 ? all : all.slice(0, SOME)
    const rows = some.map((f) => found(f, world, !dates.length))
    const [{ thing, score }] = all
    if (all.length > rows.length && !wide.has(area)) {
      rows.push({ key: `more/${area}`, area, title: `${all.length - rows.length} more`, detail: `in ${names[area]}`, aside: '', verb: 'Show them', look: { is: 'words', title: `${all.length - rows.length} more in ${names[area]}`, lines: all.slice(rows.length, rows.length + 6).map((f) => [f.thing.title, f.thing.date ? dayIn(f.thing.date, today) : f.thing.kind]) }, run: () => ({ widen: area }) })
    }
    // Something that was done long ago is rarely meant when you write it down again.
    out.push({ id: area, name: names[area], sure: score * (whole.length < 2 ? 0.7 : thing.list === 'todos' && !(thing.open && thing.date! >= today) ? 0.56 : 0.8), rows })
  }

  // Without a better idea it can still be a meal for Food to look at.
  const named = ways.some((w) => w.of.names?.includes(whole))
  const useful = reads.filter((r) => r.sure >= (named ? 0.5 : 0.25) || !out.length)
  if (useful.length) out.push({ id: 'write', name: 'Write down', sure: useful[0].sure, rows: useful.map(reading) })
  return out.sort((a, b) => b.sure - a.sure)
}
