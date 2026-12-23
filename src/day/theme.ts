/**
 * The app's colours are a function of the time. Four designed palettes sit at fixed hours and
 * everything between them is blended in OKLCH, so the shift is gradual and never muddy.
 */
import { LAST } from '../data/dates'

type Lch = readonly [l: number, c: number, h: number]

interface Palette {
  sky: Lch
  haze: Lch
  sun: Lch
  paper: Lch
  /** The two text colours; each surface takes whichever reads better on it. */
  dark: Lch
  light: Lch
  health: Lch
  college: Lch
  calendar: Lch
  money: Lch
  /** A small warm accent. */
  heat: Lch
  /** Health's own scenery: the disc behind the body, two ridges, and the mirror. */
  disc: Lch
  ridge: Lch
  ridge2: Lch
  glass: Lch
  /** The body: resting muscle, skin, and the ink around them. */
  flesh: Lch
  skin: Lch
  ink: Lch
  /** How a trained muscle cools: today, yesterday, and so on to four days ago. */
  c0: Lch
  c1: Lch
  c2: Lch
  c3: Lch
  c4: Lch
  /** The jars in Food, and the beads in them. */
  jar: Lch
  protein: Lch
  carbs: Lch
  fat: Lch
  /** Steps: the mountains of the last weeks, and the hill you walk up. */
  range: Lch
  knoll: Lch
  /** How far each area's darker and lighter shades sit from its base. */
  step: number
}

type Period = 'morning' | 'afternoon' | 'evening' | 'night'

