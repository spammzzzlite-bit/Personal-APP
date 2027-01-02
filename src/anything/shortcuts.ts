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
    [['Ctrl', 'V'], 'A link, when no field is open: keeps it for later. M then puts it on the side of must learn'],
    [['Ctrl', 'Z'], 'Takes back what you did last, on whichever page that was'],
    [['Ctrl', 'Y'], 'Does it again. Ctrl Shift Z too'],
    [['Esc'], 'Closes one thing at a time, then goes to Home'],
    [['←', '→'], 'The page before or after, where they do nothing else'],
    [['Tab'], 'To the next button or handle'],
  ] },
  { name: 'In this line', keys: [
    [['↑', '↓'], 'Choose. Page Up and Page Down go further'],
    [['Enter'], 'Does it'],
    [['Shift', 'Enter'], 'Saves it, and the line stays for the next one'],
    [['Ctrl', 'Z'], 'With an empty line: takes back what you did last'],
    [['?'], 'In the empty line: these keys'],
    [['Esc'], 'Empties the line, then closes it'],
  ] },
  { name: 'Home', keys: [
    [['a to z'], 'A new to-do, like pay rent 8pm'],
    [['← → ↑ ↓'], 'To the field beside it'],
    [['Enter'], 'Goes in, or opens what you are on. In the evening it begins to write the day down'],
    [['1 to 9', '0'], 'A place on the ring'],
    [['Space'], 'On a to-do: it is done'],
    [['← → ↑ ↓'], 'On a block of the day: 15 minutes. On the water: 250 ml'],
    [['Tab'], 'While you write the day down: skips a question. With Shift: the one before. Esc ends it'],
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
    [['a to z'], 'What you ate, like frankie 450 kcal. With a meal open: what to change about it'],
    [['1 to 6'], 'While the line is empty: logs what has that number in the open row'],
    [['↑', '↓'], 'In the line: a meal you had before. On a meal: a quarter more or less'],
    [['↑', '↓'], 'On a target: up or down'],
  ] },
  { name: 'Daily', keys: [
    [['a to z'], 'The whole day in one line'],
    [['Enter'], 'Does what the first button under the headline says, and goes on. A number you only see in dashes is never saved by it'],
    [['Tab'], 'From one number to the next, ready to type. ↑ ↓ step it'],
    [['↑', '↓'], 'On the five lines: the ring becomes the next one'],
    [['←', '→'], 'On a hand of the ring, a small step: 15 minutes, 0.1 of your weight, 50 ml, 100 steps'],
    [['↑', '↓'], 'On a hand of the ring, a large one: an hour, 1, 250 ml, 1,000 steps'],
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
    [['↑', '↓'], 'In the week: another week. In the day: along what is open'],
    [['Enter'], 'With an empty line: the one in front is done, or the one you went to'],
    [['T', 'H', 'D'], 'On the one you went to with the arrows: tomorrow, the next free hour, another day'],
    [['Home'], 'Back to today'],
    [['←', '→'], 'On something in the day: 15 minutes earlier or later'],
    [['Delete'], 'On something in the day: deletes it'],
    [['← → ↑ ↓'], 'In a month: another day. Page Up and Page Down: another month'],
  ] },
  { name: 'College', keys: [
    [['a to z'], 'A mark, like physics midsem 34/50, a topic, or a grade to reach'],
    [['↑', '↓'], 'From subject to subject. With one you brought to the front: the next one'],
    [['Enter'], 'On a subject: brings it to the front'],
    [['←', '→'], 'On something still open: what if you got a little more or less. With Shift: 0.1'],
    [['Page Up', 'Page Down'], 'There: to the next grade, or the one before. Home and End: nothing, or all of it'],
    [['Delete'], 'There: supposes nothing any more'],
    [['←', '→'], 'On the letter of a grade: it begins a point earlier or later. With Shift: half a point'],
    [['↑', '↓'], 'In All semesters, on an average: 0.1. With Shift: 0.01'],
  ] },
  { name: 'Money', keys: [
    [['a to z'], 'What you paid or got, like chai 20'],
    [['/'], 'Looks for a payment, like /swiggy'],
    [['Page Up', 'Page Down'], 'The month before or after. In the year: a year'],
    [['←', '→'], 'On the days of a month: another day. Home and End: the first and the last'],
    [['↑', '↓'], 'There: through what you paid for on that day'],
    [['Enter'], 'There: opens the payment you are on, or stays on that day'],
    [['Space'], 'There: lifts it out, to see the month without it'],
    [['↑', '↓'], 'On the limit: up or down'],
    [['Delete'], 'With a payment open: deletes it'],
  ] },
  { name: 'Outreach', keys: [
    [['↑', '↓'], 'Takes hold of the one in front, then of the next one or the one before'],
    [['1', '2', '3'], 'Then, about that one: I wrote, They answered, We talked. After it the next one is there'],
    [['L'], 'Then: later, the step a few days on'],
    [['N'], 'Then: no longer needed'],
    [['a to z'], 'What happened, like wrote to kite labs. Only a day, like friday, moves the step. With someone open: what was said'],
    [['Enter'], 'All there is about the one in front'],
    [['←', '→'], 'Along the cord, from one thing said to the next'],
    [['/'], 'Looks through everyone'],
    [['←', '→'], 'On the knot of a next step: a day earlier or later. With Shift: a week'],
    [['Shift', 'Enter'], 'In what was said: a new line'],
  ] },
  { name: 'Patterns', keys: [
    [['a to z'], 'A question to your days, like slept over 7h'],
    [['S'], 'Sorts the squares into piles, and back into their weeks'],
    [['←', '→'], 'A week earlier or later'],
    [['↑', '↓'], 'A day earlier or later. With Shift: takes in a stretch of days'],
    [['Enter'], 'Opens the day you are on'],
    [['Page Up', 'Page Down'], 'The thing before or after in the line of names. [ and ] do the same'],
    [['←', '→'], 'On an end of the scale: draws a line and moves it. With Shift: in bigger steps'],
    [['Delete'], 'On that line, or on a word of the question: takes it away'],
  ] },
  { name: 'Later', keys: [
    [['a to z'], 'Looks through what you kept. With a link in the line it is kept'],
    [['↑', '↓'], 'Lifts one after the other. Page Up and Page Down go further, Home and End to the newest and the oldest'],
    [['←', '→'], 'Maybe, and must learn'],
    [['Enter'], 'Takes out the one that is lifted. Once more opens its link'],
    [['M'], 'On the one you went to with the arrows: puts it on the other side'],
    [['P'], 'Pulls one out by chance'],
    [['Delete'], 'Lets go of it'],
    [['Shift', 'Enter'], 'In the line: keeps the words, also when something fits them'],
  ] },
]
/** Only the lines with these words in them. */
export function shortcutsFor(text: string): Group[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return groups
  return groups.map((g) => ({ ...g, keys: g.keys.filter(([keys, does]) => { const all = `${g.name} ${keys.join(' ')} ${does}`.toLowerCase(); return words.every((w) => all.includes(w)) }) })).filter((g) => g.keys.length)
}
