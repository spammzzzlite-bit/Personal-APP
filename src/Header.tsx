import { clock } from './data/derive'
import type { Day } from './day/useDay'
import { places, type Place } from './health/sides'
import type { Views } from './desk/module'
import { modules, type AreaId } from './modules'
import { Thumb } from './Thumb'

export type Page = AreaId | 'home'
const pages: { id: Page; name: string }[] = [{ id: 'home', name: 'Home' }, ...modules]

interface Props {
  /** It stands on the pigment of a page. */
  on: boolean
  page: Page
  place: Place
  day: Day
  onGo: (page: Page, place?: Place) => void
  /** The parts of the page you are on. Health has places of its own. */
  views: Views | null
  backups: boolean
  onBackups: () => void
  /** Changes the server hasn't got yet. They are kept in the browser until it answers. */
  waiting: number
  onAsk: () => void
}
export function Header({ on, page, place, day, onGo, views, backups, onBackups, waiting, onAsk }: Props) {
  return (
    <header className={on ? 'on-field' : undefined}>
      <nav aria-label="Pages" inert={page === 'home'}>
        <Thumb at={page} />
        {pages.map((p) => (
          <button key={p.id} type="button" data-page={p.id} aria-current={p.id === page ? 'page' : undefined} onClick={() => onGo(p.id)}>
            {p.name}
          </button>
        ))}
      </nav>
      <span className="header-room" />
      {waiting > 0 && <p className="header-waits" role="status" title="The app was closed. Open start.bat again, and they are saved by themselves. Until then they are kept here.">{waiting === 1 ? 'One change waits' : `${waiting} changes wait`} for start.bat</p>}
      {page === 'health' && (
        <div className="places" role="group" aria-label="In Health">
          <Thumb at={place} />
          {places.map((p) => (
            <button key={p.id} type="button" aria-pressed={place === p.id} onClick={() => onGo('health', p.id)}>{p.name}</button>
          ))}
        </div>
      )}
      {views && (
        <div className="places" role="group" aria-label={views.label}>
          <Thumb at={views.at} />
          {views.all.map((v) => (
            <button key={v.id} type="button" aria-pressed={views.at === v.id} onClick={() => views.go(v.id)}>{v.name}</button>
          ))}
        </div>
      )}
      <button type="button" className="ask-open" onClick={onAsk} aria-label="Find or log anything" title="Find or log anything (Ctrl K)">
        <svg width="17" height="17" viewBox="0 0 17 17" aria-hidden="true"><circle cx="7.500" cy="7.500" r="5" /><path d="M11.300 11.300L15 15" /></svg><kbd>Ctrl K</kbd>
      </button>
      <button type="button" className="backups-open" data-backups aria-expanded={backups} onClick={onBackups}>Backups</button>
      <time className="clock">{clock(day.hour, true)}</time>
    </header>
  )
}