const palettes: Record<Period, Palette> = {
  // Fresh: pale, cool air and soft pigments.
  morning: {
    sky: [0.95, 0.026, 185], haze: [0.89, 0.04, 180], sun: [0.9, 0.12, 95],
    paper: [0.985, 0.008, 150], dark: [0.22, 0.035, 200], light: [0.99, 0.005, 150],
    health: [0.75, 0.125, 32], college: [0.74, 0.095, 262], calendar: [0.81, 0.095, 165], money: [0.88, 0.125, 94],
    heat: [0.89, 0.12, 82], step: 0.085,
    disc: [0.9, 0.09, 75], ridge: [0.7, 0.15, 8], ridge2: [0.62, 0.16, 356], glass: [0.93, 0.045, 195],
    flesh: [0.5, 0.085, 340], skin: [0.68, 0.075, 350], ink: [0.25, 0.055, 335],
    c0: [0.93, 0.15, 98], c1: [0.83, 0.15, 66], c2: [0.73, 0.17, 18], c3: [0.64, 0.17, 352], c4: [0.57, 0.14, 325],
    jar: [0.36, 0.075, 350], protein: [0.78, 0.13, 24], carbs: [0.87, 0.13, 88], fat: [0.77, 0.13, 130],
    range: [0.68, 0.125, 338], knoll: [0.55, 0.13, 318],
  },
  // Bright: full daylight, strongest colour.
  afternoon: {
    sky: [0.92, 0.055, 225], haze: [0.84, 0.075, 215], sun: [0.965, 0.085, 100],
    paper: [0.985, 0.008, 95], dark: [0.2, 0.035, 230], light: [0.985, 0.006, 95],
    health: [0.68, 0.19, 33], college: [0.472, 0.2, 264], calendar: [0.74, 0.15, 158], money: [0.86, 0.17, 88],
    heat: [0.88, 0.145, 82], step: 0.09,
    disc: [0.82, 0.135, 55], ridge: [0.62, 0.21, 14], ridge2: [0.54, 0.195, 0], glass: [0.92, 0.055, 225],
    flesh: [0.43, 0.095, 345], skin: [0.62, 0.085, 352], ink: [0.21, 0.055, 340],
    c0: [0.91, 0.17, 95], c1: [0.79, 0.17, 62], c2: [0.69, 0.21, 15], c3: [0.58, 0.19, 350], c4: [0.5, 0.15, 325],
    jar: [0.3, 0.085, 352], protein: [0.77, 0.15, 24], carbs: [0.86, 0.155, 85], fat: [0.76, 0.16, 130],
    range: [0.58, 0.18, 350], knoll: [0.45, 0.16, 325],
  },
  // Warm: low sun, everything leans towards amber.
  evening: {
    sky: [0.85, 0.085, 62], haze: [0.75, 0.11, 45], sun: [0.68, 0.2, 36],
    paper: [0.95, 0.03, 75], dark: [0.2, 0.045, 15], light: [0.97, 0.022, 78],
    health: [0.5, 0.17, 20], college: [0.41, 0.13, 288], calendar: [0.44, 0.075, 165], money: [0.77, 0.145, 72],
    heat: [0.84, 0.14, 70], step: 0.075,
    disc: [0.72, 0.17, 48], ridge: [0.42, 0.15, 5], ridge2: [0.35, 0.125, 345], glass: [0.8, 0.095, 50],
    flesh: [0.4, 0.09, 335], skin: [0.6, 0.085, 350], ink: [0.19, 0.055, 335],
    c0: [0.9, 0.16, 90], c1: [0.78, 0.165, 58], c2: [0.67, 0.2, 14], c3: [0.56, 0.18, 348], c4: [0.48, 0.14, 322],
    jar: [0.27, 0.075, 0], protein: [0.76, 0.14, 26], carbs: [0.84, 0.14, 82], fat: [0.74, 0.13, 124],
    range: [0.42, 0.14, 345], knoll: [0.33, 0.12, 322],
  },
  // Night: dim, low contrast at the edges, no bright areas.
  night: {
    sky: [0.2, 0.032, 268], haze: [0.255, 0.04, 268], sun: [0.88, 0.035, 95],
    paper: [0.8, 0.02, 85], dark: [0.15, 0.025, 265], light: [0.93, 0.014, 90],
    health: [0.37, 0.115, 8], college: [0.37, 0.095, 272], calendar: [0.32, 0.048, 172], money: [0.455, 0.098, 74],
    heat: [0.79, 0.11, 72], step: 0.06,
    disc: [0.47, 0.135, 0], ridge: [0.31, 0.105, 345], ridge2: [0.27, 0.08, 335], glass: [0.36, 0.065, 268],
    flesh: [0.38, 0.07, 325], skin: [0.52, 0.06, 335], ink: [0.16, 0.035, 325],
    c0: [0.88, 0.15, 88], c1: [0.75, 0.165, 58], c2: [0.65, 0.185, 18], c3: [0.54, 0.16, 350], c4: [0.45, 0.12, 325],
    jar: [0.2, 0.05, 345], protein: [0.68, 0.125, 22], carbs: [0.77, 0.12, 82], fat: [0.65, 0.105, 128],
    range: [0.32, 0.1, 335], knoll: [0.25, 0.075, 318],
  },
}

/** What food is drawn with, in full daylight. */
const pigments = {
  white: [0.985, 0.012, 95], cream: [0.94, 0.045, 88], straw: [0.88, 0.085, 84], gold: [0.82, 0.145, 80], amber: [0.73, 0.155, 62],
  crust: [0.66, 0.115, 60], brown: [0.5, 0.105, 46], cocoa: [0.35, 0.06, 38], red: [0.61, 0.205, 27], orange: [0.74, 0.17, 54],
  pink: [0.8, 0.105, 18], lime: [0.77, 0.15, 126], green: [0.6, 0.14, 136], berry: [0.47, 0.15, 350], water: [0.88, 0.045, 220],
  crock: [0.62, 0.12, 275],
} satisfies Record<string, Lch>
/** The skies a day can have, looking back at it, and what is in them. */
const weather = {
  'day-storm': [0.37, 0.055, 285], 'day-grey': [0.68, 0.02, 250], 'day-haze': [0.88, 0.05, 215], 'day-clear': [0.8, 0.105, 232], 'day-gold': [0.82, 0.155, 76],
  cloud: [0.975, 0.012, 240], 'cloud-2': [0.5, 0.035, 275], rain: [0.84, 0.06, 225],
} satisfies Record<string, Lch>
/** How each time of day lights it. */
const lights: Record<Period, { light: number; strength: number; warmth: number }> = {
  morning: { light: 1.01, strength: 0.88, warmth: 0 },
  afternoon: { light: 1, strength: 1, warmth: 0 },
  evening: { light: 0.95, strength: 0.98, warmth: 0.02 },
  night: { light: 0.77, strength: 0.8, warmth: 0 },
}

