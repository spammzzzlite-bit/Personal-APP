import type { World } from '../anything/world'
import { Figure } from '../art/Figure'
import { calendarStage, CLASSES, dayPlaces } from '../calendar/shapes'
import { beamPlaces } from '../college/beam'
import { dailyPlaces, HEADING, LITRES, roomFor } from '../daily/places'
import { pictureUrl } from '../data/store'
import { flowPlaces, layFlow } from '../food/bundles'
import { bodyPlaces, deskPlaces } from '../health/places'
import { minutesOf } from '../health/workouts'
import { hourX, type Stage } from '../layout'
import { plotOf } from '../money/flight'
import { clamp, lerp, progress } from '../motion'
import { patternPlaces, roomyRows } from '../patterns/places'
import { areaOf } from '../todos/words'
import { boxOf, lettering } from '../wall/pieces'
import { wallPlaces } from '../wall/places'
import { beamsIn, between, daysIn, endsIn, flowIn, hangIn, nightsIn, rect, rowsIn, stairsIn, threadsIn, type Hang, type Room } from './drawings'
import type { Facts } from '../front/facts'
import { lengthOf, type FieldId } from '../front/plan'
import { SAMPLE } from './samples'

/*
 * The drawing of each field, from the page it leads to. It is worked out for the room there is, so it is never only scaled.
 * On the way into a page it goes to where the page has the same thing, so that going in is one movement.
 */

/** How far a field is on its way to its page, and where the field stands on the screen. */
export interface Land { stage: Stage; t: number; dx: number; dy: number }
/** Something in your hand here, not saved yet. */
/** Where the days in Patterns begin, once there is room for them beside the words. */
const besideIn = (w: number) => progress(w, 340, 362)
const daysAt = (w: number) => Math.min(w * 0.45, 276)

export interface Held { what: 'water' | 'block'; id?: string; value: number }
export interface Pic {
  world: World
  it: Facts
  /** The whole field, and from where to where the drawing goes. */
  w: number
  h: number
  y0: number
  y1: number
  land: Land | null
  held: Held | null
}
const on = (land: Land | null, x: number, y: number, w: number, h: number): Room | null => land && { x: x - land.dx, y: y - land.dy, w, h }

