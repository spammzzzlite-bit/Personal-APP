/**
 * The app's colours are a function of the time. Four designed palettes sit at fixed hours and
 * everything between them is blended in OKLCH, so the shift is gradual and never muddy.
 */
import { TURN } from '../data/dates'

type Lch = readonly [l: number, c: number, h: number]

interface Palette {
  sky: Lch
  haze: Lch
  sun: Lch
  paper: Lch
  /** The two text colours; each surface takes whichever reads better on it. */
  dark: Lch
  light: Lch
  /** The face of the scales. */
  disc: Lch
  /** The ink around everything drawn. */
  ink: Lch
  /** How a day cools in the old places: today, yesterday, and so on to four days ago. */
  c0: Lch
  c1: Lch
  c2: Lch
  c3: Lch
  c4: Lch
}

type Period = 'morning' | 'afternoon' | 'evening' | 'night'

const palettes: Record<Period, Palette> = {
  // Fresh: pale, cool air and soft pigments.
  morning: {
    sky: [0.95, 0.026, 185], haze: [0.89, 0.04, 180], sun: [0.9, 0.12, 95],
    paper: [0.985, 0.008, 150], dark: [0.22, 0.035, 200], light: [0.99, 0.005, 150],
    disc: [0.9, 0.09, 75], ink: [0.25, 0.055, 335],
    c0: [0.93, 0.15, 98], c1: [0.83, 0.15, 66], c2: [0.73, 0.17, 18], c3: [0.64, 0.17, 352], c4: [0.57, 0.14, 325],
  },
  // Bright: full daylight, strongest colour.
  afternoon: {
    sky: [0.92, 0.055, 225], haze: [0.84, 0.075, 215], sun: [0.965, 0.085, 100],
    paper: [0.985, 0.008, 95], dark: [0.2, 0.035, 230], light: [0.985, 0.006, 95],
    disc: [0.82, 0.135, 55], ink: [0.21, 0.055, 340],
    c0: [0.91, 0.17, 95], c1: [0.79, 0.17, 62], c2: [0.69, 0.21, 15], c3: [0.58, 0.19, 350], c4: [0.5, 0.15, 325],
  },
  // Warm: low sun, everything leans towards amber.
  evening: {
    sky: [0.85, 0.085, 62], haze: [0.75, 0.11, 45], sun: [0.68, 0.2, 36],
    paper: [0.95, 0.03, 75], dark: [0.2, 0.045, 15], light: [0.97, 0.022, 78],
    disc: [0.72, 0.17, 48], ink: [0.19, 0.055, 335],
    c0: [0.9, 0.16, 90], c1: [0.78, 0.165, 58], c2: [0.67, 0.2, 14], c3: [0.56, 0.18, 348], c4: [0.48, 0.14, 322],
  },
  // Night: dim, low contrast at the edges, no bright areas.
  night: {
    sky: [0.2, 0.032, 268], haze: [0.255, 0.04, 268], sun: [0.88, 0.035, 95],
    paper: [0.8, 0.02, 85], dark: [0.15, 0.025, 265], light: [0.93, 0.014, 90],
    disc: [0.47, 0.135, 0], ink: [0.16, 0.035, 325],
    c0: [0.88, 0.15, 88], c1: [0.75, 0.165, 58], c2: [0.65, 0.185, 18], c3: [0.54, 0.16, 350], c4: [0.45, 0.12, 325],
  },
}

/** What food is drawn with, in full daylight. */
const pigments = {
  white: [0.985, 0.012, 95], cream: [0.94, 0.045, 88], straw: [0.88, 0.085, 84], gold: [0.82, 0.145, 80], amber: [0.73, 0.155, 62],
  crust: [0.66, 0.115, 60], brown: [0.5, 0.105, 46], cocoa: [0.35, 0.06, 38], red: [0.61, 0.205, 27], orange: [0.74, 0.17, 54],
  pink: [0.8, 0.105, 18], lime: [0.77, 0.15, 126], green: [0.6, 0.14, 136], berry: [0.47, 0.15, 350], water: [0.88, 0.045, 220],
  crock: [0.62, 0.12, 275],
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
      return [k, blend(p[k], q[k], t)]
    }),
  ) as unknown as Palette
}

