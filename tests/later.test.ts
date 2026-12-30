import { describe, expect, it } from 'vitest'
import { emptySaved, readSaved, type Slip } from '../src/data/format'
import { countText } from '../src/copies'
import { countsOf } from '../src/data/format'
import { chance, edges, MOST, NAMED, opened, strip, under } from '../src/later/lay'
import { hasLink, isRefused, readPaste } from '../src/later/read'
import { aboutOf, fits, hayOf, nameOf, sameAddress, whenKept } from '../src/later/say'
import { nameIn, siteOf } from '../src/later/sites'

/** What becomes of a paste, in one row: name | link | parts | note | minutes. */
const row = (raw: string) => {
  const d = readPaste(raw)
  if (!d) return null
  return [nameOf(d), d.link ?? '', (d.parts ?? []).map((p) => `${p.text}${p.link ? ` <${p.link.replace('https://', '')}>` : ''}`).join(' / '), d.note ?? '', [d.must && 'must', d.minutes].filter(Boolean).join(' ')].join(' | ').replace(/( \| )+$/, '')
}
const DOC = 'https://docs.google.com/document/d/1AbCdEf_x/edit?usp=sharing'
const YT = 'https://youtu.be/abc123'
describe('what is pasted', () => {
  it.each([
    // Bare links.
    [DOC, `A Google Doc | ${DOC}`],
    ['https://www.instagram.com/reel/C9xYz/?igsh=MTIz', 'A reel | https://www.instagram.com/reel/C9xYz/?igsh=MTIz'],
    [YT, `A video on YouTube | ${YT}`],
    ['https://www.youtube.com/shorts/Q1w2e3', 'A short on YouTube | https://www.youtube.com/shorts/Q1w2e3'],
    ['https://x.com/someone/status/178?s=20', 'A post on X | https://x.com/someone/status/178?s=20'],
    ['youtu.be/abc123', `A video on YouTube | ${YT}`],
    ['www.orbit.example/notes', 'A page on orbit.example | https://www.orbit.example/notes'],
    ['orbit.example', 'A page on orbit.example | https://orbit.example'],
    ['http://orbit.example/a/b', 'A page on orbit.example | http://orbit.example/a/b'],
    ['<https://orbit.example/a>', 'A page on orbit.example | https://orbit.example/a'],
    // Its name is in the address.
    ['https://medium.com/@mira/how-to-become-an-ai-pm-3f2a91bc04de', 'How to become an AI PM | https://medium.com/@mira/how-to-become-an-ai-pm-3f2a91bc04de'],
    ['https://github.com/orbit/tiny-router', 'orbit/tiny-router | https://github.com/orbit/tiny-router'],
    ['https://www.reddit.com/r/learnsql/comments/1abc/best_way_to_learn_sql/', 'Best way to learn SQL | https://www.reddit.com/r/learnsql/comments/1abc/best_way_to_learn_sql/'],
    // Words before, behind, above and below.
    [`how to become an AI PM ${DOC}`, `How to become an AI PM | ${DOC}`],
    [`how to become an AI PM: ${DOC}`, `How to become an AI PM | ${DOC}`],
    [`${YT} system design in 20 minutes`, `System design in 20 minutes | ${YT} |  |  | 20`],
    [`Docker in one evening - YouTube\n${YT}`, `Docker in one evening | ${YT}`],
    [`Docker in one evening\n${YT}\nfor the lab next year`, `Docker in one evening | ${YT} |  | For the lab next year`.replace('For', 'for')],
    [`“Grids that breathe” ${YT}`, `Grids that breathe | ${YT}`],
    [`(see ${YT})`, `A video on YouTube | ${YT}`],
    [`[Grids that breathe](https://orbit.example/grids)`, 'Grids that breathe | https://orbit.example/grids'],
    ['https://en.wikipedia.org/wiki/Queue_(abstract_data_type)', 'Queue (abstract data type) | https://en.wikipedia.org/wiki/Queue_(abstract_data_type)'],
    // As phones and chats send it.
    [`[17/12/26, 10:31:05 PM] Dev: ${YT}`, `A video on YouTube | ${YT}`],
    [`17/12/26, 10:31 pm - Dev: bro watch this ${YT}`, `A video on YouTube | ${YT}`],
    [`Check this out! 👇\n${YT}`, `A video on YouTube | ${YT}`],
    [`Grid talk\n${YT}\n\nSent from my iPhone`, `Grid talk | ${YT}`],
    // Several.
    [`AI PM videos\n${YT}\nhttps://youtu.be/def456`, 'AI PM videos |  | <youtu.be/abc123> /  <youtu.be/def456>'],
    [`${YT}\nhttps://www.instagram.com/reel/C9/`, 'A video on YouTube and 1 more |  |  <youtu.be/abc123> /  <www.instagram.com/reel/C9/>'],
    [`Sorting\n${YT}\nGraphs\nhttps://youtu.be/def456`, 'Sorting and 1 more |  | Sorting <youtu.be/abc123> / Graphs <youtu.be/def456>'],
    [`compare ${YT} with https://youtu.be/def456`, 'Compare |  |  <youtu.be/abc123> / With <youtu.be/def456>'],
    [`the playlist ${DOC}\n${YT}\nhttps://youtu.be/def456`, `The playlist | ${DOC} |  <youtu.be/abc123> /  <youtu.be/def456>`],
    // Numbered topics, each with its own.
    [`how to become an AI PM ${DOC}\n1. What a PM does ${YT}\n2. Prompts https://youtu.be/b\n3) Evals https://youtu.be/c\n4. Prototypes\nhttps://youtu.be/d\n5. Interviews - https://youtu.be/e`,
      `How to become an AI PM | ${DOC} | What a PM does <youtu.be/abc123> / Prompts <youtu.be/b> / Evals <youtu.be/c> / Prototypes <youtu.be/d> / Interviews <youtu.be/e>`],
    // The same after a field made one line of it.
    [`how to become an AI PM ${DOC} 1. What a PM does ${YT} 2. Prompts https://youtu.be/b`, `How to become an AI PM | ${DOC} | What a PM does <youtu.be/abc123> / Prompts <youtu.be/b>`],
    ['SQL\n• Joins\n• Windows\n• Indexes', 'SQL |  | Joins / Windows / Indexes'],
    // No link at all.
    ['learn docker', 'Learn docker'],
    ['later: that ramen place near the station', 'That ramen place near the station'],
    [`sql joins ${YT} must learn this`, `Sql joins | ${YT} |  |  | must`],
    [`dekh yaar ${YT}`, `A video on YouTube | ${YT}`],
    ['must learn git rebase', 'Learn git rebase |  |  |  | must'],
    [`must read: ${DOC}`, `A Google Doc | ${DOC} |  |  | must`],
    // Broken, and what is never kept.
    ['https://', null],
    ['javascript:alert(1)', null],
    ['data:text/html,<script>alert(1)</script>', null],
    ['file:///C:/secret.txt', null],
    ['   \n ', null],
    [`javascript:alert(1) ${YT}`, `A video on YouTube | ${YT}`],
  ] as const)('%s', (raw, is) => expect(row(raw)?.replace(/\s+/g, ' ') ?? null).toBe(is?.replace(/\s+/g, ' ') ?? null))

  const SQL = 'https://medium.com/@mira/how-to-learn-sql-fast-3f2a91bc04de'
  it.each([
    [`Bro watch this 😂 it explains how vector dbs work, 12 min ${YT}`, `How vector dbs work | ${YT} |  |  | 12`],
    [`Rahul: check this out ${SQL}`, `How to learn SQL fast | ${SQL} |  | From Rahul`],
    [`Check out this reel: ${YT} save this for placement prep!!`, `A video on YouTube | ${YT} |  | Save this for placement prep`],
    [`hey check this out ${SQL} 🔥🔥`, `How to learn SQL fast | ${SQL}`],
    [`Must watch!! ${YT}`, `A video on YouTube | ${YT}`],
    [`guys this is so good 😭 ${YT}`, `A video on YouTube | ${YT}`],
    [`found this great thread on system design interviews ${YT}`, `System design interviews | ${YT}`],
    [`you have to watch this video, he explains how options pricing works ${YT}`, `How options pricing works | ${YT}`],
    [`Docker in one evening, must watch 🙌 ${YT}`, `Docker in one evening | ${YT}`],
    [`Check out this playlist: Operating systems from zero ${YT}`, `Operating systems from zero | ${YT}`],
    [`yo ${YT} thank me later`, `Yo | ${YT}`.replace('Yo', 'A video on YouTube')],
    [`Priya Shah: bro read this once ${SQL}`, `How to learn SQL fast | ${SQL} |  | From Priya Shah`],
    [`this video explains dynamic programming in 20 min ${YT}`, `This video explains dynamic programming in 20 min | ${YT} |  |  | 20`],
    [`here's the doc: AI PM roadmap ${DOC}`, `AI PM roadmap | ${DOC}`],
    [`[17/12/26, 10:31:05 PM] Dev: bhai dekh ${YT}`, `A video on YouTube | ${YT}`],
    [`sharing this article about pricing for freelancers ${SQL} worth a read`, `Pricing for freelancers | ${SQL}`],
    [`pls save this ${YT}`, `A video on YouTube | ${YT}`],
    [`Look at this 👀👀\n${SQL}`, `How to learn SQL fast | ${SQL}`],
    [`DSA sheet by Striver, save it for placements ${DOC}`, `DSA sheet by Striver | ${DOC} |  | Save it for placements`],
    [`omg 😂😂 ${YT}`, `A video on YouTube | ${YT}`],
    // What only sounds like it is a title.
    [`Watch this before you learn Rust ${YT}`, `Watch this before you learn Rust | ${YT}`.replace('Watch this', 'This')],
    [`This is how you get into YC ${YT}`, `This is how you get into YC | ${YT}`],
    [`Kubernetes: the hard way ${YT}`, `Kubernetes: the hard way | ${YT}`],
    [`On writing well ${YT}`, `On writing well | ${YT}`],
    [`Look back in anger ${YT}`, `Look back in anger | ${YT}`],
    [`About time: a visual essay ${YT}`, `About time: a visual essay | ${YT}`],
    [`compare it, read it, share it: a guide ${YT}`, `Compare it, read it, share it: a guide | ${YT}`],
  ])('without the chatter: %s', (raw, is) => expect(row(raw)?.replace(/\s+/g, ' ')).toBe(is.replace(/\s+/g, ' ')))
  it.each([['call home at 5', false], ['ratio 3/4', false], ['e.g. this and/or that', false], ['mail me at a@b.example/x', false], ['chai 20.in the morning', false], [`see ${YT}.`, true], ['javascript:alert(1)', false], ['javascript:location="https://evil.example"', false]])('%s has a link: %s', (t, is) => expect(hasLink(t)).toBe(is))
  it('refuses what would run', () => { for (const t of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', 'ftp://a.example/x']) expect(isRefused(t), t).toBe(true); expect(isRefused('note: buy milk')).toBe(false) })
  it('loses no word of a long one', () => {
    const long = `This is a long story about one thing that goes on for a while. ${'More of it and more. '.repeat(20)}`
    const d = readPaste(`${long} ${YT}`)!
    expect(d.name).toBe('This is a long story about one thing that goes on for a while')
    expect(d.note).toContain('More of it and more. More')
    const many = readPaste(['Everything', ...Array.from({ length: 80 }, (_, i) => `${i + 1}. Topic ${i + 1} https://a.example/${i}`)].join('\n'))!
    expect(many.parts).toHaveLength(60)
    expect(many.note).toContain('Topic 80 https://a.example/79')
  })
})

describe('addresses', () => {
  it.each([
    ['https://open.spotify.com/episode/4x', 'Spotify', 'A podcast on Spotify', null], ['https://arxiv.org/abs/2301.00001', 'arXiv', 'A paper on arXiv', null],
    ['https://www.amazon.in/Little-Book-Grids/dp/B01', 'Amazon', 'Something on Amazon', 'Little Book Grids'], ['https://mira.substack.com/p/writing-for-one-reader', 'Substack', 'A letter on Substack', 'Writing for one reader'],
    ['https://www.notion.so/Reading-list-0123456789abcdef0123456789abcdef', 'Notion', 'A page in Notion', 'Reading list'], ['https://www.linkedin.com/posts/mira-k_how-we-hire-interns-activity-7123-ab', 'LinkedIn', 'A post on LinkedIn', 'How we hire interns'],
    ['https://notyoutube.com.evil.example/watch', 'notyoutube.com.evil.example', 'A page on notyoutube.com.evil.example', null], ['https://a.example/%E0%A4', 'a.example', 'A page on a.example', null],
  ])('%s', (link, name, what, says) => { expect(siteOf(link)).toEqual({ name, what }); expect(nameIn(link)).toBe(says) })
  it('knows the same one again', () => {
    expect(sameAddress('https://www.instagram.com/reel/C9/?igsh=1', 'https://instagram.com/reel/C9')).toBe(true)
    expect(sameAddress('https://www.youtube.com/watch?v=a', 'https://www.youtube.com/watch?v=b')).toBe(false)
  })
})

const slip = (more: Partial<Slip> = {}): Slip => ({ id: 's', date: '2026-12-15', time: '21:40', link: DOC, done: null, created: '', changed: '', ...more })
describe('what is said', () => {
  it.each([['2026-12-17', '14:00', 'this afternoon'], ['2026-12-16', '25:10', 'last night'], ['2026-12-13', '18:00', 'Sunday evening'], ['2026-11-03', '18:00', 'Nov 3']])('%s %s: %s', (date, time, says) => expect(whenKept({ date, time }, '2026-12-17')).toBe(says))
  it('is found by name, site, part and note', () => {
    const hay = hayOf(slip({ name: 'How to become an AI PM', note: 'from a reel', parts: [{ text: 'Evals', link: YT, done: null }] }))
    for (const t of ['ai pm', 'google', 'evals', 'reel', 'youtu', 'pm docs']) expect(fits(hay, t), t).toBe(true)
    expect(fits(hay, 'docker')).toBe(false)
    expect(aboutOf(slip({ minutes: 20 }), '2026-12-17')).toBe('Google Docs, 20 min, kept Tuesday night')
  })
})

describe('the drawer', () => {
  it('holds any number in the same room', () => {
    for (const n of [1, 3, 10, 60, 300, 2000]) {
      const up = edges(n, 400)
      expect(up).toHaveLength(n)
      expect(up[n - 1]).toBeLessThanOrEqual(401)
      for (let i = 1; i < n; i++) expect(up[i]).toBeGreaterThan(up[i - 1])
      expect(up[0]).toBeGreaterThan(n > 1000 ? 20 : MOST - 6)
    }
    const up = edges(300, 400)
    expect(up.filter((_, i) => strip(up, i) >= NAMED).length).toBeGreaterThanOrEqual(4)
  })
  it('opens around a lifted one, and nothing changes places', () => {
    const up = edges(300, 400)
    for (const at of [1, 4, 30, 150, 299]) {
      const now = opened(up, at)
      expect(now[at]).toBe(up[at])
      expect(strip(now, at)).toBeGreaterThanOrEqual(23)
      for (let i = 1; i < 300; i++) expect(now[i], `${at} ${i}`).toBeGreaterThan(now[i - 1])
    }
  })
  it('knows which one the hand is on', () => {
    const up = edges(300, 400)
    for (const i of [0, 5, 120, 299]) expect(under(up, up[i] - 0.05)).toBe(i)
    expect([under(up, 500), under([], 10), under(up, -3)]).toEqual([null, null, null])
  })
  it('never pulls out one that was just shown', () => {
    const all = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
    for (let i = 0; i < 40; i++) expect(chance(all, ['b', 'a'], () => i / 40)!.id).toMatch(/[cd]/)
    expect(chance([{ id: 'a' }], ['a'])!.id).toBe('a')
    expect(chance([], [])).toBeNull()
  })
})

describe('the file', () => {
  const file = (slips: unknown) => ({ app: 'personal-app', version: 1, health: { workouts: [], slips } })
  it('opens without the list, and keeps it with everything on it', () => {
    expect(readSaved({ app: 'personal-app', version: 1, health: { workouts: [] } }).health.slips).toEqual([])
    const one = { ...slip({ name: 'A', must: true, parts: [{ text: '', link: YT, done: '2026-12-16' }] }), later: 1 }
    expect(readSaved(file([one])).health.slips).toEqual([one])
    expect(countText(countsOf(readSaved(file([one])).health))).toBe('1 thing kept for later')
    expect(countText(countsOf(emptySaved().health))).toBe('Nothing yet')
  })
  it.each([[{ link: 'javascript:alert(1)' }, 'its link'], [{ link: undefined }, 'nothing on it'], [{ parts: [{ text: ' ', done: null }] }, 'its parts'], [{ parts: [{ text: 'a', link: 'data:x', done: null }] }, 'its parts'], [{ done: 'x' }, 'done with it'], [{ minutes: 0 }, 'how long'], [{ name: '' }, 'its name']])('refuses %o', (more, says) => expect(() => readSaved(file([slip(more as never)]))).toThrow(says))
})
