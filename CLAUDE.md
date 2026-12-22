# Personal App: decisions to keep

One person's app. It runs on their Windows laptop through `start.bat`. No hosting, no accounts. Data stays on the laptop, with
one exception: the words or photo of a meal go to Claude when they ask for an estimate. Nothing else is ever sent.
`README.md` says how to run it and where things are. `DESIGN.md` has the design rules.

## State of each part

- **Health** has Gym and Food, and both are real. Weight, steps and supplements each get their own round.
- **College, Calendar and Money** still show invented samples, and the header says so. Real workouts and meals already
  appear on the main page and in the Calendar.

## Saving

- All data is one readable file, `Personal App\data.json` in the user folder. It is outside the app's folder so that
  replacing or uploading the app can't touch it, and outside Documents because Windows often copies that to OneDrive.
- The dev server itself reads and writes it (`server/`, under `/api`). It refuses requests from other websites.
- Writes go to a temporary file that is swapped in. Changes to the file happen one at a time.
- **Never write over a file that can't be read.** Show the problem and offer a backup.
- The browser holds only changes that are waiting because the app was closed. They are sent when it is back.
- Backups are in `Personal App\backups`: one automatic each day (30 kept), the ones made by hand (all kept), and one made
  before every restore (10 kept), which is what makes a restore undoable.

## The format (`src/data/format.ts`)

- A workout is `id, date, start, minutes, muscles, created, changed`. Dates are plain local days (`2026-12-22`), so nothing
  belongs to a semester or a time zone.
- Each log keeps its own list of muscles. Exercises, when they come, are added to a log as an extra field; the muscles stay
  the truth for the body, so old logs keep working.
- A meal is `id, date, time, name, foods, usual, created, changed`. Each food has its own grams of protein, carbs and fat,
  and `estimated` lists which of the three are still a guess. A number the person typed is never in there.
- `usuals` are the meals on the shelf. A logged meal holds a copy of the foods, so changing the shelf never changes a log.
- Muscle ids in `src/health/muscles.ts` and drawing ids in `src/food/kinds.ts` are permanent. Rename the label, never the id.
- Fields, muscles and drawings the app doesn't know are kept when something is edited or restored.
- New parts of Health are new lists beside `workouts`, `meals` and `usuals`: add them to `Lists` in `format.ts` and saving,
  backups and restore cover them. An older file without a list is fine. Raise `VERSION` only if old files need converting.

## The gym

- Colour means days since a muscle was trained: gold today, then orange, pink, magenta, violet, and at rest after five days.
  It counts calendar days. The body, the labels, the strip of days and the path on the hill all use it. White means picked.
- Logging: pick muscles (or a quick pick), a block appears on the day line ending now, adjust it, Enter. A log can't start
  in the future.
- Pointing at a past day shows the body as it was then. Clicking it opens that day to edit, delete or add.
- Every log, edit, delete and restore can be undone.
- Quick picks are combinations trained at least twice in 90 days, topped up with push, pull and leg day.
- No goals, targets, streaks or "missed" for workouts. An empty day is just empty.

## Food

- It is the same world as Gym: the sun rolls over into a plate and the body steps aside. The days, the ground and the
  light stay. `#health` is Gym, `#health/food` is Food.
- Three jars hold the day's protein, carbs and fat as beads. Hollow beads are not logged yet. No targets, no calories, no
  "too much": the jars only show what was eaten.
- Logging: type anywhere (or paste, drop, choose or take a photo), Enter, check, Enter. Nothing is saved before the second
  Enter. A guess has a `~` until the person types over it, in the totals too.
- The shelf logs a meal in one click, with undo. While another meal is being checked, a shelf meal joins it instead, so
  nothing on the plate is lost. The shelf puts meals usually eaten around this hour first.
- Entering numbers by hand and the shelf must work in every state: offline, signed out, or while Claude is still thinking.
- Photos are made smaller in the browser, sent to Claude, and never saved.

## Claude's estimates (`server/claude.ts`)

- The server runs the Claude Code installed on the laptop, signed in with the person's own plan. **Never an API key**: keys are
  taken out of its surroundings, and if it would still use one it is stopped and the page says so.
- It gets no tools and no project files, and the meal goes in through its input, never the command line. Words in a meal or on a photo
  can't make it do anything. Keep it that way.
- Foods are sent to the page one by one while it writes. It gives up after 20 seconds of silence.
- Each thing that can go wrong has its own plain sentence with what to do, and the typed words stay in the box.
- The estimator never touches the data file.

## Room for the rest of Health

Weight, steps and supplements each get their own full-screen place inside Health, beside Gym and Food in the header, not a card.
Drawings from the first version (shaker, capsules, footprints) are kept in `src/art/Gym.tsx`, unused for now.

## Drawing and motion

- Everything is drawn on one stage at least 1536 by 778 units, scaled to the window. Nothing scrolls. Check 1280x593,
  1366x641, 1440x820 and 1920x953.
- The light follows the clock by itself; there are no buttons for it. Dragging the sun, moon or marker peeks at another
  time, and letting go brings back now.
- Colours are worked out from the hour in `src/day/theme.ts`. Don't write colours into components; add them there for all four
  times of day.
- The body is hand-drawn in `src/art/figureShapes.ts`, with no downloaded model or images.
- Animation never delays a click, and everything respects "reduce motion".

## Checking a change

- **Never test on the real data.** Set `PERSONAL_APP_DATA` to an empty folder first. To run beside another copy:
  `npx vite --port 5199 --bypass-lock`.
- Don't spend the person's plan on tests: point `PERSONAL_APP_CLAUDE` at a small script that answers like Claude Code
  (`stream-json` lines). Try the real one once at the end.
- To see another time of day, give the browser a fixed clock (Playwright: `page.clock.setFixedTime`).
- Run `npx tsc --noEmit` and `npm run build`.
- For food, check at least: estimate, change a number, log, undo; the shelf; each kind of trouble; entering by hand offline.
- For saving, check at least: still there after stopping and starting the app in a clean browser, back up, delete, restore,
  undo the restore, and a damaged file being left alone.
- Take screenshots at all four times of day and look at them.
