import { MOST_NOTE, MOST_PARTS, type Slip, type SlipPart } from '../data/format'
import { unchat } from './chat'
import { upper } from './sites'

/*
 * What is pasted, and what is kept of it: a name, an address, and its parts. Everything here only reads the text. No word gets lost: what is
 * neither a name nor a part goes into the note.
 */
export type Draft = Pick<Slip, 'name' | 'link' | 'must' | 'parts' | 'note' | 'minutes'>

/** Endings that make "youtu.be/x" an address without its beginning. */
const ENDS = 'com|org|net|io|dev|ai|co|in|be|me|app|edu|gov|so|site|gg|ly|fm|tv|to|xyz|link|page|blog|info|gle|uk|eu|us|example'
const ADDRESS = new RegExp(`https?:\\/\\/[^\\s<>"“”\`|]+|(?<![@\\w./:-])(?:www\\.[^\\s<>"“”\`|]+|(?:[a-z0-9-]+\\.)+(?:${ENDS})\\/[^\\s<>"“”\`|]+)`, 'gi')
/** Anything a click must never run or open from here. */
const OTHER = /^[<("'[]*(?!https?:)[a-z][a-z\d+.-]*:(?=\S)(?!\/\/?$)/i
const RUNS = /^[<("'[]*(?:javascript|data|vbscript|file|blob|about|chrome|intent|view-source):/i

const count = (t: string, c: string) => t.split(c).length - 1
/** Without what only closes the sentence around it. */
function bare(raw: string): string {
  let t = raw
  for (;;) {
    const was = t
    t = t.replace(/[.,;:!?'’”"*…>]+$/, '')
    if (t.endsWith(')') && count(t, ')') > count(t, '(')) t = t.slice(0, -1)
    if (t.endsWith(']') && count(t, ']') > count(t, '[')) t = t.slice(0, -1)
    if (t === was) return t
  }
}
/** The address as it can be opened, or null. Exactly as it was written, but for a beginning it may lack. */
export function addressOf(raw: string): string | null {
  const t = bare(raw)
  if (RUNS.test(t)) return null
  const whole = /^https?:\/\//i.test(t) ? t : `https://${t}`
  try {
    const u = new URL(whole)
    return (u.protocol === 'http:' || u.protocol === 'https:') && whole.length <= 2000 && (u.hostname.includes('.') || u.hostname === 'localhost') ? whole : null
  } catch { return null }
}
/** The first address in some words, and the words without it. Null when there is none, or nothing but it. */
export function linkIn(text: string): { text: string; link: string } | null {
  const safe = text.replace(/\S+/g, (w) => (RUNS.test(w) ? ' '.repeat(w.length) : w))
  for (const m of safe.matchAll(ADDRESS)) {
    const link = addressOf(m[0])
    if (!link) continue
    const rest = `${text.slice(0, m.index).replace(/[\s(<["“:–-]+$/, '').replace(/\s+(?:at|on|via|from)$/i, '')} ${text.slice(m.index + bare(m[0]).length).replace(/^[)>\]"”]+/, '')}`.replace(/\s+/g, ' ').trim()
    return /[\p{L}\p{N}]/u.test(rest) ? { text: rest, link } : null
  }
  return null
}
interface Line { text: string; links: string[]; item: boolean }
/** Takes the addresses out of a piece of text. What stood before each of them is kept beside it. */
function cut(text: string): { text: string; links: { link: string; before: string }[] } {
  const links: { link: string; before: string }[] = []
  let [rest, last] = ['', 0]
  // A whole word that begins with another scheme is no address, whatever is in it.
  const safe = text.replace(/\S+/g, (w) => (RUNS.test(w) ? ' '.repeat(w.length) : w))
  for (const m of safe.matchAll(ADDRESS)) {
    const link = addressOf(m[0])
    if (!link) continue
    const taken = bare(m[0]).length
    const before = safe.slice(last, m.index)
    rest += `${before} `
    links.push({ link, before: clean(before) })
    last = m.index + taken
  }
  return { text: (rest + safe.slice(last)).replace(/\bhttps?:\/*(?=\s|$)/gi, ''), links }
}
const alone = (t: string) => new RegExp(`^(?:[a-z0-9-]+\\.)+(?:${ENDS})$`, 'i').test(t)
export const hasLink = (text: string) => cut(text).links.length > 0 || (alone(text.trim()) && !!addressOf(text.trim()))
/** It is an address, but one that is never opened from here. */
export const isRefused = (text: string) => !hasLink(text) && text.split(/\s+/).some((w) => RUNS.test(w) || (OTHER.test(w) && /:\/\//.test(w)))

/** What apps put around what they share, and what one says when there is nothing to say. */
const SENT = /^(?:\[\d[^\]]{4,28}\]|\d{1,2}[/.]\d{1,2}[/.]\d{2,4},? \d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:[\s\u202f]?[ap]\.?m\.?)? -)\s*[^:\n]{1,40}:\s*/i
const AFTER = /^(?:sent from my \w+|sent via .*|shared (?:via|from|with) .*|get outlook for .*|forwarded(?: message)?|via @?\w+|<media omitted>|download the app.*|\d+ (?:views|likes).*)[.!]?$/i
const EMPTY = /^(?:(?:hey|bro|yo|hi|dude)[,!\s]+)*(?:check (?:this|it)(?: \w+)? out|check out this(?: \w+)?|see this(?: \w+)?|look at this(?: \w+)?|watch this(?: \w+)?|read this(?: \w+)?|have a look(?: at (?:this|it))?|found this(?: \w+)?|this(?: one)?|links?|source|url|here|here(?:’s|'s| is)(?: the)? \w+|save this(?: \w+)?|for later|later|learn|watch|read|see|must|(?:(?:dekh(?:o|na|le|lo)?|sun(?:o|na)?|yaa?r|bhai|bhaiya|arr?e|oye|yeh?|isko|zaroor|mast|kya|hai|hain?)[,!.\s]*)+)$/i
const SITE = /\s*(?:[-–—|•·/]\s*(?:YouTube|Google (?:Docs|Sheets|Slides|Drive)|Medium|Instagram|X|Twitter|LinkedIn|Reddit|Notion|Substack|GitHub|Spotify)|on (?:YouTube|Spotify))\s*$/i
/** A name without what surrounds it. */
export function clean(text: string): string {
  let t = text.replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim()
  t = t.replace(/^[\s:;,|•·\-–—>*#=→➡👉👇🔥📌🔗\ufe0f]+/u, '').replace(/[\s:;,|•·\-–—<*=→➡👉👇🔥📌🔗\ufe0f([]+$/u, '')
  const quoted = t.match(/^["“'‘](.+)["”'’]$/) ?? t.match(/^\(([^()]+)\)$/)
  return (quoted && !/["“”]/.test(quoted[1]) ? quoted[1] : t).trim()
}
const named = (text: string) => { const t = clean(clean(text).replace(SITE, '')); return EMPTY.test(t.replace(/[\s!.?]+$/, '')) || !/[\p{L}\p{N}]/u.test(t) ? '' : t }

const NUMBER = /^\(?(\d{1,2})(?:[.):]|\ufe0f?\u20e3| -)\s*(?=\S)/u
const BULLET = /^(?:[-–•*▪◦‣·✅✔➡→👉]\ufe0f?\s+|(?:step|topic|part|day|week|module|chapter)\s+\d{1,2}\s*[:.)\-–]\s*)/iu
/** One line that was several: "how to … 1. … 2. …". Only when they count up from one. */
function unfold(line: string): string[] {
  const at: number[] = []
  for (const m of line.matchAll(/(?:^|\s)\(?(\d{1,2})[.)]\s+(?=\S)/g)) if (Number(m[1]) === at.length + 1) at.push(m.index + (m[0].startsWith(' ') ? 1 : 0))
  if (at.length < 2) return [line]
  return [line.slice(0, at[0]), ...at.map((from, i) => line.slice(from, at[i + 1]))].map((t) => t.trim()).filter(Boolean)
}
const HOURS = /\b(\d{1,2})\s?(?:h|hrs?|hours?)(?:\s?(\d{1,2})\s?(?:m|min|mins|minutes)?)?\b(?!\s*(?:ago|left))/i
/** "12 min", "1 h 20", "(12:34)". Only what plainly is a length. */
export function minutesIn(text: string): number | undefined {
  const m = text.match(/\b(\d{1,3})[\s-]?(?:min|mins|minutes?)\b(?!\s*(?:ago|left))/i)
  const h = text.match(HOURS)
  const clock = text.match(/[([](?:(\d{1,2}):)?(\d{1,2}):(\d{2})[)\]]/)
  const n = h ? Number(h[1]) * 60 + Number(h[2] ?? 0) : m ? Number(m[1]) : clock ? Number(clock[1] ?? 0) * 60 + Number(clock[2]) + (Number(clock[3]) >= 30 ? 1 : 0) : 0
  return n >= 1 && n <= 6000 ? n : undefined
}

const FRONT = /^(?:(?:for |read |watch )?later|keep|save)(?:\s*[:–—-]\s*|\s+(?=https?:))/i
const MUST = /^(?:must|have to|need to|gotta)(?:\s*:\s*|\s+(?=(?:learn|read|watch|do|see|study)\b(?!\s*!)|https?:))/i
/** "… must learn this", said behind it. */
const MUST_END = /[\s,.;:!(–—-]+(?:i\s+)?(?:must|have to|need to|gotta)\s+(?:learn|read|do|study)(?:\s+(?:this|it|that|these|them|asap|soon))*[\s!.)]*$/i
const LONG = 110
/** What is over a name of a sensible length: the first sentence is the name, and all of it the note. */
function split(text: string): { name: string; note?: string } {
  if (text.length <= LONG) return { name: text }
  const first = text.match(/^.{8,110}?[.!?:](?=\s)/)?.[0].replace(/[.:]$/, '')
  if (first) return { name: first, note: text }
  const some = text.slice(0, 90)
  return { name: `${some.slice(0, some.lastIndexOf(' ') > 30 ? some.lastIndexOf(' ') : 90)}…`, note: text }
}
const LEARN = /^(?:learn|watch|read|see|study)\s*:?\s+/i

/** What is kept of a text. null when there is nothing in it. */
export function readPaste(raw: string): Draft | null {
  let text = raw.replace(/\r\n?/g, '\n').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/!?\[([^\]\n]*)\]\((\S+?)\)/g, '$1 $2').trim()
  if (text.length > 20_000) text = text.slice(0, 20_000)
  if (alone(text) && addressOf(text)) return { link: addressOf(text)! }
  text = text.replace(FRONT, '')
  const must = MUST.test(text) || MUST_END.test(text) || undefined
  text = text.replace(MUST, '').replace(MUST_END, '').replace(FRONT, '').trim()
  if (!text || isRefused(text)) return null

  const rows = text.split('\n').map((l) => l.trim().replace(SENT, '')).filter((l) => l && !AFTER.test(l))
  /** What was said around the address, and still says something. */
  const said: string[] = []
  const chatty = hasLink(text)
  const lines: Line[] = (rows.length === 1 ? unfold(rows[0]) : rows).map((l) => {
    const item = NUMBER.test(l) || BULLET.test(l)
    const got = cut(l.replace(NUMBER, '').replace(BULLET, ''))
    // Inside a list the words are the parts themselves.
    const { name, notes } = chatty && !item ? unchat(named(got.text)) : { name: named(got.text), notes: [] }
    said.push(...notes)
    return { text: named(name), links: got.links.map((x) => x.link), item }
  }).filter((l) => l.text || l.links.length)
  if (!lines.length) return null
  const minutes = lines.length < 4 ? minutesIn(rows.join(' ').replace(/https?:\S+/g, ' ')) : minutesIn(rows[0])
  const done = (d: { name?: string; link?: string; parts?: { text: string; link?: string }[]; notes?: string[] }): Draft => {
    const { name, note } = d.name ? split(d.name) : { name: '', note: undefined }
    // With an address beside it, "watch" says nothing more.
    const own = upper(d.link || d.parts?.some((p) => p.link) ? name.replace(LEARN, '') : name)
    const more = [note, ...(d.notes ?? []), ...said, ...(d.parts ?? []).slice(MOST_PARTS).map((p) => [p.text, p.link].filter(Boolean).join(' '))].filter(Boolean).join('\n').slice(0, MOST_NOTE)
    const parts = d.parts?.slice(0, MOST_PARTS).map((p): SlipPart => ({ text: upper(p.text).slice(0, 200), ...(p.link ? { link: p.link } : {}), done: null }))
    return { ...(own ? { name: own.slice(0, 200) } : {}), ...(d.link ? { link: d.link } : {}), ...(must ? { must } : {}), ...(parts?.length ? { parts } : {}), ...(more ? { note: more } : {}), ...(minutes ? { minutes } : {}) }
  }
  const links = lines.flatMap((l) => l.links)
  const items = lines.filter((l) => l.item).length

  // A list with numbers or dots. What stands before it is its name.
  if (items >= 2) {
    const first = lines.findIndex((l) => l.item)
    const head = lines.slice(0, first)
    const parts: { text: string; link?: string }[] = []
    const notes: string[] = []
    for (const l of lines.slice(first)) {
      const last = parts.at(-1)
      if (l.item) parts.push({ text: l.text, link: l.links[0] })
      else if (last && l.links.length && !last.link) { last.link = l.links[0]; if (l.text) last.text = [last.text, l.text].filter(Boolean).join(', ') }
      else if (l.links.length) parts.push({ text: l.text, link: l.links[0] })
      else notes.push(l.text)
      for (const link of l.links.slice(1)) parts.push({ text: '', link })
    }
    const top = head.flatMap((l) => l.links)
    const words = head.map((l) => l.text).filter(Boolean)
    return done({ name: words[0], link: top[0], parts: [...top.slice(1).map((link) => ({ text: '', link })), ...parts], notes: [...words.slice(1), ...notes] })
  }
  const words = lines.map((l) => l.text).filter(Boolean)
  if (links.length === 1) {
    const beside = lines.find((l) => l.links.length)!.text
    // Beside the address, or else the first line there is.
    const name = beside || words[0]
    return done({ name, link: links[0], notes: words.filter((w) => w !== name) })
  }
  if (!links.length) {
    // Some short lines under one are its parts. Whole sentences are a note.
    if (words.length >= 3 && words.slice(1).every((w) => w.length <= 90 && !/[.!?]$/.test(w))) return done({ name: words[0], parts: words.slice(1).map((t) => ({ text: t })) })
    return done({ name: words[0], notes: words.slice(1) })
  }
  if (lines.length === 1) {
    // Several in one line, each called after what stands before it.
    const { links: all } = cut(rows[0])
    const name = named(unchat(named(all[0].before)).name)
    return done({ name, parts: all.map((x, i) => ({ text: i ? named(x.before) : '', link: x.link })) })
  }
  // Names and addresses under each other: every address goes with the line before it, and a line too many on top is the name of all.
  const free = lines.filter((l) => !l.links.length).length
  const headed = !lines[0].links.length && !(lines[1].links.length && !lines[1].text && free >= lines.length - free)
  const own = !headed && !!lines[0].text && lines[0].links.length === 1 && lines.slice(1).every((l) => !l.text)
  const parts: { text: string; link?: string }[] = []
  let waits = ''
  const notes: string[] = []
  for (const l of lines.slice(headed || own ? 1 : 0)) {
    if (!l.links.length) { if (waits) notes.push(waits); waits = l.text; continue }
    l.links.forEach((link, i) => parts.push({ text: i ? '' : l.text || waits, link }))
    if (l.text && waits) notes.push(waits)
    waits = ''
  }
  if (waits) notes.push(waits)
  return done({ name: headed || own ? lines[0].text : undefined, link: own ? lines[0].links[0] : undefined, parts, notes })
}
