/*
 * What can be told from an address alone: whose it is, what it probably is, and sometimes its name. Only ever read, never opened: there is no
 * network in here. A site that isn't known goes by its own host.
 */
export interface Site { name: string; /** What stands there when nothing says its name. */ what: string }

/** Host, then what a path on it is. The first that fits counts. Names in addresses of the ones marked `mute` are only letters and numbers. */
const KNOWN: { host: RegExp; name: string; mute?: boolean; what: [RegExp | null, string][] }[] = [
  { host: /^docs\.google\.com$/, name: 'Google Docs', mute: true, what: [[/^\/document/, 'A Google Doc'], [/^\/spreadsheets/, 'A Google Sheet'], [/^\/presentation/, 'A Google Slides deck'], [/^\/forms/, 'A Google Form'], [null, 'A Google Doc']] },
  { host: /^drive\.google\.com$/, name: 'Google Drive', mute: true, what: [[/folders/, 'A Drive folder'], [null, 'A file on Drive']] },
  { host: /(^|\.)(youtube(-nocookie)?\.com|youtu\.be)$/, name: 'YouTube', mute: true, what: [[/^\/shorts/, 'A short on YouTube'], [/^\/playlist/, 'A playlist on YouTube'], [/^\/(@|channel\/|c\/|user\/)/, 'A channel on YouTube'], [null, 'A video on YouTube']] },
  { host: /(^|\.)(instagram\.com|instagr\.am)$/, name: 'Instagram', mute: true, what: [[/^(\/[^/]+)?\/reels?\//, 'A reel'], [/^(\/[^/]+)?\/p\//, 'A post on Instagram'], [/^\/stories/, 'A story on Instagram'], [null, 'A page on Instagram']] },
  { host: /(^|\.)(x\.com|twitter\.com|t\.co)$/, name: 'X', mute: true, what: [[/\/status\//, 'A post on X'], [/^\/i\/(web|lists)/, 'A list on X'], [null, 'A page on X']] },
  { host: /(^|\.)(linkedin\.com|lnkd\.in)$/, name: 'LinkedIn', what: [[/^\/(posts|feed)/, 'A post on LinkedIn'], [/^\/jobs/, 'A job on LinkedIn'], [/^\/(pulse|newsletters)/, 'An article on LinkedIn'], [/^\/learning/, 'A course on LinkedIn'], [null, 'A page on LinkedIn']] },
  { host: /^gist\.github\.com$/, name: 'GitHub Gist', mute: true, what: [[null, 'A gist']] },
  { host: /(^|\.)github\.com$/, name: 'GitHub', what: [[/^\/[^/]+\/[^/]+\/(issues|pull)\//, 'An issue on GitHub'], [null, 'A page on GitHub']] },
  { host: /(^|\.)medium\.com$/, name: 'Medium', what: [[null, 'An article on Medium']] },
  { host: /(^|\.)substack\.com$/, name: 'Substack', what: [[null, 'A letter on Substack']] },
  { host: /(^|\.)(notion\.(so|site|com))$/, name: 'Notion', what: [[null, 'A page in Notion']] },
  { host: /(^|\.)(reddit\.com|redd\.it)$/, name: 'Reddit', what: [[/\/comments\//, 'A thread on Reddit'], [/^\/r\/[^/]+\/?$/, 'A place on Reddit'], [null, 'A thread on Reddit']] },
  { host: /(^|\.)(spotify\.com|spotify\.link)$/, name: 'Spotify', mute: true, what: [[/\/(episode|show)\//, 'A podcast on Spotify'], [/\/playlist\//, 'A playlist on Spotify'], [/\/album\//, 'An album on Spotify'], [null, 'Something on Spotify']] },
  { host: /(^|\.)(amazon\.[a-z.]+|amzn\.(to|in|eu)|a\.co)$/, name: 'Amazon', what: [[null, 'Something on Amazon']] },
  { host: /(^|\.)arxiv\.org$/, name: 'arXiv', mute: true, what: [[null, 'A paper on arXiv']] },
  { host: /(^|\.)(tiktok\.com)$/, name: 'TikTok', mute: true, what: [[null, 'A video on TikTok']] },
  { host: /(^|\.)(wikipedia\.org)$/, name: 'Wikipedia', what: [[null, 'A page on Wikipedia']] },
  { host: /(^|\.)(stackoverflow\.com|stackexchange\.com)$/, name: 'Stack Overflow', what: [[null, 'A question on Stack Overflow']] },
  { host: /^news\.ycombinator\.com$/, name: 'Hacker News', mute: true, what: [[null, 'A thread on Hacker News']] },
  { host: /(^|\.)(coursera\.org)$/, name: 'Coursera', what: [[null, 'A course on Coursera']] },
  { host: /(^|\.)(udemy\.com)$/, name: 'Udemy', what: [[null, 'A course on Udemy']] },
  { host: /(^|\.)figma\.com$/, name: 'Figma', what: [[null, 'A file in Figma']] },
  { host: /(^|\.)(telegram\.me|t\.me)$/, name: 'Telegram', mute: true, what: [[null, 'A page on Telegram']] },
  { host: /(^|\.)(threads\.(net|com))$/, name: 'Threads', mute: true, what: [[null, 'A post on Threads']] },
  { host: /(^|\.)pinterest\.[a-z.]+$/, name: 'Pinterest', mute: true, what: [[null, 'A pin']] },
]
const urlOf = (link: string): URL | null => { try { return new URL(link) } catch { return null } }
const known = (u: URL) => KNOWN.find((k) => k.host.test(u.hostname.toLowerCase()))

export function siteOf(link: string): Site {
  const u = urlOf(link)
  if (!u) return { name: 'A link', what: 'A link' }
  const k = known(u)
  if (k) return { name: k.name, what: k.what.find(([is]) => !is || is.test(u.pathname))![1] }
  const host = u.hostname.replace(/^(www|m|en)\./, '')
  return { name: host, what: /\.pdf$/i.test(u.pathname) ? `A PDF from ${host}` : `A page on ${host}` }
}

/** Written as they are written, wherever they stand in an address. */
const AS_IS = new Map('AI PM ML API UI UX CSS HTML SQL AWS CV PDF LLM GPT RAG SaaS DSA OS SEO B2B CEO CTO VC MBA IIT BITS UPI NLP iOS macOS JavaScript TypeScript Python React YouTube LinkedIn GitHub ChatGPT Claude Google Figma Excel India'.split(' ').map((w) => [w.toLowerCase(), w]))
export const upper = (t: string) => t.replace(/^\p{Ll}/u, (c) => c.toUpperCase())
/** "how-to-become-an-ai-pm-3f2a91bc" as words, or null when it says nothing. */
function words(slug: string): string | null {
  const parts = slug.replace(/\.(html?|php|aspx?|pdf|md)$/i, '').split(/[-_+\s]+/).filter(Boolean)
  // What was put behind it to tell it from others.
  while (parts.length > 1 && (/^[0-9a-f]{6,}$/i.test(parts.at(-1)!) && /\d/.test(parts.at(-1)!) || /^\d{5,}$/.test(parts.at(-1)!) || /^(?=.*\d)(?=.*[a-z])[\da-z]{9,}$/i.test(parts.at(-1)!))) parts.pop()
  while (parts.length > 1 && /^\d{5,}$/.test(parts[0])) parts.shift()
  const real = parts.filter((w) => /\p{L}{2,}/u.test(w))
  if (real.length < 2 || parts.some((w) => w.length > 24)) return null
  return upper(parts.map((w) => AS_IS.get(w.toLowerCase()) ?? (w === w.toUpperCase() && w.length > 4 ? w.toLowerCase() : w)).join(' '))
}
/** The name an address says itself. null when it has none in it. */
export function nameIn(link: string): string | null {
  const u = urlOf(link)
  if (!u) return null
  const k = known(u)
  if (k?.mute) return null
  let path: string[]
  try { path = u.pathname.split('/').map(decodeURIComponent).filter(Boolean) } catch { return null }
  if (k?.name === 'GitHub') return path.length >= 2 ? `${path[0]}/${path[1]}` : null
  if (k?.name === 'LinkedIn') {
    // "name_what-it-says-activity-7123_x": the words are in the middle.
    const said = path[0] === 'posts' && path[1]?.split('_').slice(1).join('_').replace(/-?(activity|share|ugcpost)-\d.*$/i, '').replace(/^hashtag-/, '')
    return said ? words(said) : path[0] === 'pulse' || path[0] === 'jobs' ? words(path.at(-1)!) : null
  }
  if (k?.name === 'Wikipedia') { const t = path[0] === 'wiki' && path[1]; return t ? upper(t.replace(/_/g, ' ')) : null }
  if (k?.name === 'Reddit') { const at = path.indexOf('comments'); return at >= 0 && path[at + 2] ? words(path[at + 2]) : path[0] === 'r' && path.length === 2 ? `r/${path[1]}` : null }
  if (k?.name === 'Amazon') { const at = path.indexOf('dp'); return at > 0 ? words(path[at - 1]) : null }
  if (k?.name === 'Figma') return path.length > 2 ? words(path[2]) : null
  for (const p of [...path].reverse()) { const w = words(p); if (w) return w }
  const asked = u.searchParams.get('q')
  return asked && /^\/search/.test(u.pathname) ? `“${asked.trim()}”` : null
}
