/** Keys that act by themselves and the words that begin with them, on every page and at every speed: what is saved is what the finished line says. */
import { describe, expect, it } from 'vitest'
import { FRESH, isChar, Letters, Once, TWICE, WORD } from '../src/words/letters'

/** The keys that do something by themselves. A new one belongs here. */
const PAGES: Record<string, { keys: string; more?: RegExp }> = {
  outreach: { keys: '123ln' }, calendar: { keys: 'tdh' }, later: { keys: 'pm' }, food: { keys: '123456', more: /^\d+$/ }, patterns: { keys: 's' }, home: { keys: '0123456789m' }, kept: { keys: 'm' },
  gym: { keys: '' }, daily: { keys: '' }, money: { keys: '' }, college: { keys: '' }, wall: { keys: '' },
}
const WORDS = [
  '1st mail to Morph', '1 chai', '11 am dentist', '12 almonds', '123 go', '2 emails to kite', '2 rotis', '2nd interview at nova', '22 jan flight', '250 ml milk', '3 idiots movie', '3/4 dentist', '3.5 km run', '4 eggs', '40 pushups', '5 rotis and dal', '50 on auto', '6 idlis', '6pm gym', '7up',
  '72.4 kg', '8200 steps', '8am lab', '90 on auto', '0 sugar cola', '05 jan exam', 'llama labs', 'lantern replied', 'laundry', 'lab 2 to 5', 'lunch with raj', 'll cool j', 'l', 'nova replied', 'nnenna called', 'no reply from kite', 'notes', 'n-gram paper', 'new Lantern', 'nine lives',
  'tell raj', 'tt practice', 't shirt wash', 't-shirt wash', 'the end', 'tdd talk', 'thd lecture', 'dentist 4pm', 'do laundry', 'dhobi', 'dds project', 'd3 tablets', 'dinner', 'hostel fees', 'h2 lab', 'hhh', 'haircut', 'hthd', 'hdmi cable', 'pay rent',
  'paneer recipe', 'pm notes', 'pp slides', 'pmp course', 'print it', 'mail raj', 'mmm good', 'mp3 files', 'm3 exam', 'mom', 'slept over 7h', 'ss drawing', 's days', 'spent 90 on auto', 'sssd', 'apples', 'bench 70x8', 'x-ray', 'é a word', 'zoo', 'call mom, dad',
]
interface Page { keys: string; more?: RegExp }
/** Types a line and gives what stands in it, and what a key has done and wasn't taken back. */
function typed(words: string, ms: number, { keys, more }: Page, focus: boolean) {
  const letters = new Letters()
  const did: string[] = []
  let line = ''
  let now = 5000
  for (const key of words) {
    if (line) line += key
    else {
      const p = letters.press(key, now, focus && keys.includes(key.toLowerCase()), more)
      if (p.acts) { did.push(key); letters.did(key, now, () => { did.pop() }) } else line = p.text
    }
    now += ms
  }
  return { line, did }
}
/** All its letters are the same key: it was pressed again and again, and is no word. */
const only = (w: string, { keys, more }: Page) => [...w].every((k) => k === w[0] && keys.includes(k)) || (!!more && [...w].every((k) => keys.includes(k)))

describe('a word that begins with a key', () => {
  it('there is one for every key', () => { for (const { keys } of Object.values(PAGES)) for (const k of keys) expect(WORDS.filter((w) => w.toLowerCase().startsWith(k) && w.length > 1).length, k).toBeGreaterThan(0); expect(WORDS.length).toBeGreaterThanOrEqual(80) })
  for (const [name, page] of Object.entries(PAGES)) for (const ms of [0, 80, 400, 700, 1000]) {
    it(`${name}, ${ms} ms a letter`, () => {
      for (const w of WORDS) {
        // Without the focus no key does anything, also with the pointer resting there.
        expect(typed(w, ms, page, false), w).toEqual({ line: w, did: [] })
        if (!only(w, page)) expect(typed(w, ms, page, true), w).toEqual({ line: w, did: [] })
      }
    })
  }
  it('slower than that it was the key', () => expect(typed('dentist', WORD + 1, PAGES.calendar, true)).toEqual({ line: 'entist', did: ['d'] }))
  it('the same key goes on', () => expect(typed('lll', 300, PAGES.outreach, true)).toEqual({ line: '', did: ['l', 'l', 'l'] }))
  it('all of it is taken back, the last first', () => {
    const letters = new Letters()
    const back: number[] = []
    for (const i of [1, 2, 3]) letters.did('l', i * 100, () => back.push(i))
    expect(letters.press('a', 400, false)).toEqual({ acts: false, text: 'llla', word: true })
    expect(back).toEqual([3, 2, 1])
    expect(letters.press('b', 450, false)).toEqual({ acts: false, text: 'b', word: false })
  })
  it('a character is one, also an accented one', () => expect(['a', 'é', '1', ' ', 'Enter', 'F1'].map((key) => isChar({ key, ctrlKey: false, metaKey: false, altKey: false }))).toEqual([true, true, true, true, false, false]))
})

describe('one Enter answers one thing', () => {
  it('a second one right behind it is left alone', () => { const o = new Once(); expect([1000, 1300, 1000 + TWICE - 1, 1000 + TWICE, 9000].map((t) => o.leaves(t))).toEqual([false, true, true, false, false]) })
  it('held down it is one', () => { const o = new Once(); expect([o.leaves(5000), o.leaves(9000, true)]).toEqual([false, true]) })
  it('unless something else came between', () => { const o = new Once(); o.leaves(1000); o.other(); expect(o.leaves(1100)).toBe(false) })
  it('not in the first second of a page', () => { const o = new Once(); o.arrived(1000); expect([o.leaves(1000 + FRESH - 1), o.leaves(1000 + FRESH)]).toEqual([true, false]); o.arrived(9000); o.other(); expect(o.leaves(9100)).toBe(false) })
})
