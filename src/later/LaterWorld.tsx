import { WORDS } from '../desk/fold'
import { HEAD, type Stage } from '../layout'
import { Drawer } from './Drawer'
import type { LaterState } from './useLater'
import './later.css'

const [EDGE, GAP, FOOT] = [30, 24, 26]
/** The drawer seen from the front, its two sides beside each other. */
export function LaterWorld({ stage, it }: { stage: Stage; it: LaterState }) {
  if (it.store.problem) return null
  const wide = stage.w - WORDS - 2 * EDGE
  const [w, h] = [(wide - GAP) / 2, stage.h - HEAD - FOOT]
  return (
    <div className="lt-world" style={{ left: WORDS + EDGE, top: HEAD, width: wide, height: h }}>
      {it.all.length ? <><Drawer it={it} side="maybe" w={w} h={h} k={stage.k} /><Drawer it={it} side="must" w={w} h={h} k={stage.k} /></> : <First it={it} w={wide} h={h} />}
    </div>
  )
}
/** Lines to begin with, as they come from a phone or a browser. None of them is there until you click it. */
const TRIES = ['learn docker basics', 'https://en.wikipedia.org/wiki/Spaced_repetition', 'things to read\n1. how elevators work\n2. why maps lie\n3. the history of the zip']
/** Before there is anything: an empty drawer that says how something gets in. */
export function First({ it, w, h, small = false }: { it: LaterState; w: number; h: number; small?: boolean }) {
  return (
    <section className="lt-first" style={{ width: w, height: h }}>
      <svg className="lt-inside" width={w} height={h - 60} viewBox={`0 0 ${w} ${h - 60}`} aria-hidden="true"><path d={`M0 ${h - 60}L26 ${h * 0.34}H${w - 26}L${w} ${h - 60}Z`} /></svg>
      <div className="lt-how" style={{ top: h * 0.4 }}>
        {!small && <p className="lt-caps"><kbd>Ctrl</kbd><kbd>V</kbd></p>}
        <p>{small ? 'A link, or a whole message with several, goes into the line below.' : 'A link, or a whole message with several. Drop a link or a tab anywhere and it is kept too.'}</p>
        <p className="lt-tries">{TRIES.map((t) => <button key={t} type="button" onClick={() => it.keepText(t, true)}>{t.includes('\n') ? 'three things to read' : t.replace('https://', '')}</button>)}</p>
      </div>
      <div className="lt-front" style={{ height: 60 }}><b>Later</b></div>
    </section>
  )
}
