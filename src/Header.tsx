import { clock } from './data/derive'
import { views, type View } from './calendar/useCalendar'
import type { AreaId } from './data/sample'
import type { Day } from './day/useDay'
import { places, type Place } from './health/sides'
import { modules } from './modules'
import { Thumb } from './Thumb'

export type Page = AreaId | 'home'
const pages: { id: Page; name: string }[] = [{ id: 'home', name: 'Today' }, ...modules]

/** Which parts of a page are still invented. */
const samples: Record<Page, string | null> = { home: 'College and Money are samples', calendar: null, college: 'Sample data', money: 'Sample data', health: null }

interface Props {
  page: Page
  place: Place
  day: Day
  onGo: (page: Page, place?: Place) => void
  view: View
  onView: (view: View) => void
  backups: boolean
  onBackups: () => void
}
export function Header({ page, place, day, onGo, view, onView, backups, onBackups }: Props) {
  return (
    <header>
      <nav aria-label="Pages">
        <Thumb at={page} />
        {pages.map((p) => (
          <button key={p.id} type="button" data-page={p.id} aria-current={p.id === page ? 'page' : undefined} onClick={() => onGo(p.id)}>
            {p.name}
          </button>
        ))}
      </nav>
      <span className="sample">{samples[page]}</span>
      {page === 'health' && (
        <div className="places" role="group" aria-label="In Health">
          <Thumb at={place} />
          {places.map((p) => (
            <button key={p.id} type="button" aria-pressed={place === p.id} onClick={() => onGo('health', p.id)}>{p.name}</button>
          ))}
        </div>
      )}
      {page === 'calendar' && (
        <div className="places" role="group" aria-label="In the Calendar">
          <Thumb at={view} />
          {views.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => onView(v.id)}>{v.name}</button>
          ))}
        </div>
      )}
      <button type="button" className="backups-open" data-backups aria-expanded={backups} onClick={onBackups}>Backups</button>
      <time className="clock">{clock(day.hour, true)}</time>
    </header>
  )
}
