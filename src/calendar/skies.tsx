/** How a day was, as its weather. The ids are saved, so they are permanent. */
export const skies = [
  { id: 'storm', name: 'A rough day' },
  { id: 'grey', name: 'A grey day' },
  { id: 'haze', name: 'An okay day' },
  { id: 'clear', name: 'A good day' },
  { id: 'gold', name: 'A golden day' },
] as const
/** One this version doesn't know is a sky without weather in it. */
export const skyOf = (id: string): { id: string; name: string } => skies.find((s) => s.id === id) ?? { id, name: 'A day' }

const cloud = 'M7 17.5H17.2A3.8 3.8 0 0 0 17.8 10A5.6 5.6 0 0 0 7.1 9.2A4.2 4.2 0 0 0 7 17.5Z'
const rays = (from: number, to: number, all: number[]) => all.map((i) => {
  const a = (i * Math.PI) / 4
  return `M${(12 + Math.cos(a) * from).toFixed(1)} ${(12 + Math.sin(a) * from).toFixed(1)}L${(12 + Math.cos(a) * to).toFixed(1)} ${(12 + Math.sin(a) * to).toFixed(1)}`
}).join('')
const drawn: Record<string, string> = {
  storm: 'M7 14.5H17.2A3.8 3.8 0 0 0 17.8 7A5.6 5.6 0 0 0 7.1 6.2A4.2 4.2 0 0 0 7 14.5ZM12.8 12L10 17H14L11.4 21.6',
  grey: cloud,
  haze: 'M4 8H16M7 12H20M4 16H15',
  clear: 'M9.5 20H18A3.2 3.2 0 0 0 18.4 13.7A4.7 4.7 0 0 0 9.5 13A3.5 3.5 0 0 0 9.5 20ZM5.4 12.6A4.3 4.3 0 1 1 12.4 7.9M8.6 2V3.4M3.2 4.2L4.2 5.2M1.6 9.6H3M14 4.2L13 5.2',
  gold: `M12 7.6A4.4 4.4 0 1 0 12 16.4A4.4 4.4 0 1 0 12 7.6Z${rays(7.2, 9.6, [0, 1, 2, 3, 4, 5, 6, 7])}`,
}
/** What it is drawn with, in a box of 24, also for a canvas. */
export const skyPath = (sky: string) => drawn[sky] ?? 'M12 7A5 5 0 1 0 12 17A5 5 0 1 0 12 7Z'
export function SkyIcon({ sky, size = 24 }: { sky: string; size?: number }) {
  return <svg className="sky-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={skyPath(sky)} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" /></svg>
}