function foodAt(hour: number): Record<string, string> {
  const [a, b, t] = around(hour)
  const now = (key: 'light' | 'strength' | 'warmth') => lights[a][key] + (lights[b][key] - lights[a][key]) * t
  const [light, strength, warmth] = [now('light'), now('strength'), now('warmth')]
  return Object.fromEntries(
    Object.entries(pigments).map(([name, [l, c, h]]) => [`food-${name}`, css([Math.min(0.99, l * light), c * strength + warmth * (c < 0.06 ? 1 : 0), h])]),
  )
}

const AREAS = ['health', 'college', 'calendar', 'money', 'outreach', 'patterns'] as const

/**
 * Every page has a light and a dark look and nothing in between, so its text is always easy to read. What is here is the same on all of them:
 * the one colour each area has wherever it shows, and the body.
 */
const DARK_FROM = 20
const isDark = (hour: number) => hour >= DARK_FROM || hour < TURN
/** The colour of each area. */
const HUES: Record<(typeof AREAS)[number], [hue: number, strength: number]> = { health: [27, 1], college: [264, 1], calendar: [240, 0.2], money: [70, 0.82], outreach: [161, 0.52], patterns: [250, 0.12] }
function deskAt(hour: number): Record<string, string> {
  const dark = isDark(hour)
  const out: Record<string, Lch> = dark
    ? {
        // A day in Patterns with none of what is shown.
        'patterns-none': [0.245, 0.008, 250],
        'health-accent': [0.735, 0.145, 30], 'on-health-accent': [0.19, 0.03, 30],
        // The body: muscle at rest, hands, head and feet, and what shows between them. Then one red, from today to four days ago.
        body: [0.345, 0.016, 215], limb: [0.3, 0.014, 215], seam: [0.175, 0.012, 220],
        m0: [0.69, 0.185, 30], m1: [0.585, 0.16, 29], m2: [0.495, 0.125, 28], m3: [0.42, 0.085, 26], m4: [0.375, 0.05, 24],
      }
    : {
        'patterns-none': [0.918, 0.004, 240],
        'health-accent': [0.515, 0.17, 29], 'on-health-accent': [0.99, 0.006, 30],
        body: [0.825, 0.014, 215], limb: [0.875, 0.01, 215], seam: [0.985, 0.003, 215],
        m0: [0.56, 0.19, 29], m1: [0.655, 0.165, 30], m2: [0.735, 0.125, 32], m3: [0.795, 0.085, 34], m4: [0.835, 0.05, 38],
      }
  for (const area of AREAS) {
    const [hue, k] = HUES[area]
    Object.assign(out, dark
      ? { [`${area}-tint`]: [0.315, 0.06 * k, hue], [`${area}-line`]: [0.6, 0.12 * k, hue], [`${area}-full`]: [0.52, 0.135 * k, hue], [`on-${area}-tint`]: [0.93, 0.03 * k, hue], [`on-${area}-full`]: [0.985, 0.008, hue] }
      : { [`${area}-tint`]: [0.932, 0.036 * k, hue], [`${area}-line`]: [0.65, 0.12 * k, hue], [`${area}-full`]: [0.48, 0.15 * k, hue], [`on-${area}-tint`]: [0.3, 0.09 * k, hue], [`on-${area}-full`]: [0.99, 0.006, hue] })
  }
  // One colour an area, from today to four days ago, and what is written in it. Health's own reds were chosen by eye and stand above.
  for (const area of AREAS) {
    const [hue, k] = HUES[area]
    const ramp: [string, Lch][] = dark
      ? [['accent', [0.76, 0.14 * k, hue]], ['m0', [0.67, 0.165 * k, hue]], ['m1', [0.57, 0.14 * k, hue]], ['m2', [0.48, 0.11 * k, hue]], ['m3', [0.41, 0.075 * k, hue]], ['m4', [0.365, 0.045 * k, hue]]]
      : [['accent', [0.47, 0.155 * k, hue]], ['m0', [0.53, 0.175 * k, hue]], ['m1', [0.63, 0.145 * k, hue]], ['m2', [0.72, 0.11 * k, hue]], ['m3', [0.79, 0.075 * k, hue]], ['m4', [0.835, 0.045 * k, hue]]]
    for (const [name, colour] of ramp) out[`${area}-${name}`] ??= colour
    out[`on-${area}-accent`] ??= dark ? [0.19, 0.03, hue] : [0.99, 0.006, hue]
    if (area === 'health') for (const m of ['m0', 'm1', 'm2', 'm3', 'm4']) out[`health-${m}`] = out[m]
  }
  // Under names of their own, for Home, where these mean something else.
  for (const name of ['body', 'limb', 'seam']) out[`page-${name}`] = out[name]
  return { ...Object.fromEntries(Object.entries(out).map(([name, colour]) => [name, css(colour)])), scheme: dark ? 'dark' : 'light', lift: dark ? '0.5' : '0.16' }
}

