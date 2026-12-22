import { useMemo, useRef } from 'react'
import { clamp, useFrame } from '../motion'
import type { IllustrationProps } from './types'

const PAPER = '#E9ECE8'
const INK = '#141A17'

// Everything below is in shelf units: 560 units fill the artwork's height, y points up.
const R = 54
const T = 19
/** How far each coin tips towards the viewer when it lies flat. */
const TILT = 0.27
const FIRST = 76
const SPACING = 134
const GROUND = 34
const GRAVITY = 2100
const LIMIT = 23
/** Coins in each stack when nobody is touching them. */
const HOME = [8, 14, 6, 18, 10, 5, 15, 9, 12, 5, 17, 8, 11]
/** Coins hanging in the air above the piles: position, tilt and spin. They join in on hover. */
const AIR = [
  [64, 330, 1.15, -0.35], [150, 452, 0.62, 0.4], [262, 372, 1.38, 0.2], [318, 500, 0.95, -0.55],
  [398, 440, 0.5, 0.3], [586, 392, 1.2, -0.3], [668, 494, 0.8, 0.5], [742, 300, 1.3, 0.15],
  [822, 452, 0.55, -0.4], [1010, 420, 1.1, 0.35], [1118, 330, 0.7, -0.25], [1236, 480, 1.25, 0.3],
  [1330, 380, 0.6, 0.45], [1560, 430, 1.15, -0.3],
] as const
/** Which coins are red, so the stacks do not look cloned. */
const RED_EVERY = 5

type State = 'floating' | 'stacked' | 'hopping' | 'falling' | 'lying'

interface Coin {
  i: number
  state: State
  column: number
  level: number
  x: number
  y: number
  vx: number
  vy: number
  /** Tumble around the horizontal axis: 0 is edge-on, 90 degrees shows the face. */
  tip: number
  vtip: number
  /** Spin in the plane of the screen. */
  spin: number
  vspin: number
  /** Forward offset of a coin lying on the ground. */
  depth: number
  bounces: number
  from: { x: number; y: number; tip: number; spin: number; depth: number }
  t: number
  dirty: boolean
}

interface Column {
  coins: Coin[]
  incoming: number
  lean: number
  vlean: number
  /** Direction of the current fall, or 0 while standing. */
  falling: number
  /** The cursor has to move again before a fallen stack is rebuilt. */
  waiting: boolean
}

const columnX = (c: number) => FIRST + c * SPACING
const levelY = (k: number) => (k + 0.5) * T
const TAU = Math.PI * 2

/** Height of a coin's centre when it touches the ground at its current angle. */
function contact(coin: Coin) {
  const thick = (T / 2) * Math.abs(Math.cos(coin.tip))
  const upright = (R * Math.abs(Math.sin(coin.tip)) + thick) * Math.cos(coin.spin)
  const flat = R * Math.sin(TILT) + (T / 2) * Math.cos(TILT)
  return T / 2 + Math.max(0, Math.hypot(R * Math.sin(coin.spin), upright) - flat)
}

/** Hand-placed look: each coin sits a hair off centre. */
const jitter = (i: number) => (((i * 37) % 11) - 5) * 0.62

function build() {
  const coins: Coin[] = []
  const columns: Column[] = HOME.map((count, c) => {
    const stack: Coin[] = []
    for (let k = 0; k < count; k++) {
      const i = coins.length
      const coin: Coin = {
        i, state: 'stacked', column: c, level: k, x: columnX(c) + jitter(i), y: levelY(k),
        vx: 0, vy: 0, tip: TILT, vtip: 0, spin: 0, vspin: 0, depth: 0, bounces: 0,
        from: { x: 0, y: 0, tip: 0, spin: 0, depth: 0 }, t: 0, dirty: true,
      }
      coins.push(coin)
      stack.push(coin)
    }
    return { coins: stack, incoming: 0, lean: 0, vlean: 0, falling: 0, waiting: false }
  })
  AIR.forEach(([x, y, tip, spin], n) => {
    coins.push({
      i: coins.length, state: 'floating', column: -1, level: n, x, y,
      vx: 0, vy: 0, tip, vtip: 0, spin, vspin: 0, depth: 0, bounces: 0,
      from: { x: 0, y: 0, tip: 0, spin: 0, depth: 0 }, t: 0, dirty: true,
    })
  })
  const air: boolean[] = AIR.map(() => true)
  return { air, coins, columns, clock: 0, sweep: 0, px: 0, py: 0, seen: false }
}

