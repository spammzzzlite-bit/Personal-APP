import { useSyncExternalStore } from 'react'

/*
 * The one rule for keys that do something by themselves, on every page. A letter or a digit acts at once, and only on what has the
 * focus or was gone to with the arrows. Whatever is typed right behind it says that it was the beginning of a word: what it did is
 * taken back, all of it, and the word has all its letters. Only times and words, with a test (tests/letters.test.ts).
 */

/** This long after a key what follows still belongs to it. The same everywhere. */
export const WORD = 1200
/** What is typed goes behind the words that are there, and never into the last of them. `whole` is when these are clear by themselves. */
export const behind = (text: string, key: string, whole = false) => (!text.trim() ? key : /\s$/.test(text) ? text + key : `${text}${whole && !/[,;:]$/.test(text) ? ',' : ''} ${key}`)
let spelling = -WORD
/** The same where the field gets the focus only after a moment: a letter right behind another one is of the same word. */
export function joined(text: string, key: string): string {
  const now = performance.now()
  const same = now - spelling < WORD
  spelling = now
  return same ? text + key : behind(text, key)
}
/** Goes into a field that may hold words already. The key that led there is still to come, so that only what stands between is put in. */
export function intoField(el: HTMLInputElement | HTMLTextAreaElement | null, whole = false) {
  if (!el) return
  el.focus({ preventScroll: true })
  const to = behind(el.value, '', whole)
  if (to !== el.value) {
    // React hears it only when the value is set behind its back.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, to)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  el.setSelectionRange(to.length, to.length)
}
/** A second Enter or Space this soon is the same press. */
export const TWICE = 700
/** So long a page has been there before a bare Enter answers something on it. */
export const FRESH = 1000

/** A character, and no key like Enter or an arrow. */
export const isChar = (e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>) => [...e.key].length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey

/** The keys of one page that act, and may have been the beginning of a word. */
export class Letters {
  private keys = ''
  private at = -Infinity
  private back: (() => void)[] = []
  /** What was typed so far, when this character goes on with it, and everything it did is taken back. null: nothing was pressed just before. */
  word(key: string, now: number): string | null {
    const { keys, back } = this
    const late = now - this.at > WORD
    this.end()
    if (!keys || late) return null
    for (const f of back.reverse()) f()
    return keys + key
  }
  /** Something was pressed just now, and what comes next may go on with it. */
  live(now: number) { return !!this.keys && now - this.at <= WORD }
  /** The same key again goes on doing it: two people put off, one after the other. "llama" is still a word, with its third letter. */
  again(key: string, now: number) {
    return !!this.keys && now - this.at <= WORD && [...this.keys].every((k) => k.toLowerCase() === key.toLowerCase())
  }
  /** Whether a key that acts may act now. Behind another one it is a word. `more` are keys that go on from each other, like the digits of a number. */
  free(key: string, now: number, more?: RegExp) {
    return !this.keys || now - this.at > WORD || this.again(key, now) || (!!more && more.test(key) && more.test(this.keys))
  }
  /** What a character is here: a key that acts now, if it `can`, or text for the line, with what stood before it. */
  press(key: string, now: number, can: boolean, more?: RegExp): { acts: true } | { acts: false; text: string; word: boolean } {
    if (can && this.free(key, now, more)) return { acts: true }
    const word = this.word(key, now)
    return { acts: false, text: word ?? key, word: word !== null }
  }
  /** It did something, and `back` takes that away again. */
  did(key: string, now: number, back: () => void) {
    if (now - this.at > WORD) this.end()
    this.keys += key
    this.at = now
    this.back.push(back)
  }
  /** Something else was done in between. */
  end() {
    this.keys = ''
    this.at = -Infinity
    this.back = []
  }
}

/** Enter and Space answer one thing. A second one right behind it, or one that opened the page, is never meant for the next. */
export class Once {
  private at = -Infinity
  private since = -Infinity
  /** Whether this Enter or Space is to be left alone. */
  leaves(now: number, held = false) {
    const no = held || now - this.at < TWICE || now - this.since < FRESH
    if (!no) this.at = now
    return no
  }
  /** Anything else was pressed: the next Enter is about that. */
  other() { this.at = this.since = -Infinity }
  /** Another page is there. */
  arrived(now: number) { this.since = now }
}

/* What a key did, for as long as something is typed behind it: said beside the line until it is taken back or the line is done. */
interface Did { words: string; undo: () => void; at: number; typing: boolean }
let did: Did | null = null
const listeners = new Set<() => void>()
const set = (to: Did | null) => { if (to === did) return; did = to; listeners.forEach((f) => f()) }
const LONG = 9000
/** A key did this. Said for as long as you type on. */
export const keyDid = (words: string | null, undo: () => void) => set(words ? { words, undo, at: performance.now(), typing: false } : null)
/** Something is typed, and what a key did before it stays said. */
export const typedOn = (now: number) => { if (did && !did.typing) set(now - did.at < LONG ? { ...did, typing: true } : null) }
/** The line is done, or it was taken back. */
export const lineDone = () => set(null)
/** What a key did before what is being typed, or null. */
export const useKeyDid = () => { const d = useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => did, () => did); return d?.typing ? d : null }

const once = new Once()
/** Another page is there: the Enter that opened it answers nothing on it. */
export const arrived = () => { once.arrived(performance.now()); lineDone() }
/** Hears every key before anything else does, for the app and whatever is open over it. */
export function hearKeys() {
  const key = (e: KeyboardEvent) => {
    if (e.isComposing || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return
    const el = e.target as HTMLElement
    const field = !!el.closest?.('input:not([type="checkbox"], [type="radio"], [type="range"]), textarea')
    if ((e.key === 'Enter' && !el.closest?.('textarea')) || (e.key === ' ' && !field)) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (once.leaves(performance.now(), e.repeat)) { e.preventDefault(); e.stopImmediatePropagation() }
      // Once it has done what it does.
      else if (e.key === 'Enter') setTimeout(lineDone)
      return
    }
    once.other()
    if (e.key === 'Escape') setTimeout(lineDone)
    else if (field && isChar(e)) typedOn(performance.now())
  }
  const pointer = () => once.other()
  window.addEventListener('keydown', key, true)
  window.addEventListener('pointerdown', pointer, true)
  return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', pointer, true) }
}