/**
 * The material of Home and of every page: pale metal by day and dark at night, with nothing in it but light. `ground` is the window, `disc` what
 * lies on it, `well` the ring inside the dial. The one strong colour is the needle's.
 */
const METAL: Record<string, [day: Lch, night: Lch]> = {
  ground: [[0.928, 0.004, 235], [0.142, 0.006, 250]], disc: [[0.982, 0.002, 235], [0.188, 0.008, 250]], well: [[0.95, 0.0035, 235], [0.158, 0.007, 250]], over: [[0.915, 0.005, 235], [0.215, 0.009, 250]],
  ink: [[0.205, 0.014, 250], [0.955, 0.006, 90]], mid: [[0.46, 0.012, 245], [0.715, 0.01, 245]], numeral: [[0.3, 0.014, 250], [0.62, 0.011, 245]], minor: [[0.73, 0.008, 245], [0.39, 0.012, 250]], line: [[0.8, 0.006, 245], [0.31, 0.01, 250]],
  mark: [[0.585, 0.212, 32], [0.685, 0.2, 38]],
}
const metal = (hour: number) => Object.fromEntries(Object.entries(METAL).map(([name, both]) => [name, both[isDark(hour) ? 1 : 0]])) as Record<string, Lch>
/** The dial of Home: its metal, and each of the nine places in the one colour it has on its page. */
function dialAt(hour: number): Record<string, string> {
  const out = Object.fromEntries(Object.entries(metal(hour)).map(([name, colour]) => [`dial-${name}`, css(colour)]))
  for (const id of Object.keys(PAGES) as PageId[]) { const page = pageAt(id, hour); Object.assign(out, { [`at-${id}`]: page.area, [`on-at-${id}`]: page['on-area'], [`at-${id}-line`]: page['area-line'] }) }
  return out
}

/**
 * Home in a small window: nine fields that touch, so each is chosen against its neighbours. Old pigments, by day and by night: ink, oxblood,
 * cobalt, ochre, forest and bone. Dark, middle and pale ones take turns. `g` is the field, `i` what is written in it, and
 * `lit`, `mid` and `deep` what is drawn in it, from what counts to what is behind it.
 */
