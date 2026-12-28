import { useEffect, useState } from 'react'

/** The room before anything stands in it: the way into the app while your file is being read. It says what to do when nobody answers. */
export function Arriving() {
  const [long, setLong] = useState(0)
  useEffect(() => {
    const timers = [setTimeout(() => setLong(1), 900), setTimeout(() => setLong(2), 5000)]
    return () => timers.forEach(clearTimeout)
  }, [])
  return (
    <div className="arriving" role="status" aria-busy={long < 2}>
      <svg width="300" height="128" viewBox="0 0 300 128" aria-hidden="true">
        <path pathLength={1} d="M14 118V41A15 15 0 0 1 44 41V118" />
        <path pathLength={1} d="M62 118V40A28 28 0 0 1 90 12H258A28 28 0 0 1 286 40V118" style={{ animationDelay: '0.1s' }} />
        <path pathLength={1} d="M132 107V24H232V107" style={{ animationDelay: '0.2s' }} />
        <circle className="arriving-window" pathLength={1} cx={202} cy={62} r={18} data-out={long === 2 || undefined} style={{ animationDelay: '0.3s' }} />
        <path className="arriving-ground" pathLength={1} d="M0 118H300" />
      </svg>
      <div className="arriving-words">
        {long === 1 && <p>Reading your file…</p>}
        {long === 2 && (
          <>
            <h1>The app isn’t answering</h1>
            <p>Its window may be closed. Open <b>start.bat</b> again, and this page goes on by itself.</p>
            <p>Everything you wrote down is safe in your file.</p>
          </>
        )}
      </div>
    </div>
  )
}
