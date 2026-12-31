import type { Lead } from '../data/format'
import { minutesNow } from '../data/dates'
import { cutsOf, moveCut } from '../college/grades'
import { ABSENT, num, own, readLine } from '../college/read'
import { sumOf, type Course, type Ifs } from '../college/sums'
import { kindName } from '../money/kinds'
import type { Part } from '../money/read'
import { doneText, type Said } from '../money/say'
import { fold } from '../money/sums'
import { apply, isRead, read as readLead } from '../outreach/read'
import { isOpen } from '../outreach/leads'
import type { Reader, Reading } from './readers'
import type { World } from './world'

/*
 * What a line means for Money, College and Outreach. Each is read with the parser of its page and saved with its hook, so
 * that it is the same thing and the same undo. Those pages know that a line is for them; here it has to be likely as well.
 */

/* ---------- Money ---------- */

const SIGNED = /[₹$€£¥]|\b(?:rs|inr|rupees?|usd|dollars?|euros?|pounds?)\b|\d\s*\/-/i
/** What begins like this is to be done, whatever number stands in it: "read chapter 4", "pay rent 4500". */
const TASK = /^\s*(?:to\s+)?(?:pay|buy|order|book|get|send|call|text|email|mail|write|read|study|revise|learn|finish|start|do|make|submit|solve|practi[cs]e|watch|meet|ask|check|clean|wash|fix|plan|prepare|print|pack|pick|return|remind|transfer)\s/i
/** A number with one of these counts something else than money. */
const COUNTS = /\d\s*(?:steps?|kcal|calories|marks?|credits?|cr|%|percent|pages?|chapters?|reps?|sets?|glass(?:es)?|tablets?|pills?|capsules?|scoops?|mg|mcg|iu|km|h|hrs?|hours?|m|mins?|minutes?)\b/i
const EXAM = /\b(?:exams?|quiz(?:zes)?|mid-?\s?(?:sems?|terms?)|end-?\s?sems?|compres?|vivas?|finals?|deadline|due|assignment|submission)\b/i
const RATIO = /(?<![\d.])(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(?![\d/])/
const bought = new WeakMap<object, Set<string>>()
function isBought(what: string, { money: { all } }: World): boolean {
  let names = bought.get(all)
  if (!names) bought.set(all, (names = new Set([...new Set(all.map((t) => t.what))].map(fold))))
  return names.has(fold(what))
}
/** How likely it is money at all. Its page takes any words with a number. */
function moneySure(p: Part, world: World): number {
  if (p.is === 'puzzle') return 0
  const signed = SIGNED.test(p.words)
  if (!signed && COUNTS.test(p.words)) return 0
  // "physics exam 14" is no payment, but the fee for it is.
  if (!signed && EXAM.test(p.words) && !/\b(?:fees?|form|registration|paid|spent|books?)\b/i.test(p.words)) return 0
  if (p.is === 'limit') return 0.95
  const n = p.amount / 100
  const ratio = signed ? null : p.words.match(RATIO)
  // "34/50" is a mark, and the 8 of "at 8" an hour.
  if (ratio && (n === Number(ratio[1]) || n === Number(ratio[2]))) return 0
  if (!signed && n <= 12 && new RegExp(`\\b(?:at|by|from|till|until|to)\\s+${n}(?![\\d.])`, 'i').test(p.words)) return 0
  if (p.is === 'settle') return signed || n >= 10 ? 0.94 : 0.5
  const known = p.is === 'bill' ? !!p.instead : isBought(p.what, world)
  const kind = p.kind !== 'other'
  if (!signed) {
    if (TASK.test(p.words)) return 0
    // "room 204", "trip 2026"
    if (!known && ((n >= 2000 && n < 2100) || /\b(?:room|block|platform|seat|class|flat|no\.?)\s+\d+\s*$/i.test(p.words))) return 0.3
    if (n < 5 || (n < 10 && !kind && !known) || /^\s*\d{1,2}\s+\p{L}/u.test(p.words) && n <= 12) return 0.2
  }
  if (p.is === 'bill') return signed || known || kind ? 0.94 : 0.8
  if (TASK.test(p.words)) return 0.6
  if (p.is === 'income') return 0.92
  if (signed) return 0.95
  // "bench 70x8" is no shop.
  if (p.times && /\d\s*[x×*]\s*\d/i.test(p.words) && !known) return kind ? 0.6 : 0.2
  return known ? 0.93 : p.split.length || p.paidBy ? 0.89 : kind ? 0.88 : 0.6
}
/** What is said about one of them: its day, which stands first except with a bill, and the rest. */
function notesOf(p: Part, { notes }: Said) {
  const all = notes.map((n) => n.replace(/\.$/, ''))
  return p.is === 'bill' || p.is === 'limit' ? { when: '', notes: all } : { when: all[0].replace(/^(?:Today|Yesterday|Tomorrow)\b/, (w) => w.toLowerCase()), notes: all.slice(1) }
}
const inside = (notes: string[]) => (notes.some(Boolean) ? ` (${notes.filter(Boolean).join('. ')})` : '')
/** "chai 20", "dinner 900 with raj", "raj gave back 450", "wifi 450 every month on the 22nd" */
export const money: Reader = {
  id: 'money', area: 'money', by: 'money',
  read(text, world) {
    // Without a number it can only be that somebody paid all of it back.
    if (!/\d|\b(?:back|returned|settled|squared|owes?|paid)\b/i.test(text) || text.trim().startsWith('/')) return []
    const { money, links } = world
    const { parts, reads } = money.readFor(text, world.on)
    if (!parts.length) return []
    const sures = parts.map((p) => moneySure(p, world))
    const good = parts.filter((p) => p.is !== 'puzzle')
    const open = parts.filter((p) => p.is === 'puzzle')
    if (open.length) {
      // Never by halves. It is only money for sure when one of the others is.
      if (!parts.some((p, i) => p.is !== 'puzzle' && sures[i] >= 0.85) || parts.some((p, i) => p.is !== 'puzzle' && !sures[i])) return []
      return [{
        key: 'to-money', area: 'money', verb: 'Open', sure: 0.86, title: 'Go on in Money', detail: `${good.length} of ${parts.length} read. “${open[0].words.trim()}”: ${open[0].why}`,
        look: { is: 'money', parts: good, reads: reads.filter((r) => !!r), left: open.map((p) => p.words.trim()) },
        does: () => { links.go('money'); money.write(text); return '' },
      }]
    }
    const sure = Math.min(...sures)
    if (!sure) return []
    const all = parts.map((p, i) => ({ p, r: reads[i]!, ...notesOf(p, reads[i]!) }))
    const [{ p, r, when, notes }] = all
    const same = all.every((x) => x.when === when)
    return [{
      key: 'money', area: 'money', sure, look: { is: 'money', parts, reads: all.map((x) => x.r) },
      title: all.length > 1 ? `${all.length} things for Money` : `${p.is === 'bill' ? 'Bill: ' : ''}${r.what}, ${money.text(r.amount)}`,
      detail: all.length > 1 ? `${all.map((x) => `${x.r.what} ${money.text(x.r.amount)}${inside([same ? '' : x.when, ...x.notes])}`).join(', ')}${same && when ? `, ${when}` : ''}`
        : [[p.is === 'spend' || p.is === 'income' ? kindName(p.kind, p.is === 'income' ? 'in' : 'out').toLowerCase() : '', when].filter(Boolean).join(', '), ...notes].filter(Boolean).join('. '),
      does: () => {
        money.logLine(text, world.on)
        return doneText(parts.filter((x) => x.is !== 'puzzle'), money.sign)
      },
    }]
  },
}
/* ---------- College ---------- */

const known = ({ college: { courses, scale, ifs }, gym: { store: { terms } }, today }: World) => ({ courses, open: null, scale, terms, ifs, today })
/** It says how much of how much, and that isn't a day. */
function scoreIn(text: string): boolean {
  if (/\bgot\s+\d+(?:\.\d+)?\s*%/i.test(text)) return true
  const m = text.match(/(?<![\d.,/])-?(\d+(?:[.,]\d+)?)\s*(\/|\s(?:out\s+)?of\s)\s*(\d+(?:[.,]\d+)?)(?!\s*%|[\d/])/i)
  if (!m) return false
  // "dinner 3/4 at 8" has a day and an hour.
  return m[2] !== '/' || !(/\bat\s+\d|\d\s*[ap]\.?m\b|\d:\d\d/i.test(text) && Number(m[1]) <= 31 && Number(m[3]) <= 12)
}
const swap = (c: Course, id: string, m: Course['marks'][number]): Course => ({ ...c, marks: c.marks.some((x) => x.id === id) ? c.marks.map((x) => (x.id === id ? m : x)) : [...c.marks, m] })
/** "physics midsem 34/50 30%", "physics a-", "sem 3 8.1 20 credits" */
export const college: Reader = {
  id: 'college', area: 'college', by: 'college',
  read(text, world) {
    const { college, links } = world
    // An hour is never part of it. What has one is something to do.
    if (/\d\s*[ap]\.?m\b|\d:\d\d/i.test(text)) return []
    const got = readLine(text, known(world))
    // "dbms quiz 1 9/10": read with the subject that was likely meant, and it says so.
    if (got?.read.is === 'puzzle' && got.read.offer) {
      const { offer } = got.read
      return scoreIn(text) || ABSENT.test(text) ? offer.flatMap((o) => this.read(o.line, world).map((x) => ({ ...x, key: `${x.key}-${o.name}`, sure: offer.length > 1 ? 0.7 : 0.9, detail: `if you mean ${o.name}. ${x.detail}` }))) : []
    }
    if (!got || got.read.is === 'puzzle' || got.read.is === 'open') return []
    const { read: r, lines } = got
    const reading = (x: Pick<Reading, 'sure' | 'title' | 'detail' | 'look'>): Reading[] => [{ key: 'college', area: 'college', ...x, does: () => { college.take(r); return `${x.title.replace(/\.$/, '')}.` } }]
    /** What it comes to like that, in points and as a grade. */
    const comes = (c: Course, ifs: Ifs) => { const s = sumOf(c, ifs); const name = (i: number) => college.scale[i].name; return `then ${num(s.low)} of 100, ${s.settled ? name(s.from) : `${name(s.to)} at most`}` }
    /** Only an answer to a question: it is shown in College, and nothing is saved. */
    const shown = (sure: number, c: Course, ifs?: Ifs): Reading[] => [{
      key: 'college-if', area: 'college', sure, verb: 'Show', title: lines[0].replace(/\. Only supposed, not saved$/, ''), detail: ifs ? `${comes(c, ifs)}. Only supposed, nothing is saved` : 'as it stands now', look: { is: 'beam', course: c, ...(ifs ? { ifs } : {}) },
      does: () => { links.subject(c.name); if (ifs) college.take(r); return '' },
    }]
    if (r.is === 'mark' || r.is === 'weigh') {
      const scored = scoreIn(text) || ABSENT.test(text)
      const { course, name } = r
      const rest = lines[0].slice(`${course.name}, ${name}, `.length).replace(/\.$/, '')
      if (r.is === 'weigh') {
        if (!scored) return []
        return [{
          key: 'to-college', area: 'college', verb: 'Open', sure: 0.9, title: `Go on in College: ${course.name}, ${name}`, detail: `${rest}. How much does it count? ${own(r.left)} of 100 isn’t said yet`, look: { is: 'beam', course },
          does: () => { links.subject(course.name); college.write(text.trim()); return '' },
        }]
      }
      const [head, ...tail] = rest.split(', ')
      const at = r.was?.id ?? 'new'
      const mark = { id: at, subject: '', name, got: r.got, most: r.most, weight: r.weight, ...(r.date ? { date: r.date } : {}), created: '', changed: '' }
      return reading({
        sure: scored || (r.was && r.got !== null) ? 0.95 : /%|\bcounts?\b|\bweight/i.test(text) ? 0.87 : 0, title: `${course.name}, ${name}: ${head}`, detail: [tail.join(', '), ...lines.slice(1)].filter(Boolean).join('. ').replace(/\.$/, ''),
        look: { is: 'beam', course: swap(course, at, mark), was: course, lit: at },
      }).filter((x) => x.sure > 0)
    }
    if (r.is === 'takes') return shown(0.87, r.course, r.takes.is === 'takes' ? { ...college.ifs, ...r.takes.ifs } : undefined)
    if (r.is === 'if') return shown(0.95, r.course, { ...college.ifs, [r.id]: r.got })
    if (r.is === 'credits') return reading({ sure: 0.92, title: lines[0], detail: 'for your average', look: { is: 'beam', course: { ...r.course, credits: r.credits } } })
    if (r.is === 'topics') {
      const fresh = r.list.filter((t) => !r.course.topics.some((x) => x.text.toLowerCase() === t.toLowerCase()))
      if (!fresh.length) return []
      return reading({ sure: 0.93, title: `${r.course.name}, ${fresh.length === 1 ? 'a topic' : `${fresh.length} topics`}: ${fresh.join(', ')}`, detail: fresh.length < r.list.length ? 'the others are there already' : 'to learn', look: { is: 'beam', course: r.course, topics: fresh } })
    }
    if (r.is === 'cut') {
      const was = r.course?.cuts ?? college.scale.map((g) => g.from)
      const cuts = moveCut(was, r.grade, Math.round(r.from * 2) / 2)
      if (cuts.join() === was.join()) return []
      const c = r.course && { ...r.course, cuts: cutsOf({ cuts }, college.scale) }
      return reading({ sure: r.course ? 0.93 : 0.8, title: `${college.scale[r.grade].name} begins at ${own(cuts[r.grade])}`, detail: `in ${r.course?.name ?? 'every subject without its own cut-offs'}, instead of ${own(was[r.grade])}`, ...(c ? { look: { is: 'beam', course: c } } : {}) })
    }
    // Any word could be the name of a new one, so it has to be said.
    if (r.is === 'subject') return /\bcredits?\b|\bsubject\b/i.test(text) ? reading({ sure: 0.88, title: `New subject: ${r.name.replace(/^subject\s+/i, '')}`, detail: r.credits === null ? 'in this semester' : `${own(r.credits)} credits, in this semester` }) : []
    if (r.is === 'term') return reading({ sure: 0.95, title: `${r.name}: ${own(r.points)}`, detail: `${own(r.credits)} credits, an earlier semester${r.was ? `, instead of ${own(r.was.points)} and ${own(r.was.credits)} credits` : ''}` })
    return []
  },
}

/* ---------- Outreach ---------- */

/** What you say you did with someone nobody here knows yet. */
const WROTE = /^(?:i\s+)?(?:have\s+)?(?:applied\s+(?:to|at|for)|(?:wrote|written|e-?mailed|mailed|messaged|pinged|dm'?e?d|followed\s+up|sent)\b.*\s(?:to|with)\s)/i
const FAMILY = /^(?:papa|dad|mum|mom|mummy|maa?|home|parents|bro(?:ther)?|sis(?:ter)?|didi|bhaiya?|uncle|aunty?|grand(?:pa|ma)|nan[ia]|dad[ia])\b/i
const words = (t: string) => t.toLowerCase().split(/[^\p{L}\p{N}&+]+/u).filter(Boolean).map((w) => (w === '&' ? 'and' : w))
/** The words are about the one they name in full, and not only about somebody with that first name. */
const namesIt = (text: string, l: Lead) => { const [all, name] = [` ${words(text).join(' ')} `, words(l.name).join(' ')]; return all.includes(` ${name} `) }
/** "wrote to kite labs", "kite labs replied, wants a call friday 4pm", "follow up fernway in 5 days" */
export const outreach: Reader = {
  id: 'outreach', area: 'outreach', by: 'outreach',
  read(text, world) {
    const { outreach, today, money, links } = world
    if (!/\s/.test(text.trim())) return []
    const r = readLead(text, outreach.leads, today, minutesNow(), world.on)
    // Two in one line are written down on their own page, where both are shown first.
    if (r && !isRead(r) && r.each) return [{ key: 'to-outreach', area: 'outreach', sure: WROTE.test(text) || r.each.some((x) => x.lead) ? 0.9 : 0.6, verb: 'Open', title: 'Go on in Outreach', detail: r.why.replace(/\.$/, ''), look: { is: 'words', title: r.each.map((x) => x.who).join(' and '), note: r.why }, does: () => { links.go('outreach'); outreach.write(text); return '' } }]
    if (!isRead(r) || r.open) return []
    const { lead } = r
    let sure: number
    if (lead) {
      const full = namesIt(text, lead)
      sure = r.change || (full && r.touch?.text?.startsWith('No answer yet')) ? 0.93 : r.touch && r.touch.way !== 'note' ? (full ? 0.95 : 0.9) : r.next ? (full ? 0.92 : 0.8) : full ? 0.72 : 0.4
      // Someone who is put away is rarely meant when only a part of the name is there.
      if (!isOpen(lead) && !full) sure = Math.min(sure, 0.4)
    } else {
      // Raj, who shares dinners with you, is no company.
      if (money.people.some((p) => fold(p) === fold(r.who)) || FAMILY.test(r.who)) return []
      const f = r.fresh!
      const about = !!f.role || f.kind !== 'other'
      // "Slept 1 to 9, wrote to me" names nobody.
      if (/\d/.test(r.who)) return []
      sure = r.touch ? (WROTE.test(text) || r.touch.way === 'reply' ? (about ? 0.88 : 0.78) : about ? 0.7 : 0.28) : /^(?:new|add)\s/i.test(text.trim()) ? (about ? 0.8 : 0.4) : about && f.kind !== 'other' && /\bintern/i.test(text) ? 0.72 : 0
      if (!sure) return []
    }
    return [{
      key: 'outreach', area: 'outreach', sure, title: r.who, detail: r.says.replace(/\.$/, ''), look: { is: 'lead', lead: apply(r, today, new Date().toISOString(), 'new'), was: lead, news: !!r.touch },
      does: () => outreach.take(r).words,
    }]
  },
}

const TEST = /\b(?:quiz(?:zes)?|mid-?\s?(?:sem|term)|end-?\s?sem|compre|tests?|exam|lab|assignment|viva|tut(?:orial)?|marks?|got)\b/i
/** A test and how much of how much it gave. "maths test 14/1" is a day. */
export const isMark = (text: string) => { const m = text.match(RATIO); return TEST.test(text) && scoreIn(text) && !(m && Number(m[1]) > Number(m[2]) && Number(m[2]) <= 12) }
/** What a line for one of these still lacks. */
export function lacking(text: string, world: World): string | null {
  if (scoreIn(text) && TEST.test(text) && !/\d\s*[ap]\.?m\b|\d:\d\d/i.test(text)) {
    const r = readLine(text, known(world))?.read
    if (r?.is === 'puzzle') return r.why
  }
  if (/\d|\bback\b/i.test(text)) {
    const { parts: [p, more] } = world.money.readFor(text)
    if (p?.is === 'puzzle' && !more && (SIGNED.test(text) || /^\s*-\s*\d/.test(text) || p.why.startsWith('Did ') || p.why.startsWith('Two of') || /\bpaid\b|\bsplit\b/i.test(text) || /^\s*(?:i\s+)?(?:spent|paid|lent|owe|borrowed)\b|\bback\b|\bowes\b/i.test(text) || p.why.startsWith('Which way'))) return p.why
  }
  const r = /\s/.test(text.trim()) ? readLead(text, world.outreach.leads, world.today, minutesNow()) : null
  return r && 'why' in r && (/^Which one|^To whom|^Who were they|^One or two|^Nobody here is called .*(?:yes|no)$/.test(r.why) || (r.why.startsWith('When?') && /^\s*(?:follow|nudge|ping|remind)/i.test(text))) ? r.why : null
}