type Field = Record<'g' | 'i' | 'lit' | 'mid' | 'deep', Lch>
const FRONT: Record<string, [day: Field, night: Field]> = {
  calendar: [
    { g: [0.918, 0.021, 84], i: [0.21, 0.025, 245], lit: [0.21, 0.025, 245], mid: [0.7, 0.024, 80], deep: [0.862, 0.026, 82] },
    { g: [0.235, 0.022, 245], i: [0.93, 0.016, 85], lit: [0.93, 0.016, 85], mid: [0.45, 0.022, 245], deep: [0.185, 0.018, 245] },
  ],
  gym: [
    { g: [0.375, 0.132, 24], i: [0.955, 0.02, 62], lit: [0.865, 0.062, 42], mid: [0.6, 0.15, 30], deep: [0.29, 0.103, 23] },
    { g: [0.305, 0.107, 23], i: [0.93, 0.024, 62], lit: [0.8, 0.07, 42], mid: [0.52, 0.135, 29], deep: [0.235, 0.082, 22] },
  ],
  food: [
    { g: [0.765, 0.07, 54], i: [0.27, 0.062, 30], lit: [0.96, 0.028, 80], mid: [0.6, 0.14, 45], deep: [0.44, 0.145, 27] },
    { g: [0.375, 0.072, 46], i: [0.945, 0.026, 72], lit: [0.87, 0.06, 78], mid: [0.68, 0.13, 55], deep: [0.27, 0.06, 42] },
  ],
  daily: [
    { g: [0.255, 0.05, 8], i: [0.95, 0.018, 50], lit: [0.93, 0.03, 60], mid: [0.47, 0.085, 14], deep: [0.375, 0.095, 16] },
    { g: [0.215, 0.044, 6], i: [0.93, 0.02, 50], lit: [0.9, 0.034, 60], mid: [0.41, 0.075, 12], deep: [0.315, 0.082, 15] },
  ],
  wall: [
    { g: [0.948, 0.017, 88], i: [0.31, 0.105, 24], lit: [0.31, 0.105, 24], mid: [0.8, 0.045, 66], deep: [0.895, 0.026, 84] },
    // Clearly darker than a field that isn't written down yet, which is pale.
    { g: [0.635, 0.04, 78], i: [0.175, 0.06, 23], lit: [0.175, 0.06, 23], mid: [0.5, 0.048, 66], deep: [0.575, 0.042, 76] },
  ],
  college: [
    { g: [0.335, 0.128, 265], i: [0.965, 0.012, 262], lit: [0.95, 0.018, 82], mid: [0.5, 0.118, 263], deep: [0.278, 0.11, 265] },
    { g: [0.3, 0.127, 264], i: [0.945, 0.016, 262], lit: [0.885, 0.024, 80], mid: [0.44, 0.135, 262], deep: [0.245, 0.105, 264] },
  ],
  money: [
    { g: [0.7, 0.108, 74], i: [0.215, 0.04, 50], lit: [0.285, 0.062, 40], mid: [0.49, 0.112, 50], deep: [0.63, 0.1, 71] },
    { g: [0.605, 0.112, 72], i: [0.145, 0.03, 50], lit: [0.205, 0.05, 42], mid: [0.41, 0.1, 50], deep: [0.52, 0.103, 70] },
  ],
  outreach: [
    { g: [0.31, 0.047, 166], i: [0.95, 0.02, 110], lit: [0.915, 0.062, 104], mid: [0.6, 0.06, 158], deep: [0.255, 0.04, 166] },
    { g: [0.27, 0.047, 165], i: [0.93, 0.022, 120], lit: [0.87, 0.08, 112], mid: [0.54, 0.066, 156], deep: [0.22, 0.04, 165] },
  ],
  patterns: [
    { g: [0.225, 0.02, 250], i: [0.945, 0.012, 85], lit: [0.93, 0.016, 85], mid: [0.52, 0.02, 250], deep: [0.33, 0.02, 250] },
    { g: [0.155, 0.014, 250], i: [0.92, 0.014, 85], lit: [0.86, 0.02, 85], mid: [0.44, 0.018, 250], deep: [0.27, 0.016, 250] },
  ],
}
/** The one hot red. It is always in one field: the one that matters now. */
const LOUD: [day: Field, night: Field] = [
  { g: [0.555, 0.212, 30], i: [0.99, 0.012, 78], lit: [0.985, 0.022, 78], mid: [0.71, 0.155, 33], deep: [0.475, 0.182, 29] },
  { g: [0.5, 0.19, 29.5], i: [0.975, 0.016, 76], lit: [0.955, 0.03, 76], mid: [0.645, 0.15, 32], deep: [0.42, 0.16, 28.5] },
]
/** Every area in Patterns and in the hours, on dark, on pale and on red ground alike. */
const MARKS: Record<string, [day: Lch, night: Lch]> = {
  health: [[0.62, 0.195, 30], [0.565, 0.175, 30]], college: [[0.56, 0.155, 262], [0.52, 0.15, 262]], calendar: [[0.9, 0.018, 85], [0.84, 0.02, 85]], money: [[0.75, 0.13, 76], [0.68, 0.12, 75]], outreach: [[0.64, 0.085, 156], [0.57, 0.08, 157]],
}
function frontAt(hour: number): Record<string, string> {
  const at = isDark(hour) ? 1 : 0
  const out = Object.entries({ ...FRONT, loud: LOUD }).flatMap(([id, both]) => Object.entries(both[at]).map(([name, colour]) => [`f-${id}-${name}`, css(colour)]))
  // What isn't written down yet in the evening is pale, with only a breath of its own colour.
  for (const [id, both] of Object.entries(FRONT)) {
    const hue = both[at].g[2]
    out.push([`f-${id}-pale`, css([at ? 0.785 : 0.88, 0.034, hue])], [`f-${id}-faint`, css([at ? 0.705 : 0.8, 0.045, hue])], [`f-${id}-ink`, css([0.215, Math.min(0.06, both[at].g[1] * 0.5), hue])])
  }
  for (const [id, both] of Object.entries(MARKS)) out.push([`f-of-${id}`, css(both[at])])
  return Object.fromEntries(out)
}

