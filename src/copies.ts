import { dateKey, dayText } from './data/dates'
import { lists, type Backup, type List } from './data/format'

/** The words for the copies of your data: when one was made, what is in it, and what is different from now. */
type Counts = Record<List, number>
export const whenText = (iso: string) => {
  const d = new Date(iso)
  const key = dateKey(d)
  return `${key === dateKey(new Date()) ? 'Today' : dayText(key)}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
}
export const kindText: Record<Backup['kind'], string> = { manual: 'yours', daily: 'daily', 'before-restore': 'before a restore' }
const NAMES: Partial<Record<List, [one: string, more: string]>> = {
  workouts: ['workout', 'workouts'], meals: ['meal', 'meals'], weights: ['weigh-in', 'weigh-ins'], steps: ['day of steps', 'days of steps'], water: ['day of water', 'days of water'], sleeps: ['night', 'nights'], doses: ['supplement', 'supplements'], wall: ['piece on the wall', 'pieces on the wall'],
  todos: ['to-do', 'to-dos'], routines: ['daily task', 'daily tasks'], classes: ['class', 'classes'], breaks: ['break', 'breaks'], days: ['day looked back on', 'days looked back on'], subjects: ['subject', 'subjects'], marks: ['mark', 'marks'], topics: ['topic', 'topics'],
  spends: ['payment', 'payments'], settles: ['repayment', 'repayments'], bills: ['bill', 'bills'], leads: ['lead', 'leads'], slips: ['thing kept for later', 'things kept for later'], mails: ['thing from your mail', 'things from your mail'],
}
const many = (list: List, n: number) => `${n.toLocaleString()} ${NAMES[list]![n === 1 ? 0 : 1]}`
const named = lists.filter((l) => NAMES[l])
/** "12 workouts, 30 meals, 9 weigh-ins": all there is, and nothing about what there isn't. */
export const countText = (x: Counts) => named.filter((l) => x[l]).map((l) => many(l, x[l])).join(', ') || 'Nothing yet'
/** The same in short: the three there is most of, and how much else. */
export function shortCount(x: Counts): string {
  const all = named.filter((l) => x[l]).sort((a, b) => x[b] - x[a])
  const rest = all.slice(3).reduce((n, l) => n + x[l], 0)
  return all.length ? `${all.slice(0, 3).map((l) => many(l, x[l])).join(', ')}${rest ? ` and ${rest.toLocaleString()} more` : ''}` : 'Nothing yet'
}
/** Only what differs from now, the most first: "3 meals and 1 payment fewer than now". */
export function differsText(then: Counts, now: Counts): string {
  const by = (way: 1 | -1) => named.map((l) => [l, (then[l] - now[l]) * way] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  const say = (list: (readonly [List, number])[]) => {
    const shown = list.slice(0, 2).map(([l, n]) => many(l, n))
    const rest = list.slice(2).reduce((n, [, x]) => n + x, 0)
    return rest ? `${shown.join(', ')} and ${rest.toLocaleString()} other${rest === 1 ? '' : 's'}` : shown.join(' and ')
  }
  const [less, more] = [by(-1), by(1)]
  if (!less.length && !more.length) return 'as much of everything as now'
  return [less.length && `${say(less)} fewer`, more.length && `${say(more)} more`].filter(Boolean).join(', ')
}