/** Side wall, reeding and face of a coin at any tilt, as flat shapes. */
function draw(node: SVGGElement, coin: Coin) {
  const s = Math.sin(coin.tip)
  const c = Math.cos(coin.tip)
  const ry = Math.max(0.6, R * Math.abs(s))
  const half = (T / 2) * Math.abs(c)
  const up = s * c >= 0 ? -1 : 1
  const [wall, reed, face, beads, numeral] = node.children
  wall.setAttribute(
    'd',
    `M${-R} ${-half}A${R} ${ry} 0 0 1 ${R} ${-half}V${half}A${R} ${ry} 0 0 1 ${-R} ${half}Z`,
  )
  let d = ''
  for (let k = 1; k < 26; k++) {
    const a = (k / 26) * Math.PI
    const x = R * Math.cos(a)
    const y = ry * Math.sin(a) * -up
    d += `M${x.toFixed(1)} ${(y - half + 2).toFixed(1)}V${(y + half - 2).toFixed(1)}`
  }
  reed.setAttribute('d', half > 3.5 ? d : '')
  const transform = `translate(0 ${up * half}) scale(1 ${ry / R})`
  face.setAttribute('transform', transform)
  beads.setAttribute('transform', transform)
  numeral.setAttribute('transform', transform)
  node.setAttribute(
    'transform',
    `translate(${coin.x.toFixed(2)} ${(coin.depth - coin.y).toFixed(2)}) rotate(${((coin.spin * 180) / Math.PI).toFixed(2)})`,
  )
}

