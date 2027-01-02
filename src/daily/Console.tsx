import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { still } from '../calendar/Answers'
import { addDays, daysBetween, dayText } from '../data/dates'
import { LIMITS } from '../data/format'
import { clamp, reducedMotion } from '../motion'
import { Roll } from '../Roll'
import { kmOf, kmText } from '../steps/walks'
import { amountText } from '../supplements/kinds'
import { Thumb } from '../Thumb'
import { weightText } from '../weight/trend'
import { PARTS, usualText, type Ask, type Num } from './asks'
import { Target } from './Figure'
import { SleepFigure, StepsFigure, WaterFigure, WeightFigure } from './Numbers'
import { Editor } from './Pill'
import type { ConsolePlaces } from './places'
import { follow } from './pull'
import { heightsOf, marksOf, pressedOn, Ring, ringOf, shareAt, shareOf, sizeOf, SNAPS, spotOn, Strokes, turned, turnOf, type Said, type Scene, type Tones } from './ring'
import { atText, longText, steadyText, type Night } from './sleep'
import { mlText, shows, spans, type Habits } from './useHabits'

/** The longest night the ring can show, a little less than once round. */
const ROUND = 715
const DAYS = 28
const NAMES: Record<Ask, string> = { sleep: 'Sleep', weight: 'Weight', water: 'Water', steps: 'Steps', supplements: 'Supplements' }

