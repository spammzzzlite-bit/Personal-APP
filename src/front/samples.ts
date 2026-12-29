/** The shapes an empty field shows, pale, of what will stand there. They are no numbers of anyone, and nothing says them. */
export const SAMPLE = {
  meals: [{ protein: 30, carbs: 70, fat: 18 }, { protein: 44, carbs: 52, fat: 26 }],
  nights: [0.55, 0.7, 0.62, 0.8, 0.58, 0.74, 0.86],
  steps: [0.08, 0.16, 0.2, 0.34, 0.4, 0.52, 0.6, 0.74],
  beams: [[34, 44], [52, 30], [22, 50], [60, 26]].map(([got, open], i) => ({ name: `${i}`, pieces: [{ kind: 'got' as const, x: 0, w: got }, { kind: 'open' as const, x: got, w: open }] })),
  threads: [0.1, 0.34, 0, 0.5, 0.22],
  rows: [3, 5, 2, 7, 4].map((k, r) => ({ id: `${r}`, area: 'none', values: Array.from({ length: 28 }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * k * 0.37 + r))) })),
  pieces: [{ w: 210, h: 160 }, { w: 150, h: 190 }, { w: 240, h: 140 }],
}
