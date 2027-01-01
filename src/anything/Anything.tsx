import { words as notYet } from '../data/where'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { lists } from '../data/format'
import { Cross } from '../desk/kit'
import { isSmall } from '../small/narrow'
import { marksIn } from './match'
import { Pane } from './Pane'
import { cantAnswer } from './answers'
import { missingIn } from './readers'
import { atRest, knownFrom, rowsFor, type Known, type Outcome, type Row } from './rows'
import { shortcutsFor } from './shortcuts'
import { thingsOf } from './things'
import { goTo } from './ways'
import type { World } from './world'

/** Kept while the line is closed, so that it opens at once. Worked out again only when something is saved. */
let last: { of: unknown[]; known: Known } | null = null
function knownOf(world: World): Known {
  const { store } = world.gym
  const of = [world.today, world.daily.unit, world.money.sign, world.college.views, world.money.views, world.outreach.views, world.patterns.views, ...lists.filter((l) => l !== 'settings').map((l) => store[l])]
  if (!last || of.some((x, i) => x !== last!.of[i])) last = { of, known: knownFrom(thingsOf(store, world.today), world) }
  return last.known
}

/** The typed letters in a text, marked. */
function Marked({ text, typed }: { text: string; typed: string }) {
  const marks = typed ? marksIn(text, typed) : []
  if (!marks.length) return text
  return <>{marks.map(([a, b], i) => <span key={a}>{text.slice(i ? marks[i - 1][1] : 0, a)}<mark>{text.slice(a, b)}</mark></span>)}{text.slice(marks.at(-1)![1])}</>
}
const Keycaps = ({ keys }: { keys: string[] }) => <>{keys.map((k) => <kbd key={k} className="keycap">{k}</kbd>)}</>

/** How long it still says what was saved before it closes by itself. */
const STAYS = 5000