export function Coins({ read, pointer, active, reduced }: IllustrationProps) {
  const world = useRef<ReturnType<typeof build>>(null)
  world.current ??= build()
  const count = useMemo(() => HOME.reduce((a, b) => a + b, 0) + AIR.length, [])
  const root = useRef<SVGGElement>(null)
  const nodes = useRef<(SVGGElement | null)[]>([])
  const last = useRef('')

  useFrame((dt) => {
    const sim = world.current!
    const { coins, columns } = sim
    const { w, h, floor } = read()
    const scale = h / 560
    const pose = `${h.toFixed(2)}`
    if (pose !== last.current) {
      last.current = pose
      root.current?.setAttribute('transform', `translate(0 ${floor - GROUND * scale}) scale(${scale})`)
    }
    const right = w / scale

    const land = (coin: Coin) => {
      if (coin.column < 0) {
        coin.state = 'floating'
        return
      }
      const column = columns[coin.column]
      column.incoming--
      coin.level = column.coins.length
      column.coins.push(coin)
      coin.state = 'stacked'
      coin.tip = TILT
      coin.spin = 0
      coin.depth = 0
      coin.dirty = true
      column.vlean += ((coin.i % 2) * 2 - 1) * column.coins.length * 1.1
    }

    const hop = (coin: Coin, c: number) => {
      if (coin.state === 'stacked') columns[coin.column].coins.pop()
      if (coin.state === 'floating') sim.air[coin.level] = false
      coin.from = { x: coin.x, y: coin.y, tip: coin.tip, spin: coin.spin, depth: coin.depth }
      coin.state = 'hopping'
      coin.column = c
      coin.level = columns[c].coins.length + columns[c].incoming
      coin.t = 0
      columns[c].incoming++
      const node = nodes.current[coin.i]
      // Drawn last, so it lands on top of the stack it is heading for.
      node?.parentNode?.appendChild(node)
      if (reduced) {
        coin.x = columnX(c) + jitter(coin.i)
        coin.y = levelY(coin.level)
        land(coin)
      }
    }

    /** Sends a coin back up to an empty place in the air. */
    const lift = (coin: Coin, place: number) => {
      if (coin.state === 'stacked') columns[coin.column].coins.pop()
      coin.from = { x: coin.x, y: coin.y, tip: coin.tip, spin: coin.spin, depth: coin.depth }
      coin.state = 'hopping'
      coin.column = -1
      coin.level = place
      coin.t = 0
      sim.air[place] = true
      const node = nodes.current[coin.i]
      node?.parentNode?.appendChild(node)
      if (reduced) {
        const [x, y, tip, spin] = AIR[place]
        Object.assign(coin, { x, y, tip, spin, depth: 0, dirty: true })
        land(coin)
      }
    }

    const release = (c: number) => {
      const column = columns[c]
      const direction = column.falling
      const keep = 2
      column.coins.splice(keep).forEach((coin, n) => {
        coin.state = 'falling'
        coin.bounces = 0
        coin.vx = direction * (60 + n * 34) + (((coin.i * 53) % 90) - 45)
        coin.vy = -20 + ((coin.i * 29) % 120)
        coin.vspin = direction * (2.4 + ((coin.i * 17) % 40) / 10)
        coin.vtip = (((coin.i * 31) % 100) / 100 - 0.35) * 13
      })
      for (const coin of coins) {
        if (coin.state !== 'hopping' || coin.column !== c) continue
        coin.state = 'falling'
        coin.bounces = 0
        coin.vx = direction * 120
        coin.vy = 60
        coin.vspin = direction * 5
        coin.vtip = 6
      }
      column.incoming = 0
      column.falling = 0
      column.lean = 0
      column.vlean = 0
      column.waiting = true
    }

    // Nearest free coin to column c: ones on the ground first, then the tops of other stacks.
    const nearest = (c: number, spare: (column: Column, index: number) => boolean) => {
      let best: Coin | null = null
      let cost = Infinity
      const x = columnX(c)
      for (const coin of coins) {
        const floating = coin.state === 'floating' && active && coin.x < right
        if (coin.state !== 'lying' && !floating) continue
        const d = Math.abs(coin.x - x)
        if (d < cost) [best, cost] = [coin, d]
      }
      columns.forEach((other, i) => {
        if (i === c || other.falling || !other.coins.length || other.incoming || !spare(other, i)) return
        const d = Math.abs(columnX(i) - x) + 190
        if (d < cost) [best, cost] = [other.coins[other.coins.length - 1], d]
      })
      return best as Coin | null
    }

    let p = pointer()
    let scripted = false
    if (active && !p) {
      // With the keyboard, build the second stack up to a fixed height.
      p = { x: columnX(1) * scale, y: floor - (GROUND + T * 19.4) * scale }
      scripted = true
    }

    sim.clock += dt
    if (active && p) {
      const x = p.x / scale
      const y = (floor - p.y) / scale - GROUND
      const speed = sim.seen ? (x - sim.px) / Math.max(dt, 0.004) : 0
      const travelled = sim.seen ? Math.hypot(x - sim.px, y - sim.py) : 0

      const visible = Math.max(1, Math.floor((right - FIRST) / SPACING + 1.35))
      const c = clamp(Math.round((x - FIRST) / SPACING), 0, Math.min(columns.length, visible) - 1)
      if (travelled > 3) columns.forEach((k) => (k.waiting = false))

      // A quick sideways swipe through a tall stack knocks it over.
      if (!reduced && !scripted && sim.seen && Math.abs(speed) > 1500) {
        columns.forEach((column, i) => {
          const at = columnX(i)
          const crossed = (sim.px - at) * (x - at) <= 0
          const height = column.coins.length * T
          if (crossed && !column.falling && column.coins.length > 5 && y < height + T && y > T) {
            column.falling = Math.sign(speed)
            column.vlean = Math.sign(speed) * 160
          }
        })
      }

      const column = columns[c]
      const wanted = clamp(Math.floor(y / T) + 1, 2, LIMIT)
      const total = column.coins.length + column.incoming
      if (!column.falling && !column.waiting && total < wanted && sim.clock > 0.062) {
        sim.clock = 0
        const source = nearest(c, (other, i) => other.coins.length > 2 && i < visible + 1)
        if (source) hop(source, c)
      }
      if (!reduced && !scripted && !column.falling && column.coins.length >= LIMIT) {
        column.falling = x >= columnX(c) ? -1 : 1
        column.vlean = column.falling * 14
      }
      sim.px = x
      sim.py = y
      sim.seen = true
    } else {
      sim.seen = false
      // Left alone, the coins tidy themselves back into their usual stacks.
      if (sim.clock > 0.034) {
        const c = columns.findIndex((k, i) => !k.falling && k.coins.length + k.incoming < HOME[i])
        if (c >= 0) {
          sim.clock = 0
          const source = nearest(c, (other, i) => other.coins.length > HOME[i])
          if (source) hop(source, c)
        } else {
          // Piles are right again: whatever is left over goes back up into the air.
          const place = sim.air.indexOf(false)
          if (place >= 0) {
            const spare =
              coins.find((k) => k.state === 'lying') ??
              columns.find((k, i) => !k.falling && !k.incoming && k.coins.length > HOME[i])?.coins.at(-1)
            if (spare) {
              sim.clock = 0
              lift(spare, place)
            }
          }
        }
      }
    }

    columns.forEach((column, c) => {
      const size = column.coins.length
      if (column.falling) {
        // An inverted pendulum: slow to tip, then all at once.
        column.vlean += (column.falling * 90 + column.lean * 26) * dt
      } else if (column.lean !== 0 || column.vlean !== 0) {
        column.vlean += (-column.lean * 210 - column.vlean * 7) * dt
        if (Math.abs(column.lean) < 0.05 && Math.abs(column.vlean) < 0.5) column.lean = column.vlean = 0
      } else {
        for (const coin of column.coins) if (coin.dirty) coin.x = columnX(c) + jitter(coin.i)
        return
      }
      column.lean += column.vlean * dt
      const bend = size > 1 ? column.lean : 0
      column.coins.forEach((coin, k) => {
        const f = size > 1 ? k / (size - 1) : 0
        coin.x = columnX(c) + jitter(coin.i) + bend * f * f
        coin.y = levelY(k) - (Math.abs(bend) * f * f * 0.12)
        coin.spin = (bend * f) / 260
        coin.dirty = true
      })
      if (column.falling && Math.abs(column.lean) > R * 1.5) release(c)
    })

    for (const coin of coins) {
      if (coin.state === 'hopping') {
        const rising = coin.column < 0
        const spot = AIR[coin.level]
        const tx = rising ? spot[0] : columnX(coin.column) + jitter(coin.i)
        const ty = rising ? spot[1] : levelY(coin.level)
        const { from } = coin
        const time = 0.3 + Math.abs(tx - from.x) / 2600
        coin.t = Math.min(1, coin.t + dt / time)
        const t = coin.t
        const e = t * t * (3 - 2 * t)
        const apex = Math.max(from.y, ty) + (rising ? 12 : 46)
        coin.x = from.x + (tx - from.x) * e
        // Up from the start, down onto the target, meeting at the apex.
        const split = 0.45
        coin.y =
          t < split
            ? from.y + (apex - from.y) * (1 - (1 - t / split) ** 2)
            : apex + (ty - apex) * ((t - split) / (1 - split)) ** 2
        const turns = Math.sign(tx - from.x || 1) * Math.PI
        const settled = TILT + Math.round((from.tip - TILT) / Math.PI) * Math.PI
        const endTip = rising ? spot[2] + Math.round((from.tip - spot[2]) / Math.PI) * Math.PI : settled + turns
        coin.tip = from.tip + (endTip - from.tip) * e
        coin.spin = from.spin + ((rising ? spot[3] : 0) - from.spin) * e
        coin.depth = from.depth * (1 - e)
        coin.dirty = true
        if (t === 1) land(coin)
      } else if (coin.state === 'falling') {
        coin.vy -= GRAVITY * dt
        coin.x += coin.vx * dt
        coin.y += coin.vy * dt
        coin.spin += coin.vspin * dt
        coin.tip += coin.vtip * dt
        coin.dirty = true
        const lo = R * 0.9
        const hi = Math.max(lo + 1, right - R * 0.9)
        if (coin.x < lo || coin.x > hi) {
          coin.x = clamp(coin.x, lo, hi)
          coin.vx *= -0.45
        }
        const touch = contact(coin)
        if (coin.y < touch && coin.vy < 0) {
          coin.y = touch
          coin.vy *= -0.34
          coin.vx *= 0.62
          coin.vspin *= 0.45
          coin.vtip *= 0.5
          coin.bounces++
          if (coin.bounces > 2 || coin.vy < 60) {
            coin.state = 'lying'
            coin.vy = 0
          }
        }
      } else if (coin.state === 'lying') {
        // Rock flat like a dropped coin and slide to a stop.
        const flatSpin = Math.round(coin.spin / TAU) * TAU
        const flatTip = Math.round((coin.tip - TILT) / Math.PI) * Math.PI + TILT
        const depth = (coin.i * 7) % 19
        const rest =
          Math.abs(coin.vx) + Math.abs(coin.vspin) + Math.abs(coin.vtip) < 0.1 &&
          Math.abs(coin.spin - flatSpin) + Math.abs(coin.tip - flatTip) < 0.01 &&
          Math.abs(coin.depth - depth) < 0.1
        if (!rest) {
          coin.vspin += ((flatSpin - coin.spin) * 190 - coin.vspin * 15) * dt
          coin.vtip += ((flatTip - coin.tip) * 190 - coin.vtip * 13) * dt
          coin.spin += coin.vspin * dt
          coin.tip += coin.vtip * dt
          coin.vx *= Math.exp(-5 * dt)
          coin.x = clamp(coin.x + coin.vx * dt, R * 0.9, Math.max(R, right - R * 0.9))
          coin.y = contact(coin)
          coin.depth += (depth - coin.depth) * (1 - Math.exp(-9 * dt))
          coin.dirty = true
        }
      }
      if (coin.dirty) {
        const node = nodes.current[coin.i]
        if (node) draw(node, coin)
        coin.dirty = false
      }
    }
  })

  return (
    <g ref={root}>
      <rect x={-10} y={T / 2 - 4} width={6000} height={400} fill={INK} />
      <g>
        {Array.from({ length: count }, (_, i) => {
          const metal = i % RED_EVERY === 2 ? '#E5482F' : PAPER
          return (
            <g
              key={i}
              ref={(el) => {
                nodes.current[i] = el
              }}
            >
              <path fill={metal} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
              <path fill="none" stroke={INK} strokeWidth={1.5} />
              <circle r={R} fill={metal} stroke={INK} strokeWidth={2.4} />
              <circle r={R - 9} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeDasharray={`0 ${((R - 9) * TAU) / 28}`} />
              <path d="M-15 -17L4 -30H10V20H20V30H-16V20H-5V-13L-15 -7Z" fill={INK} />
            </g>
          )
        })}
      </g>
    </g>
  )
}
