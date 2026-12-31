import { useEffect, useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { dayText } from '../data/dates'
import type { Topic } from '../data/format'
import { Cross, Plus } from '../desk/kit'
import type { Course } from './sums'
import type { College } from './useCollege'

/** What there is to learn in a subject, to tick off. Type one, or paste a whole list. */
export function Topics({ it, course }: { it: College; course: Course }) {
  const [text, setText] = useState('')
  const [naming, setNaming] = useState<string | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const { topics } = course
  const count = useRef(topics.length)
  // What was just added is in sight.
  useEffect(() => {
    if (topics.length > count.current && list.current) list.current.scrollTop = list.current.scrollHeight
    count.current = topics.length
  }, [topics.length])
  const add = (words: string) => {
    const lines = words.split(/\n|;/).map((x) => x.replace(/^\s*(?:[-*•–]|\d{1,2}[.)])\s+/, '').trim()).filter(Boolean)
    if (lines.length) it.addTopics(course, lines)
    setText('')
  }
  const done = topics.filter((t) => t.done).length
  return (
    <div className="topics">
      <div className="topics-top">
        <h3>Topics{topics.length > 0 && <span>{done} of {topics.length} done</span>}</h3>
        <input
          data-topic value={text} maxLength={200} spellCheck={false} autoComplete="off" aria-label={`Add a topic to ${course.name}`} placeholder={topics.length ? 'Add a topic' : 'Add a topic, or paste a list'}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text')
            if (!pasted.includes('\n')) return
            e.preventDefault()
            add(`${text}${pasted}`)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && text) {
              e.stopPropagation()
              return setText('')
            }
            if (e.key !== 'Enter') return
            e.preventDefault()
            e.stopPropagation()
            add(text)
          }}
        />
        {text.trim() && <button type="button" className="topic-go" {...still} onClick={() => add(text)}>Add</button>}
      </div>
      <ul ref={list} data-scroll>
        {topics.map((t) => <Line key={t.id} it={it} topic={t} naming={naming === t.id} setNaming={(on) => setNaming(on ? t.id : null)} />)}
      </ul>
    </div>
  )
}

const Box = ({ done }: { done: boolean }) => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="1.500" y="1.500" width="15" height="15" rx="4.500" />{done && <path d="M5 9.300L8 12.200L13.200 6" />}</svg>

/** Under the beam in front: what is left to learn, as many as there is room for, each to tick right there. All of them are one click away. */
export function ToLearn({ it, course, width, top }: { it: College; course: Course; /** On a small window three of them stand under each other. */ width?: number; top?: number }) {
  const { topics } = course
  // What you ticked today stays where it was, so that nothing moves under your hand.
  const left = topics.filter((t) => !t.done || t.done === it.today)
  const [shown, all] = [width ? fitting(left, width - 330) : left.slice(0, 3), () => it.setPicked({ is: 'topics', key: course.key })]
  return (
    <div className="to-learn" style={{ top }} role="group" aria-label={`What there is to learn in ${course.name}`}>
      {topics.length > 0 && <b>To learn</b>}
      {topics.length > 0 && !left.length && <span>All of it is done</span>}
      {shown.map((t) => <button key={t.id} type="button" className="topic-line" role="checkbox" aria-checked={!!t.done} data-done={!!t.done || undefined} title={t.text} {...still} onClick={() => it.tick(t)}><Box done={!!t.done} /><span>{t.text}</span></button>)}
      <button type="button" className="topic-line-all quiet" onClick={all}>{topics.length ? 'All topics' : <><Plus /> What there is to learn</>}</button>
    </div>
  )
}
/** The first ones that fit side by side, at least one. A long one is cut. */
export function fitting<T extends { text: string }>(list: T[], width: number): T[] {
  let room = width
  return list.filter((t, i) => (room -= Math.min(300, t.text.length * 8.1 + 27) + 20) >= 0 || !i)
}

function Line({ it, topic: t, naming, setNaming }: { it: College; topic: Topic; naming: boolean; setNaming: (on: boolean) => void }) {
  const left = useRef(false)
  return (
    <li data-done={!!t.done || undefined}>
      <button type="button" className="topic-tick" role="checkbox" aria-checked={!!t.done} aria-label={t.text} title={t.done ? `Done ${dayText(t.done, it.today)}` : undefined} {...still} onClick={() => it.tick(t)}><Box done={!!t.done} /></button>
      {naming ? (
        <input
          autoFocus defaultValue={t.text} maxLength={200} aria-label="Its name" spellCheck={false} onBlur={(e) => { if (!left.current) it.nameTopic(t, e.target.value); left.current = false; setNaming(false) }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== 'Escape') return
            e.preventDefault()
            e.stopPropagation()
            left.current = e.key === 'Escape'
            e.currentTarget.blur()
          }}
        />
      ) : <button type="button" className="topic-name" title={t.text.length > 34 ? t.text : undefined} onClick={() => setNaming(true)}>{t.text}</button>}
      <button type="button" className="topic-drop" aria-label={`Delete ${t.text}`} {...still} onClick={() => it.dropTopic(t)}><Cross /></button>
    </li>
  )
}
