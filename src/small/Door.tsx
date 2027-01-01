import { useEffect, useRef, useState, type ReactNode } from 'react'
import { call, signIn } from '../data/away'
import { pageStyle } from '../day/theme'
import { minutesNow } from '../data/dates'
import { Engraved } from '../front/Dial'
import { shapeOf } from '../front/turn'
import { canGet } from './shell'
import { useAway } from './stand'

const codeHere = () => location.hash.match(/^#join=([0-9a-f]{32})$/)?.[1]
/** Nobody sees anything of the app before they are in. */
export function Gate({ children }: { children: ReactNode }) {
  const { signedIn } = useAway()
  const [code] = useState(codeHere)
  // The app is open already when the code comes: only the end of the address changes then, and the page begins anew with it.
  useEffect(() => {
    const on = () => { if (codeHere()) location.reload() }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  // It works once, so it doesn't stay in the address.
  useEffect(() => { if (code) history.replaceState(null, '', '/') }, [code])
  const [inside, setInside] = useState(false)
  if (inside) return children
  return signedIn === false || code ? <Door code={code} onIn={() => setInside(true)} /> : children
}

/** An hour of the dial for every letter. */
const NOTCH = 15
/** The way in: the dial of Home, still without a day on it. Every letter of the password turns it by an hour, and a wrong one lets it run back. */
function Door({ code, onIn }: { code?: string; onIn: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(!!code)
  const [no, setNo] = useState<string | null>(null)
  /** It came in with the code of the laptop, in a browser: now it can have the app. */
  const [offered, setOffered] = useState(false)
  const [{ w, h }, setSize] = useState({ w: window.innerWidth, h: window.innerHeight })
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const come = async (how: Parameters<typeof signIn>[0]) => {
    setBusy(true)
    setNo(null)
    try {
      await signIn(how)
      if ('code' in how && canGet()) return setOffered(true)
      location.replace('/')
    } catch (e) {
      setBusy(false)
      setText('')
      setNo(e instanceof TypeError ? 'There is no internet right now.' : (e as Error).message)
      if (!('code' in how)) field.current?.focus()
    }
  }
  const began = useRef(false)
  useEffect(() => {
    if (!code || began.current) return
    began.current = true
    void come({ code })
  }, [code])
  const hour = minutesNow() / 60
  const tall = window.visualViewport?.height ?? h
  const shape = shapeOf({ w, h: Math.max(h, 560) }, true)
  const { cx, cy, edge, zoom, ring, deep } = shape
  return (
    <main className="door" style={pageStyle('calendar', hour)}>
      <svg className="dl-plate" width={w} height={h} aria-hidden="true">
        <g transform={`translate(${cx} ${cy}) scale(${zoom})`}>
          <g className="door-turn" style={{ transform: `rotate(${-(hour % 24) * NOTCH - text.length * NOTCH}deg)` }}><Engraved shape={shape} hour={-1} dawn={null} /></g>
          <circle r={ring} className="dl-well" /><circle r={ring - deep} className="dl-hub" /><circle r={ring} className="dl-edge" />
        </g>
        <g className="dl-mark"><path d={`M${cx} ${edge - 46}V${edge - 4}`} /><path className="dl-needle" d={`M${cx - 7} ${edge - 20}H${cx + 7}L${cx} ${edge}Z`} /></g>
      </svg>
      <form
        style={{ bottom: `calc(100% - ${Math.min(edge - 62, tall - 24)}px)` }}
        onSubmit={(e) => { e.preventDefault(); if (text && !busy) void come({ password: text }) }}
      >
        {offered ? (
          <>
            <h1>You’re in</h1>
            <p>The app opens without a browser around it, counts your steps and keeps links you share.</p>
            <GetApp />
            <button type="button" className="quiet door-stay" onClick={onIn}>Stay in the browser</button>
          </>
        ) : <>
        <h1>{busy && code ? 'Coming in' : 'Your day, anywhere'}</h1>
        <p role={no ? 'alert' : undefined} data-no={no ? true : undefined}>{no ?? (busy && code ? 'Your laptop let this phone in.' : 'Your password, or scan the code your laptop shows under Backups.')}</p>
        {!(busy && code) && (
          <div className="door-line">
            <input type="text" name="username" autoComplete="username" value="Personal App" readOnly hidden />
            <input ref={field} type="password" name="password" autoComplete="current-password" aria-label="Password" placeholder="Password" value={text} maxLength={200} disabled={busy} onChange={(e) => { setText(e.target.value); setNo(null) }} />
            <button type="submit" className="solid" disabled={!text || busy}>{busy ? 'One moment' : 'Come in'}</button>
          </div>
        )}
        </>}
      </form>
    </main>
  )
}

/** The two steps to the app itself: get it, and hand it the way in. */
export function GetApp() {
  const [no, setNo] = useState<string | null>(null)
  const open = async () => {
    try {
      const { code } = await call<{ code: string }>('POST', '/pair', {})
      location.href = `personalapp://open?at=${encodeURIComponent(location.origin)}&join=${code}`
    } catch (e) {
      setNo((e as Error).message)
    }
  }
  return (
    <div className="get-app">
      <a className="solid" href="/personal-app.apk" download>1. Get the app</a>
      <button type="button" className="solid" data-second onClick={() => void open()}>2. Open it in the app</button>
      <small role={no ? 'alert' : undefined}>{no ?? 'Android asks whether this browser may install apps. Yes once is enough.'}</small>
    </div>
  )
}
