import { useEffect, useRef, useState, type ReactNode } from 'react'
import { blocksOf, widthsOf, type Block } from './blocks'
import { pulledTo } from './beam'
import { gradeWords, HandWords } from './outcome'
import { ifText, num, own } from './read'
import { isRest, type Course, type Ifs } from './sums'
import type { College } from './useCollege'
import { useNudge } from './useNudge'

/** How something is pulled: the page that scrolls waits whether the hand goes along, the large one doesn't. */
export type Grab = (e: React.PointerEvent, does: { move: (dx: number, shift: boolean) => void; end: () => void; cancel: () => void }) => void

/** The blocks of a subject as they are seen: with what you suppose, and with what you are typing. */
export const seenBlocks = (it: College, c: Course) => blocksOf(c, it.seen.sums.get(c.key)!)
const openOf = (b: Block) => b.parts.filter((p) => !p.out && p.got === null)
const share = (n: number, b: Block) => `${b.weight ? Math.max(0, Math.min(100, (n / b.weight) * 100)) : 0}%`
/** "64 of 90", or how far a group is. */
function scoreOf(b: Block): string | null {
  if (b.mark) { const has = b.parts[0].got ?? b.parts[0].sup; return has === null ? null : `${b.parts[0].got === null ? 'if ' : ''}${own(has)} of ${own(b.parts[0].most)}` }
  if (!b.group) return null
  const n = b.parts.filter((p) => p.got !== null).length
  return n ? `${n} in` : null
}
export const countsText = (b: Block): string => {
  const g = b.group
  return `${own(b.weight)}%${g?.best ? `, best ${g.best}${g.of ? ` of ${g.of}` : ''}` : g?.drop ? `, all but ${g.drop === 1 ? 'the worst' : `the worst ${g.drop}`}` : ''}`
}

/**
 * The one line of a subject: all of its 100, a stretch for everything that counts, in the order it comes. What you got fills its
 * stretch, what you suppose is dashed, and what isn't known yet is pulled right there. A click on a stretch shows what belongs to it.
 */
export function CourseLine({ it, course: c, at, grab, tall, under }: { it: College; course: Course; at: Block | null; grab: Grab; /** One stretch under the other, in a narrow window. */ tall?: boolean; /** What belongs to the one you look at, right behind it. */ under?: ReactNode }) {
  const { ifs, sums, scale, trying } = it.seen
  const sum = sums.get(c.key)!
  const blocks = seenBlocks(it, c)
  const wide = widthsOf(blocks, 0.078)
  const [hand, setHand] = useState<string | null>(null)
  const { nudge, settle } = useNudge(it)
  const names = scale.map((g) => g.name)
  /** The mark that was just written down, which is seen running into its stretch. */
  const [landed, setLanded] = useState<string | null>(null)
  const had = useRef(new Map<string, number>())
  useEffect(() => {
    const now = new Map(blocks.map((b) => [b.id, b.got]))
    const fresh = [...now].filter(([id, got]) => had.current.has(id) && got > had.current.get(id)! + 1e-6)
    had.current = now
    if (fresh.length !== 1 || trying) return
    setLanded(fresh[0][0])
    const wait = setTimeout(() => setLanded(null), 900)
    return () => clearTimeout(wait)
  }, [it.courses])

  const pull = (e: React.PointerEvent, b: Block) => {
    const open = openOf(b)
    if (!open.length || e.button) return
    const bar = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const shown = (e.currentTarget as HTMLElement).offsetWidth || bar.width
    const weight = open.reduce((n, p) => n + p.weight, 0)
    const per = (weight / b.weight) * shown
    const from = open.some((p) => p.sup !== null) ? open.reduce((n, p) => n + ((p.sup ?? 0) / p.most) * p.weight, 0) / weight
      : Math.max(0, ((e.clientX - bar.left) / bar.width - b.got / b.weight) * (b.weight / weight))
    const was: Ifs = ifs
    let now = was
    grab(e, {
      move: (dx, shift) => {
        const f = Math.max(0, Math.min(1, from + dx / per))
        now = { ...now, ...Object.fromEntries(open.map((p) => [p.id, pulledTo(p, f * p.most, shift)])) }
        it.setIfs(now)
        setHand(b.id)
      },
      end: () => { setHand(null); it.supposed(c, was, now) },
      cancel: () => { setHand(null); it.setIfs(was) },
    })
  }
  return (
    <div className="cl-line" data-course={c.key} data-tall={tall || undefined} role="group" aria-label={`What ${c.name} is made of`}>
      {blocks.map((b, i) => {
        const [open, on] = [openOf(b), at?.id === b.id]
        const first = open[0]
        const score = scoreOf(b)
        const avg = b.mark?.avg
        const held = hand === b.id
        return (
          <div key={b.id} className="cl-block" data-block={b.id} data-on={on || undefined} data-rest={(!b.mark && !b.group) || undefined} data-landed={landed === b.id || undefined} data-try={(!!trying && b.parts.some((p) => p.id === trying)) || undefined} style={tall ? undefined : { width: `${wide[i] * 100}%` }}>
            <div className="cl-bar" data-own={tall || undefined} data-hand={held || undefined} data-pull={open.length > 0 || undefined} onPointerDown={(e) => pull(e, b)} onClick={() => it.setPart({ key: c.key, id: b.id })}>
              <i className="cl-got" data-none={b.got <= 0 || undefined} style={{ width: share(b.got, b) }} />
              {b.sup > 0 && <i className="cl-sup" style={{ left: share(b.got, b), width: share(b.sup, b) }} />}
              {first && (
                <i
                  className="cl-grip" data-if={b.sup > 0 || undefined} style={{ left: share(b.got + b.sup, b) }} role="slider" tabIndex={0} data-arrows aria-label={`What if, ${b.name} in ${c.name}`} aria-valuemin={0} aria-valuemax={first.most} aria-valuenow={first.sup ?? 0}
                  aria-valuetext={first.sup === null ? 'nothing supposed' : `if ${ifText(first.name, first.sup, first.most)}, ${gradeWords(sum, names)}`} onKeyDown={(e) => void nudge(e, c, sum, first)} onBlur={settle}
                />
              )}
              {held && first && <b className="cl-hand" role="status" data-side={i === 0 && !tall ? 'left' : i === blocks.length - 1 || tall ? 'right' : undefined}><HandWords part={first} sum={sum} names={names} guess={it.guess && !c.own} each={open.length > 1} /></b>}
            </div>
            <button type="button" className="cl-name" aria-pressed={on} onClick={() => it.setPart({ key: c.key, id: b.id })}>
              <b>{isRest({ id: b.id }) ? 'Not said yet' : b.name}</b>{score && <span>{score}</span>}
              <small>{countsText(b)}{b.parts.some((p) => p.got !== null) && `, gave ${num(b.got)}`}{avg !== undefined && `, class ${own(avg)}`}</small>
            </button>
            {on && under}
          </div>
        )
      })}
    </div>
  )
}

/** The same line, small: how a subject stands, to click. */
export function MiniLine({ it, course: c }: { it: College; course: Course }) {
  const blocks = seenBlocks(it, c)
  const wide = widthsOf(blocks, 0.05)
  return <span className="cl-mini" aria-hidden="true">{blocks.map((b, i) => <i key={b.id} data-rest={(!b.mark && !b.group) || undefined} style={{ width: `${wide[i] * 100}%` }}>{b.got > 0 && <i style={{ width: share(b.got, b) }} />}{b.sup > 0 && <i data-if style={{ left: share(b.got, b), width: share(b.sup, b) }} />}</i>)}</span>
}
