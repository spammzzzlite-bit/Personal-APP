import { still } from '../calendar/Answers'
import { dayText } from '../data/dates'
import { Cross } from '../desk/kit'
import { mailLink, syncedText } from './mail'
import { Out } from './Under'
import type { College } from './useCollege'

/** Beside the semester: looks through your mail, and says when it last did. */
export function MailButton({ it, className = 'quiet' }: { it: College; className?: string }) {
  const { mail } = it
  if (mail.going?.is === 'reading') return <span className="cl-mail-acts"><button type="button" className={className} onClick={() => mail.setOpen(!mail.open)}>Reading your mail…</button></span>
  const fresh = mail.going?.is === 'done' ? mail.going.fresh.length : 0
  return (
    <span className="cl-mail-acts">
      {mail.on && mail.synced && <button type="button" className="quiet" onClick={() => mail.setOpen(!mail.open)}>{fresh && !mail.open ? `${fresh} new from your mail` : mail.going?.is === 'trouble' ? 'Your mail couldn’t be read' : `Mail read ${syncedText(mail.synced, it.today)}`}</button>}
      <button type="button" className={className} onClick={() => (mail.on ? void mail.sync() : mail.setOpen(!mail.open))}>Sync mail</button>
    </span>
  )
}

/** What your mail said, one line for each thing, with the mail itself and the way back. */
export function MailBox({ it }: { it: College }) {
  const { mail } = it
  const { going: g, on, list } = mail
  if (!mail.open) return null
  const fresh = g?.is === 'done' ? g.fresh.length : 0
  return (
    <section className="cl-handout cl-mail" aria-label="Your mail" role="status">
      <div className="cl-handout-top">
        <h3>{!on ? 'Let Claude look through your mail?' : g?.is === 'reading' ? 'Reading your mail…' : g?.is === 'trouble' ? 'Your mail couldn’t be read' : g?.is === 'done' ? (fresh ? `${fresh} new ${fresh === 1 ? 'thing' : 'things'} from your mail` : 'Nothing new in your mail') : 'From your mail'}</h3>
        {g?.is === 'reading' ? <button type="button" className="act" onClick={mail.stop}>Stop</button> : <button type="button" className="ce-drop" aria-label="Close" onClick={() => mail.setOpen(false)}><Cross /></button>}
      </div>
      {!on && (
        <>
          <p>Claude Code on this laptop looks for your subjects, deadlines and answers from people in Outreach, with your plan. It can only search and read. It looks when you click Sync, or by itself after three days. What it finds goes to your subjects, Calendar and Outreach, each with an undo.</p>
          <p>Gmail has to be connected in the claude.ai account that Claude Code is signed in to, both addresses if you want both.</p>
          <div className="cl-handout-acts"><button type="button" className="solid" onClick={() => mail.turnOn(true)}>Turn it on and sync</button></div>
        </>
      )}
      {on && g?.is === 'reading' && <p>This takes a few minutes. You can go on here or on any other page meanwhile.</p>}
      {on && g?.is === 'trouble' && <><p>{g.text}</p><div className="cl-handout-acts"><button type="button" className="act" onClick={() => void mail.sync()}>Try it again</button></div></>}
      {on && g?.is === 'done' && g.text && <p>One of your mailboxes couldn’t be read. {g.text}</p>}
      {on && g?.is !== 'reading' && g?.is !== 'trouble' && (
        <div className="cl-scroll" data-scroll>
          {list.length > 0 && (
            <ul>
              {list.map((m) => {
                const stand = mail.standOf(m)
                return (
                  <li key={m.id}>
                    <span>{m.text}<small>{[m.from, dayText(m.date, it.today)].filter(Boolean).join(', ')}</small></span>
                    <a href={mailLink(m)} target="_blank" rel="noopener noreferrer" title={m.account || undefined}>Mail<Out /></a>
                    {stand === 'since' ? <em>Changed since</em> : stand !== 'told' && <button type="button" className={stand === 'taken' ? 'quiet' : 'act'} {...still} onClick={() => mail.turn(m)}>{stand === 'taken' ? 'Undo' : 'Use it'}</button>}
                  </li>
                )
              })}
            </ul>
          )}
          <button type="button" className="quiet cl-mail-off" onClick={() => mail.turnOn(false)}>Turn mail off</button>
        </div>
      )}
    </section>
  )
}
