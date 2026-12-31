import { AWAKE, examsOf, mondayOf } from '../calendar/days'
import { dayLine, join, longDay, monthDay } from '../calendar/say'
import { queueOf } from '../calendar/queued'
import { takesText } from '../college/read'
import { sumOf as standsAt, takes, type Course } from '../college/sums'
import { readLine } from '../daily/line'
import { longText, nightOf, spanText } from '../daily/sleep'
import { mlText } from '../daily/useHabits'
import { addDays, daysBetween, fromKey } from '../data/dates'
import { clock } from '../data/derive'
import { historyOf, setText } from '../health/lifts'
import { agoText, durationText, minutesOf, musclesOf, nameFor } from '../health/workouts'
import type { AreaId } from '../modules'
import { kindName, kinds, kindWord } from '../money/kinds'
import { addMonths, cents, fold, groupsOf, listText, monthName, monthOf, moneyText, nameText, nth, oweText, sumOf, thingsIn, type Thing as Paid } from '../money/sums'
import { inOrder as touchesOf, isOpen, saidWay } from '../outreach/leads'
import { stepOf } from '../todos/steps'
import { dayIn, whenText } from '../todos/when'
import { valueIn, weightText } from '../weight/trend'
import { ASKS, isAsked, said } from '../words/ask'
import { datesIn, MONTHS } from './dated'
import type { Look } from './look'
import { likeness, wordsOf } from './match'
import type { World } from './world'

/*
 * A few real questions, answered with the pages' own numbers. Every answer says what it is based on, and what isn't
 * written down is said and never made up. Nothing is saved, and nothing is sent anywhere.
 */

export { isAsked }
export interface Answer {
  area: AreaId
  /** The answer itself, and what it is based on. */
  title: string
  note: string
  lines?: [name: string, value: string][]
  days?: number[]
  look?: Look
  /** Where it comes from: Enter goes there. */
  where: string
  go: (world: World) => void
}

const upper = (t: string) => t.replace(/^./, (c) => c.toUpperCase())
const tidy = (t: string) => t.replace(/\s+/g, ' ').trim()
/* ---------- what it is about ---------- */

