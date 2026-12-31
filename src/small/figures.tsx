import { useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { doesText } from '../daily/apart'
import { Figure, readMl } from '../daily/Figure'
import { follows, PartRow, Under } from '../daily/DailyPanel'
import { Pill } from '../daily/PillList'
import { longText, readNight, shortAt, spanText } from '../daily/sleep'
import { mlText, type Habits } from '../daily/useHabits'
import { Plus } from '../desk/kit'
import { readSteps } from '../steps/walks'
import { amountText } from '../supplements/kinds'
import { readWeight, weightText } from '../weight/trend'

/*
 * The numbers of a day, for the night on the main page and for Daily: one tap for the usual answer, or tap the number and
 * type it. What they read and save is Daily's own.
 */
interface Props { habits: Habits; held?: boolean }
const live = (h: Habits) => h.day === h.on

export function SleepFigure({ habits, held = false }: Props) {
  const { day, on, usual, offer } = habits
  const n = habits.slept(day)
  return (
    <Figure
      name="Sleep" value={n ? n.to - n.from : null} text={(v) => longText(Math.round(v))} held={held} live={live(habits)} typed={n ? `${shortAt(n.from)} to ${shortAt(n.to)}` : ''} hint="1 to 9"
      read={(t) => { const r = readNight(t, { usual, latest: habits.latestOn(on), bare: true }); return r && ('night' in r ? { is: r.night } : r) }} onSet={(to) => habits.rest(to)} onDrop={n ? () => habits.rest(null) : undefined}
    >
      {n ? <span className="times">{spanText(n)}</span> : live(habits) && offer && <button type="button" className="pour" aria-label={`${habits.early ? "Up just now" : "As usual"}, about ${shortAt(offer.from)} to ${shortAt(offer.to)}`} {...still} onClick={() => habits.rest(offer)}>{habits.early ? 'Up just now' : 'As usual'}, ~{shortAt(offer.from)} to {shortAt(offer.to)}</button>}
    </Figure>
  )
}
export function WeightFigure({ habits, held = false }: Props) {
  const { day, on, unit, last } = habits
  const heavy = habits.heavy(day)
  return (
    <Figure
      name="Weight" value={heavy} text={(v) => `${weightText(v)} ${unit}`} held={held} live={live(habits)} typed={heavy === null ? '' : weightText(heavy)} hint={last ? weightText(habits.trendOn(day) ?? last.value) : '72.4'} keys="decimal"
      read={(t) => { const v = readWeight(t, unit); return v === null ? null : { is: v } }} onSet={(v) => habits.weigh(v)} onDrop={habits.weighed.has(on) && heavy !== null ? () => habits.weigh(null) : undefined}
      beside={<button type="button" className="quiet" {...still} onClick={() => habits.setUnit(unit === 'kg' ? 'lb' : 'kg')}>{unit === 'kg' ? 'in lb' : 'in kg'}</button>}
    />
  )
}
export function WaterFigure({ habits, held = false, more }: Props & { more?: boolean }) {
  const ml = habits.amount('water', habits.day)
  return (
    <Figure
      name="Water" value={ml || null} text={(v) => mlText(held ? v : Math.round(v / 10) * 10)} held={held} live={live(habits)} typed={ml ? mlText(ml) : ''} hint="2 l"
      read={(t) => { const v = readMl(t, ml); return v === null ? null : { is: v } }} onSet={(v) => habits.put('water', v)} onDrop={ml ? () => habits.put('water', 0) : undefined}
    >
      {live(habits) && <span className="pours">{(more ? [250, 500, 1000] : [250, 500]).map((p) => <button key={p} type="button" className="pour" aria-label={`Add ${mlText(p)}`} {...still} onClick={() => habits.put('water', ml + p)}>+{p < 1000 ? p : '1 l'}</button>)}</span>}
    </Figure>
  )
}
export function StepsFigure({ habits, held = false }: Props) {
  const walked = habits.amount('steps', habits.day)
  return (
    <Figure
      name="Steps" value={walked || null} text={(v) => Math.round(v).toLocaleString()} held={held} live={live(habits)} typed={walked ? String(walked) : ''} hint="6,000" keys="numeric"
      read={(t) => { const v = readSteps(t, walked); return v === null ? null : { is: v } }} onSet={(v) => habits.put('steps', v)} onDrop={walked ? () => habits.put('steps', 0) : undefined}
    />
  )
}

/** What you take, each a pill to tap. One that is in is filled, and another tap takes it out. */
export function Pills({ habits, onAdd, onChange }: { habits: Habits; onAdd?: () => void; onChange?: (id: string) => void }) {
  const { list, dosesBy, day, on } = habits
  const [changing, setChanging] = useState(false)
  const taken = dosesBy.get(day)
  const gone = [...(taken?.entries() ?? [])].filter(([id]) => !list.some((s) => s.id === id)).map(([id, d]) => ({ ...d[0], id }))
  const left = habits.missing(on).length
  return (
    <section className="s-pills" aria-label="Supplements" data-changing={changing || undefined}>
      <div className="s-row-head">
        <h2>Supplements</h2>
        {taken && <span>{taken.size} of {Math.max(taken.size, habits.listed(day))}</span>}
        {live(habits) && left > 0 && list.length > 1 && !changing && <button type="button" className="pour" {...still} onClick={() => habits.tookAll()}>Took all</button>}
        {onChange && list.length > 0 && <button type="button" className="pour" aria-pressed={changing} {...still} onClick={() => setChanging(!changing)}>{changing ? 'Done' : 'Change'}</button>}
      </div>
      <div className="s-pill-row">
        {[...list, ...gone].map((s) => {
          const had = !!taken?.has(s.id)
          const own = list.some((x) => x.id === s.id)
          return (
            <button key={s.id} type="button" className="s-pill" aria-pressed={changing ? undefined : had} disabled={!live(habits) || (changing && !own)} aria-label={changing ? `Change ${s.name}` : `${s.name}${amountText(s) ? `, ${amountText(s)}` : ''}${had ? ', taken' : ''}`} {...still} onClick={() => (changing ? onChange!(s.id) : habits.mark([{ id: s.id, date: on }], !had))}>
              <Pill drawing={s.drawing} tint={s.tint} /><span><b>{s.name}</b>{amountText(s) && <small>{amountText(s)}</small>}</span>
            </button>
          )
        })}
        {onAdd && live(habits) && <button type="button" className="s-pill add" aria-label="Add to your list" {...still} onClick={onAdd}><Plus />{!list.length && <span><b>Make your list</b></span>}</button>}
      </div>
    </section>
  )
}

/** The whole day in one line, and what it was read as. The same line as in Daily, with its meals going to Claude only when you ask. */
export function WholeLine({ habits }: { habits: Habits }) {
  const { text, parts, asking, open, trouble, stuck } = habits
  const under = useRef<HTMLSpanElement>(null)
  const puzzled = parts.some((p) => p.is === 'puzzle')
  const button = asking ? 'Stop' : doesText(parts, open.length)
  return (
    <div className="s-whole">
      <div className="lift-line" data-puzzled={(stuck && puzzled) || undefined}>
        <Under habits={habits} of={under} />
        <input
          onScroll={follows(under)} data-line value={text} maxLength={600} autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="done" placeholder="slept 1 to 9, 72.4 kg, 8200 steps" aria-label="The whole day in one line"
          onChange={(e) => habits.write(e.target.value)} onFocus={() => habits.setHovered(null)}
          // On the main page Enter is for to-dos, and this line isn't one.
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && !(e.key === 'Escape' && text)) return
            e.preventDefault()
            e.stopPropagation()
            if (e.key === 'Escape') habits.write('')
            else if (!e.repeat) habits.enter()
          }}
        />
      </div>
      {parts.length > 0 && (
        <>
          <ul className="parts" aria-label="What it was read as">{parts.map((p, i) => <PartRow key={`${p.is} ${p.words} ${i}`} part={p} habits={habits} />)}</ul>
          {trouble && <p className="parts-note" role="alert">{trouble} The rest can be logged without it: take the meal out with its cross.</p>}
          <div className="acts">
            <button type="button" className="solid" {...still} onClick={asking ? habits.cancelAsk : habits.enter}>{button}</button>
            {!asking && <button type="button" className="act" {...still} onClick={() => habits.write('')}>Clear</button>}
          </div>
          {open.length > 0 && !asking && !trouble && <p className="parts-note">Only the words of {open.length > 1 ? 'these meals' : 'this meal'} go to Claude. Then you check, and log.</p>}
        </>
      )}
    </div>
  )
}
