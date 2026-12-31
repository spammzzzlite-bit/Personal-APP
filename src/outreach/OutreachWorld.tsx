import { useEffect, useMemo, useRef } from 'react'
import { still } from '../calendar/Answers'
import type { Lead } from '../data/format'
import { Cross, Empty } from '../desk/kit'
import type { Links } from '../desk/module'
import type { Stage } from '../layout'
import { Cord } from './Cord'
import { bandOf, slotsOf } from './lay'
import { dayWords, dueOf, foundIn, isOpen, lastTouch, saidWay } from './leads'
import { TRIES } from './OutreachPanel'
import { stageOf } from './stages'
import { Story } from './Story'
import { axisFor, xOf, type Axis } from './strands'
import type { Outreach } from './useOutreach'

/** From one group to the next, and how wide the small cords are. */
const [GAP, CORD, TALL] = [44, 150, 52]
/** As far in as the words above it. */
const EDGE = 36
/** With more waiting for you than this the rest keeps quiet. */
const LOUD = 3

/** Under the one in front: everyone else, each once. Or all there is about the one that is open. */
export function OutreachWorld({ stage, it, links }: { stage: Stage; it: Outreach; hour: number; links: Links }) {
  const { leads, opened, front } = it
  if (it.store.problem) return null
  const top = bandOf(stage, !!opened)
  const lead = leads.find((l) => l.id === opened)
  const height = stage.h - top
  return (
    <div className="outreach-world">
      <div className="o-under" key={lead ? 'story' : 'all'} style={{ top, left: EDGE - 12, width: stage.w - 2 * EDGE + 24, height }}>
        {lead ? <Story it={it} lead={lead} room={height - 26} onDay={links.day} />
          : leads.length ? <Everyone it={it} width={stage.w - 2 * EDGE} /> : !front && (
            <Empty title="A cord for everyone you write to" tries={TRIES} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('[data-line]')?.focus() }}>
              Where you both write it winds together, and where nothing happens it runs thin. This page only remembers: nothing is ever sent from here.
            </Empty>
          )}
      </div>
    </div>
  )
}

/** Who else there is. While you look for someone it is one list of those who fit. */
function Everyone({ it, width }: { it: Outreach; width: number }) {
  const { groups, order, ahead, view, today, inView, leads } = it
  const seeking = it.looking || !!it.find || !!it.kind || !!it.stage
  const others = (list: Lead[]) => list.filter((l) => l.id !== ahead?.id)
  const all = (seeking || view === 'closed' ? [{ name: view === 'closed' ? 'Closed' : 'Everyone', list: seeking ? order : others(order) }]
    : [{ name: ahead && dueOf(ahead, today) ? 'Also today' : 'Today', list: others(groups.today) }, { name: 'Next', list: others(groups.next) }, { name: 'Nothing planned', list: others(groups.rest) }]).filter((g) => g.list.length)
  const slots = slotsOf(all.map((g) => g.list.length))
  const one = (width - 2 * GAP) / 3
  const axis = useMemo(() => axisFor(CORD, today, 0), [today])
  const loud = LOUD - (ahead && dueOf(ahead, today) ? 1 : 0)
  const away = view === 'open' ? leads.filter((l) => !isOpen(l)).length : 0
  return (
    <>
      {(leads.length > 1 || seeking) && <Find it={it} seeking={seeking} />}
      {all.map((g, i) => (
        <section key={g.name} className="o-group" aria-label={g.name} style={{ width: one * slots[i] + GAP * (slots[i] - 1) }}>
          {!seeking && <h2>{g.name}</h2>}
          <ul data-scroll style={{ gridTemplateColumns: `repeat(${slots[i]}, minmax(0, 1fr))`, columnGap: GAP }}>
            {g.list.map((l, n) => <li key={l.id}><Row it={it} lead={l} axis={axis} loud={!!dueOf(l, today)?.date && n < loud} /></li>)}
          </ul>
        </section>
      ))}
      {!all.length && seeking && <p className="o-none">No one fits that.</p>}
      {!all.length && !seeking && <p className="o-none">{inView.length ? '' : view === 'closed' ? 'Whoever says yes or no is put away here.' : `No one is open.${away ? ' The closed ones are at the top right.' : ''}`}</p>}
    </>
  )
}

