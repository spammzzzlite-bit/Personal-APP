import { clock } from './data/derive'
import type { AreaId } from './data/sample'
import type { Day } from './day/useDay'
import { modules } from './modules'

export type Page = AreaId | 'home'
/** The two sides of Health. */
export type Place = 'gym' | 'food'
const pages: { id: Page; name: string }[] = [{ id: 'home', name: 'Today' }, ...modules]
const places: { id: Place; name: string }[] = [{ id: 'gym', name: 'Gym' }, { id: 'food', name: 'Food' }]

/** Which parts of a page are still invented. */
const real = 'Sample data, except workouts and meals'
const samples: Record<Page, string | null> = { home: real, calendar: real, college: 'Sample data', money: 'Sample data', health: null }

interface Props {
  page: Page
  place: Place
  day: Day
  onGo: (page: Page, place?: Place) => void
  backups: boolean
  onBackups: () => void
}
export function Header({ page, place, day, onGo, backups, onBackups }: Props) {
  return (
    <header>
      <nav aria-label="Pages">
        {pages.map((p) => (
          <button key={p.id} type="button" data-page={p.id} aria-current={p.id === page ? 'page' : undefined} onClick={() => onGo(p.id)}>
            {p.name}
          </button>
        ))}
      </nav>
      <span className="sample">{samples[page]}</span>
      {page === 'health' && (
        <div className="places" role="group" aria-label="In Health">
          {places.map((p) => (
            <button key={p.id} type="button" aria-pressed={place === p.id} onClick={() => onGo('health', p.id)}>{p.name}</button>
          ))}
        </div>
      )}
      <button type="button" className="backups-open" data-backups aria-expanded={backups} onClick={onBackups}>Backups</button>
      <time className="clock">{clock(day.hour, true)}</time>
    </header>
  )
}