/** The colours of the page, for what is drawn on a canvas. They go with the hour. */
const tonesOf = (el: Element): Tones => {
  const css = getComputedStyle(el)
  const [ink, mute, faint, panel, tone, wet] = ['on-desk', 'mute', 'edge', 'panel', 'm0', 'water-ink'].map((n) => css.getPropertyValue(`--${n}`).trim())
  return { ink, mute, faint, panel, tone, wet }
}
/** A canvas of this size that draws by itself, with the colours of the hour. */
function useDrawn<T extends { resize: (w: number, h: number, dpr: number) => void; wake: () => void; stop: () => void; still: boolean; tones: Tones | null }>(canvas: RefObject<HTMLCanvasElement | null>, make: (c: HTMLCanvasElement) => T, w: number, h: number, k: number) {
  const it = useRef<T>(null)
  useLayoutEffect(() => {
    const drawn = (it.current = make(canvas.current!))
    drawn.still = reducedMotion()
    const paint = () => { drawn.tones = tonesOf(canvas.current!); drawn.wake() }
    paint()
    const light = new MutationObserver(paint)
    // The colours of the page stand on whatever wears them: the whole page, or the body of a small window, and that comes after this.
    for (const el of new Set([document.documentElement, document.body, canvas.current!.closest('[style*="--m0"]')])) if (el) light.observe(el, { attributes: true, attributeFilter: ['style'] })
    return () => { light.disconnect(); drawn.stop(); it.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => it.current!.resize(w, h, Math.min(2.5, k * (window.devicePixelRatio || 1))), [w, h, k])
  return it
}

/**
 * Daily: one dial. Five lines stand beside a ring of fine strokes, and the one you pick is what the ring becomes: turn your night, your weight, your water or
 * your steps on it, or press the parts of what you take. Large pages and small windows have the same one, only in other places.
 */
export function Console({ habits, places: p, k = 1, small = false, count }: { habits: Habits; places: ConsolePlaces; k?: number; small?: boolean; /** Under the ring while it has your steps. */ count?: ReactNode }) {
  const { day, on, unit, spots, usual, offers, usuals4, dosesBy, list, hand, ask } = habits
  const live = day === on
  const face: Ask = hand ?? habits.face ?? ask ?? 'sleep'
  const field = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const size = p.ring.size
  const ring = useDrawn(canvas, (c) => new Ring(c), size, size, k)
  const [held, setHeld] = useState<Ask | null>(null)
  const [changing, setChanging] = useState(false)
  const [over, setOver] = useState<string | null>(null)
  useEffect(() => { setChanging(false); setOver(null) }, [face, on])

  const turn = turnOf(face, unit)
  const center = { x: p.ring.left + size / 2, y: p.ring.top + size / 2, r: size / 2 }
  const at = ringOf(size)

  // What the day says, and where a hand waits while it says nothing.
  const night = habits.slept(day)
  const latest = habits.latestOn(on)
  const wait = useMemo((): Night => { if (offers.sleep) return offers.sleep; const to = Math.min(510, latest); return { from: Math.min(60, to - 60), to } }, [offers.sleep, latest])
  const shownNight = night ?? wait
  const heavy = habits.heavy(day)
  const waitWeight = offers.weight ?? habits.trendOn(day) ?? (unit === 'kg' ? 70 : 154)
  const before = useMemo(() => spots.filter((s) => s.date < day && daysBetween(s.date, day) <= DAYS).map((s) => s.value), [spots, day])
  const number = { water: habits.amount('water', day), steps: habits.amount('steps', day) }
  const taken = dosesBy.get(day)
  // What is off your list now, but was taken that day, still stands there.
  const pills = useMemo(() => [...list.map((s) => ({ ...s, own: true })), ...[...(taken?.entries() ?? [])].filter(([id]) => !list.some((s) => s.id === id)).map(([id, d]) => ({ ...d[0], id, own: false }))], [list, taken])

  const said: Said =
    face === 'sleep' ? { what: face, ...shownNight, is: !!night, offered: live && !!offers.sleep }
      : face === 'weight' ? { what: face, value: heavy ?? waitWeight, before, is: heavy !== null, offered: offers.weight !== null }
        : face === 'supplements' ? { what: face, taken: pills.map((s) => !!taken?.has(s.id)) }
          : { what: face, value: number[face] || (live && offers[face]) || 0, is: !!number[face], offered: live && !!offers[face] }
  const is = said.what === 'supplements' ? false : said.is
  const hands = said.what === 'supplements' || !(is || live) ? [] : said.what === 'sleep' ? [said.from, said.to] : [said.value]
  const aim = face === 'sleep' || face === 'supplements' ? null : habits.aimOn(face, day)
  useLayoutEffect(() => {
    const scene: Scene = {
      said, turn, hands: hands.map((h) => shareOf(h, turn)), marks: marksOf(face, said.what === 'weight' ? said.value : 0, unit),
      aim: aim === null || (said.what === 'weight' && Math.abs(aim - said.value) > turn / 2) ? null : shareOf(aim, turn),
      usual: face === 'sleep' && night && usual && usual.nights >= 4 ? [shareOf(usual.from, turn), shareOf(usual.to, turn)] : null,
    }
    ring.current!.show(scene)
  })

  const fits = (n: Night) => n.to - n.from >= 60 && n.to - n.from <= ROUND && n.to >= 240 && n.to <= latest && n.from >= -360
  const where = (h: { x: number; y: number }) => shareAt(center, h.x, h.y)
  /** Takes hold of a hand, or of the whole night, and turns it. Without `part` it is the nearest, and a press alone goes there where a number is only counted. */
  const grab = (e: React.PointerEvent, part?: 0 | 1) => {
    if (e.button || !live || face === 'supplements') return
    e.stopPropagation()
    const what = face
    habits.setFace(what)
    let [last, sum] = [0, 0]
    const step = (h: { x: number; y: number }) => { const a = where(h); sum += turned(last, a); last = a; return sum * turn }
    const near = (i: number) => Math.abs(turned(shareOf(hands[i], turn), last))
    let [move, end]: [(by: number) => void, (moved: boolean, off: boolean) => void] = [() => {}, () => {}]
    let which = part ?? 0
    const start = () => {
      if (what === 'sleep') {
        const inside = part === undefined && night && turned(shareOf(night.from, turn) + (night.to - night.from) / turn / 2, last) ** 2 < ((night.to - night.from) / turn / 2) ** 2 && Math.min(near(0), near(1)) > 0.05
        which = part ?? (near(1) < near(0) ? 1 : 0)
        const was = shownNight
        const long = was.to - was.from
        let now: Night | null = null
        move = (by) => {
          by = Math.round(by / SNAPS.sleep) * SNAPS.sleep
          const from = inside ? clamp(was.from + by, Math.max(-360, 240 - long), latest - long) : which ? was.from : clamp(was.from + by, Math.max(-360, was.to - ROUND), was.to - 60)
          const to = inside ? from + long : which ? clamp(was.to + by, Math.max(240, was.from + 60), Math.min(latest, was.from + ROUND)) : was.to
          if (to <= from || (!now && from === was.from && to === was.to)) return
          now = { from, to }
          habits.rest(now, { done: false })
        }
        end = (_, off) => { if (now) habits.rest(off ? night : now) }
        ring.current!.hold(inside ? null : which)
        return
      }
      const was = what === 'weight' ? (heavy ?? waitWeight) : number[what] || offers[what] || 0
      const [least, most] = what === 'weight' ? LIMITS.weight[unit] : [0, LIMITS[what]]
      const snap = SNAPS[what]
      const set = (v: number | null, done: boolean) => (what === 'weight' ? habits.weigh(v, { done }) : habits.put(what, v ?? 0, { done }))
      let now: number | null = null
      // Only a number that was turned counts: a press on the ring never makes up a weight.
      move = (by) => { const v = clamp(Math.round((was + by) / snap) * snap, least, most); if (now === null && Math.abs(v - was) < snap / 2) return; now = v; set(v, false) }
      end = (moved, off) => {
        if (now !== null) return set(off ? (what === 'weight' ? heavy : number[what]) : now, true)
        if (moved || off || part !== undefined || what === 'weight') return
        const to = pressedOn(last, number[what], turn, snap * 5)
        if (to) set(Math.min(to, most), true)
      }
      ring.current!.hold(0)
    }
    setHeld(what)
    ;(e.currentTarget as HTMLElement).focus?.({ preventScroll: true })
    last = where(follow(e, k, field.current!, {
      move: (h) => move(step(h)),
      end: (moved, off) => { setHeld(null); ring.current?.hold(null); ring.current?.point(null); end(moved, off) },
    }))
    start()
  }
  const nudge = (e: React.KeyboardEvent, i: number) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (!by || !live) return
    e.preventDefault()
    e.stopPropagation()
    habits.setFace(face)
    const far = e.key === 'ArrowUp' || e.key === 'ArrowDown'
    if (face === 'sleep') { const n = { ...shownNight }; n[i ? 'to' : 'from'] += by * (far ? 60 : 15); if (fits(n)) habits.rest(n) }
    else if (face === 'weight') habits.weigh((heavy ?? waitWeight) + by * (far ? 1 : 0.1))
    else if (face !== 'supplements') habits.put(face, (number[face] || offers[face] || 0) + by * (face === 'water' ? (far ? 250 : 50) : far ? 1000 : 100))
  }
  const press = (id: string) => {
    const s = pills.find((x) => x.id === id)
    if (!live || !s) return
    habits.setFace('supplements')
    if (changing) { if (s.own) { setChanging(false); habits.edit(list.find((x) => x.id === id)!) } } else habits.mark([{ id, date: on }], !taken?.has(id))
  }
  /** Which part of what you take the pointer is over. */
  const partAt = (e: React.PointerEvent | React.MouseEvent) => { const r = field.current!.getBoundingClientRect(); return pills[Math.min(pills.length - 1, Math.floor(where({ x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }) * pills.length))] }
  const hover = (e: React.PointerEvent) => {
    if (held || e.pointerType === 'touch' || !live) return
    const r = field.current!.getBoundingClientRect()
    if (face === 'supplements') return setOver(partAt(e)?.id ?? null)
    ring.current!.point(where({ x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }))
  }
  const turnTo = (what: Ask) => {
    if (habits.hand) habits.setHand(null)
    habits.setFace(what)
    if (shows.some((s) => s.id === what)) habits.setShow(what as (typeof shows)[number]['id'])
  }

  const nightWords = (n: Night) => longText(n.to - n.from)
  const line = (what: Ask): { value: number | null; text: (v: number) => string; shown: string | null } => {
    if (what === 'sleep') return { value: night ? night.to - night.from : null, text: (v) => longText(Math.round(v)), shown: offers.sleep && nightWords(offers.sleep) }
    if (what === 'weight') return { value: heavy, text: (v) => `${weightText(v)} ${unit}`, shown: offers.weight === null ? null : `${weightText(offers.weight)} ${unit}` }
    if (what === 'water') return { value: number.water || null, text: (v) => mlText(held ? v : Math.round(v / 10) * 10), shown: offers.water === null ? null : mlText(offers.water) }
    if (what === 'steps') return { value: number.steps || null, text: (v) => Math.round(v).toLocaleString(), shown: offers.steps === null ? null : offers.steps.toLocaleString() }
    return { value: pills.length ? taken?.size ?? 0 : null, text: (v) => `${Math.round(v)} of ${Math.max(taken?.size ?? 0, habits.listed(day))}`, shown: null }
  }
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(habits.today, i - DAYS + 1 - habits.back)), [habits.today, habits.back])
  const valueOn = (what: Ask, date: string) => {
    if (what === 'sleep') { const n = habits.slept(date); return n && n.to - n.from }
    if (what === 'weight') return habits.weighed.has(date) || date === on ? habits.heavy(date) : null
    return (what === 'supplements' ? dosesBy.get(date)?.size : habits.amount(what, date)) || null
  }
  const tab = live ? 0 : -1
  const deg = 360 / Math.max(1, pills.length)
  const round = !small && pills.length <= 5
  const open = habits.untaken(on).length
  const grip = small ? 56 : 46
  const pillButton = (s: (typeof pills)[number], style?: CSSProperties) => {
    const had = !!taken?.has(s.id)
    const amount = amountText(s)
    return (
      <button
        key={s.id} type="button" className="ring-pill" data-pill={s.id} data-round={style ? '' : undefined} data-over={over === s.id || undefined} aria-pressed={changing ? undefined : had} disabled={!live || (changing && !s.own)} style={style}
        title={amount ? `${s.name}, ${amount}` : s.name} aria-label={changing ? `Change ${s.name}` : `${s.name}${amount ? `, ${amount}` : ''}${had ? ', taken' : ''}`} {...still} onPointerEnter={() => setOver(s.id)} onPointerLeave={() => setOver(null)} onClick={() => press(s.id)}
      ><b>{s.name}</b>{amount && (round || small) && <small>{amount}</small>}</button>
    )
  }
  const own = live && pills.length > 0 && (
    <>
      {!small && open > 1 && !changing && <button type="button" className="ring-act" data-took-all {...still} onClick={() => { habits.setFace('supplements'); habits.tookAll() }}>Took all</button>}
      <button type="button" className="ring-act" aria-pressed={changing} {...still} onClick={() => setChanging(!changing)}>{changing ? 'Done' : 'Change the list'}</button>
      <button type="button" className="ring-act" {...still} onClick={() => habits.edit(null)}>Add one</button>
    </>
  )
  const figure = (what: Num) => {
    const props = { habits, held: held === what, walk: true }
    if (what === 'sleep') return <SleepFigure {...props} />
    if (what === 'weight') return <WeightFigure {...props}>{live && heavy === null && <span className="times">{spots.length ? 'turn it, or type it' : small ? 'tap and type it' : 'click and type it'}</span>}</WeightFigure>
    if (what === 'water') return <WaterFigure {...props} />
    return <StepsFigure {...props}>{number.steps > 0 ? <span className="times">about {kmText(kmOf(number.steps))} km</span> : live && <button type="button" className="pour" aria-label="Add 1,000 steps" {...still} onClick={() => { habits.setFace('steps'); habits.put('steps', 1000) }}>+1,000</button>}</StepsFigure>
  }
  const tall = spots.length ? daysBetween(spots[0].date, habits.today) + 1 : 0
  const nothing = live && !is
  const foot =
    face === 'sleep' ? <span>{steadyText(usual) ?? (nothing ? 'Turn the moon and the sun, or type 1 to 9.' : '')}</span>
      : face === 'weight' ? (
        <>
          <span>{usuals4.weight ? `${usualText(usuals4.weight, weightText, true)} ${unit}` : nothing && !spots.length ? 'Once it is there, the next ones are a small turn away.' : ''}<Target habits={habits} what="weight" /></span>
          <Trend habits={habits} width={small ? 150 : 170} />
          {tall > 28 && (
            <span className="switch small" role="group" aria-label="How far back">
              <Thumb at={String(habits.span)} />
              {spans.filter((_, i) => !i || tall > spans[i - 1].days).map((s) => <button key={s.days} type="button" aria-pressed={habits.span === s.days} {...still} onClick={() => habits.setSpan(s.days)}>{s.name}</button>)}
            </span>
          )}
        </>
      )
        : face === 'supplements' ? (pills.length ? <>{small && <div className="ring-pills">{pills.map((s) => pillButton(s))}</div>}{own}</> : live && <button type="button" className="ring-act" {...still} onClick={() => habits.edit(null)}>What do you take? Add the first one</button>)
          : <><span>{usualText(usuals4[face], face === 'water' ? mlText : (n) => n.toLocaleString(), true) ?? (nothing ? (face === 'water' ? 'Turn it, or pour.' : 'Turn it, or type what your phone says.') : '')}<Target habits={habits} what={face} /></span>{face === 'steps' && count}</>

  return (
    <div ref={field} className="console" data-small={small || undefined} data-face={face} data-held={held ?? undefined} data-live={live || undefined} style={small ? { width: p.w, paddingTop: p.foot.top } : { width: p.w, height: p.h }}>
      <canvas ref={canvas} className="ring" aria-hidden="true" style={{ left: p.ring.left, top: p.ring.top, width: size, height: size }} />
      {(live || face !== 'supplements') && (
        <svg className="ring-band" width={p.w} height={p.h} aria-hidden="true">
          {live && <circle cx={center.x} cy={center.y} r={at.edge - 14 * sizeOf(size)} strokeWidth={58 * sizeOf(size)} data-press={face === 'supplements' || undefined} onPointerMove={hover} onPointerLeave={() => { if (!held) ring.current?.point(null); setOver(null) }} onPointerDown={(e) => grab(e)} onClick={(e) => { if (face === 'supplements' && pills.length) press(partAt(e).id) }} />}
        </svg>
      )}
      {live && hands.map((h, i) => {
        const [x, y] = spotOn(center, shareOf(h, turn), at.hand)
        const [name, least, most, text] = face === 'sleep' ? [i ? 'Up' : 'To bed', -360, latest, atText(h)] : face === 'weight' ? ['Weight', ...LIMITS.weight[unit], `${weightText(h)} ${unit}`] as const : [NAMES[face], 0, LIMITS[face as 'water' | 'steps'], face === 'water' ? mlText(h) : `${h.toLocaleString()} steps`] as const
        return (
          <span
            key={`${face}${i}`} className="ring-hand" role="slider" tabIndex={tab} data-arrows aria-label={name} aria-valuemin={least} aria-valuemax={most} aria-valuenow={h} aria-valuetext={is ? text : `${text}, not written down yet`}
            style={{ width: grip, height: grip, margin: -grip / 2, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }} onPointerEnter={() => { if (!held) ring.current?.point(shareOf(h, turn)) }} onPointerLeave={() => { if (!held) ring.current?.point(null) }} onPointerDown={(e) => grab(e, i as 0 | 1)} onKeyDown={(e) => nudge(e, i)}
          />
        )
      })}
      <section key={face} className="ring-mid" aria-label={NAMES[face]} style={{ left: center.x - size * 0.26, top: center.y - size * 0.2, width: size * 0.52, height: size * 0.4, '--big': `${Math.round(clamp(size * 0.128, 40, 72))}px` } as CSSProperties}>
        {face !== 'supplements' ? figure(face) : (
          <div className="figure-line">
            <h2>{NAMES.supplements}</h2>
            <span className="big" data-none={!pills.length || undefined}>{pills.length ? <Roll value={taken?.size ?? 0} text={line('supplements').text} /> : '–'}</span>
            {small && live && open > 1 && !changing ? <button type="button" className="pour" data-took-all {...still} onClick={() => { habits.setFace('supplements'); habits.tookAll() }}>Took all</button> : changing ? <span className="times">press one to change it</span> : null}
            {!small && !round && <div className="ring-pills">{pills.map((s) => pillButton(s))}</div>}
          </div>
        )}
      </section>
      {face === 'supplements' && round && pills.map((s, i) => { const [x, y] = spotOn(center, (i + 0.5) * deg / 360, at.edge - size * 0.172); return pillButton(s, { left: x, top: y }) })}

      <div className="ring-rows" role="group" aria-label="What the ring is" data-arrows style={{ ...(small ? {} : { left: p.rows.left, top: p.rows.top }), width: p.rows.width, '--row': `${p.row}px`, '--at': PARTS.indexOf(face) } as CSSProperties}>
        <i className="ring-rail" data-wet={face === 'water' || undefined} />
        {PARTS.map((what) => {
          const { value, text, shown } = line(what)
          const words = value !== null ? text(value) : live && shown ? `usually ${shown}` : 'nothing yet'
          return (
            <div key={what} className="ring-row" data-is={what} data-now={what === face || undefined}>
              <button
                type="button" aria-pressed={what === face} aria-label={`${NAMES[what]}: ${words}`} {...still} onClick={() => turnTo(what)}
                onKeyDown={(e) => {
                  const by = { ArrowDown: 1, ArrowUp: -1 }[e.key]
                  const to = by && PARTS[PARTS.indexOf(what) + by]
                  if (!to) return
                  e.preventDefault()
                  e.stopPropagation()
                  turnTo(to)
                  field.current!.querySelector<HTMLElement>(`[data-is='${to}'] > button`)?.focus({ preventScroll: true })
                }}
              >
                <small>{NAMES[what]}</small>
                <b data-shown={(value === null && live && !!shown) || undefined} data-none={(value === null && !(live && shown)) || undefined}>{value === null ? live && shown ? `~${shown}` : '–' : held === what ? text(value) : <Roll value={value} text={text} />}</b>
              </button>
              <Weeks4 what={what} values={days.map((d) => valueOn(what, d))} day={days.indexOf(day)} width={Math.round(p.rows.width * 0.46)} height={Math.round(p.row * 0.56)} k={k} awake={what === face} onDay={small || what !== face ? null : (i, done) => { if (done && i !== null) { habits.setHovered(null); habits.choose(days[i]) } else habits.setHovered(i === null ? null : days[i]) }} onPick={() => turnTo(what)} />
            </div>
          )
        })}
      </div>
      <div className="ring-foot" style={{ ...(small ? {} : { left: p.foot.left, top: p.foot.top }), width: p.foot.width, minHeight: p.foot.height }}>{foot}</div>
      {live && habits.editing && <div className="ring-editor" style={small ? undefined : { left: p.foot.left, bottom: p.h - p.foot.top + 4, width: p.foot.width }}><Editor habits={habits} /></div>}
    </div>
  )
}

