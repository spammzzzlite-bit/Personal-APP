# Personal App

A personal all-in-one app that runs only on this laptop. The gym in Health is real and saved. College, Calendar and Money
still show invented sample data, with your real workouts in between.

## Run it

Double-click `start.bat`. The first run installs what it needs (internet required once); after that it works offline.
Close the window it opens to stop the app. Needs [Node.js](https://nodejs.org) 20.19+ or 22.12+.

From a terminal: `npm install` once, then `npm start`.

## Using it

- Click a hill, or its name in the header, to enter a module. `Esc`, the browser's Back button or "Today" returns.
- Left and right arrows move between modules, `Enter` opens one.
- In Health, click the muscles you trained, adjust the time on the day line, and press `Enter`. `Ctrl+Z` undoes.
- Point at a past day to see the body as it was. Click it to edit, delete or add a workout.
- Colours and content follow the clock. Preview another time with the buttons at the top right, or drag the sun, the
  moon or the marker on the day line. "Now" goes back to the real time.

## Your data

Everything is in one file, `Personal App\data.json`, in your Windows user folder (`C:\Users\<you>`). Clearing the browser or
replacing the app doesn't touch it.

**Backups**, at the top of every page, makes a backup, restores one in a click, and can undo a restore. One is also made
automatically the first time you open the app each day. They are in `Personal App\backups`. For a copy somewhere else, use "Download a copy".

## How it is put together

| Where | What |
| --- | --- |
| `server/` | Reads and writes the data file and the backups. |
| `src/data/format.ts` | What is saved, and the check it has to pass. |
| `src/data/store.ts` | Your data in the browser: shows a change at once, then saves it. |
| `src/data/sample.ts` | All sample data. |
| `src/data/derive.ts` | Every number on the main page, from the samples, your workouts and the time. |
| `src/health/` | The gym: muscles, logging, the strip of days, the mirror. |
| `src/data/copy.ts` | The sentences. |
| `src/day/theme.ts` | The four palettes and the blending between them. |
| `src/day/` | Sky, day line, calendar. |
| `src/areas/` | The opening views of College and Money. |
| `src/art/` | The illustrations. |

## Add a module

1. Add it to the list in `src/modules.ts` (name, menu position, hill) and to `depth` below it.
2. Give it a colour in each of the four palettes in `src/day/theme.ts`.
3. Draw what stands on its hill in `src/art/`, and its opening view in `src/areas/`.
4. Place both in `src/App.tsx`, next to the others.
