import { addDays, daysBetween } from '../data/dates'
import { save } from '../data/store'
import { dayLine, inDays, longDay } from '../calendar/say'
import type { AreaId } from '../modules'
import { dayIn } from '../todos/when'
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
  by?: Undoer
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

const names: Record<AreaId, string> = { health: 'Health', college: 'College', calendar: 'Calendar', money: 'Money', outreach: 'Outreach', patterns: 'Patterns' }
/** As many of one area as are shown before you ask for more. */
const SOME = 4
const LEAST = 0.38

const reading = (r: Reading & { by: Undoer }): Row => ({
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

/** Before anything is typed: what is likely now, and what you opened last. */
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
  const last = (store.settings.find((s) => s.id === LAST)?.value ?? '').split(' ').flatMap((key): Row[] => {
    if (key.startsWith('way/')) return way(key.slice(4))
    if (key.startsWith('day/')) return [dated(key.slice(4), world)]
    const thing = key.startsWith('found/') && known.things.things.find((t) => t.key === key.slice(6))
    return thing ? [found({ thing, score: 1, all: known.things.things.filter((t) => t.fold === thing.fold).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')) }, world)] : []
  }).filter((r) => !now.some((n) => n.key === r.key)).slice(0, 4)
  const more = [...way('timetable'), ...(late ? [] : way('plan')), ...way('back-up')].filter((r) => ![...now, ...last].some((x) => x.key === r.key)).slice(0, Math.max(1, 8 - now.length - last.length))
  return [
    { id: 'now', name: late ? 'Tonight' : 'Now', sure: 1, rows: now },
    { id: 'last', name: 'Opened last', sure: 0, rows: last },
    { id: 'more', name: 'Also here', sure: 0, rows: [...more, keys] },
  ].filter((s) => s.rows.length)
}

/** Everything the words can mean, in groups, the likeliest group first. `wide` are the groups that were opened to show all. */
export function rowsFor(text: string, known: Known, world: World, wide: ReadonlySet<string>): Section[] {
  const { today, gym: { store: { problem } } } = world
  const out: Section[] = []
  const reads = problem ? [] : readAll(text, world)

  const dates = problem ? [] : datesIn(text, today)
  if (dates.length) out.push({ id: 'day', name: dates.length > 1 ? 'Days' : 'Day', sure: text.trim().length > 4 ? 0.94 : 0.7, rows: dates.map((d) => dated(d, world)) })

  const whole = text.trim().toLowerCase()
  const ways = find(known.ways, text).map(({ of, score }) => ({ of, sure: score === 1 ? 0.96 : /^(?:page-|gym$|food$|daily$|wall$)/.test(of.key) && score > 0.73 ? score * 0.96 : score * 0.78 })).filter((w) => w.sure >= 0.46).sort((a, b) => b.sure - a.sure)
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
  const useful = reads.filter((r) => r.sure >= 0.25 || !out.length)
  if (useful.length) out.push({ id: 'write', name: 'Write down', sure: useful[0].sure, rows: useful.map(reading) })
  return out.sort((a, b) => b.sure - a.sure)
}