/**
 * Every page stands on the metal of the dial. The header and the words are on the ground, the drawing lies on a plate a shade lighter, with a breath of
 * the page's hue. `ramp` is the hue and strength of the one colour it has, from what counts to what lies behind, and `from` how dark that begins by day
 * and how light by night. `ground` is the breath.
 */
export type PageId = 'calendar' | 'gym' | 'food' | 'daily' | 'wall' | 'college' | 'money' | 'outreach' | 'patterns'
const PAGES: Record<PageId, { ground: [hue: number, strength: number]; ramp: [hue: number, strength: number]; from: [day: number, night: number] }> = {
  calendar: { ground: [84, 1], ramp: [245, 0.035], from: [0.3, 0.76] },
  gym: { ground: [40, 0.9], ramp: [25, 0.172], from: [0.45, 0.62] },
  food: { ground: [62, 1.25], ramp: [50, 0.13], from: [0.53, 0.71] },
  daily: { ground: [350, 0.8], ramp: [352, 0.115], from: [0.41, 0.6] },
  wall: { ground: [86, 1.5], ramp: [88, 0.05], from: [0.42, 0.7] },
  college: { ground: [264, 0.8], ramp: [264, 0.165], from: [0.42, 0.62] },
  money: { ground: [80, 1.4], ramp: [68, 0.118], from: [0.55, 0.69] },
  outreach: { ground: [145, 0.85], ramp: [162, 0.075], from: [0.41, 0.66] },
  patterns: { ground: [250, 0.35], ramp: [250, 0.02], from: [0.3, 0.76] },
}
const between = (a: Lch, b: Lch, t: number): Lch => blend(a, a[1] < 0.03 ? [b[0], b[1], b[2]] : b, t)
/** `colour`, or as much of `ink` in it as it takes to be read on `ground`. */
function readable(colour: Lch, ink: Lch, ground: Lch, least = 4.6): Lch {
  for (let t = 0; t < 1; t += 0.05) { const c = between(colour, ink, t); if (contrast(c, ground) >= least) return c }
  return ink
}
const STEPS = ['m0', 'm1', 'm2', 'm3', 'm4'] as const
/** Everything a page is drawn with on a plate of this lightness. */
function plateAt(id: PageId, dark: boolean, desk: Lch): Record<string, Lch> {
  const { ground: [hue, breath], ramp: [h, c], from: [from, lights] } = PAGES[id]
  const off = (l: number, k = 1): Lch => [Math.min(0.995, l), (0.0025 + 0.0012 * breath) * k, hue]
  const ink = (dark ? METAL.ink[1] : METAL.ink[0]) as Lch
  const step = (i: number): Lch => dark ? [lights + (0.345 - lights) * [0, 0.3, 0.56, 0.8, 1][i], c * [1, 0.86, 0.66, 0.42, 0.24][i], h + i] : [from + (0.84 - from) * [0, 0.3, 0.58, 0.82, 1][i], c * [1, 0.86, 0.62, 0.4, 0.24][i], h + i * 2]
  const accent = readable(step(0), ink, desk)
  const l = desk[0]
  return {
    desk, panel: off(dark ? l + 0.045 : Math.max(l + 0.03, 0.99)), slot: off(l + (dark ? 0.08 : -0.042)), rule: off(l + (dark ? 0.09 : -0.065)), edge: off(dark ? 0.4 : 0.77, 1.4),
    'on-desk': ink, mute: dark ? [0.735, 0.012, 245] : [0.45, 0.014, 245], area: accent, 'on-area': dark ? [0.165, 0.02, h] : [0.99, 0.004, hue],
    'area-line': dark ? [0.6, c * 0.8, h] : [Math.max(from, 0.6), c * 0.8, h], 'area-tint': dark ? [0.31, c * 0.4, h] : [0.915, c * 0.25, h], 'area-full': dark ? step(1) : step(0),
    ...Object.fromEntries(STEPS.map((name, i) => [name, step(i)])),
  }
}
/** What a page needs: for the plate its drawing lies on, and once more with `field-` in front for the ground, where the header and the words are. */
export function pageAt(id: PageId, hour: number): Record<string, string> {
  const dark = isDark(hour)
  const { ground } = metal(hour)
  const [hue, breath] = PAGES[id].ground
  const plate: Lch = [dark ? 0.182 : id === 'wall' ? 0.895 : 0.976, dark ? 0.007 : 0.0018 + 0.0009 * breath, dark ? 250 : hue]
  const body = deskAt(hour)
  const flow = flowAt(hour).ends
  const out: Record<string, string> = { ...named(plateAt(id, dark, plate)), ...named(plateAt(id, dark, ground), 'field-'), 'field-scheme': dark ? 'dark' : 'light', 'field-body': body.body, 'field-limb': body.limb, 'field-seam': css(ground) }
  for (const k of ['protein', 'carbs', 'fat'] as const) out[`field-flow-${k}`] = flow[k]
  return accents(out)
}
/** The accent goes by several names. */
function accents(out: Record<string, string>) {
  for (const p of ['', 'field-']) Object.assign(out, { [`${p}accent`]: out[`${p}area`], [`${p}on-accent`]: out[`${p}on-area`], [`${p}health-accent`]: out[`${p}area`], [`${p}on-health-accent`]: out[`${p}on-area`] })
  return out
}

