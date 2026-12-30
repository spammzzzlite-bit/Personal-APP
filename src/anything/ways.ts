import { addDays, fromKey } from '../data/dates'
import type { Lists } from '../data/format'
import { backUp } from '../data/store'
import { slotsOn } from '../calendar/days'
import { shows } from '../daily/useHabits'
import { kcalText, macros, mealsOn, readyFrom, withoutText } from '../food/meals'
import { agoText, lastOf, musclesOf, nameFor } from '../health/workouts'
import { daysBetween } from '../data/dates'
import type { Taken } from '../health/useUndo'
import type { AreaId } from '../modules'
import { isOn, placeOf, routinesOn, standing } from '../todos/when'
import { nameOf, siteName, whenKept } from '../later/say'
import type { Look } from './look'
import type { Fields } from './match'
import { itemOf, type Thing } from './things'
import type { World } from './world'

/** Somewhere to go, or something the app does. */
export interface Way extends Fields {
  key: string
  area: AreaId | null
  /** What is there, or what it does. */
  about: (world: World) => string
  /** What Enter does with it. "Go" without one. */
  verb?: string
  /** A sentence when it says something here instead of taking you somewhere. */
  run: (world: World) => string | void | Promise<string>
  look?: (world: World) => Look
  /** What means just this and nothing else, whatever else has the word in it. */
  names?: string[]
}

const page = (id: AreaId, title: string, more: string, about: Way['about']): Way => ({ key: `page-${id}`, area: id, title, more, about, run: (w) => w.links.go(id) })
const lately = ({ gym, today }: World) => {
  const last = lastOf(gym.workouts, today)
  return last ? `${nameFor(musclesOf(last))}, ${agoText(daysBetween(last.date, today), last.date, today)}` : 'your body, and what you trained'
}
const eatenToday = ({ food, today }: World) => {
  const foods = mealsOn(food.meals, today).flatMap((m) => m.foods)
  return foods.length ? [`${kcalText(foods)} today`, withoutText(foods)].filter(Boolean).join(', ') : 'what you ate, day by day'
}

const taken = (t: Taken | null, none: string) => (t ? `${t.what}, in ${t.where}` : none)

