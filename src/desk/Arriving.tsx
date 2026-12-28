import { useEffect, useState } from 'react'

/** Three walls, one behind the other: the way into the app while your file is being read. It says what to do when nobody answers. */
export function Arriving() {
  const [long, setLong] = useState(0)
  useEffect(() => {
    const timers = [setTimeout(() => setLong(1), 900), setTimeout(() => setLong(2), 5000)]
    return () => timers.forEach(clearTimeout)
  }, [])
  return (
    <div className="arriving" role="status" aria-busy={long < 2}>
      <svg width="116" height="84" viewBox="0 0 116 84" aria-hidden="true">
        <path pathLength={1} d="M2 82V40A56 38 0 0 1 114 40V82Z" />
        <path pathLength={1} d="M40 82V34H104V82" style={{ animationDelay: '0.12s' }} />
        <path pathLength={1} d="M74 47a11 11 0 1 0 22 0a11 11 0 1 0 -22 0" style={{ animationDelay: '0.24s' }} />
      </svg>
      <div className="arriving-words">
        {long === 1 && <p>Reading your file…</p>}
        {long === 2 && (
          <>
            <h1>The app isn’t answering</h1>
            <p>Its window may be closed. Open start.bat again, and this page goes on by itself. Nothing you logged is lost.</p>
          </>
        )}
      </div>
    </div>
  )
}