/* ---------- Small windows ---------- */

/** There a page is still its field of Home folded up: a pigment with the words on it, and paper with a breath of it. */
const SMALL: Record<PageId, { ramp: [hue: number, strength: number]; from: [day: number, night: number] }> = {
  ...PAGES, food: { ramp: [40, 0.145], from: [0.53, 0.68] }, daily: { ramp: [12, 0.135], from: [0.4, 0.56] }, wall: { ramp: [24, 0.14], from: [0.4, 0.68] },
}
const BREATH: Partial<Record<PageId, [hue: number, strength: number]>> = { daily: [15, 0.8] }
export function smallAt(id: PageId, hour: number): Record<string, string> {
  const dark = isDark(hour)
  const { ramp: [h, c], from: [from, lights] } = SMALL[id]
  const [hue, breath] = BREATH[id] ?? PAGES[id].ground
  const at = (l: number, k = 1): Lch => [l, (dark ? 0.009 : 0.0135) * breath * k, hue]
  const ink: Lch = dark ? [0.945, 0.01, hue] : [0.235, Math.min(0.03, c + 0.01), h]
  // The Wall is plaster, a shade deeper than what hangs on it.
  const desk = dark ? at(0.195) : id === 'wall' ? at(0.905, 1.25) : at(0.965)
  const step = (i: number): Lch => dark ? [lights + (0.34 - lights) * [0, 0.3, 0.56, 0.8, 1][i], c * [1, 0.86, 0.66, 0.42, 0.24][i], h + i] : [from + (0.845 - from) * [0, 0.3, 0.58, 0.82, 1][i], c * [1, 0.86, 0.62, 0.4, 0.24][i], h + i * 2]
  const accent = readable(step(0), ink, desk)
  const paper: Record<string, Lch> = {
    desk, panel: dark ? at(0.245) : at(0.992, 0.35), slot: dark ? at(0.285, 1.2) : at(desk[0] - 0.05, 1.35), rule: dark ? at(0.29, 1.2) : at(desk[0] - 0.06, 1.2), edge: dark ? at(0.41, 1.4) : at(0.79, 1.8),
    'on-desk': ink, mute: dark ? [0.745, 0.016, hue] : [0.46, 0.022, hue], area: accent, 'on-area': dark ? [0.17, 0.03, h] : [0.99, 0.006, hue],
    'area-line': dark ? [0.6, c * 0.8, h] : [Math.max(from, 0.6), c * 0.8, h], 'area-tint': dark ? [0.315, c * 0.42, h] : [0.92, c * 0.27, h], 'area-full': dark ? step(1) : step(0),
  }
  STEPS.forEach((name, i) => (paper[name] = step(i)))

  // Calendar and Patterns are ink by day as well, so that their words stand out from the bone the drawing has.
  const { g, i, lit, mid, deep } = FRONT[id][dark || id === 'calendar' ? 1 : 0]
  const on = g[0] < 0.6
  const shift = (d: number, k = 1): Lch => [Math.min(0.985, Math.max(0.1, g[0] + (on ? d : -d))), g[1] * k, g[2]]
  const strong = readable(lit, i, g)
  const field: Record<string, Lch> = {
    desk: g, panel: on ? shift(0.055) : [Math.min(0.975, g[0] + 0.09), g[1] * 0.72, g[2]], slot: shift(on ? 0.085 : 0.025), rule: shift(on ? 0.11 : 0.085), edge: shift(on ? 0.22 : 0.2, 0.9),
    'on-desk': i, mute: readable(between(i, g, 0.3), i, on ? shift(0.055) : g, 4.7), area: strong, 'on-area': g, 'area-line': between(i, g, 0.35), 'area-tint': shift(on ? 0.1 : 0.07), 'area-full': i,
    m0: strong, m1: between(lit, mid, 0.4), m2: mid, m3: between(mid, deep, 0.4), m4: between(mid, deep, 0.75), body: shift(on ? 0.16 : 0.14, 0.7), limb: shift(on ? 0.11 : 0.09, 0.7), seam: g,
    'flow-protein': id === 'food' ? deep : strong, 'flow-carbs': mid, 'flow-fat': id === 'food' ? lit : between(lit, mid, 0.5),
  }
  const out: Record<string, string> = { ...named(paper), ...named(field, 'field-'), 'field-scheme': on ? 'dark' : 'light' }
  return accents(out)
}
const named = (all: Record<string, Lch>, before = '') => Object.fromEntries(Object.entries(all).map(([name, colour]) => [before + name, css(colour)]))
/** The same as a style, for the element that holds the page. */
export const pageStyle = (id: PageId, hour: number) => Object.fromEntries(Object.entries(pageAt(id, hour)).map(([name, colour]) => [`--${name}`, colour])) as Record<`--${string}`, string>

