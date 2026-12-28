import { useMemo } from 'react'
import { still } from '../calendar/Answers'
import { dayName } from '../calendar/say'
import { hold } from '../desk/kit'
import { fromKey } from '../data/dates'
import { FITS, type Question } from './ask'
import { useLive } from './live'
import { LABEL } from './places'
import { wheel, type View } from './PatternsWorld'
import { dateAt, dayNumber } from './rows'
import { days, shortDate } from './say'

const Way = ({ later }: { later?: boolean }) => <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true" style={later ? { transform: 'scaleX(-1)' } : undefined}><path d="M7.5 2L2.500 7L7.500 12" /></svg>

/** The dates under the rows. Pull along them for a stretch of days. Beside them the days of the week: a click asks about only those. */
export function Dates({ view }: { view: View }) {
  const { it, stage, places, from, n, w, answer } = view
  const { live, table, today } = it
  const back = useLive(live, (s) => s.back)
  const q = useLive(live, (s) => s.tryout ?? s.q)
  /** Every day by its number and the months below, or only the Mondays, or only the months. */
  const named = useMemo(() => {
    const out: { c: number; text: string; month?: boolean }[] = []
    const [every, weeks] = [w >= 19, w * 7 >= 52]
    for (let c = 0; c < n; c++) {
      const d = fromKey(dateAt(table, from + c))
      const month = () => d.toLocaleDateString(undefined, { month: 'short', ...((c && d.getMonth()) || w < 8 && d.getMonth() ? {} : d.getFullYear() === fromKey(today).getFullYear() ? {} : { year: 'numeric' }) })
      if (every) out.push({ c, text: String(d.getDate()) })
      if (every && (d.getDate() === 1 || (!c && d.getDate() < 28))) out.push({ c, text: month(), month: true })
      if (!every && (weeks ? d.getDay() === 1 : d.getDate() === 1)) out.push({ c, text: weeks ? shortDate(dateAt(table, from + c), today) : month() })
    }
    return out.filter((x) => every || ((x.c + 0.5) * w < places.wide - 12 && (x.c + 0.5) * w > 12))
  }, [n, w, from, table, today, places.wide])
  const seen = (c: number) => answer?.state[c] === FITS
  const pull = (e: React.PointerEvent) => {
    const begun = view.dayAt(e.clientX / stage.k)
    if (!begun) return
    const was: Question = live.state.q
    const does = (x: number, done: boolean) => {
      const to = view.dayAt(Math.min(places.right - 1, Math.max(places.lane, x))) ?? begun
      const [a, b] = begun < to ? [begun, to] : [to, begun]
      it.stretch(a, b, done, was)
      live.set({ hovered: null, hand: { x, y: places.base - 4, big: a === b ? shortDate(a, today) : `${shortDate(a, today)} to ${shortDate(b, today)}`, small: days(dayNumber(b) - dayNumber(a) + 1) } })
    }
    hold(e, stage.k, { cursor: 'ew', move: (p) => does(p.x, false), end: (p) => { does(p.x, true); live.set({ hand: null }) }, cancel: () => live.set({ q: was, hand: null }) })
  }
  return (
    <>
      <div className="pat-week" role="group" aria-label="Only on these days of the week" style={{ left: places.left - 4, top: places.base + 5, width: LABEL - 22 }}>
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <button key={d} type="button" aria-pressed={q.rules.some((r) => r.row === 'weekday' && r.from === d)} aria-label={`Only ${dayName(d, 'long')}`} title={dayName(d, 'long')} {...still} onClick={() => it.toggle('weekday', d)}>{dayName(d).slice(0, 2)}</button>
        ))}
      </div>
      <div
        className="pat-dates" style={{ left: places.lane, top: places.base, width: places.wide, height: stage.h - places.base }} title="Pull along for a stretch of days"
        onPointerDown={pull} onWheel={(e) => wheel(e, it)} onPointerMove={(e) => (e.movementX || e.movementY) && live.set({ hovered: view.dayAt(e.clientX / stage.k) })} onPointerLeave={() => live.set({ hovered: null })}
        onClick={(e) => { const d = view.dayAt(e.clientX / stage.k); if (d) it.pin(d) }}
      >
        {named.map(({ c, text, month }) => {
          const date = dateAt(table, from + c)
          const own = w >= 19 && !month
          return <span key={`${c}${month ? 'm' : ''}`} className={month ? 'pat-month' : undefined} data-lit={(own && seen(c)) || undefined} data-today={(!month && date === today) || undefined} style={{ left: (c + 0.5) * w }}>{own && c > 0 && fromKey(date).getDay() === 1 && <i style={{ marginLeft: -w / 2 }} />}{text}</span>
        })}
      </div>
      {from > 0 && <button type="button" className="bars-more" style={{ left: places.lane - 30, top: places.base + 9 }} aria-label="Earlier days" {...still} onClick={() => it.setBack((b) => b + Math.round(n / 2))}><Way /></button>}
      {back > 0 && <button type="button" className="bars-more" style={{ left: places.right + 6, top: places.base + 9 }} aria-label="Later days" {...still} onClick={() => it.setBack((b) => b - Math.round(n / 2))}><Way later /></button>}
    </>
  )
}