/** One line for everything: go anywhere, find anything, log anything. It says what it understood, and saves nothing before Enter. */
export function Anything({ world, onClose }: { world: World; onClose: () => void }) {
  const [text, setText] = useState('')
  /** The row you went to. null is the first one, or none as long as nothing is typed, or something is still missing: Enter does nothing you didn't mean. */
  const [went, setAt] = useState<number | null>(null)
  const [wide, setWide] = useState<ReadonlySet<string>>(new Set())
  const [keys, setKeys] = useState(false)
  /** What the line says about what was just saved or taken back. */
  const [said, setSaid] = useState<{ words: string; undo: boolean; key: number } | null>(null)
  /** Something was saved and nothing is typed: only the line and that sentence are left. */
  const [slim, setSlim] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const small = isSmall(window.innerWidth, window.innerHeight)
  const { store } = world.gym
  const { problem } = store

  const known = knownOf(world)
  const typed = text.trim()
  const sections = useMemo(() => (keys ? [] : typed ? rowsFor(text, known, world, wide) : atRest(known, world)), [text, typed, known, wide, keys, store, world.hour, world.today])
  const rows = useMemo(() => sections.flatMap((s) => s.rows), [sections])
  // What is there under these very words is rather looked for than half written.
  const there = !!sections[0] && sections[0].id !== 'write' && sections[0].sure >= 0.75
  const missing = useMemo(() => (typed && !keys && !problem && !there ? cantAnswer(text, world) ?? missingIn(text, world) : null), [text, typed, keys, problem, store, there])
  const at = Math.min(went ?? (typed && !missing ? 0 : -1), rows.length - 1)
  const row = rows[at] ?? null

  const close = useRef(onClose)
  close.current = onClose
  // The keyboard goes back to where it was, unless you went somewhere else.
  useLayoutEffect(() => {
    const was = document.activeElement as HTMLElement | null
    field.current?.focus({ preventScroll: true })
    return () => { if (was?.isConnected && was !== document.body) was.focus({ preventScroll: true }) }
  }, [])
  useEffect(() => {
    if (!slim) return
    // Not under your hand.
    let timer = window.setTimeout(function gone() {
      if (root.current?.querySelector('.any-box:hover')) timer = window.setTimeout(gone, 1200)
      else close.current()
    }, STAYS)
    // What is under it can be used at once, and that is the end of it.
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close.current() }
    window.addEventListener('pointerdown', down, true)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointerdown', down, true)
    }
  }, [slim, said?.key])
  useLayoutEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [at, rows])

  const write = useCallback((to: string) => {
    // A question mark alone is a question about the keys.
    if (to === '?') {
      setKeys(true)
      setSlim(false)
      setSaid(null)
      return setText('')
    }
    setText(to)
    setAt(null)
    setWide(new Set())
    setSlim(false)
    if (to) setSaid(null)
  }, [])
  const come = useCallback((o: Outcome, stay: boolean) => {
    if (o.write) return write(o.write)
    if (o.widen) return setWide((w) => new Set([...w, o.widen!]))
    if (o.keys) {
      write('')
      return setKeys(true)
    }
    if (!o.said) return close.current()
    write('')
    setSaid({ words: o.said, undo: !!o.by, key: Date.now() })
    setSlim(!stay)
  }, [write])
  const run = useCallback((r: Row, stay: boolean) => {
    const got = r.run()
    if (got instanceof Promise) void got.then((o) => come(o, stay))
    else come(got, stay)
  }, [come])
  const undo = useCallback((again = false) => {
    if (problem) return
    const words = again ? world.history.redo() : world.history.undo()
    // Its button may be gone now.
    field.current?.focus({ preventScroll: true })
    setSaid({ words, undo: !!world.history.next(), key: Date.now() })
  }, [world, problem])

  const onKey = (e: React.KeyboardEvent) => {
    // The key that opened it also closes it, and App knows that one.
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') return
    // Nothing typed here is for the page behind it.
    e.stopPropagation()
    if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase()) && !text) {
      e.preventDefault()
      return undo(e.shiftKey || e.key.toLowerCase() === 'y')
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      return text ? write('') : keys ? setKeys(false) : close.current()
    }
    if (e.key === 'Tab') {
      const all = [...root.current!.querySelectorAll<HTMLElement>('input, button:not([tabindex="-1"])')]
      const next = all[(all.indexOf(document.activeElement as HTMLElement) + (e.shiftKey ? -1 : 1) + all.length) % all.length]
      e.preventDefault()
      return next?.focus()
    }
    if (e.target !== field.current) {
      // A letter typed on a button is for the line.
      if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) field.current?.focus()
      return
    }
    if (e.nativeEvent.isComposing) return
    const by = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key]
    if (by && !keys) {
      e.preventDefault()
      setSlim(false)
      if (!rows.length) return
      // One step goes round, a leap stops at the ends.
      return setAt(Math.abs(by) > 1 ? Math.max(0, Math.min(rows.length - 1, at + by)) : at < 0 ? (by > 0 ? 0 : rows.length - 1) : (at + by + rows.length) % rows.length)
    }
    if (by) {
      e.preventDefault()
      return list.current?.scrollBy({ top: by * 60 })
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (e.repeat) return
      if (slim) return close.current()
      if (row) run(row, e.shiftKey)
    }
  }

  const trouble = store.waiting ? `Not saved yet. ${notYet.off}` : store.refused
  const groups = keys ? shortcutsFor(text) : []
  let n = 0
  return (
    <div
      ref={root} className="anything on-desk" data-small={small || undefined} data-slim={slim || undefined} onKeyDown={onKey} onWheel={(e) => e.stopPropagation()}
      // A click beside it only closes it.
      onPointerDown={(e) => { if (e.target === e.currentTarget) { e.stopPropagation(); close.current() } }}
    >
      <div
        className="any-box" role="dialog" aria-modal="true" aria-label="Find or log anything"
        // The keyboard stays in the line, whatever is clicked.
        onMouseDown={(e) => { if (e.target !== field.current) e.preventDefault() }}
      >
        <div className="any-line">
          <svg width="20" height="20" viewBox="0 0 17 17" aria-hidden="true"><circle cx="7.500" cy="7.500" r="5" /><path d="M11.300 11.300L15 15" /></svg>
          <input
            ref={field} value={text} maxLength={300} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
            role="combobox" aria-expanded={!slim && !keys} aria-controls="any-list" aria-autocomplete="list" aria-activedescendant={row && !slim ? `any-${at}` : undefined}
            aria-label={keys ? 'Find a key' : 'Find or log anything'} placeholder={keys ? 'Which key?' : problem ? 'Go to a page, or restore a backup' : said ? 'And something else?' : 'Go to, find, or write down anything'}
            onChange={(e) => write(e.target.value)}
          />
          {text || small ? <button type="button" className="any-clear" aria-label={text ? 'Empty the line' : 'Close'} tabIndex={small ? 0 : -1} onClick={() => (text ? write('') : close.current())}><Cross /></button> : <kbd className="keycap">Esc</kbd>}
        </div>
        {said && !text && (
          <p className="any-said" role="status" key={said.key}><span>{trouble ?? said.words}</span>{said.undo && !store.waiting && <button type="button" className="quiet" onClick={() => undo()}>Undo</button>}</p>
        )}
        {missing && <p className="any-missing" role="status">{missing}</p>}
        {!slim && (keys ? (
          <div ref={list} className="any-keys" data-scroll>
            <div>
              {groups.map((g) => (
                <section key={g.name}>
                  <h3>{g.name}</h3>
                  {g.keys.map(([k, does]) => <p key={k.join() + does}><span><Keycaps keys={k} /></span>{does}</p>)}
                </section>
              ))}
            </div>
            {!groups.length && <p className="any-none-found">No key for that.</p>}
          </div>
        ) : (
          <div className="any-body-row">
            <div ref={list} className="any-list" id="any-list" role="listbox" aria-label="What fits" data-scroll>
              {sections.map((s) => (
                <div key={s.id} role="group" aria-labelledby={`any-in-${s.id}`}>
                  <h3 id={`any-in-${s.id}`}>{s.name}</h3>
                  {s.rows.map((r) => {
                    const i = n++
                    return (
                      <div
                        key={r.key} id={`any-${i}`} role="option" aria-selected={r === row} className="any-row" data-more={r.key.startsWith('more/') || undefined} data-read={r.key.startsWith('read/') || undefined} data-answer={r.key === 'answer' || undefined}
                        style={(r.area ? { '--bar': `var(--${r.area}-line)`, '--ink': `var(--${r.area}-accent)` } : {}) as CSSProperties}
                        // Only when the hand moves, not when the list moves under it.
                        onPointerMove={(e) => { if (i !== at && (e.movementX || e.movementY)) setAt(i) }} onClick={(e) => run(r, e.shiftKey)}
                      >
                        <i />
                        <span className="any-words"><b><Marked text={r.title} typed={r.marks ? typed : ''} /></b>{r.detail && <span><Marked text={r.detail} typed={r.marks ? typed : ''} /></span>}
                          {small && r.key === 'answer' && r.look.is === 'words' && r.look.lines?.map(([a, b], j) => <span key={j} className="any-line-of"><span>{a}</span><b>{b}</b></span>)}</span>
                        {(r.aside || r.times) && <span className="any-aside">{r.times && <em aria-label={`${r.times} times`}>{r.times} ×</em>}{r.aside}</span>}
                      </div>
                    )
                  })}
                </div>
              ))}
              {problem && <p className="any-none-found">Your data can’t be read, so nothing can be found or written down here. Nothing has been changed or overwritten.</p>}
            </div>
            {!small && !problem && <Pane row={row} world={world} onGo={(t) => { goTo(t, world); close.current() }} />}
          </div>
        ))}
        {!slim && !small && (
          <footer className="any-foot">
            {keys ? <span><Keycaps keys={['Esc']} />Back</span> : (
              <>
                {row && <span><Keycaps keys={['Enter']} />{row.verb}</span>}
                {row && ['Log', 'Add', 'Hang it up'].includes(row.verb) && <span><Keycaps keys={['Shift', 'Enter']} />and write the next</span>}
                <span><Keycaps keys={['↑', '↓']} />Choose</span>
                <button type="button" onClick={() => { write(''); setKeys(true) }}><Keycaps keys={['?']} />All keys</button>
              </>
            )}
          </footer>
        )}
        <p className="any-count" role="status">{typed && !keys ? `${rows.length} ${rows.length === 1 ? 'row' : 'rows'}${rows[0] ? `. First: ${rows[0].title}, ${rows[0].detail}` : ''}` : ''}</p>
      </div>
    </div>
  )
}
