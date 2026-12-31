import { useEffect, useMemo, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import type { Lead } from '../data/format'
import { Cross, Empty } from '../desk/kit'
import { useSaid } from '../desk/saying'
import type { Links } from '../desk/module'
import { LeadBox } from '../outreach/LeadBox'
import { dayWords, dueOf, factLine, isOpen } from '../outreach/leads'
import { Answers, calmOf, Done, OneLine, Sample, Step, TRIES, wishOf } from '../outreach/OutreachPanel'
import { Find, Row } from '../outreach/OutreachWorld'
import { Story } from '../outreach/Story'
import { axisFor } from '../outreach/strands'
import { Telling } from '../outreach/Telling'
import { TRYOUT, type Outreach } from '../outreach/useOutreach'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { endsText } from './shut'
import { Sheet } from './Sheet'
import { pageWidth } from './touch'
import './outreach-small.css'

const EDGE = 16
const NOTHING = () => {}
/** How many of those with nothing planned stand there before you ask for all. */
const FEW = 6
/** On a phone there is less to come and more of what was. */
const PAST = 0.74

/** Outreach in a narrow window: the one who is next with their cord, the answers under your thumb, and everyone else below. */
export function SmallOutreach({ world }: { world: World }) {
  const { outreach: it, links } = world
  const said = useSaid(world)
  const { leads, front, today, view, opened, box } = it
  const width = pageWidth()
  const { shown, offer } = calmOf(it)
  const lead = front ?? shown
  const open = leads.find((l) => l.id === opened)
  const tall = 226
  return (
    <div className="s-page headline desk-words s-outreach">
      <Crest className="s-o-front">
        {front ? <><h1 tabIndex={-1}>{front.name}</h1><Step it={it} lead={front} /></>
          : !leads.length ? <><h1 tabIndex={-1}>Who do you want to write to?</h1><p>Write a name, and what it is about.</p></>
            : <><h1 tabIndex={-1}>No one is waiting for you</h1><p className="o-step"><b>{shown?.next ? `Next is ${shown.name}` : 'Nothing is planned'}</b>{shown?.next && <span>{shown.next.what}, {dayWords(shown.next.date, today)}</span>}</p></>}
        <div className="s-o-cord" data-own>
          {lead ? <Telling key={lead.id} it={it} lead={lead.id === TRYOUT ? { ...lead, touches: [] } : leads.find((l) => l.id === lead.id) ?? lead} as={it.tryout ?? (front && wishOf(it, null))} k={1} width={width} height={tall} past={PAST} /> : <Sample today={today} k={1} width={width} height={tall} past={PAST} />}
        </div>
        {!it.text && <Answers it={it} offer={offer} onOver={NOTHING} large />}
      </Crest>
      <div className="s-o-line"><OneLine it={it} />
        {!it.text && leads.length > 0 && <p className="s-note">{view === 'closed' ? leads.some((l) => !isOpen(l)) ? `${endsText(leads)}.` : 'Whoever says yes or no is put away here.' : factLine(leads, today)}</p>}</div>
      {leads.length ? <Everyone it={it} /> : !front && (
        <Empty title="A cord for everyone you write to" tries={TRIES} onTry={(line) => { it.write(line); document.querySelector<HTMLElement>('[data-line]')?.focus() }}>
          Every letter and every answer hangs on it on its day, and what comes next is an open knot ahead. This page only remembers: nothing is ever sent from here.
        </Empty>
      )}
      {said.shown && !it.store.waiting && <Dock><div className="of-outreach s-o-done" role="status"><Done it={it} text={it.store.refused ?? said.words ?? ''} />{!it.store.refused && said.undoable > 0 && <button type="button" className="quiet" onClick={() => said.undo?.()}>Undo</button>}</div></Dock>}
      {open ? <Open key={open.id} it={it} lead={open} links={links} />
        : box && <Sheet key={`${box.what} ${box.id}`} label={leads.find((l) => l.id === box.id)?.name ?? ''} quiet onClose={() => it.setBox(null)}><div className="of-outreach s-lead"><LeadBox stage={plainStage()} it={it} box={box} onDay={links.day} /></div></Sheet>}
    </div>
  )
}

/** Everyone else, each once, a tap puts them in front. */
function Everyone({ it }: { it: Outreach }) {
  const { groups, order, ahead, view, today } = it
  const [every, setEvery] = useState(false)
  const seeking = it.looking || !!it.find || !!it.kind || !!it.stage
  const axis = useMemo(() => axisFor(104, today, 0), [today])
  const others = (list: Lead[]) => list.filter((l) => l.id !== ahead?.id)
  const all = (seeking || view === 'closed' ? [{ name: view === 'closed' ? 'Closed' : 'Everyone', list: seeking ? order : others(order) }]
    : [{ name: ahead && dueOf(ahead, today) ? 'Also today' : 'Today', list: others(groups.today) }, { name: 'Next', list: others(groups.next) }, { name: 'Nothing planned', list: others(groups.rest) }]).filter((g) => g.list.length)
  const loud = ahead && dueOf(ahead, today) ? 2 : 3
  return (
    <div className="s-o-all">
      {(it.leads.length > 1 || seeking) && <Find it={it} seeking={seeking} />}
      {all.map((g, i) => {
        const shown = every || seeking || i < all.length - 1 || g.list.length <= FEW + 1 ? g.list : g.list.slice(0, FEW)
        return (
          <section key={g.name} aria-label={g.name}>
            {!seeking && <h2>{g.name}</h2>}
            <ul>{shown.map((l, n) => <li key={l.id}><Row it={it} lead={l} axis={axis} loud={!!dueOf(l, today)?.date && n < loud} tall={56} /></li>)}</ul>
            {shown.length < g.list.length && <button type="button" className="act" {...still} onClick={() => setEvery(true)}>Show everyone</button>}
          </section>
        )
      })}
      {!all.length && seeking && <p className="s-none">No one fits that.</p>}
    </div>
  )
}

/** One of them, open: their cord, what is known, and all that was said, the last first. The small box stands under what it is about. */
function Open({ it, lead, links }: { it: Outreach; lead: Lead; links: Links }) {
  const { box, setBox } = it
  const at = useRef<HTMLDivElement>(null)
  const mine = box?.id === lead.id ? box : null
  const subject = mine && JSON.stringify(mine)
  useEffect(() => {
    if (subject) at.current?.scrollIntoView({ block: 'nearest' })
  }, [subject])
  // One thing at a time: first the small box goes, then all of it.
  return (
    <Sheet label={lead.name} quiet onClose={() => (mine ? setBox(null) : it.open(null))}>
      <div className="of-outreach desk-words s-lead">
        <div className="s-lead-title"><h2>{lead.name}</h2><button type="button" className="bubble-close" aria-label={`Close ${lead.name}`} onClick={() => it.open(null)}><Cross /></button></div>
        <div className="s-o-cord" data-own><Telling it={it} lead={lead} as={null} k={1} width={pageWidth() - 2 * EDGE} height={104} past={PAST} plain /></div>
        <Story it={it} lead={lead} room={9999} onDay={links.day} box={mine && <div ref={at} className="s-lead-box"><LeadBox stage={plainStage()} it={it} box={mine} onDay={links.day} /></div>} />
      </div>
    </Sheet>
  )
}