/** Hours at which a palette is fully in force. Between two of them it blends. */
const stops: [number, Period][] = [
  [0, 'night'], [5, 'night'], [6.75, 'morning'], [10, 'morning'], [12, 'afternoon'], [16, 'afternoon'],
  [17.75, 'evening'], [19.25, 'evening'], [21, 'night'], [24, 'night'],
]

function toRgb([l, c, h]: Lch): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ]
  return linear.map((v) => Math.min(1, Math.max(0, v))) as [number, number, number]
}
const luminance = (c: Lch) => {
  const [r, g, b] = toRgb(c)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: Lch, b: Lch) => {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const css = (c: Lch) =>
  `rgb(${toRgb(c)
    .map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)))
    .join(' ')})`

const blend = (a: Lch, b: Lch, t: number): Lch => {
  const turn = ((((b[2] - a[2]) % 360) + 540) % 360) - 180
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + turn * t]
}
const shade = ([l, c, h]: Lch, by: number): Lch => [Math.min(0.99, l + by), c * (by > 0 ? 0.8 : 0.95), h]

/** The two palettes around an hour, and how far it is from the first to the second. */
function around(hour: number): [Period, Period, number] {
  const h = ((hour % 24) + 24) % 24
  const i = stops.findIndex(([at], k) => h >= at && h <= stops[k + 1][0])
  const [from, a] = stops[i]
  const [to, b] = stops[i + 1]
  const raw = (h - from) / (to - from)
  return [a, b, raw * raw * (3 - 2 * raw)]
}
function paletteAt(hour: number): Palette {
  const [a, b, t] = around(hour)
  const [p, q] = [palettes[a], palettes[b]]
  return Object.fromEntries(
    Object.keys(p).map((key) => {
      const k = key as keyof Palette
      return [k, k === 'step' ? p.step + (q.step - p.step) * t : blend(p[k] as Lch, q[k] as Lch, t)]
    }),
  ) as unknown as Palette
}

/** An area's colour, moved far enough from the ground to stand out on it. */
const onGround = (area: Lch, ground: Lch): Lch => {
  const l = ground[0] > 0.6 ? Math.min(area[0], ground[0] - 0.22) : Math.max(area[0], ground[0] + 0.28)
  return [l, Math.max(area[1], 0.12), area[2]]
}

function foodAt(hour: number): Record<string, string> {
  const [a, b, t] = around(hour)
  const now = (key: 'light' | 'strength' | 'warmth') => lights[a][key] + (lights[b][key] - lights[a][key]) * t
  const [light, strength, warmth] = [now('light'), now('strength'), now('warmth')]
  return Object.fromEntries(
    [...Object.entries(pigments).map(([name, c]) => [`food-${name}`, c] as const), ...Object.entries(weather)].map(([name, [l, c, h]]) => [name, css([Math.min(0.99, l * light), c * strength + warmth * (c < 0.06 ? 1 : 0), h])]),
  )
}

/**
 * The windows of the Calendar show the sky of every hour at once, as a gradient with these stops.
 * They are the hours at which a palette starts or ends, so it never turns muddy in between.
 */
