/** One line of the help: the keys as they are written on the keyboard, and what they do. */
export type Shortcut = [keys: string[], does: string]
export interface Group {
  name: string
  keys: Shortcut[]
}

/** Every key the app listens to, page by page. Whoever adds one to a `key` function adds it here. */
export const groups: Group[] = [
  { name: 'Everywhere', keys: [
    [['Ctrl', 'K'], 'This line, to find or write down anything'],
    [['a to z'], 'Just type: it goes into the line of the page you are on'],
    [['Enter'], 'Saves what is in the line'],
    [['Ctrl', 'Z'], 'Takes the last thing back'],
    [['Esc'], 'Closes one thing at a time, then goes to Today'],
    [['←', '→'], 'The page before or after, where they do nothing else'],
    [['Tab'], 'To the next button or handle'],
  ] },
  { name: 'In this line', keys: [
    [['↑', '↓'], 'Choose. Page Up and Page Down go further'],
    [['Enter'], 'Does it'],
    [['Shift', 'Enter'], 'Saves it, and the line stays for the next one'],
    [['Ctrl', 'Z'], 'With an empty line: takes back what you just saved here'],
    [['?'], 'In the empty line: these keys'],
    [['Esc'], 'Empties the line, then closes it'],
  ] },
  { name: 'Today', keys: [
    [['a to z'], 'A new to-do, like pay rent 8pm'],
    [['←', '→'], 'From door to door. On something on the floor: 15 minutes earlier or later'],
    [['↑', '↓'], 'Along weight, food, daily and wall'],
    [['Enter'], 'Goes in, or opens what you are on'],
    [['Delete'], 'Throws out the to-do you are on'],
    [['← → ↑ ↓'], 'On the window: another time of day, for a moment'],
  ] },
  { name: 'Health', keys: [
    [['↑', '↓'], 'Gym, Food, Daily, Wall'],
    [['Enter'], 'Logs what you are writing'],
    [['Ctrl', 'Z'], 'While you write: takes back the last change to that'],
  ] },
  { name: 'Gym', keys: [
    [['a to z'], 'With a workout open: a best lift, like bench 70x8'],
    [['↑', '↓'], 'In the length: 5 minutes. In a lift: a little more or less'],
  ] },
  { name: 'Food', keys: [
    [['a to z'], 'What you ate. With a meal open: what to change about it'],
    [['↑', '↓'], 'In the line: a meal you had before. On a meal: a quarter more or less'],
    [['↑', '↓'], 'On a target: up or down'],
  ] },
  { name: 'Daily', keys: [
    [['a to z'], 'The whole day in one line'],
    [['←', '→'], 'On an end of the night: 15 minutes. With ↑ ↓: an hour'],
    [['↑', '↓'], 'On your weight: 0.1. On the glass: 250 ml, with ← → 50 ml'],
    [['←', '→'], 'On your steps: 100. With ↑ ↓: 1,000'],
    [['Tab'], 'In Weeks: the next day. With Shift: the one before'],
  ] },
  { name: 'Wall', keys: [
    [['a to z'], 'A new line for the wall'],
    [['←', '→'], 'The next piece'],
    [['Enter'], 'On the piece in front: turns it over'],
    [['Delete'], 'Takes down the piece in front'],
  ] },
  { name: 'Calendar', keys: [
    [['a to z'], 'Something to do, or in the timetable a class'],
    [['←', '→'], 'Another day, or another week'],
    [['Page Up', 'Page Down'], 'A week earlier or later'],
    [['↑', '↓'], 'In the week: another week'],
    [['Home'], 'Back to today'],
    [['←', '→'], 'On something in the day: 15 minutes earlier or later'],
    [['Delete'], 'On something in the day: deletes it'],
    [['← → ↑ ↓'], 'In a month: another day. Page Up and Page Down: another month'],
  ] },
  // COLLEGE, MONEY, OUTREACH and PATTERNS: their own keys, once those pages are in.
]
/** Only the lines with these words in them. */
export function shortcutsFor(text: string): Group[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return groups
  return groups.map((g) => ({ ...g, keys: g.keys.filter(([keys, does]) => { const all = `${g.name} ${keys.join(' ')} ${does}`.toLowerCase(); return words.every((w) => all.includes(w)) }) })).filter((g) => g.keys.length)
}
