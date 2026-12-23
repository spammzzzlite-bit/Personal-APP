/**
 * What you take, as small solid things: the same shapes in the list and in the water. Around their own middle, about 34 across.
 * `tint` is their own colour, `pale` the light half of a capsule, `dark` a shadow on them and `shine` the light on them.
 */
export interface Layer { d: string; ink: 'tint' | 'pale' | 'dark' | 'shine'; alpha?: number; line?: number }

const capsule = 'M-8 -8H8A8 8 0 0 1 8 8H-8A8 8 0 0 1 -8 -8Z'
const shapes: Record<string, Layer[]> = {
  capsule: [
    { d: capsule, ink: 'pale' }, { d: 'M0 -8H8A8 8 0 0 1 8 8H0Z', ink: 'tint' },
    { d: 'M-13 3.500A8 8 0 0 0 -8 8H8A8 8 0 0 0 13 3.500Z', ink: 'dark', alpha: 0.16 }, { d: 'M-9 -4.400H8.500', ink: 'shine', alpha: 0.75, line: 2.2 },
  ],
  softgel: [
    { d: 'M-15 0C-15 -6.500 -8 -10 0 -10S15 -6.500 15 0S8 10 0 10S-15 6.500 -15 0Z', ink: 'tint' },
    { d: 'M-13.500 4C-10 8 -5 10 0 10S10 8 13.500 4C9 6 5 6.500 0 6.500S-9 6 -13.500 4Z', ink: 'dark', alpha: 0.2 }, { d: 'M-8.500 -4C-6 -6.200 -2 -6.800 2 -6.600', ink: 'shine', alpha: 0.85, line: 2.6 },
  ],
  tablet: [
    { d: 'M-12 0A12 12 0 1 0 12 0A12 12 0 1 0 -12 0Z', ink: 'tint' }, { d: 'M-11.500 3A12 12 0 0 0 11.500 3A13.500 13.500 0 0 1 -11.500 3Z', ink: 'dark', alpha: 0.2 },
    { d: 'M-7.500 0H7.500', ink: 'dark', alpha: 0.32, line: 1.8 }, { d: 'M-7 -6.500A9.500 9.500 0 0 1 3 -9', ink: 'shine', alpha: 0.7, line: 2 },
  ],
  drops: [
    { d: 'M0 -14C6 -6 10 -1 10 4.500A10 10 0 0 1 -10 4.500C-10 -1 -6 -6 0 -14Z', ink: 'tint' }, { d: 'M-9.500 7A10 10 0 0 0 9.500 7A12 12 0 0 1 -9.500 7Z', ink: 'dark', alpha: 0.2 },
    { d: 'M-5.500 4A5.500 5.500 0 0 0 -2 9', ink: 'shine', alpha: 0.8, line: 2.2 },
  ],
  gummy: [
    { d: 'M-5 -11H5A6 6 0 0 1 11 -5V5A6 6 0 0 1 5 11H-5A6 6 0 0 1 -11 5V-5A6 6 0 0 1 -5 -11Z', ink: 'tint', alpha: 0.92 }, { d: 'M-10.500 6A6 6 0 0 0 -5 11H5A6 6 0 0 0 10.500 6C6 8 -6 8 -10.500 6Z', ink: 'dark', alpha: 0.2 },
    { d: 'M-5.500 -6.800H3', ink: 'shine', alpha: 0.7, line: 2.4 },
  ],
  leaf: [
    { d: 'M-13 9C-15 -5 -3 -14 14 -12C14 4 3 13 -13 9Z', ink: 'tint' }, { d: 'M-13 9C-4 5 5 -2 14 -12C14 4 3 13 -13 9Z', ink: 'dark', alpha: 0.16 }, { d: 'M-14 11C-6 5 1 -1 8 -7', ink: 'shine', alpha: 0.6, line: 1.6 },
  ],
  // A scoop's worth, pressed together.
  powder: [
    { d: 'M-13 6C-13 -4 -6 -10 0 -10S13 -4 13 6C13 9 8 10 0 10S-13 9 -13 6Z', ink: 'tint' }, { d: 'M-12.800 5C-8 7 8 7 12.800 5C13.300 9 8 10 0 10S-13.300 9 -12.800 5Z', ink: 'dark', alpha: 0.18 },
    { d: 'M-5 -3.500H-4.900M1 -6H1.100M4 0H4.100M-1.500 1.500H-1.400M7 -2.500H7.100M-7.500 2H-7.400', ink: 'dark', alpha: 0.28, line: 1.9 },
  ],
  shaker: [
    { d: 'M-8 -7H8L6.500 10Q6.300 12 4 12H-4Q-6.300 12 -6.500 10Z', ink: 'pale' }, { d: 'M-7.300 1H7.300L6.500 10Q6.300 12 4 12H-4Q-6.300 12 -6.500 10Z', ink: 'tint' },
    { d: 'M-9 -12H9V-7H-9Z', ink: 'dark', alpha: 0.75 }, { d: 'M-4.500 -3L-3.700 8', ink: 'shine', alpha: 0.6, line: 1.8 },
  ],
}
export const layersOf = (drawing: string) => shapes[drawing] ?? shapes.capsule