/** The words of a row under the name: the step and its day, or what was last. */
export function rowWords(l: Lead, today: string): string {
  const day = (date: string) => dayWords(date, today).replace(/^on /, '')
  const last = lastTouch(l)
  if (!isOpen(l)) return [stageOf(l.stage).name, last && day(last.date)].filter(Boolean).join(', ')
  if (l.next) return l.next.date <= today ? l.next.what : `${l.next.what}, ${day(l.next.date)}`
  return l.stage === 'write' && !l.touches.length ? 'Not written to yet' : last ? `${saidWay[last.way]}, ${day(last.date)}` : 'Nothing said yet'
}
/** One of them: a click puts them in front. */
export function Row({ it, lead, axis, loud, tall = TALL }: { it: Outreach; lead: Lead; axis: Axis; loud: boolean; tall?: number }) {
  const { today, find, burst, ahead } = it
  const due = dueOf(lead, today)
  const found = useMemo(() => (find.trim() ? foundIn(lead, find) : null), [lead, find])
  const next = due?.date ? today : lead.next?.date ?? null
  return (
    <button type="button" className="o-row" data-row={lead.id} data-loud={loud || undefined} data-shut={!isOpen(lead) || undefined} aria-current={ahead?.id === lead.id || undefined} {...still} onClick={() => it.pick(lead.id)} onDoubleClick={() => it.open(lead.id)}>
      <span><b>{lead.name}</b><small>{rowWords(lead, today)}</small></span>
      <span className="o-row-cord" aria-hidden="true" style={{ width: axis.width }}>
        <i style={{ left: axis.now }} />
        <Cord lead={lead} axis={axis} k={1} height={tall} slim due={!!due?.date} next={next && xOf(axis, next) <= axis.width ? next : null} lit={null} found={found} wave={burst?.id === lead.id ? burst.key : 0} />
      </span>
    </button>
  )
}

/** A field to look for someone. With it come the kinds and the stages there are, and a click leaves only those. */
export function Find({ it, seeking }: { it: Outreach; seeking: boolean }) {
  const { sorts, kind, stage, find } = it
  const root = useRef<HTMLDivElement>(null)
  // Left empty, everyone is back.
  useEffect(() => {
    if (!it.looking || find || kind || stage) return
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) it.setLooking(false) }
    window.addEventListener('pointerdown', away)
    return () => window.removeEventListener('pointerdown', away)
  }, [it.looking, find, kind, stage, it.setLooking])
  const word = (x: { id: string; name: string; n: number }, chosen: string | null, set: (id: string | null) => void) => (
    <button key={x.id} type="button" aria-pressed={chosen === x.id} {...still} onClick={() => set(chosen === x.id ? null : x.id)}>{x.name}<i>{x.n}</i></button>
  )
  return (
    <div ref={root} className="sorts" data-on={seeking || undefined}>
      {/* One word alone leaves nothing out. */}
      {seeking && (sorts.kinds.length > 1 || kind) && <div role="group" aria-label="Only this kind">{sorts.kinds.map((x) => word(x, kind, it.setKind))}</div>}
      {seeking && (sorts.stages.length > 1 || stage) && <div role="group" aria-label="Only this far">{sorts.stages.map((x) => word(x, stage, it.setStage))}</div>}
      <label className="sorts-find" data-on={seeking || undefined}>
        <svg className="sign" width="15" height="15" viewBox="0 0 17 17" aria-hidden="true"><circle cx="7.500" cy="7.500" r="5" /><path d="M11.300 11.300L15 15" /></svg>
        <input data-find value={find} maxLength={80} placeholder={seeking ? 'Name, or what was said' : 'Find'} aria-label="Find by name, person, role or what was said" autoComplete="off" spellCheck={false} enterKeyHint="search" onFocus={() => it.setLooking(true)} onChange={(e) => it.setFind(e.target.value)} />
        {seeking ? <button type="button" aria-label="Show all again" {...still} onClick={() => { it.setFind(''); it.setKind(null); it.setStage(null); it.setLooking(false); (document.activeElement as HTMLElement | null)?.blur() }}><Cross /></button> : <kbd className="keycap">/</kbd>}
      </label>
    </div>
  )
}
