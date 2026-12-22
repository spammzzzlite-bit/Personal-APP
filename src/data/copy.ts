import { ago, clock, dayDate, hoursText, type Live, type Snapshot } from './derive'
import { dayText } from './dates'
import { durationText } from '../health/workouts'
import { gramsOf, guessText, isGuess, sumText } from '../food/meals'
import { doseText } from '../supplements/kinds'
import { courses, goals, type AreaId, type CourseId } from './sample'

/** Titles that carry on a sentence: "and push day". */
const lower = (t: string) => t[0].toLowerCase() + t.slice(1)
const join = (list: string[]) => (list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)
export const mealCount = (n: number) => `${n} meal${n === 1 ? '' : 's'}`
export const titleOf = (x: Live) => (x.study ? `Study ${x.title}` : x.title)

/** The one sentence at the top of each page, and the line under it. */
export function headline(page: Exclude<AreaId, 'health'> | 'home', s: Snapshot): { title: string; note: string } {
  if (page === 'home') {
    const trained = s.today.filter((x) => x.workout && x.state === 'done').map((x) => lower(x.title))
    const ate = s.today.filter((x) => x.meal).length
    const extra = [...trained, ...(ate ? [mealCount(ate)] : [])]
    const tally = `${s.doneToday} of ${s.plannedToday} done today${extra.length ? `, plus ${join(extra)}` : ''}.`
    const [next] = s.upcoming
    if (s.current) {
      return {
        title: `${titleOf(s.current)} until ${clock((s.current.plan ?? s.current.did)![1])}`,
        note: next ? `${tally} Then ${titleOf(next)} at ${clock(next.plan![0])}.` : tally,
      }
    }
    if (next) {
      const [, then] = s.upcoming
      return {
        title: `${titleOf(next)} at ${clock(next.plan![0])}`,
        note: then ? `${tally} Then ${titleOf(then)} at ${clock(then.plan![0])}.` : tally,
      }
    }
    const tomorrow = s.live.find((x) => x.day === 1 && x.plan)
    return {
      title: 'That’s today done',
      note: `${tally}${tomorrow ? ` Tomorrow starts with ${titleOf(tomorrow)} at ${clock(tomorrow.plan![0])}.` : ''}`,
    }
  }
  if (page === 'college') {
    const soonest = [...courses].sort((a, b) => a.inDays - b.inDays)[0]
    return {
      title: `${soonest.name} ${soonest.next} in ${soonest.inDays} days`,
      note: `${hoursText(s.studyHours)} of ${goals.studyHours} study hours in the last 7 days. Point at a book for its course.`,
    }
  }
  if (page === 'calendar') {
    const past = s.live.filter((x) => x.day <= 0 && x.day >= -4 && x.plan && x.state !== 'planned' && x.state !== 'now')
    const kept = past.filter((x) => x.state === 'done').length
    return {
      title: `You kept ${kept} of your last ${past.length} plans`,
      note: 'Hollow is what you planned. Solid is what you did, and every hour of it grows a flower.',
    }
  }
  return {
    title: 'Money isn’t decided yet',
    note: `Until you choose what it tracks, here are ${s.spentWeek} sample coins spent over 7 days.`,
  }
}

/** Name and status written on each hill. */
export function status(area: AreaId, s: Snapshot): string {
  if (area === 'health') {
    const last = s.live.filter((x) => x.workout).sort((a, b) => a.day - b.day || a.did![0] - b.did![0]).at(-1)
    const ate = s.today.filter((x) => x.meal).length
    const trained = last ? `${last.title}, ${last.day > -14 ? ago(-last.day) : dayText(last.workout!.date)}` : 'Log your first workout'
    return ate ? `${trained}. ${mealCount(ate)} today` : trained
  }
  if (area === 'college') return `${hoursText(s.studyHours)} of ${goals.studyHours} study hours in 7 days`
  if (area === 'money') return `${s.spentWeek} coins spent in 7 days`
  return `${s.doneToday} of ${s.plannedToday} done`
}

/** Where one entry counts, apart from the calendar it sits on. */
export function effects(x: Live): { area: AreaId; text: string }[] {
  const out: { area: AreaId; text: string }[] = []
  const word = x.state === 'done' ? 'added' : x.state === 'now' ? 'is adding' : x.state === 'missed' ? 'would have added' : 'will add'
  const span = (x.state === 'done' ? x.did : x.plan ?? x.did)!
  if (x.study) out.push({ area: 'college', text: `${x.title} ${word} ${hoursText(span[1] - span[0])} h` })
  else if (x.area === 'college') out.push({ area: 'college', text: `${x.title}, ${clock(span[0])} to ${clock(span[1])}` })
  if (x.workout) out.push({ area: 'health', text: `${x.title}, ${durationText(x.workout.minutes)}` })
  if (x.meal) out.push({ area: 'health', text: `${guessText(gramsOf(x.meal.foods).protein, isGuess(x.meal.foods, 'protein'))} g protein in this meal` })
  if (x.weight) out.push({ area: 'health', text: `${x.title} weighed in` })
  if (x.doses) out.push({ area: 'health', text: join(x.doses.map(doseText)) })
  if (x.coins) out.push({ area: 'money', text: `${x.title} ${x.state === 'done' ? 'cost' : 'may cost'} ${x.coins} coins` })
  else if (x.area === 'money') out.push({ area: 'money', text: `${x.title} at ${clock(span[0])}` })
  return out
}

const span = ([a, b]: readonly [number, number]) => `${clock(a)} to ${clock(b)}`

/** One line about an entry: what was planned and what happened. */
export function describe(x: Live): string {
  const when = x.day === 0 ? '' : x.day === -1 ? 'Yesterday. ' : x.day === 1 ? 'Tomorrow. ' : ''
  if (x.workout) return `${x.title}. ${when}${span(x.did!)}, ${durationText(x.workout.minutes)}.`
  if (x.meal) return `${x.title}. ${when}${clock(x.did![0])}, ${sumText(x.meal.foods)}.`
  if (x.weight) return `${x.title}. ${when}Weighed at ${clock(x.did![0])}.`
  if (x.doses) return `${x.doses.map(doseText).join('. ')}. ${when}${clock(x.did![0])}.`
  const plan = x.plan ? `Planned ${span(x.plan)}` : 'Not planned'
  if (x.state === 'planned') return `${titleOf(x)}. ${when}${plan}.`
  if (x.state === 'missed') return `${titleOf(x)}. ${when}${plan}, didn’t happen.`
  if (x.state === 'now') return `${titleOf(x)}. ${plan}, started at ${clock(x.did![0])}.`
  const late = x.plan ? Math.round((x.did![0] - x.plan[0]) * 60) : 0
  const how = !x.plan || !late ? '' : late > 0 ? `, ${late} minutes late` : `, ${-late} minutes early`
  return `${titleOf(x)}. ${when}${plan}, did ${span(x.did!)}${how}.`
}

export function aboutCourse(id: CourseId, s: Snapshot): string {
  const c = courses.find((x) => x.id === id)!
  return `${c.name}: ${hoursText(s.byCourse[id])} h studied in 7 days, ${Math.round(c.covered * 100)}% covered, ${c.files} files, ${c.next} in ${c.inDays} days.`
}
export function aboutSpending(day: number, s: Snapshot): string {
  const d = s.spending.find((x) => x.day === day)!
  const name = day === 0 ? 'Today' : dayDate(day).toLocaleDateString(undefined, { weekday: 'long' })
  return d.items.length ? `${name}: ${d.items.map((i) => `${i.what} ${i.coins}`).join(', ')}.` : `${name}: nothing spent.`
}
