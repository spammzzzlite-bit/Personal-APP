import { ONLINE } from '../data/where'
import { useEffect, useState } from 'react'

/** The nine fields of Home before anything is in them: the way into the app while your file is being read. It says what to do when nobody answers. */
export function Arriving() {
  const [long, setLong] = useState(0)
  useEffect(() => {
    const timers = [setTimeout(() => setLong(1), 900), setTimeout(() => setLong(2), 5000)]
    return () => timers.forEach(clearTimeout)
  }, [])
  return (
    <div className="arriving" role="status" aria-busy={long < 2}>
      <svg width="300" height="168" viewBox="0 0 300 168" aria-hidden="true">
        <path pathLength={1} d="M2 2H298V166H2Z" />
        <path pathLength={1} d="M136 2V166M196 2V166" style={{ animationDelay: '0.1s' }} />
        <path pathLength={1} d="M2 104H136M66 104V166M136 100H196" style={{ animationDelay: '0.2s' }} />
        <path pathLength={1} d="M196 14H298M196 72H298M196 134H298M248 72V134" style={{ animationDelay: '0.3s' }} />
      </svg>
      <div className="arriving-words">
        {long === 1 && <p>{ONLINE ? 'Getting your days…' : 'Reading your file…'}</p>}
        {long === 2 && (
          <>
            <h1>{ONLINE ? 'No internet yet' : 'The app isn’t answering'}</h1>
            <p>{ONLINE ? 'The first time it needs it once, to bring everything to this phone. After that it opens without.' : <>Its window may be closed. Open <b>start.bat</b> again, and this page goes on by itself.</>}</p>
            {!ONLINE && <p>Everything you wrote down is safe in your file.</p>}
          </>
        )}
      </div>
    </div>
  )
}