/** And in a small window. */
export const smallStyle = (id: PageId, hour: number) => Object.fromEntries(Object.entries(smallAt(id, hour)).map(([name, colour]) => [`--${name}`, colour])) as Record<`--${string}`, string>

/** The threads in Food: grey where they begin, and from red to sand by where they end. */
export function flowAt(hour: number) {
  const dark = isDark(hour)
  const at = (l: number, c: number, h: number) => css([l, c, h])
  return dark
    ? { ink: at(0.94, 0.006, 200), start: at(0.5, 0.02, 215), ends: { protein: at(0.67, 0.19, 28), carbs: at(0.78, 0.13, 55), fat: at(0.88, 0.06, 80), other: at(0.6, 0.012, 215) } }
    : { ink: at(0.24, 0.022, 215), start: at(0.72, 0.015, 215), ends: { protein: at(0.56, 0.19, 29), carbs: at(0.7, 0.155, 50), fat: at(0.79, 0.095, 76), other: at(0.6, 0.012, 215) } }
}

/** What is drawn in Daily: the line in wine, water in blue, and the pills in the colours of food. */
export function dailyAt(hour: number, small = false) {
  const desk = (small ? smallAt : pageAt)('daily', hour)
  const dark = isDark(hour)
  return {
    ink: desk['on-desk'], mute: desk.mute, edge: desk.edge, full: desk.m0, desk: desk.desk, dark,
    pale: css(dark ? [0.9, 0.012, 220] : [0.97, 0.012, 220]), tints: foodAt(hour),
    line: css(dark ? [0.68, 0.085, 226] : [0.56, 0.095, 232]), light: css(dark ? [0.5, 0.062, 228] : [0.79, 0.055, 226]), deep: css(dark ? [0.385, 0.055, 234] : [0.68, 0.075, 232]),
  }
}