/** The last four weeks of one line. On the line that is in the ring they stand up under your hand, and the whole page shows that day. */
function Weeks4({ what, values, day, width, height, k, awake, onDay, onPick }: { what: Ask; values: (number | null)[]; day: number; width: number; height: number; k: number; awake: boolean; onDay: ((i: number | null, done: boolean) => void) | null; onPick: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawn = useDrawn(canvas, (c) => new Strokes(c), width, height, k)
  useLayoutEffect(() => drawn.current!.show(heightsOf(values, what), day, what === 'water', awake))
  const x = (e: React.PointerEvent | React.MouseEvent) => { const r = canvas.current!.getBoundingClientRect(); return ((e.clientX - r.left) / (r.width || 1)) * width }
  const last = useRef<number | null>(null)
  const leave = () => { drawn.current?.point(null); if (last.current !== null) { last.current = null; onDay?.(null, false) } }
  return (
    <canvas
      ref={canvas} className="ring-weeks" aria-hidden="true" style={{ width, height }} data-awake={!!onDay || undefined}
      onPointerMove={(e) => { if (e.pointerType === 'touch') return; drawn.current!.point(x(e)); if (!onDay) return; const i = drawn.current!.at(x(e)); if (i !== last.current) { last.current = i; onDay(i, false) } }}
      onPointerLeave={leave} onClick={(e) => { if (!onDay) return onPick(); const i = drawn.current!.at(x(e)); last.current = null; onDay(i, true) }}
    />
  )
}

/** Where your weight has been going, beside the number. A click opens that day. */
function Trend({ habits, width }: { habits: Habits; width: number }) {
  const { spots, day, today, unit } = habits
  const [over, setOver] = useState<number | null>(null)
  const span = Math.max(28, Math.min(habits.span, spots.length ? daysBetween(spots[0].date, day) + 1 : 0))
  const line = useMemo(() => Array.from({ length: 41 }, (_, i) => { const date = addDays(day, Math.round((i / 40 - 1) * (span - 1))); return { date, is: habits.trendOn(date) } }), [habits.trendOn, day, span]) // eslint-disable-line react-hooks/exhaustive-deps
  const known = line.flatMap((p, i) => (p.is === null ? [] : [{ i, ...p, is: p.is }]))
  if (known.length < 2 || spots.length < 3) return null
  const height = 27
  const [low, high] = [Math.min(...known.map((p) => p.is)), Math.max(...known.map((p) => p.is))]
  const room = Math.max(high - low, unit === 'kg' ? 1.2 : 2.6)
  const x = (i: number) => 3 + (i / 40) * (width - 8)
  const y = (v: number) => height / 2 - ((v - (low + high) / 2) / room) * (height - 10)
  const change = known.at(-1)!.is - known[0].is
  const at = over === null ? null : known.reduce((a, b) => (Math.abs(b.i - over) < Math.abs(a.i - over) ? b : a))
  const words = at ? `${dayText(at.date, today)}, ${weightText(at.is)}` : `${Math.abs(change) < 0.05 ? 'As' : `${weightText(Math.abs(change))} ${unit} ${change < 0 ? 'less' : 'more'} than`} ${known[0].i ? 'at your first' : `${Math.round(span / 7)} weeks ago`}`
  const from = (e: React.PointerEvent | React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); return clamp(Math.round(((e.clientX - r.left) / r.width) * 40), 0, 40) }
  return (
    <button type="button" className="ring-trend" aria-label={`Your line: ${words}`} {...still} onPointerMove={(e) => setOver(from(e))} onPointerLeave={() => setOver(null)} onClick={(e) => e.detail && at && habits.look(at.date)}>
      <small>{words}</small>
      <svg width={width} height={height} aria-hidden="true">
        <path d={known.map((p, n) => `${n ? 'L' : 'M'}${x(p.i).toFixed(1)} ${y(p.is).toFixed(1)}`).join('')} />
        <circle cx={x((at ?? known.at(-1)!).i)} cy={y((at ?? known.at(-1)!).is)} r="3.6" />
      </svg>
    </button>
  )
}
