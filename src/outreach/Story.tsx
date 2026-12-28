import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Fact as Word, still } from '../calendar/Answers'
import { addDays } from '../data/dates'
import type { Lead } from '../data/format'
import { Cross } from '../desk/kit'
import { dayName, dayWords, inOrder, isOpen, saidWay, shortDay, siteOf, todoOf, type Told, type Way } from './leads'
import { kindOf, stageOf } from './stages'
import type { Fact, Outreach } from './useOutreach'

const ways: { way: Way; name: string }[] = [{ way: 'note', name: 'Note' }, { way: 'sent', name: 'I wrote' }, { way: 'reply', name: 'They answered' }, { way: 'met', name: 'We talked' }]

/** One of them, open: what is known on the left, what was said on the right, the newest first. Its thread runs above it. `room` is how high it can be. In a narrow window the small box stands in it, as `box`. */
export function Story({ it, lead, room, onDay, box }: { it: Outreach; lead: Lead; room: number; onDay: (date: string) => void; box?: ReactNode }) {
  const { today, near } = it
  const told = useMemo(() => inOrder(lead.touches).reverse(), [lead.touches])
  const lit = near?.id === lead.id ? near.i : null
  const list = useRef<HTMLUListElement>(null)
  // The knot you point at brings its words into sight.
  useEffect(() => {
    if (lit === null) return
    const [box, el] = [list.current, list.current?.querySelector<HTMLElement>(`[data-told="${lit}"]`)]
    if (!box || !el || el.matches(':hover')) return
    if (el.offsetTop < box.scrollTop || el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop - 8
  }, [lit])
  return (
    <div className="story">
      <Known it={it} lead={lead} onDay={onDay} />
      {it.box?.what !== 'day' && box}
      <div className="story-said">
        <Say key={lead.id} it={it} lead={lead} />
        {told.length ? (
          <ul ref={list} className="story-list" data-scroll style={{ maxHeight: room - 52 }}>
            {told.map((t, n) => <Fragment key={t.i}><Item it={it} lead={lead} t={t} again={told[n - 1]?.date === t.date} lit={lit === t.i} />{box && it.box?.what === 'day' && it.box.i === t.i && <li className="s-told-box">{box}</li>}</Fragment>)}
          </ul>
        ) : <p className="story-none">Nothing said yet. The first letter begins the thread.</p>}
      </div>
      <span className="sr" aria-live="polite">{told[0] ? `Last: ${saidWay[told[0].way]} ${dayWords(told[0].date, today)}` : ''}</span>
    </div>
  )
}

/** What is known, one word each. A click shows the other answers in the small box beside it. */
function Known({ it, lead, onDay }: { it: Outreach; lead: Lead; onDay: (date: string) => void }) {
  const { box, setBox, today, store } = it
  const open = box?.id === lead.id ? (box.what === 'fact' ? box.fact : box.what === 'next' ? 'next' : null) : null
  const f = { open, setOpen: (id: string | null) => setBox(!id ? null : id === 'next' ? { what: 'next', id: lead.id } : { what: 'fact', id: lead.id, fact: id as Fact }) }
  const shut = !isOpen(lead)
  const todo = lead.next && todoOf(store.todos, lead)
  const there = !!todo && todo.date === lead.next!.date
  const rows: [string, string, string | undefined][] = [
    ['stage', shut ? 'Closed' : 'It is', stageOf(lead.stage).name], ['kind', 'For', kindOf(lead.kind).name], ['role', 'About', lead.role], ['person', 'With', lead.person], ['pay', 'Pays', lead.pay], ['link', 'Link', lead.link && siteOf(lead.link)],
  ]
  return (
    <div className="story-known">
      <dl>
        {!shut && (
          <div>
            <dt>Next</dt>
            <dd><Word {...f} id="next" label={lead.next ? `Next: ${lead.next.what}, ${dayName(lead.next.date, today)}` : 'Plan the next step'}><span data-none={!lead.next || undefined}>{lead.next ? lead.next.date < today ? lead.next.what : `${lead.next.what}, ${lead.next.date <= addDays(today, 1) ? dayWords(lead.next.date, today) : shortDay(lead.next.date)}` : 'Nothing planned'}</span></Word></dd>
          </div>
        )}
        {rows.map(([id, name, value]) => (
          <div key={id}>
            <dt>{name}</dt>
            <dd>
              <Word {...f} id={id} label={value ? `${name}: ${value}` : `Add: ${name.toLowerCase()}`}><span data-none={!value || undefined}>{value ?? 'Add'}</span></Word>
              {id === 'link' && lead.link && <a className="story-go" href={lead.link} target="_blank" rel="noreferrer" aria-label={`Open ${siteOf(lead.link)} in a new tab`}><svg className="sign" width="13" height="13" viewBox="0 0 13 13" aria-hidden="true"><path d="M5 2.500H2.500V10.500H10.500V8M7.500 2H11V5.500M10.500 2.500L6 7" /></svg></a>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="story-acts">
        {lead.next && !shut && (there
          ? <button type="button" className="quiet" onClick={() => onDay(todo!.date)}>See it in the Calendar</button>
          : <button type="button" className="quiet" onClick={() => it.toCalendar(lead.id)}>{todo ? 'Move it in the Calendar' : 'Put it in the Calendar'}</button>)}
        <button type="button" className="quiet" onClick={() => it.remove(lead.id)}>Delete</button>
      </div>
    </div>
  )
}

/** One line for what was said, and whose words they were. Pasted text is theirs unless you say otherwise. */
function Say({ it, lead }: { it: Outreach; lead: Lead }) {
  const [text, hold] = useState(() => it.half.get(lead.id) ?? '')
  const setText = (text: string) => {
    hold(text)
    if (text) it.half.set(lead.id, text)
    else it.half.delete(lead.id)
  }
  const [way, setWay] = useState<Way>('note')
  const el = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => fit(el.current), [text])
  const day = it.pinned ?? it.today
  const done = (as: Way) => {
    if (as === 'note' && !text.trim()) return el.current?.focus()
    it.log(lead.id, as, { text, at: 'box' })
    setText('')
    setWay('note')
  }
  return (
    <div className="story-say" data-arrows>
      <textarea
        ref={el} data-say rows={1} value={text} maxLength={2000} spellCheck={false} aria-label={`What was said with ${lead.name}`} placeholder="What was said, or a note for yourself"
        onChange={(e) => { setText(e.target.value); if (!e.target.value) setWay('note') }}
        onPaste={(e) => { const pasted = e.clipboardData.getData('text'); if (!text && (pasted.length > 60 || pasted.includes('\n'))) setWay('reply') }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            e.stopPropagation()
            if (text.trim() && !e.repeat) done(way)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            if (text) {
              setText('')
              setWay('note')
            } else e.currentTarget.blur()
          }
        }}
      />
      <div className="story-ways">
        {day !== it.today && <span className="story-when">{dayName(day, it.today)}</span>}
        {ways.map((w) => <button key={w.way} type="button" className={way === w.way && text.trim() ? 'solid' : 'act'} disabled={w.way === 'note' && !text.trim()} {...still} onClick={() => done(w.way)}>{w.name}</button>)}
      </div>
    </div>
  )
}
const fit = (el: HTMLTextAreaElement | null) => {
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(112, Math.max(42, el.scrollHeight))}px`
}

/** One thing that was said. Click its words to write over them, and its day to give it another. */
function Item({ it, lead, t, again, lit }: { it: Outreach; lead: Lead; t: Told; again: boolean; lit: boolean }) {
  const [text, setText] = useState<string | null>(null)
  const el = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => fit(el.current), [text])
  const left = useRef(false)
  const settle = () => {
    if (!left.current && text !== null) it.amend(lead.id, t.i, { text })
    left.current = false
    setText(null)
  }
  const dayOpen = it.box?.what === 'day' && it.box.i === t.i
  return (
    <li data-told={t.i} data-way={t.way} data-lit={lit || undefined} data-again={again || undefined} onPointerEnter={() => it.setNear(lead.id, t.i)} onPointerLeave={() => it.setNear(lead.id)}>
      <button type="button" className="told-day" data-fact aria-expanded={dayOpen} aria-label={`${dayName(t.date, it.today)}. Another day`} {...still} onClick={() => it.setBox(dayOpen ? null : { what: 'day', id: lead.id, i: t.i })}>{dayName(t.date, it.today)}</button>
      <i className="told-mark" />
      <div className="told">
        <b>{saidWay[t.way]}</b>
        {text !== null ? (
          <span data-arrows>
            <textarea
              ref={el} autoFocus rows={1} value={text} maxLength={2000} spellCheck={false} aria-label="What was said" onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
              onChange={(e) => setText(e.target.value)} onBlur={settle}
              onKeyDown={(e) => {
                if ((e.key !== 'Enter' || e.shiftKey) && e.key !== 'Escape') return
                e.preventDefault()
                e.stopPropagation()
                left.current = e.key === 'Escape'
                const row = e.currentTarget.closest('li')
                e.currentTarget.blur()
                setTimeout(() => row?.querySelector<HTMLElement>('.told-text')?.focus({ preventScroll: true }))
              }}
            />
          </span>
        ) : <button type="button" className="told-text" data-none={!t.text || undefined} aria-label={t.text ? `Change: ${t.text}` : 'Write down what was said'} onClick={() => setText(t.text ?? '')}>{t.text ?? 'Write down what was said'}</button>}
      </div>
      <button type="button" className="told-off" aria-label="Take this away" title="Take this away" {...still} onClick={() => it.strike(lead.id, t.i)}><Cross /></button>
    </li>
  )
}