/** Every colour in the app, as CSS custom properties. */
export function themeAt(hour: number): Record<string, string> {
  const p = paletteAt(hour)
  const on = (surface: Lch) => (contrast(p.dark, surface) >= contrast(p.light, surface) ? p.dark : p.light)
  const out: Record<string, string> = {
    sky: css(p.sky), haze: css(p.haze), sun: css(p.sun), paper: css(p.paper),
    'on-sky': css(on(p.sky)), 'on-paper': css(p.dark), dark: css(p.dark), light: css(p.light),
    ink: css(p.ink),
    'health-disc': css(p.disc),
    ...foodAt(hour),
    c0: css(p.c0), c1: css(p.c1), c2: css(p.c2), c3: css(p.c3), c4: css(p.c4),
    // The light comes from the sun's side of the sky: -1 is the left.
    'sun-side': String(Math.round(Math.max(-1, Math.min(1, (hour - 13.5) / 6)) * 100) / 100),
    line: css([p.dark[0], 0.02, 20]),
  }
  // Without a page, in a small window and while it starts, the ground is bone and ink.
  const bone = smallAt('calendar', hour)
  Object.assign(out, Object.fromEntries(['desk', 'panel', 'slot', 'rule', 'edge', 'on-desk', 'mute', 'accent', 'on-accent'].map((name) => [name, bone[name]])), deskAt(hour), frontAt(hour), dialAt(hour))
  // Wherever one of these areas shows, it has the colours of its page.
  for (const id of ['college', 'money', 'outreach', 'patterns'] as const) {
    const page = smallAt(id, hour)
    for (const name of [...STEPS, 'accent']) out[`${id}-${name}`] = page[name]
    for (const name of ['line', 'tint', 'full']) out[`${id}-${name}`] = page[`area-${name}`]
    out[`on-${id}-accent`] = page['on-area']
  }
  for (const [end, colour] of Object.entries(flowAt(hour).ends)) out[`flow-${end}`] = colour
  out.now = css(LOUD[isDark(hour) ? 1 : 0].g)
  out['on-now'] = css(LOUD[isDark(hour) ? 1 : 0].i)
  out.water = dailyAt(hour).light
  out['water-deep'] = dailyAt(hour).deep
  out['pill-pale'] = dailyAt(hour).pale
  return out
}