const fixed: Way[] = [
  { key: 'page-home', area: null, title: 'Home', more: 'today main page start all', about: () => 'all of it at once', run: (w) => w.links.go('home') },
  { key: 'gym', area: 'health', title: 'Gym', more: 'health workout body muscles training', about: lately, look: () => ({ is: 'body' }), run: (w) => w.links.go('health', 'gym') },
  { key: 'food', area: 'health', title: 'Food', more: 'health meals eat calories kcal', about: eatenToday, look: (w) => ({ is: 'log', date: w.today, changes: [] }), run: (w) => w.links.go('health', 'food') },
  { key: 'daily', area: 'health', title: 'Daily', more: 'health sleep weight water steps supplements', about: () => 'sleep, weight, water, steps and supplements', look: (w) => ({ is: 'log', date: w.today, changes: [] }), run: (w) => w.links.go('health', 'daily') },
  { key: 'wall', area: 'health', title: 'Wall', more: 'health pictures lines quotes postcards', about: ({ wall }) => (wall.wall.length ? `${wall.wall.length} piece${wall.wall.length === 1 ? '' : 's'}` : 'pictures and lines of yours'), look: (w) => (w.wall.lit?.text ? { is: 'line', text: w.wall.lit.text } : { is: 'words', title: 'Your wall' }), run: (w) => w.links.go('health', 'wall') },
  { ...page('health', 'Health', 'gym food daily wall body', lately), run: (w) => w.links.go('health') },
  { ...page('college', 'College', 'subjects marks grades exams university', (w) => w.college.status), look: ({ college: { courses, sums, scale, status } }) => ({ is: 'words', title: 'College', note: status, lines: courses.slice(0, 8).map((c) => { const s = sums.get(c.key)!; return [c.name, s.settled ? scale[s.from].name : `${scale[s.to].name} possible`] }) }) },
  { ...page('calendar', 'Calendar', 'day week plan schedule', () => 'your day, hour by hour'), look: (w) => ({ is: 'day', date: w.today }) },
  { ...page('money', 'Money', 'spending payments bills budget', (w) => w.money.status), look: ({ money: { days, status }, today }) => ({ is: 'words', title: 'Money', note: status, days: Array.from({ length: 7 }, (_, i) => (days.get(addDays(today, i - 6)) ?? []).reduce((sum, t) => sum + t.own, 0)) }) },
  { ...page('outreach', 'Outreach', 'internships clients leads people mails', (w) => w.outreach.status), look: ({ outreach: { due, status } }) => ({ is: 'words', title: 'Outreach', note: status, lines: due.slice(0, 6).map((d) => [d.lead.name, d.what]) }) },
  page('patterns', 'Patterns', 'all days compare insights', (w) => w.patterns.status),
  { ...page('later', 'Later', 'links saved kept read watch learn drawer', (w) => w.later.status), look: ({ later: { open, today, status } }) => ({ is: 'words', title: 'Later', note: status, lines: open.slice(0, 6).map((s) => [nameOf(s), siteName(s) ?? whenKept(s, today)]) }) },
  { key: 'pull-one', area: 'later', title: 'Pull one out', more: 'later something to read watch learn free time bored random', verb: 'Pull', about: () => 'by chance, from what you kept', run: (w) => { w.links.go('later'); w.later.pull() } },
  { key: 'week', area: 'calendar', title: 'This week', more: 'calendar view seven days', about: () => 'in the Calendar', run: (w) => { w.links.day(w.today); w.calendar.look(w.today, 'week') } },
  { key: 'timetable', area: 'calendar', title: 'Timetable', more: 'classes lectures semester schedule', about: ({ calendar }) => (calendar.timetable.list.length ? `${calendar.timetable.list.length} classes a week` : 'your classes, once for all weeks'), run: (w) => { w.links.go('calendar'); w.calendar.show('timetable') } },
  { key: 'plan', area: 'calendar', title: 'Plan tomorrow', more: 'calendar next day', about: () => 'with what is left from today', look: (w) => ({ is: 'day', date: addDays(w.today, 1) }), run: (w) => { w.links.go('calendar'); w.calendar.plan(true) } },
  { key: 'did', area: 'calendar', title: 'What did you do today?', more: 'write down the day evening look back', about: () => 'the day, to write down', look: (w) => ({ is: 'day', date: w.today }), run: (w) => { w.links.day(w.today); w.calendar.setMode('did') } },
  { key: 'weeks', area: 'health', title: 'Weeks in Daily', more: 'four weeks table sleep weight water steps', about: () => 'four weeks of everything, in rows', run: (w) => { w.links.go('health', 'daily'); w.daily.setWeeks(true) } },
  ...shows.map((s): Way => ({ key: `bars-${s.id}`, area: 'health', title: `${s.name} by day`, more: 'daily bars four weeks', about: () => 'the bars in Daily', run: (w) => { w.links.go('health', 'daily'); w.daily.setShow(s.id) } })),
  { key: 'gym-weeks', area: 'health', title: 'Gym over 4 weeks', more: 'how often muscles trained', about: () => 'how often each muscle was trained', look: () => ({ is: 'body' }), run: (w) => { w.links.go('health', 'gym'); w.gym.setSeen('weeks') } },
  ...macros.map((m): Way => ({ key: `lens-${m.id}`, area: 'health', title: `${m.name} by day`, more: 'food grams macros', about: () => 'Food, about this one', run: (w) => { w.links.go('health', 'food'); w.food.setLens(m.id) } })),
  { key: 'list', area: 'health', title: 'Add a supplement', more: 'daily pills list new', about: () => 'to your own list in Daily', run: (w) => { w.links.go('health', 'daily'); w.daily.edit(null) } },
  {
    key: 'undo', area: null, title: 'Undo', more: 'take that back ctrl z', names: ['undo', 'take back', 'take that back', 'undo that'], verb: 'Take it back', about: ({ history }) => taken(history.next(), 'nothing to take back'),
    look: ({ history }) => ({ is: 'words', title: 'Undo', note: taken(history.next(), 'There is nothing to take back since the app was opened'), lines: [['Anywhere', 'Ctrl Z']] }), run: ({ history }) => history.undo(),
  },
  {
    key: 'redo', area: null, title: 'Redo', more: 'do again ctrl y', names: ['redo', 'do again'], verb: 'Do it again', about: ({ history }) => taken(history.again(), 'nothing was taken back'),
    look: ({ history }) => ({ is: 'words', title: 'Redo', note: taken(history.again(), 'Nothing was taken back that could be done again'), lines: [['Anywhere', 'Ctrl Y']] }), run: ({ history }) => history.redo(),
  },
  {
    key: 'back-up', area: null, title: 'Back up now', more: 'backup save copy data', names: ['backup', 'back up', 'back-up'], verb: 'Do it', about: () => 'a copy of everything, on this laptop',
    look: ({ gym: { store } }) => ({ is: 'words', title: 'Back up now', note: 'A copy of all your data, in the backups folder on this laptop. Yours are never cleared away.', lines: [['Copies there', String(store.backups.length)], ['Your data', store.file]] }),
    run: async () => (await backUp()) ?? 'Backed up.',
  },
  { key: 'restore', area: null, title: 'Restore a backup', more: 'backups download copy file data', about: ({ gym: { store } }) => (store.backups.length ? `${store.backups.length} to choose from` : 'none yet'), verb: 'Open', run: (w) => w.openBackups() },
]
/** Every place, and the parts of a page that it names itself. */
export function waysOf(world: World): Way[] {
  const own = (['college', 'money', 'outreach', 'patterns'] as const).flatMap((id) => (world[id].views?.all ?? []).map((v): Way => ({
    key: `view-${id}-${v.id}`, area: id, title: v.name, more: id, about: () => `in ${id[0].toUpperCase()}${id.slice(1)}`, run: (w) => { w.links.go(id); w[id].views?.go(v.id) },
  })))
  const { unit } = world.daily
  const other = unit === 'kg' ? 'lb' : 'kg'
  const all: Way[] = [...fixed, ...own, { key: 'unit', area: null, title: `Weigh in ${other}`, more: 'unit pounds kilograms settings change', verb: 'Change', about: () => `now it is ${unit}`, run: (w) => { w.daily.setUnit(other); return `Weights are in ${other} now.` } }]
  // Its other names count nearly as much as its own.
  return all.map((w) => ({ ...w, sub: w.more, more: '' }))
}