/** You, from the shoulders down. With room enough, from both sides. */
function Body({ it, w, h, y0, y1, land }: Pic) {
  const tall = Math.max(40, y1 - y0)
  const t = land?.t ?? 0
  const both = progress(w, 600, 720) * progress(w / tall, 1.05, 1.4) * progress(tall, 190, 250)
  const s = Math.max(tall / 390, Math.min(w / lerp(370, 790, both), Math.max(tall / 270, 0.62)))
  const mine = (x: number) => ({ x, y: y0 + 6 + (800 - 88) * s, scale: s })
  const spots = [mine(w / 2 - both * 196 * s), mine(w / 2 + (1 - both) * w * 0.9 + both * 196 * s)]
  const there = land && bodyPlaces(land.stage)
  const views = it.body.view === 'front' ? (['front', 'back'] as const) : (['back', 'front'] as const)
  // On its way to its page the body is seen whole.
  const cover = lerp(y1, h, progress(t, 0, 0.3))
  return (
    <>
      {views.map((view, i) => {
        if (i && !both && !t) return null
        const [a, b] = [spots[i], there?.[view]]
        const p = b && land ? { x: lerp(a.x, b.x - land.dx, t), y: lerp(a.y, b.y - land.dy, t), scale: lerp(a.scale, b.scale, t) } : a
        return <g key={view} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.scale.toFixed(4)}) translate(0 -800)`}><Figure view={view} tones={it.body.lit} /></g>
      })}
      {cover < h && <path className="ground" d={rect(-1, cover, w + 2, h - cover + 2)} />}
    </>
  )
}

function Flow({ it, w, y0, y1, land }: Pic) {
  const tall = Math.max(30, y1 - y0)
  const t = land?.t ?? 0
  const plate = it.plate.length ? it.plate : SAMPLE.meals
  const at = endsIn({ x: 0, y: y0, w, h: tall }, plate)
  if (land && it.eaten.length) {
    const f = flowPlaces(land.stage)
    const l = layFlow(land.stage, it.eaten.map((m) => ({ key: m.id, foods: m.foods })), false, null)
    at.x0 = lerp(at.x0, f.left + f.x0 - land.dx, t)
    at.x1 = lerp(at.x1, f.left + f.x1 - land.dx, t)
    at.meals = at.meals.map((m, i) => ({ y: lerp(m.y, l.rows[i].y - land.dy, t), h: lerp(m.h, l.rows[i].tall, t) }))
    for (const k of ['protein', 'carbs', 'fat'] as const) at.ends[k] = { y: lerp(at.ends[k].y, l.tops[k] - land.dy, t), h: lerp(at.ends[k].h, l.talls[k], t) }
  }
  // With no room it would run through the words.
  const seen = t ? 1 : progress(y1 - y0, 34, 64)
  if (!seen) return null
  const f = flowIn(at, plate)
  const sums = it.eaten.length > 0 && !t && progress(w, 420, 480) * progress(tall, 130, 160)
  return (
    <g data-faint={!it.eaten.length || undefined} opacity={seen}>
      {(['protein', 'carbs', 'fat'] as const).map((k) => <path key={k} className={`thread ${k}`} d={f[k]} strokeWidth={Math.max(1, f.step * 0.7).toFixed(2)} />)}
      {!!sums && (['protein', 'carbs', 'fat'] as const).map((k) => at.ends[k].h > 0 && <text key={k} x={w - 22} y={at.ends[k].y + at.ends[k].h + 18} textAnchor="end" opacity={sums}>{`${Math.round(it.plate.reduce((n, m) => n + m[k], 0))} g ${k}`}</text>)}
    </g>
  )
}

export const glassOf = (w: number) => clamp(w * 0.2, 46, 150)
/** How high the water stands in Daily, in a glass as tall as this. */
export const levelOf = (ml: number, glass: number, h: number) => clamp(ml / glass) * h
/** How tall the glass is: up to the line the nights hang from. */
export const glassTall = (h: number) => h - 52
function Nights({ it, w, h, y0, y1, land, held }: Pic) {
  const t = land?.t ?? 0
  const nights = it.nights.some((x) => x !== null) ? it.nights : SAMPLE.nights
  const y = y0 + 2
  const hung = nightsIn({ x: 0, y, w, h: Math.max(26, (y1 - y - 10) / 0.9) }, nights)
  // A glass at the side, as full as you drank.
  const level = it.empty ? 0 : levelOf(held?.what === 'water' ? held.value : it.water, it.glass, glassTall(h))
  let pool: Room = { x: w - glassOf(w), y: h - level, w: glassOf(w) + 2, h: level + 2 }
  let line = y
  let long = [-4, w + 4]
  if (land) {
    const { sleep, glass, peg } = dailyPlaces(land.stage)
    const inset = 14
    // The same hours as on the page, where a night is about this long and this deep.
    const [first, end] = [-240, 14 * 60]
    const minute = (sleep.width - 2 * inset) / (end - first)
    const room = sleep.top + sleep.height - peg - 30
    const spot = (n: number, share: number): Hang => {
      const span = it.spans[n] ?? { from: 90, to: 90 + share * 600 }
      return { from: sleep.left + inset + (span.from - first) * minute - land.dx, to: sleep.left + inset + (span.to - first) * minute - land.dx, deep: Math.min(room, ((span.to - span.from) / 60) * Math.min(18, room / 11)) }
    }
    hung.forEach((n, i) => { if (n) { const p = spot(i, nights[i]!); hung[i] = { from: lerp(n.from, p.from, t), to: lerp(n.to, p.to, t), deep: lerp(n.deep, p.deep, t) } } })
    line = lerp(y, peg - land.dy, t)
    long = [lerp(-4, sleep.left - land.dx, t), lerp(w + 4, sleep.left + sleep.width - land.dx, t)]
    const [rim, floor] = [glass.top + HEADING + 16, glass.top + glass.height - 6]
    const full = (floor - rim) * Math.min(1, it.water / roomFor(Math.max(it.water, it.glass * 1.02), LITRES))
    pool = between(pool, on(land, glass.left + 14, floor - full, glass.width - 28, full), t)
  }
  const last = hung.at(-1)
  const loops = hung.slice(0, -1).filter((n) => n !== null)
  return (
    <>
      {level > 0 && <path className="water" d={rect(pool.x, pool.y, pool.w, pool.h)} />}
      <g data-faint={it.empty || undefined}>
        <path className="night" strokeWidth={lerp(4.5, 2, t)} d={`M${long[0].toFixed(1)} ${line.toFixed(1)}H${long[1].toFixed(1)}`} />
        {loops.length > 0 && <path className="night" strokeWidth={lerp(4.5, 1.6, t)} d={loops.map((n) => hangIn(n, line, t)).join('')} />}
        {last && <path className="night last" strokeWidth={lerp(7, 4, t)} d={hangIn(last, line, t)} />}
      </g>
    </>
  )
}

function Beams({ it, w, y0, y1, land }: Pic) {
  const rows = it.beams.length ? it.beams : SAMPLE.beams
  const t = land?.t ?? 0
  const own = { x: 0, y: y0, w, h: Math.max(10, y1 - y0) }
  const page = land && beamPlaces(land.stage, rows.length, -1)
  const room = between(own, page && on(land, page.x, page.top, page.width, own.h), t)
  const at = rowsIn(own, rows.length).map((r, i) => (page ? { y: lerp(r.y, page.rows[i].y + page.rows[i].beam - land.dy, t), h: lerp(r.h, page.rows[i].thick, t) } : r))
  const b = beamsIn(room, at, rows)
  return (
    <g data-faint={!it.beams.length || undefined}>
      <path className="gone" d={b.gone} /><path className="open" d={b.open} /><path className="got" d={b.got} />
      {it.beams.length > 0 && !t && w > 300 && b.names.map((n) => {
        const inside = n.room > lengthOf(n.text) * 14 + 34
        return n.tall > 16 && <text key={n.text} className={inside ? 'in' : ''} x={inside ? 22 : n.room + 14} y={n.y + 5} opacity={progress(n.tall, 16, 17.5)}>{n.text}</text>
      })}
    </g>
  )
}
function Steps({ world: { money }, w, y0, y1, land }: Pic) {
  const real = money.stairs.steps.some((v) => v > 0)
  const plot = land && plotOf(land.stage)
  const high = plot ? (plot.base - plot.top) / 1.03 : 0
  const room = between({ x: 0, y: y0, w, h: Math.max(10, y1 - y0) }, plot && on(land, plot.left, plot.base - high, plot.width, high), land?.t ?? 0)
  const s = stairsIn(room, real ? money.stairs.steps : SAMPLE.steps, real ? money.stairs.days : 12)
  return <g data-faint={!real || undefined}><path className="later" d={s.ahead} /><path className="flight" d={s.body} /><path className="rise" d={s.rises} /></g>
}
/** How wide the names on the page are, and where its first row begins and how tall one is. */
const PAGE = { names: 256, top: 66, least: 46, most: 66 }
function Threads({ it, world: { today, outreach }, w, y0, y1, land }: Pic) {
  const t = land?.t ?? 0
  const count = Math.max(1, it.threads.length)
  const own: Room = { x: 0, y: y0, w, h: Math.max(10, y1 - y0 - 12) }
  const free = land && deskPlaces(land.stage).free
  const row = free ? clamp((free.bottom - free.top - 100) / count, PAGE.least, PAGE.most) : 0
  const room = between(own, free && on(land, free.left + PAGE.names, free.top + PAGE.top, free.right - free.left - PAGE.names, row * count), t)
  if (!it.threads.length) return <g data-faint="">{SAMPLE.threads.map((from, i) => <path key={i} className="f-strand" d={`M${w * from} ${y0 + (own.h * (i + 0.5)) / 5}H${w * 0.72}`} />)}</g>
  const each = room.h / count
  const threads = threadsIn(room, lerp(clamp(each * 0.3, 3, 15), 5, t), it.threads, it.waiting, today)
  const named = t ? 0 : progress(w, 400, 480) * progress(each, 26, 34)
  return (
    <g transform={`translate(${room.x.toFixed(1)} ${room.y.toFixed(1)})`}>
      <path className="today" d={`M${threads.now.toFixed(1)} ${-6}V${(room.h + 14).toFixed(1)}`} />
      {threads.rows.map((r, i) => {
        const lead = outreach.leads.find((l) => l.id === r.id)!
        return (
          <g key={r.id} transform={`translate(0 ${((i + 0.5) * each).toFixed(1)})`} data-waits={r.waits || undefined}>
            <path className="f-strand" d={r.strands} />
            {r.next !== null && <><path className="ahead" d={`M${threads.now.toFixed(1)} 0H${r.next.toFixed(1)}`} /><circle className="next" cx={r.next} r={4.5} /></>}
            {r.knots.map((k, j) => <circle key={j} className={k.came ? 'came' : 'sent'} cx={k.x} r={k.came ? 6 : 4.5} />)}
            {r.waits && <circle className="waits" cx={threads.now} r={8} />}
            {named > 0.2 && <text x={22} y={-9} opacity={named}>{lead.name}</text>}
          </g>
        )
      })}
    </g>
  )
}
/** Rows of the last four weeks, one for everything you write down. On a small field they are beside the words. */
function Days({ it, world: { patterns }, w, h, y0, y1, land }: Pic) {
  const rows = it.rows.length ? it.rows : SAMPLE.rows
  const t = land?.t ?? 0
  const side = besideIn(w)
  const x = side * daysAt(w) + 22 * (1 - side)
  const own = { x, y: lerp(y0 + 4, 20, side), w: w - x, h: Math.max(20, lerp(y1 - y0 - 18, h - 36, side)) }
  const shown = patterns.shown
  const page = land && patternPlaces(land.stage, roomyRows(shown, patterns.live.state.q.rules, patterns.live.state.q.rules.length ? null : (patterns.way?.q.rules[0].row as (typeof shown)[number]) ?? null))
  const room = between(own, page && on(land, page.lane, 0, page.wide, 1), t)
  const at = rowsIn(own, rows.length, clamp(own.h * 0.035, 3, 10)).map((r, i) => {
    const lane = page?.lanes[shown.indexOf(rows[i].id as (typeof shown)[number])]
    return lane ? { y: lerp(r.y, lane.top + 5.5 - land!.dy, t), h: lerp(r.h, lane.high - 11, t) } : r
  })
  return <g data-faint={!it.rows.length || undefined}>{daysIn(room, at, rows).map((r) => <g key={r.id} className={`of-${r.area}`}><path className="none" d={r.none} /><path className="some" d={r.d} /></g>)}</g>
}

/** The hours along the Calendar's field, from edge to edge. */
export const HOURS = [6, 27] as const
export const hourAcross = (v: number, w: number) => ((clamp(v, ...HOURS) - HOURS[0]) / (HOURS[1] - HOURS[0])) * w
/** How tall a block stands on the lower edge, and how much is below it. */
export const blockTall = (h: number) => clamp(h * 0.14, 30, 96)
export const FOOT = 30
/** What has an hour today, in one row. */
export function blocksOf({ day }: Facts, { todos, today }: World) {
  const { draft } = todos
  return [
    ...day.slots.filter((s) => !s.off).map((s) => ({ id: s.lesson.id, title: s.lesson.name, area: 'college', as: 'class', at: [s.from, s.to] as const, todo: null })),
    ...day.blocks.map((b) => ({ id: b.id, title: b.title, area: b.area as string, as: b.did || b.todo?.done ? 'done' : 'open', at: (b.did ?? b.plan)!, todo: b.todo ?? null })),
    ...day.exams.filter((e) => e.time).map((e) => ({ id: e.id, title: e.text, area: 'college', as: 'open', at: [minutesOf(e.time!) / 60, minutesOf(e.time!) / 60 + (e.minutes ?? 120) / 60] as const, todo: null })),
    ...(draft?.time && draft.date === today ? [{ id: 'ghost', title: draft.text, area: areaOf(draft.kind), as: 'open', at: [minutesOf(draft.time) / 60, (minutesOf(draft.time) + (draft.minutes ?? 40)) / 60] as const, todo: null }] : []),
  ].sort((a, b) => a.at[0] - b.at[0])
}
/** The day fills the field from the left as it goes by. What has an hour stands on its lower edge. */
function Hours({ it, world, w, h, land, held }: Pic) {
  const { hour } = world
  const t = land?.t ?? 0
  const cal = land && calendarStage(land.stage, 'day')
  const x = (v: number) => (cal ? lerp(hourAcross(v, w), hourX(cal, v) - land!.dx, t) : hourAcross(v, w))
  const tall = blockTall(h)
  const foot = h - FOOT
  const all = blocksOf(it, world).map((b) => (held?.what === 'block' && held.id === b.id ? { ...b, at: [held.value, held.value + b.at[1] - b.at[0]] as const } : b)).sort((a, b) => a.at[0] - b.at[0])
  const names = t ? 0 : progress(w, 470, 500) * progress(tall, 34, 38)
  // With nothing on it, the day itself is the drawing: a ruler of hours.
  const bare = all.length < 2 && !t
  // Names stand on two lines when they are close together, so none is cut or left out for long.
  const ends = [-99, -99]
  const top = land && dayPlaces(land.stage).top
  return (
    <>
      <path className="gone" d={rect(-1, -1, x(hour) + 1, h + 2)} opacity={1 - t} />
      {bare && <path className="f-ruler" d={Array.from({ length: HOURS[1] - HOURS[0] - 1 }, (_, i) => HOURS[0] + 1 + i).map((v) => { const high = v % 3 ? tall * 0.5 : tall * 1.35; return rect(x(v) - 1, foot - high, 2, high) }).join('')} />}
      {all.map((b) => {
        const [l, r] = [x(b.at[0]), Math.max(x(b.at[1]), x(b.at[0]) + 8)]
        const title = b.title.length > 26 ? `${b.title.slice(0, 25).trimEnd()}…` : b.title
        const size = lengthOf(title) * 14.4
        const line = l > ends[0] + 10 ? 0 : l > ends[1] + 10 ? 1 : -1
        const mine = held?.what === 'block' && held.id === b.id
        const shown = names > 0 && !mine && line >= 0 && l + size < w - 8
        if (shown) ends[line] = l + size
        const y = top !== null ? lerp(foot - tall, top + (b.as === 'class' ? 7 : CLASSES + 5) - land!.dy, t) : foot - tall
        return (
          <g key={b.id} className={`hour of-${b.area}`} data-as={b.as} data-held={mine || undefined}>
            <path d={rect(l, y, r - l - 2, lerp(tall, 44, t))} />
            {shown && <text x={l + 1} y={foot - tall - 9 - line * 19} opacity={names}>{title}</text>}
          </g>
        )
      })}
      {!it.empty && !t && <path className="now" d={rect(x(hour) - 1.5, foot - tall - 3, 3, tall + 3 + FOOT)} />}
      {!t && w > 300 && [6, 9, 12, 15, 18, 21, 24].map((v) => {
        const at = v === 6 ? 22 : x(v)
        // Never under the mark of now.
        const near = !it.empty && x(hour) > at - (v === 6 ? 6 : 24) && x(hour) < at + (v === 6 ? 44 : 24)
        return <text key={v} className="tick" x={at} y={h - 10} textAnchor={v === 6 ? 'start' : 'middle'} opacity={near ? 0 : v % 6 ? progress(w, 512, 524) : 1}>{v % 12 || 12}{v === 6 ? ' AM' : v === 12 ? ' PM' : v === 24 ? ' AM' : ''}</text>
      })}
    </>
  )
}

/** The others on your wall hang there as small posters, as large as they are beside each other. */
function Hung({ world: { wall }, w, h, y0, y1, land }: Pic) {
  if (land && wall.lit) {
    // Going in, the one of today comes forward to where it stands on its page.
    const { front } = wallPlaces(land.stage)
    const box = boxOf(wall.lit)
    const k = Math.min(front.w / box.w, front.h / box.h)
    const at = between({ x: 0, y: 0, w, h }, on(land, front.x - (box.w * k) / 2, front.y - (box.h * k) / 2, box.w * k, box.h * k), land.t)
    const { size, lines } = lettering(wall.lit.text)
    return (
      <g className="poster front-one">
        <path d={rect(at.x, at.y, at.w, at.h)} />
        {wall.lit.picture ? <image href={pictureUrl(wall.lit.picture)} x={at.x} y={at.y} width={at.w} height={at.h} preserveAspectRatio="xMidYMid slice" /> : lines.map((l, n) => <text key={n} x={at.x + 24 * k} y={at.y + at.h - (24 + (lines.length - 1 - n) * size * 1.08 + size * 0.22) * k} fontSize={size * k} opacity={progress(land.t, 0.45, 0.9)}>{l}</text>)}
      </g>
    )
  }
  if (wall.lit?.kind === 'picture') return <image href={pictureUrl(wall.lit.picture!)} width={w} height={h} preserveAspectRatio="xMidYMid slice" />
  const others = wall.pieces.filter((p) => p !== wall.lit).slice(0, 6)
  const room = y1 - y0 - 20
  if (room < 34) return null
  // The only one hangs there itself, with the words on it.
  if (wall.lit && !others.length) return <g className="poster"><path d={rect(11, y0 + 2, w - 22, h - y0 - 13)} /></g>
  const boxes = others.length ? others.map(boxOf) : wall.lit ? [] : SAMPLE.pieces
  const gap = 12
  const wide = (n: number) => boxes.slice(0, n).reduce((sum, b) => sum + b.w, 0)
  // As many as can still be read beside each other.
  let count = boxes.length
  const scale = () => Math.min(room / Math.max(1, ...boxes.slice(0, count).map((b) => b.h)), 1.3, (w - 44 - gap * (count - 1)) / Math.max(1, wide(count)))
  while (count > 1 && scale() < 0.42) count--
  const k = scale()
  let x = 22
  return (
    <>
      {boxes.slice(0, count).map((b, i) => {
        const at = x
        x += b.w * k + gap
        const p = others[i]
        const { size, lines } = p?.kind === 'line' || p?.kind === 'postcard' ? lettering(p.text) : { size: 0, lines: [] }
        return (
          <g key={i} className={i % 2 ? 'poster other' : 'poster'} transform={`translate(${at.toFixed(1)} ${y0 + 2}) scale(${k.toFixed(4)})`}>
            {p?.kind === 'picture' ? <image href={pictureUrl(p.picture!)} width={b.w} height={b.h} preserveAspectRatio="xMidYMid slice" /> : <path d={rect(0, 0, b.w, b.h)} />}
            {size * k > 10 && lines.map((l, n) => <text key={n} x={20} y={b.h - 22 - (lines.length - 1 - n) * size * 1.06} fontSize={size}>{l}</text>)}
          </g>
        )
      })}
    </>
  )
}

export const pictures: Record<FieldId, (p: Pic) => React.ReactNode> = {
  calendar: Hours, gym: Body, food: Flow, daily: Nights, wall: Hung, college: Beams, money: Steps, outreach: Threads, patterns: Days,
}