export const AIR = [5, 6.75, 10, 12, 16, 17.75, 19.25, 21, 29, 30]
const lab = ([l, c, h]: Lch) => [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
/** Straight across, so amber goes to navy through grey and not through green. */
function across(a: Lch, b: Lch, t: number): Lch {
  const [x, y] = [lab(a), lab(b)]
  const [l, p, q] = x.map((v, i) => v + (y[i] - v) * t)
  return [l, Math.hypot(p, q), (Math.atan2(q, p) * 180) / Math.PI]
}
const skies = AIR.map((h) => paletteAt(h).sky)
const dusk = paletteAt(23).sky
/** By day the skies are as they are, towards the night they dim. */
const clear = (l: number) => (l < 0.85 ? 0.52 + (0.3 * (l - 0.2)) / 0.65 : 0.82 + 0.18 * Math.min(1, (l - 0.85) / 0.06))
function airAt(p: Palette, on: (surface: Lch) => Lch): Record<string, string> {
  const seen = skies.map((sky) => across(dusk, sky, clear(p.sky[0])))
  const out: Record<string, string> = {}
  seen.forEach((c, i) => (out[`air-${i}`] = css(c)))
  for (let h = 5; h <= LAST; h++) {
    const i = Math.max(0, AIR.findIndex((at) => at >= h) - 1)
    const air = across(seen[i], seen[i + 1], (h - AIR[i]) / (AIR[i + 1] - AIR[i]))
    // What is planned is a pale pane in front of it.
    const pale = air[0] > 0.6 ? 0.58 : 0.17
    out[`on-air-${h}`] = css(on(air))
    out[`pane-${h}`] = `color-mix(in oklab, ${css(p.paper)} ${pale * 100}%, transparent)`
    out[`on-pane-${h}`] = css(on(across(air, p.paper, pale)))
  }
  return out
}

const AREAS = ['health', 'college', 'calendar', 'money'] as const

/** Every colour in the app, as CSS custom properties. */
export function themeAt(hour: number): Record<string, string> {
  const p = paletteAt(hour)
  const on = (surface: Lch) => (contrast(p.dark, surface) >= contrast(p.light, surface) ? p.dark : p.light)
  const out: Record<string, string> = {
    sky: css(p.sky), haze: css(p.haze), sun: css(p.sun), paper: css(p.paper),
    'on-sky': css(on(p.sky)), 'on-paper': css(p.dark), dark: css(p.dark), light: css(p.light),
    heat: css(p.heat), flesh: css(p.flesh), skin: css(p.skin), ink: css(p.ink),
    'health-disc': css(p.disc), 'health-ridge': css(p.ridge), 'health-ridge2': css(p.ridge2), 'health-glass': css(p.glass),
    'on-ridge2': css(on(p.ridge2)), 'on-glass': css(on(p.glass)),
    range: css(p.range), knoll: css(p.knoll), jar: css(p.jar), protein: css(p.protein), carbs: css(p.carbs), fat: css(p.fat), ...foodAt(hour),
    c0: css(p.c0), c1: css(p.c1), c2: css(p.c2), c3: css(p.c3), c4: css(p.c4),
    // The light comes from the sun's side of the sky: -1 is the left.
    'sun-side': String(Math.round(Math.max(-1, Math.min(1, (hour - 13.5) / 6)) * 100) / 100),
    'shade-side': hour < 13.5 ? '1' : '-1',
    line: css([p.dark[0], 0.02, 20]),
    // On the main page the floor is darker further in, and light falls on it through the last door.
    'floor-2': css(shade(p.calendar, -p.step * 0.8)), 'floor-3': css(shade(p.calendar, -p.step * 1.5)),
    beam: String(Math.round((0.2 + p.sky[0] * 0.38) * 100) / 100),
  }
  Object.assign(out, airAt(p, on))
  // Glass without a colour yet.
  out.glassy = css(shade(p.calendar, p.step * 1.7))
  out['peg-health'] = css(onGround(p.health, p.calendar))
  out['peg-college'] = css(onGround(p.college, p.calendar))
  out['peg-money'] = css([Math.max(p.money[0], p.calendar[0] + (p.calendar[0] > 0.6 ? 0.1 : 0.36)), Math.max(0.11, p.money[1]), p.money[2]])
  out['peg-calendar'] = css(p.paper)
  for (const area of AREAS) {
    const base = p[area]
    const deep = shade(base, -p.step)
    const soft = shade(base, p.step)
    out[area] = css(base)
    out[`${area}-deep`] = css(deep)
    out[`${area}-soft`] = css(soft)
    out[`on-${area}`] = css(on(base))
    out[`on-${area}-deep`] = css(on(deep))
    out[`on-${area}-soft`] = css(on(soft))
  }
  return out
}
