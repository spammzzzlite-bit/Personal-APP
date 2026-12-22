import { modules } from './modules'
import { PERIODS } from './day/theme'
import { clock } from './data/derive'
import type { Day, Mode } from './day/useDay'
import type { AreaId } from './data/sample'

export type Page = AreaId | 'home'

const pages: { id: Page; name: string }[] = [{ id: 'home', name: 'Today' }, ...modules]
const times: { id: Exclude<Mode, 'custom'>; name: string }[] = [{ id: 'live', name: 'Now' }, ...PERIODS]

/** Which parts of a page are still invented. */
const samples: Record<Page, string | null> = {
  home: 'Sample data, except workouts', calendar: 'Sample data, except workouts', college: 'Sample data', money: 'Sample data', health: null,
}

interface Props {
  page: Page
  day: Day
  onGo: (page: Page) => void
  backups: boolean
  onBackups: () => void
}
export function Header({ page, day, onGo, backups, onBackups }: Props) {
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
      <button type="button" className="backups-open" data-backups aria-expanded={backups} onClick={onBackups}>Backups</button>
      <div className="times" role="group" aria-label="Preview a time of day">
        {times.map((t) => (
          <button key={t.id} type="button" aria-pressed={day.mode === t.id} onClick={() => day.preview(t.id)}>
            {t.name}
          </button>
        ))}
      </div>
      <time className="clock">{clock(day.hour, true)}</time>
    </header>
  )
}
