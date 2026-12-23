import type { KindId } from './words'

/** What is drawn on a to-do, about 60 units across, in one colour. */
const signs: Record<KindId, string> = {
  // a dumbbell
  gym: 'M-34 -9H-29V-19H-17V-5H17V-19H29V-9H34V9H29V19H17V5H-17V19H-29V9H-34Z',
  // two footprints
  walk: 'M-13 -28C-4 -28 -2 -17 -5 -7L-7 2H-20L-22 -8C-24 -19 -21 -28 -13 -28ZM-20 6H-7C-7 13 -9 17 -13 17S-20 13 -20 6ZM14 -14C23 -14 25 -4 23 6L21 14H8L6 5C3 -5 5 -14 14 -14ZM8 18H21C21 25 18 29 14 29S8 25 8 18Z',
  // a steaming bowl
  meal: 'M-30 0H30C30 14 21 23 11 27H-11C-21 23 -30 14 -30 0ZM-13 -7C-19 -14 -7 -18 -13 -27H-7C-1 -18 -13 -14 -7 -7ZM7 -7C1 -14 13 -18 7 -27H13C19 -18 7 -14 13 -7Z',
  // a cross
  care: 'M-9 -27H9V-9H27V9H9V27H-9V9H-27V-9H-9Z',
  // a graduation cap
  study: 'M0 -24L36 -8L0 8L-36 -8ZM-20 5L0 14L20 5V16C12 26 -12 26 -20 16ZM29 -3H34V16H29Z',
  // a coin
  money: 'M0 -28A28 28 0 1 0 0 28A28 28 0 1 0 0 -28ZM0 -20A20 20 0 1 1 0 20A20 20 0 1 1 0 -20ZM-4 -12H4V12H-4Z',
  // a bag
  shop: 'M-24 -10H24L28 28H-28ZM-15 -10C-15 -32 15 -32 15 -10H9C9 -24 -9 -24 -9 -10Z',
  // a speech bubble
  call: 'M-24 -26H24Q32 -26 32 -18V6Q32 14 24 14H0L-15 28V14H-24Q-32 14 -32 6V-18Q-32 -26 -24 -26ZM-16 -10V-2H-8V-10ZM-4 -10V-2H4V-10ZM8 -10V-2H16V-10Z',
  // a house
  home: 'M0 -30L32 -2H23V27H7V8H-7V27H-23V-2H-32Z',
  // an open book
  read: 'M-3 24V-16C-12 -23 -24 -24 -34 -20V19C-24 15 -12 17 -3 24ZM3 24V-16C12 -23 24 -24 34 -20V19C24 15 12 17 3 24Z',
  // two people
  people: 'M-14 -26A11 11 0 1 0 -14 -4A11 11 0 1 0 -14 -26ZM14 -20A9 9 0 1 0 14 -2A9 9 0 1 0 14 -20ZM-33 26C-33 8 -26 0 -14 0S5 8 5 26ZM10 26C10 15 8 8 4 3C18 -1 31 6 31 26Z',
  // a big grin
  fun: 'M0 -29A29 29 0 1 0 0 29A29 29 0 1 0 0 -29ZM-18 -9Q-10 -19 -3 -9L-7 -5Q-10 -10 -14 -5ZM3 -9Q10 -19 18 -9L14 -5Q10 -10 7 -5ZM-19 3H19C18 25 -18 25 -19 3Z',
  // a spark
  plain: 'M0 -31C3 -10 10 -3 31 0C10 3 3 10 0 31C-3 10 -10 3 -31 0C-10 -3 -3 -10 0 -31Z',
}
export const signOf = (kind: string) => signs[kind as KindId] ?? signs.plain