/** The next day a daily task or a class comes. */
function nextDay(from: string, is: (date: string) => boolean): string | null {
  for (let i = 0; i < 60; i++) if (is(addDays(from, i))) return addDays(from, i)
  return null
}
/** Where Enter leads on something that was found, in words. */
export function wayTo(t: Thing): string {
  if (['workouts', 'meals', 'usuals', 'weights', 'steps', 'water', 'sleeps', 'supplements', 'doses', 'wall'].includes(t.list)) return `Open in ${t.list === 'workouts' ? 'Gym' : t.list === 'meals' || t.list === 'usuals' ? 'Food' : t.list === 'wall' ? 'Wall' : 'Daily'}`
  if (t.list === 'classes') return 'Open in the timetable'
  if (['todos', 'routines', 'breaks', 'days'].includes(t.list)) return 'Open in the Calendar'
  return `Open in ${t.area[0].toUpperCase()}${t.area.slice(1)}`
}
/** Goes to something that is saved: to its day, and where it can be, to the thing itself. */
export function goTo(t: Thing, world: World) {
  const { links, calendar, food, wall, daily, today, gym: { store } } = world
  const date = t.date ?? today
  const pick = (todo: Lists['todos']) => {
    links.day(placeOf(todo, today).date)
    calendar.pickUp(standing(todo, today))
  }
  switch (t.list) {
    case 'workouts': return links.health('gym', date)
    case 'meals': links.go('health', 'food'); return food.look(date, t.id)
    case 'usuals': { links.go('health', 'food'); const u = itemOf(store, 'usuals', t.id); return u && food.prepare(readyFrom(u)) }
    case 'weights': case 'steps': case 'water': case 'sleeps': case 'doses': return links.health('daily', date)
    case 'supplements': links.health('daily', today); return daily.setShow('supplements')
    case 'wall': links.go('health', 'wall'); return wall.show(t.id)
    case 'todos': { const x = itemOf(store, 'todos', t.id); return x ? pick(x) : links.day(date) }
    case 'routines': {
      const r = itemOf(store, 'routines', t.id)
      const on = r && nextDay(today, (d) => isOn(r, d))
      if (!r || !on) return links.day(today)
      const one = routinesOn([r], store.todos, on, today)[0] ?? store.todos.find((x) => x.routine === r.id && x.date === on)
      return one ? pick(one) : links.day(on)
    }
    case 'classes': {
      const l = itemOf(store, 'classes', t.id)
      links.go('calendar')
      calendar.show('timetable')
      return l && !t.date ? calendar.timetable.pick(l) : undefined
    }
    case 'breaks': case 'days': return links.day(date)
    case 'subjects': return links.subject(t.title)
    case 'marks': case 'topics': {
      const x = t.list === 'marks' ? itemOf(store, 'marks', t.id) : itemOf(store, 'topics', t.id)
      const s = x && itemOf(store, 'subjects', x.subject)
      return s ? links.subject(s.name) : links.go('college')
    }
    case 'terms': links.go('college'); return world.college.show('all')
    case 'spends': case 'settles': return links.money(date)
    case 'bills': links.go('money'); world.money.show(world.money.current); return world.money.setOpen({ is: 'bill', id: t.id })
    case 'leads': links.go('outreach'); return world.outreach.look(t.id)
    case 'finds': {
      const f = itemOf(store, 'finds', t.id)
      links.go('patterns')
      return f && world.patterns.open({ rules: f.rules, after: !!f.after })
    }
    case 'slips': links.go('later'); return world.later.look(t.id)
    default: return links.go(t.area)
  }
}
/** When a class is next, for the pane. */
export const nextClass = (l: Lists['classes'], world: World) => nextDay(world.today, (d) => slotsOn({ classes: [l], semesters: world.gym.store.semesters }, d).some((s) => !s.off))
export const weekdayName = (date: string) => fromKey(date).toLocaleDateString(undefined, { weekday: 'long' })
