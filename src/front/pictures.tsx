import { Figure } from '../art/Figure'
import { SAMPLE } from './samples'
import { areaOf } from '../todos/words'
import { minutesOf } from '../health/workouts'
import { clamp, lerp, progress } from '../motion'
import { pictureUrl } from '../data/store'
import { beamsIn, daysIn, flowIn, nightsIn, rect, stairsIn, threadsIn } from './drawings'
import type { Facts } from './facts'
import { lengthOf, type FieldId } from './plan'
import type { World } from '../anything/world'

/* The drawing of each field, from the page it leads to. It is worked out for the room there is, so it is never only scaled. */

export interface Pic {
  world: World
  it: Facts
  /** The whole field, and how much of its top or foot the words take. */
  w: number
  h: number
  words: number
}
/** You, from the shoulders down. With room enough, from both sides. */
function Body({ it, w, h, words }: Pic) {
  const tall = h - words
  const both = progress(w, 460, 600) * progress(w / tall, 1.2, 1.6) * progress(tall, 190, 250)
  const s = Math.max(tall / 372, w / lerp(400, 800, both))
  const apart = 392
  const x = w / 2 - (both * apart * s) / 2
  const y = -92 * s
  const other = it.body.view === 'front' ? 'back' : 'front'
  return (
    <>
      <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(4)})`}><Figure view={it.body.view} tones={it.body.lit} /></g>
      {both > 0 && <g transform={`translate(${(x + apart * s).toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(4)})`}><Figure view={other} tones={it.body.lit} /></g>}
      <path className="ground" d={rect(-1, tall, w + 2, words + 2)} />
    </>
  )
}
function Flow({ it, w, h, words }: Pic) {
  const tall = h - words
  const f = flowIn(w, tall, it.plate.length ? it.plate : SAMPLE.meals)
  const sums = it.eaten.length > 0 && progress(w, 380, 460) * progress(tall, 130, 160)
  return (
    <g data-faint={!it.eaten.length || undefined}>
      {(['protein', 'carbs', 'fat'] as const).map((k) => <path key={k} className={`thread ${k}`} d={f[k]} strokeWidth={Math.max(1, f.step * 0.66)} />)}
      {!!sums && (['protein', 'carbs', 'fat'] as const).map((k) => f.ends[k] && f.ends[k].tall > 0 && <text key={k} x={w - 18} y={f.ends[k].y + f.ends[k].tall + 17} textAnchor="end" opacity={sums}>{`${Math.round(it.plate.reduce((n, m) => n + m[k], 0))} g ${k}`}</text>)}
    </g>
  )
}
export const glassOf = (w: number) => clamp(w * 0.2, 34, 150)
function Nights({ it, w, h, words }: Pic) {
  // A glass at the side, full when you drank what you want to.
  const water = it.empty ? 0 : it.water * h * 0.86
  const glass = glassOf(w)
  const nights = it.nights.some((n) => n !== null) ? it.nights : SAMPLE.nights
  const d = nightsIn(w, Math.max(30, (h - words - 14) / 0.8), nights)
  return (
    <>
      {water > 0 && <path className="water" d={rect(w - glass, h - water, glass + 2, water + 2)} />}
      <g transform="translate(0 3)" data-faint={it.empty || undefined}><path className="night" d={d.before} /><path className="night last" d={d.last} /></g>
    </>
  )
}
function Beams({ it, w, h, words }: Pic) {
  const tall = Math.max(10, h - words)
  const b = beamsIn(w, tall, it.beams.length ? it.beams : SAMPLE.beams)
  return (
    <g transform={`translate(0 ${h - tall})`} data-faint={!it.beams.length || undefined}>
      <path className="gone" d={b.gone} /><path className="open" d={b.open} /><path className="got" d={b.got} />
      {it.beams.length > 0 && b.tall > 16.5 && b.names.map((n) => {
        const inside = n.room > lengthOf(n.text) * 14 + 34
        return <text key={n.text} className={inside ? 'in' : ''} x={inside ? 22 : n.room + 14} y={n.y + 5} opacity={progress(b.tall, 16.5, 18)}>{n.text}</text>
      })}
    </g>
  )
}
function Steps({ world: { money }, w, h, words }: Pic) {
  const tall = Math.max(10, h - words)
  const real = money.stairs.steps.some((v) => v > 0)
  const s = stairsIn(w, tall, real ? money.stairs.steps : SAMPLE.steps, real ? money.stairs.days : 12)
  return <g transform={`translate(0 ${(h - tall).toFixed(1)})`} data-faint={!real || undefined}><path className="later" d={s.ahead} /><path className="flight" d={s.body} /><path className="rise" d={s.rises} /></g>
}
function Threads({ it, world: { today, outreach }, w, h, words }: Pic) {
  const tall = Math.max(10, h - words - 12)
  const t = threadsIn(w, tall, it.threads, it.waiting, today)
  const named = progress(w, 400, 480) * progress(t.each, 26, 34)
  if (!it.threads.length) return <g data-faint="">{SAMPLE.threads.map((from, i) => <path key={i} className="strand" d={`M${w * from} ${words + (tall * (i + 0.5)) / 5}H${w * 0.72}`} />)}</g>
  return (
    <g transform={`translate(0 ${words})`}>
      <path className="today" d={`M${t.now.toFixed(1)} ${-6}V${tall + 14}`} />
      {t.rows.map((r) => {
        const lead = outreach.leads.find((l) => l.id === r.id)!
        return (
          <g key={r.id} transform={`translate(0 ${r.y.toFixed(1)})`} data-waits={r.waits || undefined}>
            <path className="strand" d={r.strands} />
            {r.next !== null && <><path className="ahead" d={`M${t.now.toFixed(1)} 0H${r.next.toFixed(1)}`} /><circle className="next" cx={r.next} r={4.5} /></>}
            {r.knots.map((k, i) => <circle key={i} className={k.came ? 'came' : 'sent'} cx={k.x} r={k.came ? 6 : 4.5} />)}
            {r.waits && <circle className="waits" cx={t.now} r={8} />}
            {named > 0 && <text x={16} y={-9} opacity={named}>{lead.name}</text>}
          </g>
        )
      })}
    </g>
  )
}
/** Rows of days. Beside the words where there is room, and else under them. */
function Days({ it, w, h, words }: Pic) {
  const side = progress(w, 340, 362)
  const left = side * Math.min(w * 0.42, 250)
  const top = (1 - side) * words + side * 22
  const rows = daysIn(w - left, h - top - 22 * side, it.rows.length ? it.rows : SAMPLE.rows)
  return (
    <g transform={`translate(${left.toFixed(1)} ${top.toFixed(1)})`} data-faint={!it.rows.length || undefined}>
      {rows.map((r) => <g key={r.id} className={`days of-${r.area}`}><path className="none" d={r.none} /><path className="some" d={r.d} /></g>)}
    </g>
  )
}
/** The day fills the field from the left as it goes by. What has an hour stands on its lower edge. */
function Hours({ it, world, w, h }: Pic) {
  const { hour } = world
  const [from, to] = [6, 27]
  const x = (v: number) => (clamp(v, from, to) - from) / (to - from) * w
  const tall = clamp(h * 0.13, 28, 92)
  const foot = h - 28
  const { day } = it
  const { draft } = world.todos
  const all = [
    ...day.slots.filter((s) => !s.off).map((s) => ({ id: s.lesson.id, title: s.lesson.name, area: 'college', as: 'class', at: [s.from, s.to] as const })),
    ...day.blocks.map((b) => ({ id: b.id, title: b.title, area: b.area, as: b.did || b.todo?.done ? 'done' : 'open', at: (b.did ?? b.plan)! })),
    ...day.exams.filter((t) => t.time).map((t) => ({ id: t.id, title: t.text, area: 'college', as: 'open', at: [minutesOf(t.time!) / 60, minutesOf(t.time!) / 60 + 2] as const })),
    ...(draft?.time && draft.date === world.today ? [{ id: 'ghost', title: draft.text, area: areaOf(draft.kind), as: 'open', at: [minutesOf(draft.time) / 60, (minutesOf(draft.time) + (draft.minutes ?? 40)) / 60] as const }] : []),
  ].sort((a, b) => a.at[0] - b.at[0])
  const names = progress(w, 520, 540) * progress(tall, 34, 38)
  return (
    <>
      <path className="gone" d={rect(-1, -1, x(hour) + 1, h + 2)} />
      {all.map((b, i) => {
        const [l, r] = [x(b.at[0]), Math.max(x(b.at[1]), x(b.at[0]) + 7)]
        const room = (all[i + 1] ? x(all[i + 1].at[0]) : w - 12) - l
        const size = lengthOf(b.title) * 14.2
        return (
          <g key={b.id} className={`hour of-${b.area}`} data-as={b.as}>
            <path d={rect(l, foot - tall, r - l - 2, tall)} />
            {names > 0 && size < room - 6 && <text x={l + 1} y={foot - tall - 8} opacity={names}>{b.title}</text>}
          </g>
        )
      })}
      {!it.empty && <path className="now" d={rect(x(hour) - 1.5, foot - tall - 3, 3, tall + 3 + 28)} />}
      {[6, 9, 12, 15, 18, 21, 24].map((v) => <text key={v} className="tick" x={x(v) + (v === from ? 22 : 0)} y={h - 9} textAnchor={v === from ? 'start' : 'middle'} opacity={v % 6 ? progress(w, 540, 570) : (v === from ? x(hour) < 66 : Math.abs(x(v) - x(hour)) < 16) ? 0 : 1}>{v % 12 || 12}{v === 6 ? ' AM' : v === 12 || v === 24 ? (v === 12 ? ' PM' : ' AM') : ''}</text>)}
    </>
  )
}
const Hung = ({ world: { wall } }: Pic) => (wall.lit?.kind === 'picture' ? <image href={pictureUrl(wall.lit.picture!)} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" /> : null)

export const pictures: Record<FieldId, (p: Pic) => React.ReactNode> = {
  calendar: Hours, gym: Body, food: Flow, daily: Nights, wall: Hung, college: Beams, money: Steps, outreach: Threads, patterns: Days,
}
