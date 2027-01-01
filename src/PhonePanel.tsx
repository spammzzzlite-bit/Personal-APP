import { useCallback, useEffect, useMemo, useState } from 'react'
import { whenText } from './copies'
import { call, signOut } from './data/away'
import { qr } from './data/qr'
import { useStore } from './data/store'
import type { Device } from './data/sync'
import { GetApp } from './small/Door'
import { canGet } from './small/shell'
import { useAway } from './small/stand'

const late = (at: string) => whenText(at).replace('Today', 'today').replace('Yesterday', 'yesterday')
async function ask<T>(method: string, path: string, body?: object): Promise<T> {
  const res = await fetch(`/api${path}`, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body && JSON.stringify(body) })
  const value = await res.json()
  if (!res.ok) throw new Error(value.error)
  return value
}

/** The code as one drawing, with the light edge that cameras need. */
function Code({ text }: { text: string }) {
  const rows = useMemo(() => qr(text), [text])
  if (!rows) return null
  const n = rows.length + 8
  return <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label="Code for your phone" shapeRendering="crispEdges"><path fill="#111" d={rows.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('')} /></svg>
}

function Password({ needs, onDone, set }: { needs: boolean; onDone: (said: string | null) => void; set: (text: string, before: string) => Promise<unknown> }) {
  const [text, setText] = useState('')
  const [before, setBefore] = useState('')
  const [no, setNo] = useState<string | null>(null)
  return (
    <form onSubmit={(e) => { e.preventDefault(); set(text, before).then(() => onDone('The new password is set.'), (e: Error) => setNo(e.message)) }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onDone(null) } }}>
      {needs && <label>The one you have<input type="password" autoComplete="current-password" value={before} onChange={(e) => setBefore(e.target.value)} /></label>}
      <label>New password<input type="password" autoComplete="new-password" autoFocus={!needs} minLength={10} maxLength={200} value={text} onChange={(e) => { setText(e.target.value); setNo(null) }} /><small role={no ? 'alert' : undefined}>{no ?? 'At least 10 characters. Four words in a row are easy to remember.'}</small></label>
      <button type="submit" className="solid" disabled={text.length < 10}>Set</button>
    </form>
  )
}

/** On the laptop: the copy online, the code that lets a phone in, and who is in. */
export function YourPhone() {
  const { online } = useStore()
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState<{ url: string; home: string } | null>(null)
  const [word, setWord] = useState(false)
  const [said, setSaid] = useState<string | null>(null)
  const [who, setWho] = useState<{ devices: Device[]; password: boolean } | null>(null)
  const see = useCallback(() => void ask<{ devices: Device[]; password: boolean }>('GET', '/online').then(setWho, () => setWho(null)), [])
  useEffect(() => { if (online) see() }, [online, see])
  // It works once. When the phone is in, the code goes and the phone stands there.
  useEffect(() => {
    if (!code) return
    const timer = setInterval(see, 3000)
    const end = setTimeout(() => setCode(null), 9.5 * 60_000)
    return () => { clearInterval(timer); clearTimeout(end) }
  }, [code, see])
  const count = who?.devices.length ?? 0
  const [had, setHad] = useState(0)
  useEffect(() => { if (code && count > had) { setCode(null); setSaid(`${who!.devices[0].name} is in.`) } }, [code, count, had, who])
  if (!online) return (
    <div className="backups-second phone-part">
      {!open ? <button type="button" className="quiet" onClick={() => setOpen(true)}>Use it on your phone too</button> : (
        <p><b>On your phone too</b><small>Double-click <b>online.bat</b> in the app’s folder. It puts a private copy of the app online, in a free account of your own, and keeps it the same as this laptop. Then the code for your phone is here.</small></p>
      )}
    </div>
  )
  const show = () => { setSaid(null); setHad(count); void ask<{ url: string; home: string }>('POST', '/online/pair', {}).then(setCode, (e: Error) => setSaid(e.message)) }
  return (
    <div className="backups-second phone-part">
      <div className="phone-head">
        <p><b>On your phone too</b><small>{said && <>{said}<br /></>}{online.trouble ?? (online.last ? 'Your laptop and the copy online are the same.' : 'Getting the two the same.')}</small></p>
        {!code && <button type="button" className="quiet" onClick={show}>Add a phone</button>}
      </div>
      {code && (
        <div className="phone-code">
          <Code text={code.url} />
          <div><p>Point your phone’s camera at this and open what it finds.</p><p>Then tap <b>Get the app</b> there.</p><small>It works once, and for ten minutes.</small></div>
        </div>
      )}
      {!code && <div className="phone-devices">
        {who?.devices.map((d) => <p key={d.id}><span>{d.name} <small>last here {late(d.seen)}</small></span><button type="button" className="quiet" onClick={() => void ask('POST', '/online/out', { id: d.id }).then(see, (e: Error) => setSaid(e.message))}>Sign out</button></p>)}
      </div>}
      {word ? <Password needs={false} set={(password) => ask('POST', '/online/password', { password })} onDone={(s) => { setWord(false); setSaid(s); see() }} /> : who && <div className="phone-acts"><button type="button" className="quiet" onClick={() => setWord(true)}>{who.password ? 'Another password' : 'Set a password, for any other device'}</button></div>}
    </div>
  )
}

/** On the phone: when it last heard from the laptop. */
export function LaptopLine() {
  const { laptop } = useAway()
  return <>{laptop.here ? 'Your laptop is open and the same.' : laptop.seen ? `Your laptop was last there ${late(laptop.seen)}. It catches up when you open the app on it.` : 'Your laptop hasn’t been there yet.'}</>
}
/** On the phone: who else is in, and out of it. */
export function Devices() {
  const store = useStore()
  const [who, setWho] = useState<{ devices: Device[]; password: boolean } | null>(null)
  const [word, setWord] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [said, setSaid] = useState<string | null>(null)
  const see = useCallback(() => void call<{ devices: Device[]; password: boolean }>('GET', '/devices').then(setWho, () => undefined), [])
  useEffect(see, [see])
  if (!who) return null
  const mine = who.devices.find((d) => d.me)
  const fail = (e: Error) => setSaid(e.message)
  return (
    <div className="backups-second phone-part">
      {canGet() && <GetApp />}
      <p><b>Who is in</b>{said && <small>{said}</small>}</p>
      <div className="phone-devices">
        {who.devices.map((d) => <p key={d.id}><span>{d.name} <small>{d.me ? 'this one' : `last here ${late(d.seen)}`}</small></span>{!d.me && <button type="button" className="quiet" onClick={() => void call('DELETE', `/devices/${d.id}`, {}).then(see, fail)}>Sign out</button>}</p>)}
      </div>
      {leaving ? (
        <div className="phone-acts"><small>{store.waiting ? `${store.waiting === 1 ? 'One change isn’t' : `${store.waiting} changes aren’t`} online yet and would be lost. ` : ''}Everything goes from this phone. Your laptop and the copy online keep it.</small><button type="button" className="quiet" onClick={() => setLeaving(false)}>Stay</button><button type="button" className="quiet" onClick={() => void signOut(mine!.id).catch(fail)}>Sign out</button></div>
      ) : word ? <Password needs={who.password} set={(password, before) => call('POST', '/password', { password, before })} onDone={(s) => { setWord(false); setSaid(s); see() }} /> : (
        <div className="phone-acts"><button type="button" className="quiet" onClick={() => setWord(true)}>{who.password ? 'Another password' : 'Set a password'}</button>{mine && <button type="button" className="quiet" onClick={() => setLeaving(true)}>Sign out here</button>}</div>
      )}
    </div>
  )
}