interface Over { from: string; until: string; name: string }
const weekday = (date: string) => fromKey(date).toLocaleDateString(undefined, { weekday: 'long' })
/** The days it asks for, and the words without them. */
function overIn(t: string, today: string): { over: Over | null; rest: string } {
  const month = monthOf(today)
  const all: [RegExp, (m: RegExpMatchArray) => Over | null][] = [
    [/\b(?:the )?last (\d{1,3}) (days|weeks)\b/, (m) => { const n = Number(m[1]) * (m[2] === 'weeks' ? 7 : 1); return { from: addDays(today, 1 - n), until: today, name: `in the last ${m[1]} ${m[2]}` } }],
    [/\b(?:this|the) week\b/, () => ({ from: mondayOf(today), until: today, name: 'this week' })],
    [/\blast week\b/, () => ({ from: addDays(mondayOf(today), -7), until: addDays(mondayOf(today), -1), name: 'last week' })],
    [/\b(?:this|the) month\b/, () => ({ from: `${month}-01`, until: today, name: 'this month' })],
    [/\blast month\b/, () => ({ from: `${addMonths(month, -1)}-01`, until: `${addMonths(month, -1)}-31`, name: `in ${monthName(addMonths(month, -1), today)}` })],
    [/\bthis year\b/, () => ({ from: `${today.slice(0, 4)}-01-01`, until: today, name: 'this year' })],
    [/\b(?:so far|all time|in total|altogether|ever)\b/, () => ({ from: '0000-01-01', until: today, name: 'altogether' })],
    [/\blast night\b/, () => ({ from: today, until: today, name: 'last night' })],
    [new RegExp(`\\b(?:in |during |for )?(${MONTHS.map((m) => (m === 'may' ? 'in may' : `${m}|${m.slice(0, 3)}`)).join('|')})\\b(?! \\d)`), (m) => {
      const at = MONTHS.findIndex((x) => x.startsWith(m[1].replace('in ', '').slice(0, 3)))
      const key = `${today.slice(0, 4)}-${String(at + 1).padStart(2, '0')}`
      const is = key > month ? addMonths(key, -12) : key
      return { from: `${is}-01`, until: is === month ? today : `${is}-31`, name: `in ${monthName(is, today)}` }
    }],
    [/\b(?:on )?(day before yesterday|yesterday|today|(?:last )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/, (m) => { const d = datesIn(m[1], today).filter((x) => x <= today).at(-1); return d ? { from: d, until: d, name: d === today ? 'today' : d === addDays(today, -1) ? 'yesterday' : `on ${weekday(d)}` } : null }],
  ]
  for (const [is, make] of all) {
    const m = t.match(is)
    const over = m && make(m)
    if (m && over) return { over, rest: tidy(t.replace(m[0], ' ')) }
  }
  return { over: null, rest: t }
}
/** The day that is still to come, or today. */
function aheadIn(t: string, today: string): string | null {
  const m = t.match(/\b(?:the )?(day after tomorrow|tomorrow|tonight|today|(?:next |this |on )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:mon|tue|wed|thu|fri|sat|sun)|\d{1,2}(?:st|nd|rd|th)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/)
  if (!m) return null
  return m[1] === 'tonight' ? today : datesIn(m[1].replace(/^on /, ''), today).find((d) => d >= today) ?? null
}
/** Of some things with names the one that is meant, however roughly it is written. */
function named<T>(t: string, all: T[], name: (x: T) => string): T | null {
  const typed = wordsOf(t)
  let best: { x: T; score: number } | null = null
  for (const x of all) {
    const words = wordsOf(name(x)).filter((w) => w.length > 2 || words1(name(x)))
    if (!words.length) continue
    const first = wordsOf(name(x)).map((w) => w[0]).join('')
    const score = typed.includes(first) && first.length > 1 ? 0.9 : words.reduce((sum, w) => sum + Math.max(0, ...typed.map((y) => (y.length < 3 && y !== w ? 0 : likeness(y, w)))), 0) / words.length
    // One clear word of a long name is enough: "data structures" for "ds", "data".
    const clear = Math.max(0, ...words.map((w) => Math.max(0, ...typed.filter((y) => y.length > 2).map((y) => likeness(y, w)))))
    const is = Math.max(score, clear >= 0.78 ? clear * 0.8 : clear >= 0.6 && words.length === 1 ? 0.6 : 0)
    if (is >= 0.55 && (!best || is > best.score)) best = { x, score: is }
  }
  return best?.x ?? null
}
const words1 = (name: string) => wordsOf(name).every((w) => w.length < 3)
const times = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const median = (all: number[]) => { const s = [...all].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 }

/* ---------- the answers ---------- */

/** "what do i need in physics", "need for an a- in maths", "what grade am i getting in physics" */
function needed(t: string, { college }: World): Answer | null {
  if (!/\b(?:need|needed|require|get|getting|pass|reach|grade|marks?|score|standing|sgpa|cgpa|gpa|average)\b/.test(t)) return null
  const { courses, scale, guess, average } = college
  const go = (c?: Course) => (w: World) => (c ? w.links.subject(c.name) : w.links.go('college'))
  const c = named(t.replace(/\b(?:need|grade|marks?|for|get|in|what|how|much)\b/g, ' '), courses, (x) => x.name)
  if (!c) {
    if (/\b(?:sgpa|cgpa|gpa|average)\b/.test(t)) return average.points === null
      ? { area: 'college', title: 'No average yet', note: average.low !== null ? `No grade is certain yet. It can still end between ${average.low.toFixed(2)} and ${average.high!.toFixed(2)}` : 'It needs subjects with credits and marks in College', where: 'College', go: go() }
      : { area: 'college', title: `${average.points.toFixed(2)} so far this semester`, note: `From ${join(average.counts.map((x) => x.name))}, whose grade can’t change any more.${average.low !== null && average.open.length ? ` With the others it can still end between ${average.low.toFixed(2)} and ${average.high!.toFixed(2)}` : ''}`.replace(/\.$/, ''), where: 'College', go: go() }
    if (!/\bneed(?:ed)?\b.*\b(?:in|for|to pass)\b|\bgrade\b/.test(t) || /\b(?:buy|bring|pack)\b/.test(t)) return null
    return courses.length ? { area: 'college', title: 'Which subject?', note: `In College there ${courses.length === 1 ? 'is' : 'are'} ${join(courses.map((x) => x.name))}`, where: 'College', go: go() } : { area: 'college', title: 'No subject is written down yet', note: 'Write one in College with its marks, like physics midsem 34/50 30%', where: 'College', go: go() }
  }
  const s = standsAt(c, {})
  const base = `${s.weight ? `You have ${num(s.sure)} of 100 for sure, and ${num(s.high - s.sure)} are still open` : 'No marks are written down yet, so all 100 are open'}. ${guess && !c.own ? 'Where the grades begin is a guess until you set it in College' : 'With the cut-offs set in College'}`
  const letter = (i: number) => scale[i].name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // "a b" is a B.
  const other = [...scale.keys()].map(letter).join('|')
  const grade = [...scale.keys()].sort((a, b) => scale[b].name.length - scale[a].name.length).find((i) => new RegExp(`\\b(?:for|get|getting|reach|an?|to)\\s+(?:an?\\s+)?${letter(i)}(?![\\w+-])(?!\\s+(?:${other})(?![\\w+-]))`).test(t))
  const all = scale.map((g, i) => ({ g, t: takes(s, c.cuts[i]) }))
  const asks = /\bpass\b/.test(t) ? all.filter((x) => x.g.points > 0 && c.cuts[scale.indexOf(x.g)] > 0).at(-1) : grade !== undefined ? all[grade] : null
  const best = asks ?? all.find((x) => x.t.is === 'takes') ?? all.find((x) => x.t.is === 'yours')
  if (!best) return null
  const short = (x: (typeof all)[number]) => (x.t.is === 'yours' ? 'yours already' : x.t.is === 'never' ? 'not possible any more' : takesText(x.g.name, x.t).slice(x.g.name.length + 7))
  // From the best grade that is still open down to the one that is certain.
  const [top, end] = [all.findIndex((x) => x.t.is !== 'never'), all.findIndex((x) => x.t.is === 'yours')]
  return { area: 'college', title: `${c.name}: ${takesText(best.g.name, best.t)}`, note: base, lines: all.slice(Math.max(0, top), end < 0 ? undefined : end + 1).map((x) => [x.g.name, short(x)]), where: 'College', go: go(c) }
}
const num = (n: number) => String(Math.round(n * 10) / 10)

/** "how much did i spend on food", "spent on swiggy last month", "spending vs last month" */
function spent(t: string, asked: boolean, world: World): Answer | null {
  const { money, today } = world
  if (!/\b(?:spen[dt]|spending|expenses?|paid|cost|costs|costing)\b/.test(t) || /\d(?! (?:days|weeks))/.test(t.replace(/last \d+ (?:days|weeks)/, '')) || (!asked && !/^(?:spen[dt]|spending|expenses?)\b/.test(t))) return null
  const text = (c: number) => moneyText(c, money.sign)
  const go = (w: World) => w.links.go('money')
  if (!money.all.length) return { area: 'money', title: 'Nothing is written down in Money yet', note: 'Write what you pay there, like chai 20', where: 'Money', go }
  const month = monthOf(today)
  const versus = /\b(?:vs|versus|than|compared|compare|against|more or less)\b/.test(t)
  const { over: asks, rest } = overIn(versus ? t.replace(/\b(?:vs|versus|than|compared (?:to|with)|against).*$/, ' ') : t, today)
  const over = asks ?? { from: `${month}-01`, until: today, name: 'this month' }
  const about = rest.match(/\b(?:on|for|in|at)\s+(?:the |my )?(.+?)$/)?.[1]?.replace(/\b(?:so far|money|total|things?|stuff|more|less|and|do i|did i|have i)\b/g, ' ').trim() ?? ''
  const key = fold(about)
  let [is, name]: [(x: Paid) => boolean, string] = [() => true, '']
  if (key) {
    const kind = kinds.find((k) => fold(k.name) === key || k.id === key || fold(k.name).split(' ').includes(key)) ?? kinds.find((k) => key.length > 3 && likeness(key, fold(k.name)) >= 0.6)
    const has = (x: Paid) => fold(x.what) === key || ` ${fold(x.what)} `.includes(` ${key} `) || ` ${fold(x.what)} `.includes(` ${key.replace(/s$/, '')} `)
    if (kind) [is, name] = [(x) => x.kind === kind.id, `on ${kindWord(kind.id)}`]
    else if (money.all.some(has)) [is, name] = [has, `on ${money.all.find(has)!.what.toLowerCase() === key ? money.all.find(has)!.what : upper(about)}`]
    else {
      const near = named(about, [...new Map(money.all.map((x) => [fold(x.what), x.what])).values()], (x) => x)
      if (!near) return { area: 'money', title: `Nothing in Money is called ${upper(about)}`, note: `${times(money.all.length, 'payment')} looked through, by name and by kind`, where: 'Money', go }
      ;[is, name] = [(x) => fold(x.what) === fold(near), `on ${near}`]
    }
  }
  const pick = (from: string, until: string) => thingsIn(money.days, from, until).filter(is)
  const list = pick(over.from, over.until)
  const sum = sumOf(list)
  const lines: [string, string][] = (key ? groupsOf(list, (x) => money.place(x.what), (x) => money.placeName(money.place(x.what))) : groupsOf(list, (x) => x.kind, (x) => kindName(x.kind))).slice(0, 6).map((g) => [`${g.name}${g.times > 1 ? `, ${g.times} ×` : ''}`, text(g.sum)])
  const base = `${times(list.length, 'payment')} in Money, your own part of each`
  if (versus || over.from === `${month}-01`) {
    // The same days of the month before, because this one isn't over.
    const before = addMonths(month, -1)
    const day = today.slice(8)
    const [was, whole] = [sumOf(pick(`${before}-01`, `${before}-${day}`)), sumOf(pick(`${before}-01`, `${before}-31`))]
    const then: [string, string][] = whole ? [[`${monthName(before, today)} until the ${nth(Number(day))}`, text(was)], [`All of ${monthName(before, today)}`, text(whole)]] : []
    if (versus && over.from === `${month}-01`) return { area: 'money', title: whole ? `${text(sum)}${name && ` ${name}`} so far, ${sum === was ? 'as much as' : `${text(Math.abs(sum - was))} ${sum > was ? 'more' : 'less'} than`} by the ${nth(Number(day))} of ${monthName(before, today)}` : `${text(sum)}${name && ` ${name}`} so far. Nothing is written down for ${monthName(before, today)}`, note: base, lines: [[`${monthName(month, today)} until today`, text(sum)], ...then], where: 'Money', go }
    lines.push(...then)
  }
  return { area: 'money', title: `${text(sum)}${name && ` ${name}`} ${over.name}`, note: list.length ? base : 'No payment is written down there', lines, ...(daysBetween(over.from, today) < 7 && over.until === today && over.from !== today ? { days: Array.from({ length: daysBetween(over.from, today) + 1 }, (_, i) => sumOf(pick(addDays(over.from, i), addDays(over.from, i)))) } : {}), where: 'Money', go }
}

/** "who owes me", "how much does raj owe me", "do i owe anyone" */
function owed(t: string, { money }: World): Answer | null {
  if (!/\bow(?:e|es|ed|ing)\b/.test(t) || /\d/.test(t) || !/^(?:who|whom|do|does|how|what|am|anyone|is)\b/.test(t)) return null
  const go = (w: World) => w.links.go('money')
  const text = (c: number) => moneyText(c, money.sign)
  const open = [...money.balances.values()].filter((b) => b.sum).sort((a, b) => b.sum - a.sum)
  const base = 'From what you shared and what was given back, as it is in Money'
  const one = named(t.replace(/\b(?:who|owes?|me|does|do|how|much|what|money|to|anyone)\b/g, ' '), [...money.balances.values()], (b) => b.who)
  if (one) return { area: 'money', title: oweText(one.who, one.sum, money.sign), note: base, lines: one.of.slice(0, 5).map((x) => [`${x.what}, ${dayIn(x.date, money.today)}`, text(x.by)]), where: 'Money', go }
  const mine = /\b(?:do|does|what|who(?:m)?) (?:do )?i\b|\bi owe\b|\bam i\b/.test(t)
  const list = open.filter((b) => (mine ? b.sum < 0 : b.sum > 0))
  const sum = Math.abs(list.reduce((n, b) => n + b.sum, 0))
  const names = list.length > 3 ? `${times(list.length, 'person').replace('persons', 'people')}` : listText(list.map((b) => b.who))
  return { area: 'money', title: list.length ? (mine ? `You owe ${names} ${text(sum)}` : `${names} ${list.length > 1 ? 'owe' : 'owes'} you ${text(sum)}`) : mine ? 'You owe nobody anything' : 'Nobody owes you anything', note: money.balances.size ? base : 'Nothing shared is written down in Money yet', lines: open.map((b) => [b.sum > 0 ? `${nameText(b.who)} owes you` : `You owe ${nameText(b.who)}`, text(Math.abs(b.sum))]), where: 'Money', go }
}

/** "when did i last train legs", "last time i wrote to klaxon", "how long since i ate pizza" */
function lastTime(t: string, world: World): Answer | null {
  const m = t.match(/^(?:when (?:did|have|was|do)|how long (?:ago )?(?:since|is it since|has it been since|did|was)|last time|when last)\s+(?:was )?(?:the )?(?:last (?:time )?)?(?:that )?(?:i(?: have|ve)? )?(?:last )?(.+?)(?: last)?$/)
  if (!m || /^(?:is|are)\b/.test(m[1])) return null
  const { today, gym, food, daily, money, outreach, todos } = world
  const all = m[1].replace(/\b(?:the last time|last time|the last|last)\b/g, ' ').trim()
  const [, does = '', about] = tidy(all).match(/^(train(?:ed)?|work(?:ed)? out|worked|hit|wrote|written|write|e?mail(?:ed)?|message[d]?|contact(?:ed)?|talk(?:ed)?|sp(?:oke|eak)|call(?:ed)?|hear(?:d)?|ate|eat(?:en)?|had|have|drank|took|take(?:n)?|pa(?:id|y)|b(?:ought|uy)|spen[dt]|did|do(?:ne)?|go(?:ne)?|went|stud(?:y|ied)|weigh(?:ed)?)?\s*(?:myself|to|from|with|on|for|at)?\s*(?:the |a |an |some |my )?(.*)$/)!
  const ago = (date: string) => agoText(daysBetween(date, today), date, today)
  const on = (date: string) => longDay(date, today)
  const found: Answer[] = []

  if (/^(?:train|work|hit|did|do|went|go|had|$)/.test(does) || !does) {
    const list = gym.workouts.filter((w) => w.date <= today).sort((a, b) => a.date.localeCompare(b.date))
    const [p] = about ? readLine(about, daily.knownOn(today)) : []
    const whole = /^(?:gym|the gym|work ?out)?$/.test(about) && /^(?:train|work|went|go)/.test(does) || /^(?:gym|work ?out)$/.test(about)
    const wants = p?.is === 'gym' ? p.muscles : []
    const w = whole ? list.at(-1) : wants.length ? list.filter((x) => wants.filter((y) => x.muscles.includes(y)).length >= wants.length / 2).at(-1) : null
    if (whole || wants.length) {
      const go = (x: World) => x.links.health('gym', w?.date ?? today)
      const name = whole ? 'The gym' : nameFor(wants)
      if (!w) return { area: 'health', title: `${name}: never written down`, note: `${times(list.length, 'workout')} looked through`, where: 'Gym', go }
      return { area: 'health', title: `${name}: ${ago(w.date)}`, note: `${on(w.date)}: ${nameFor(musclesOf(w))}, ${durationText(w.minutes)}`, lines: w.lifts?.map((l) => [l.name, setText(l)]), where: 'Gym', go }
    }
    const lift = about && named(about, historyOf(gym.workouts, today), (h) => h.name)
    if (lift) return { area: 'health', title: `${lift.name}: ${ago(lift.latest.date)}`, note: `${on(lift.latest.date)}, ${setText(lift.latest.lift)}`, where: 'Gym', go: (x) => x.links.health('gym', lift.latest.date) }
  }
  if (/^weigh/.test(does)) return daily.last ? { area: 'health', title: `${weightText(valueIn(daily.last, daily.unit))} ${daily.unit}, ${ago(daily.last.date)}`, note: `The last time it was written down, ${on(daily.last.date)}`, where: 'Daily', go: (x) => x.links.health('daily', daily.last!.date) } : null
  if (!about) return null
  if (/^(?:wrote|writ|e?mail|message|contact|talk|sp|call|hear|$)/.test(does)) {
    const lead = named(about, outreach.leads, (l) => `${l.name}`) ?? named(about, outreach.leads.filter((l) => l.person), (l) => l.person!)
    if (lead) {
      const told = touchesOf(lead.touches).filter((x) => (/^hear/.test(does) ? x.way === 'reply' : /^(?:wrote|writ|e?mail|message)/.test(does) ? x.way === 'sent' : x.way !== 'note'))
      const x = told.at(-1)
      const go = (w: World) => { w.links.go('outreach'); w.outreach.look(lead.id) }
      return { area: 'outreach', title: x ? `${lead.name}: ${ago(x.date)}` : `${lead.name}: ${/^hear/.test(does) ? 'no answer' : 'nothing sent'} written down yet`, note: x ? `${on(x.date)}, ${saidWay[x.way].toLowerCase()}. ${times(told.length, 'time')} in all` : 'In Outreach they are there, without that', lines: touchesOf(lead.touches).slice(-4).reverse().map((y) => [saidWay[y.way], dayIn(y.date, today)]), where: 'Outreach', go }
    }
  }
  const key = fold(about)
  const has = (text: string) => { const x = ` ${fold(text)} `; return x.includes(` ${key} `) || (key.length > 3 && x.includes(` ${key.replace(/s$/, '')}`)) }
  if (!/^(?:pa|b|spen|stud)/.test(does)) {
    const ate = food.meals.filter((x) => x.date <= today && (has(x.name) || x.foods.some((f) => has(f.name)))).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    const x = ate.at(-1)
    if (x) found.push({ area: 'health', title: `${upper(about)}: ${ago(x.date)}`, note: `${on(x.date)}: ${x.name}. ${times(ate.length, 'meal')} with it in Food`, where: 'Food', go: (w) => { w.links.go('health', 'food'); w.food.look(x.date, x.id) } })
    const took = [...daily.dosesBy.values()].flatMap((of) => [...of.values()].flat()).filter((d) => has(d.name)).sort((a, b) => a.date.localeCompare(b.date)).at(-1)
    if (took) found.push({ area: 'health', title: `${took.name}: ${ago(took.date)}`, note: `${on(took.date)}, as it is in Daily`, where: 'Daily', go: (w) => w.links.health('daily', took.date) })
  }
  const paid = money.all.filter((x) => x.date <= today && has(x.what))
  const last = paid.at(-1)
  if (last) found.push({ area: 'money', title: `${upper(last.what)}: ${ago(last.date)}`, note: `${on(last.date)}, ${money.text(cents(last.spend.amount))}. ${times(paid.length, 'time')} in Money`, where: 'Money', go: (w) => w.links.money(last.date) })
  const done = todos.todos.filter((x) => x.done && x.date <= today && (has(x.text) || (/^stud/.test(does) && x.kind === 'study' && has(x.text)))).sort((a, b) => a.date.localeCompare(b.date)).at(-1)
  if (done) found.push({ area: 'calendar', title: `${done.text}: ${ago(done.date)}`, note: `${on(done.date)}, done in the Calendar`, where: 'the Calendar', go: (w) => w.links.day(done.date) })
  if (found.length) return found[0]
  // Only when it was asked plainly.
  return does ? { area: 'calendar', title: `Nothing about ${about} is written down`, note: 'Looked through workouts, meals, supplements, payments, people and to-dos', where: 'the Calendar', go: (w) => w.links.go('calendar') } : null
}

/** "how did i sleep this week", and the same for steps, water and weight */
function body(t: string, asked: boolean, { daily, today }: World): Answer | null {
  const what = /\b(?:sleep|slept|sleeping)\b/.test(t) ? 'sleep' : /\bsteps?\b|\bwalk(?:ed)?\b/.test(t) ? 'steps' : /\bwater\b|\bdr[iau]nk\b/.test(t) ? 'water' : /\bweigh(?:t|ed)?\b/.test(t) ? 'weight' : null
  if (!what || (!asked && !/\b(?:this|last) (?:week|month|night)\b/.test(t)) || /\d(?! (?:days|weeks))/.test(t) || (asked && !/^(?:how|what|did|do|when|am)\b/.test(t))) return null
  const { over: asks } = overIn(t, today)
  const go = (w: World) => w.links.health('daily', over.from === over.until ? over.from : today)
  const over = asks ? (asks.name === 'this week' ? { from: addDays(today, -6), until: today, name: 'in the last 7 days' } : asks) : what === 'steps' || what === 'water' ? { from: today, until: today, name: 'today' } : { from: addDays(today, -6), until: today, name: 'in the last 7 days' }
  const dates = Array.from({ length: Math.min(366, daysBetween(over.from < addDays(today, -365) ? addDays(today, -365) : over.from, over.until > today ? today : over.until) + 1) }, (_, i) => addDays(over.from < addDays(today, -365) ? addDays(today, -365) : over.from, i))
  const day = (d: string) => (d === today ? 'Today' : dates.length < 8 ? weekday(d) : monthDay(d, today))
  const at = { area: 'health' as const, where: 'Daily', go }
  if (what === 'weight') {
    const { last, unit } = daily
    if (!last) return { ...at, title: 'No weight is written down yet', note: 'Write it in Daily, like 72.4 kg' }
    const list = dates.flatMap((d) => { const w = daily.weighed.get(d); return w ? [{ d, v: valueIn(w, unit) }] : [] })
    return { ...at, title: `${weightText(valueIn(last, unit))} ${unit}, ${agoText(daysBetween(last.date, today), last.date, today)}`, note: 'The last time it was written down in Daily', lines: list.slice(-7).map((x) => [day(x.d), `${weightText(x.v)} ${unit}`]) }
  }
  const rows = dates.flatMap((d) => {
    if (what === 'sleep') { const s = daily.sleptBy.get(d); const n = s && nightOf(s); return n ? [{ d, v: n.to - n.from, text: `${spanText(n)}, ${longText(n.to - n.from)}` }] : [] }
    const v = what === 'steps' ? daily.stepsBy.get(d)?.count : daily.waterBy.get(d)?.ml
    return v ? [{ d, v, text: what === 'steps' ? v.toLocaleString() : mlText(v) }] : []
  })
  const unit = { sleep: 'night', steps: 'day', water: 'day' }[what]
  if (!rows.length) return { ...at, title: `No ${what} is written down ${over.name}`.replace('No steps is', 'No steps are'), note: 'Write it in Daily whenever you like, also for days that are over' }
  const say = (v: number) => (what === 'sleep' ? longText(Math.round(v)) : what === 'steps' ? `${Math.round(v).toLocaleString()} steps` : mlText(Math.round(v / 10) * 10))
  if (dates.length === 1) return { ...at, title: `${say(rows[0].v)} ${over.name}`, note: what === 'sleep' ? rows[0].text : 'As it is in Daily' }
  return { ...at, title: `Usually ${say(median(rows.map((r) => r.v)))} a ${unit} ${over.name}`, note: `The one in the middle of ${times(rows.length, unit)} in Daily`, lines: rows.slice(-7).map((r) => [day(r.d), r.text]) }
}

/** "how much did i study this week", "how long was i gaming yesterday": what is written down as done in the Calendar. */
function lasted(t: string, { today, calendar: { days } }: World): Answer | null {
  const m = t.match(/^how (?:much|long|many hours|often)\b.*\b(stud(?:y|ied|ying)|backchodi|time ?pass|gam(?:e|ed|ing)|play(?:ed|ing)?|scroll(?:ed|ing)?|read(?:ing)?)\b/)
  if (!m || /\bneed\b|\bshould\b/.test(t)) return null
  const study = m[1].startsWith('stud')
  const word = m[1].slice(0, 4)
  const { over, rest } = overIn(t, today)
  const { from, until, name } = over ?? { from: addDays(today, -6), until: today, name: 'in the last 7 days' }
  const first = from < addDays(today, -365) ? addDays(today, -365) : from
  // What is said behind it is what it was about: "how much did i study physics".
  const about = wordsOf(rest.slice(rest.indexOf(m[1]) + m[1].length)).filter((w) => !['for', 'in', 'on', 'my', 'do', 'i', 'did', 'so', 'far'].includes(w))
  const dates = Array.from({ length: daysBetween(first, until > today ? today : until) + 1 }, (_, i) => addDays(first, i))
  const all = dates.map((d) => ({ d, minutes: Math.round(days.on(d).blocks.filter((b) => b.did && !b.workout && (study ? b.kind === 'study' : /^(?:back|time)/.test(word) ? b.kind === 'fun' : b.title.toLowerCase().includes(word)) && about.every((w) => b.title.toLowerCase().includes(w))).reduce((sum, b) => sum + (b.did![1] - b.did![0]) * 60, 0)) })).filter((x) => x.minutes)
  const sum = all.reduce((n, x) => n + x.minutes, 0)
  const what = `${study ? 'study' : m[1].replace(/^(?:play\w*)$/, 'playing')}${about.length ? ` about ${about.join(' ')}` : ''}`
  return {
    area: 'calendar', title: sum ? `${longText(sum)} of ${what} ${name}` : `No ${what} is written down ${name}`, note: sum ? 'What stands as done in the Calendar' : 'Write it on Home or in the Calendar, like studied physics 2h', where: 'the Calendar',
    ...(all.length > 1 ? { lines: all.slice(-7).map((x): [string, string] => [x.d === today ? 'Today' : dates.length < 8 ? weekday(x.d) : monthDay(x.d, today), longText(x.minutes)]) } : {}), go: (w) => w.links.day(all.at(-1)?.d ?? today),
  }
}

/** "what next", "what should i do", "what is open": the queue of the Calendar, in its own order and with the next step of each. */
function openNow(t: string, { today, hour, calendar: { days } }: World): Answer | null {
  if (!/^what (?:next|now|is (?:next|open|up next|left|still open|pending|undone)|(?:should|do|can|must) i (?:do|need to do|have to do|begin with|start with)|to do|else)(?: (?:now|next|first|today|for today|right now))*$/.test(t)) return null
  const day = days.on(today)
  const list = queueOf(day, hour).filter((x) => !x.exam)
  const at = { area: 'calendar' as const, where: 'the Calendar', go: (w: World) => w.links.day(today) }
  const note = dayLine(day, days.on(addDays(today, 1)), hour).replace(/\.$/, '')
  const [first, ...rest] = list
  if (!first) return { ...at, title: 'Nothing is open', note }
  const step = first.todo && stepOf(first.todo)
  return {
    ...at, title: step ? `${step.step.text}, for ${first.title}` : first.title, note: `${first.why ? `${first.why}. ` : ''}What stands first in the Calendar, in your order. ${note}`,
    ...(rest.length ? { lines: rest.slice(0, 9).map((x): [string, string] => [x.title, x.why || (x.todo && stepOf(x.todo)?.step.text) || 'any time']) } : {}),
  }
}
/** "who is due", "who do i write to": who waits in Outreach today, as its page has them. */
function whom(t: string, { outreach }: World): Answer | null {
  if (!/^who(?:m)? (?:is (?:due|next|waiting|left)|(?:do|should|must|can) i (?:need to |have to )?(?:write|e?mail|message|contact|reply|follow up|answer|call|talk)(?: (?:to|with))?|to (?:write|e?mail|message|contact)(?: to)?|waits|needs (?:a|an) (?:reply|answer|follow ?up))(?: (?:now|next|today|for me))*$/.test(t)) return null
  const go = (id?: string) => (w: World) => { w.links.go('outreach'); if (id) w.outreach.look(id) }
  const at = { area: 'outreach' as const, where: 'Outreach' }
  if (!outreach.leads.length) return { ...at, title: 'Nobody is written down yet', note: 'Write one in Outreach, like wrote to Kite Labs', go: go() }
  const [first, ...rest] = outreach.due
  if (first) return { ...at, title: `${first.lead.name}: ${first.what}`, note: `${first.when}. As it is in Outreach`, ...(rest.length ? { lines: rest.slice(0, 9).map((d): [string, string] => [d.lead.name, `${d.what}, ${d.when}`]) } : {}), go: go(first.lead.id) }
  const next = outreach.leads.filter((l) => l.next && isOpen(l)).sort((a, b) => a.next!.date.localeCompare(b.next!.date))[0]
  return { ...at, title: 'Nobody waits for you today', note: next ? `Next is ${next.name}: ${next.next!.what}, ${dayIn(next.next!.date, outreach.today)}` : 'Nothing is planned with anybody in Outreach', go: go(next?.id) }
}
/** "what did i do today", "what have i done yesterday" */
function didOn(t: string, { today, calendar: { days } }: World): Answer | null {
  const m = t.match(/^what (?:did i|have i|i)(?: (?:do|did|done|get done|finish(?:ed)?|manage(?:d)?))?\b(.*)$/)
  if (!m || !/\b(?:do|did|done|finish\w*|manage\w*)\b/.test(t.replace(/^what did i(?= (?!do\b|get|finish|manage))/, ''))) return null
  const { over, rest } = overIn(tidy(m[1]) || 'today', today)
  if (!over || over.from !== over.until || tidy(rest)) return null
  const day = days.on(over.from)
  const all = [...day.blocks.filter((b) => b.did).map((b): [string, string] => [b.title, `${clock(b.did![0], true)} to ${clock(b.did![1], true)}`]), ...day.tasks.filter((x) => x.done).map((x): [string, string] => [x.text, 'done'])]
  return { area: 'calendar', title: all.length ? `${upper(over.name)}: ${all.length > 4 ? `${all.slice(0, 3).map(([a]) => a).join(', ')} and more` : join(all.map(([a]) => a))}` : `Nothing is written down as done ${over.name}`, note: all.length ? 'What stands as done in the Calendar, workouts included' : 'Write it on Home or in the Calendar, like studied physics 2h', ...(all.length ? { lines: all.slice(0, 12) } : {}), look: { is: 'day', date: over.from }, where: 'the Calendar', go: (w) => w.links.day(over.from) }
}

/** "what is due", "when is my physics exam", "what do i have tomorrow" */
function due(t: string, asked: boolean, world: World): Answer | null {
  const { today, hour, gym: { store }, money, calendar: { days } } = world
  const go = (date: string) => (w: World) => w.links.day(date)
  const big = /\b(?:due|deadlines?|exams?|tests?|quiz(?:zes)?|submit|submissions?|midsems?|endsems?|compres?)\b/.test(t)
  const open = examsOf(store, today, hour).filter((e) => !e.over && !e.todo.done && e.todo.date >= today).map((e) => ({ date: e.todo.date, name: e.todo.text, value: whenText(e.todo, today), exam: e.role === 'exam' }))
  if (big && (asked || /^(?:due|deadlines?|exams?)(?: (?:(?:this|next) (?:week|month)|today|tomorrow|(?:on )?\w+day))$|^deadlines$/.test(t))) {
    if (/^when\b|\bnext\b/.test(t)) {
      const about = t.replace(/\b(?:when|is|are|my|the|next|what|due|do|i|have|exams?|deadline)\b/g, ' ').trim()
      const one = about ? named(about, open, (x) => x.name.replace(/\b(?:exam|due|deadline)\b/gi, ' ')) : open.find((x) => x.exam || !/exam/.test(t)) ?? null
      if (!one) return { area: 'calendar', title: about ? `Nothing to come about ${about} is written down` : 'No exam or deadline is written down', note: `${times(open.length, 'exam')} or deadlines to come in the Calendar`.replace(/^1 exam or deadlines/, '1 exam or deadline').replace(/^(\d+) exams or/, '$1 exams and'), lines: open.slice(0, 6).map((x) => [x.name, x.value]), where: 'the Calendar', go: go(today) }
      const n = daysBetween(today, one.date)
      return { area: 'calendar', title: `${one.name}: ${one.value}`, note: `${n ? `In ${times(n, 'day')}` : 'Today'}, as it is in the Calendar`, where: 'the Calendar', go: go(one.date) }
    }
    const day = aheadIn(t, today)
    const until = day ?? (/\bnext week\b/.test(t) ? addDays(mondayOf(today), 13) : /\bweek\b/.test(t) ? addDays(mondayOf(today), 6) : addDays(today, 30))
    const list = [...open, ...(/\bdue\b/.test(t) ? money.coming.map((d) => ({ date: d.date < today ? today : d.date, name: d.bill.what, value: `${money.text(cents(d.bill.amount))}, ${dayIn(d.date, today)}`, exam: false })) : [])].filter((x) => (day ? x.date === day : x.date <= until)).sort((a, b) => a.date.localeCompare(b.date))
    const when = day ? dayIn(day, today) : until === addDays(today, 30) ? 'in the next 30 days' : /\bnext week\b/.test(t) ? 'until the end of next week' : 'this week'
    return { area: 'calendar', title: list.length ? `${list.length > 1 ? `${list.length} things ` : ''}due ${when}${list.length > 1 ? '. First' : ''}: ${list[0].name}`.replace(/^due/, 'Due') : `Nothing is due ${when}`, note: `Exams and deadlines from the Calendar${/\bdue\b/.test(t) ? ' and bills from Money' : ''}${!list.length && open.length ? `. Next is ${open[0].name}, ${open[0].value}` : ''}`, lines: list.slice(0, 8).map((x) => [x.name, x.value]), where: 'the Calendar', go: go(list[0]?.date ?? day ?? today) }
  }
  if (/^what (?:do i have|have i got|is on|is happening|is planned|am i doing|is my day|is my schedule|is there)\b/.test(t)) {
    const date = aheadIn(t, today) ?? today
    return { area: 'calendar', title: upper(dayLine(days.on(date), days.on(addDays(date, 1)), hour).replace(/\.$/, '')), note: `${longDay(date, today)}, as it is in the Calendar`, look: { is: 'day', date }, where: 'the Calendar', go: go(date) }
  }
  return null
}

/** "when am i free tomorrow", "free time friday". Which hours, never how many. */
function free(t: string, asked: boolean, { today, calendar: { days } }: World): Answer | null {
  if (!/\bfree\b/.test(t) || (!asked && !/^(?:free(?: time)?|am i free)\b/.test(t)) || /\b(?:trial|for free|free of)\b/.test(t)) return null
  const date = aheadIn(t, today) ?? today
  if (!asked && !aheadIn(t, today) && t !== 'free time') return null
  const day = days.on(date)
  const gaps = day.gaps.map(([a, b]) => [Math.max(a, AWAKE[0]), Math.min(b, AWAKE[1])] as const).filter(([a, b]) => b - a >= 0.5)
  const say = ([a, b]: readonly [number, number]) => `${clock(a, true)} to ${clock(b, true)}`
  const taken = [...day.slots.filter((s) => !s.off).map((s): [string, number, number] => [s.lesson.name, s.from, s.to]), ...day.blocks.filter((b) => b.plan || b.did).map((b): [string, number, number] => [b.title, ...((b.did ?? b.plan!) as [number, number])]), ...day.exams.filter((x) => x.time).map((x): [string, number, number] => [x.text, minutesOf(x.time!) / 60, minutesOf(x.time!) / 60 + 2])].sort((a, b) => a[1] - b[1])
  const loose = day.tasks.filter((x) => !x.done).length + day.exams.filter((x) => !x.time).length
  return {
    area: 'calendar', title: gaps.length ? `${upper(dayIn(date, today))}: ${gaps.length > 3 ? `${gaps.slice(0, 3).map(say).join(', ')} and more` : join(gaps.map(say))}` : `${upper(dayIn(date, today))} has no gap of half an hour`,
    note: `Where no class and nothing planned stands between ${clock(AWAKE[0], true)} and ${clock(AWAKE[1], true)}${loose ? `. ${times(loose, 'thing')} without an hour ${loose === 1 ? 'isn’t' : 'aren’t'} counted` : ''}`,
    lines: [...taken, ...gaps.map(([a, b]): [string, number, number] => ['Free', a, b])].sort((x, y) => x[1] - y[1]).slice(0, 12).map(([name, a, b]) => [name, say([a, b])]), where: 'the Calendar', go: (w) => w.links.day(date),
  }
}

/** "best bench", "what is my best lift" */
function best(t: string, asked: boolean, { gym, today }: World): Answer | null {
  if (!/\b(?:best|heaviest|strongest|max|pr|pb|record|most i)\b/.test(t)) return null
  const all = historyOf(gym.workouts, today)
  const go = (date: string) => (w: World) => w.links.health('gym', date)
  const about = t.replace(/\b(?:what|which|is|was|my|the|best|heaviest|strongest|max|pr|pb|record|most|i|have|ever|lifts?|lifted|how|much|can|did|do|in|for|on|of)\b/g, ' ').trim()
  const top = (h: (typeof all)[number]) => h.days.reduce((a, b) => (b.value > a.value ? b : a))
  if (!about && (asked || /\blifts?\b/.test(t))) return all.length ? { area: 'health', title: `${all[0].name}: ${setText(top(all[0]).lift)}`, note: 'The best set of every exercise in Gym, by weight and reps together. The one done last stands first', lines: all.slice(0, 9).map((h) => [h.name, `${setText(top(h).lift)}, ${dayIn(top(h).date, today)}`]), where: 'Gym', go: go(top(all[0]).date) } : { area: 'health', title: 'No lift is written down yet', note: 'Write one with a workout, like bench 70x8', where: 'Gym', go: go(today) }
  const h = about && named(about, all, (x) => x.name)
  if (h) { const x = top(h); return { area: 'health', title: `${h.name}: ${setText(x.lift)}`, note: `${longDay(x.date, today)}. The most of ${times(h.days.length, 'day')} in Gym, by weight and reps together`, lines: h.days.slice(-5).reverse().map((d) => [dayIn(d.date, today), setText(d.lift)]), where: 'Gym', go: go(x.date) } }
  return asked && /\b(?:lift|bench|squat|deadlift|press|row|curl|pull ?ups?)\b/.test(t) ? { area: 'health', title: `No ${about} is written down`, note: all.length ? `In Gym there ${all.length === 1 ? 'is' : 'are'} ${join(all.slice(0, 6).map((x) => x.name))}` : 'No lift is written down yet', where: 'Gym', go: go(today) } : null
}

/** The answer to a question, or null when it is none, or none that is known here. */
export function answerTo(text: string, world: World): Answer | null {
  if (world.gym.store.problem || text.trim().length < 6 || !/\s/.test(text.trim())) return null
  const t = said(text)
  const asked = ASKS.test(t) || /\?\s*$/.test(text)
  return openNow(t, world) ?? whom(t, world) ?? didOn(t, world) ?? owed(t, world) ?? lastTime(t, world) ?? free(t, asked, world) ?? best(t, asked, world) ?? lasted(t, world) ?? spent(t, asked, world) ?? (asked || /^(?:need|needed)\b/.test(t) ? needed(t, world) : null) ?? body(t, asked, world) ?? due(t, asked, world)
}
/** For a question that isn't known here: three that are, with what is really there. */
export function cantAnswer(text: string, world: World): string | null {
  if (!isAsked(text) || world.gym.store.problem || answerTo(text, world)) return null
  return `That question isn’t known here. Try “what do I need in ${world.college.courses[0]?.name ?? 'physics'}”, “how much did I spend on food this month” or “when did I last train legs”.`
}
