# Personal App: decisions to keep

One person's app. It runs on their Windows laptop through `start.bat`. No hosting, no accounts, nothing sent anywhere.
`README.md` says how to run it and where things are. `DESIGN.md` has the design rules.

## State of each part

- **Health** has the gym, and it is real. Macros, weight, steps and supplements each get their own round.
- **College, Calendar and Money** still show invented samples, and the header says so. Real workouts already appear on
  the main page and in the Calendar.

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
- Muscle ids in `src/health/muscles.ts` are permanent. Rename the label, never the id.
- Fields and muscles the app doesn't know are kept when a log is edited or restored.
- New parts of Health go beside `workouts` in `health`. Raise `VERSION` only if old files need converting.

## The gym

- Colour means days since a muscle was trained: gold today, then orange, pink, magenta, violet, and at rest after five days.
  It counts calendar days. The body, the labels, the strip of days and the path on the hill all use it. White means picked.
- Logging: pick muscles (or a quick pick), a block appears on the day line ending now, adjust it, Enter. A log can't start
  in the future.
- Pointing at a past day shows the body as it was then. Clicking it opens that day to edit, delete or add.
- Every log, edit, delete and restore can be undone.
- Quick picks are combinations trained at least twice in 90 days, topped up with push, pull and leg day.
- No goals, targets, streaks or "missed" for workouts. An empty day is just empty.

## Room for the rest of Health

Macros, weight, steps and supplements each get their own full-screen place inside Health, not a card beside the body. Drawings
from the first version (shaker, capsules, footprints) are kept in `src/art/Gym.tsx` for them, unused for now.

## Drawing and motion

- Everything is drawn on one stage at least 1536 by 778 units, scaled to the window. Nothing scrolls. Check 1280x593,
  1366x641, 1440x820 and 1920x953.
- Colours are worked out from the hour in `src/day/theme.ts`. Don't write colours into components; add them there for all four
  times of day.
- The body is hand-drawn in `src/art/figureShapes.ts`, with no downloaded model or images.
- Animation never delays a click, and everything respects "reduce motion".

## Checking a change

- **Never test on the real data.** Set `PERSONAL_APP_DATA` to an empty folder first. To run beside another copy:
  `npx vite --port 5199 --bypass-lock`.
- Run `npx tsc --noEmit` and `npm run build`.
- For saving, check at least: still there after stopping and starting the app in a clean browser, back up, delete, restore,
  undo the restore, and a damaged file being left alone.
- Take screenshots at all four times of day and look at them.
