# Personal App

A personal all-in-one app that runs only on this laptop. Gym and Food in Health are real and saved. College, Calendar
and Money still show invented sample data, with your real workouts and meals in between.

## Run it

Double-click `start.bat`. The first run installs what it needs (internet required once); after that it works offline,
except for asking Claude about a meal.
Close the window it opens to stop the app. Needs [Node.js](https://nodejs.org) 20.19+ or 22.12+.

From a terminal: `npm install` once, then `npm start`.

### Claude, for estimating meals

The app asks the Claude Code on this laptop, using your own Claude plan. There is no API key and no extra bill; estimates count
towards your plan's normal limits. It needs Claude Code installed and signed in. To check, open a terminal and run:

```bash
claude auth status
```

If you aren't signed in, run `claude` and sign in. If it is old, run `claude update`. Without Claude you can still enter
numbers yourself and use your saved meals.

## Using it

- Click a hill, or its name in the header, to enter a module. `Esc`, the browser's Back button or "Today" returns.
- Left and right arrows move between modules, `Enter` opens one.
- In Health, click the muscles you trained, adjust the time on the day line, and press `Enter`. `Ctrl+Z` undoes.
- Switch between Gym and Food at the top, or with the up and down arrows.
- In Food, type what you ate and press `Enter`, or add a photo: paste it, drop it on the page, choose a file or use the
  camera. Check the numbers, then press `Enter` again to log it. `~` means a guess; type over it to correct it.
- On the plate, pull a food bigger or smaller to change how much you had, or throw it off. If something is wrong, tell Claude in the line below.
- Meals you keep stand on the shelf. One click logs one now; drag it onto the day line or a day for another time.
- Point at a past day to see the body as it was. Click it to edit, delete or add a workout
  or a meal.
- Colours and content follow the clock. Drag the sun, the moon or the marker on the day line to peek at another time.

## Your data

Everything is in one file, `Personal App\data.json`, in your Windows user folder (`C:\Users\<you>`). Clearing the browser or
replacing the app doesn't touch it. Photos are sent to Claude for the estimate and not kept.

**Backups**, at the top of every page, makes a backup, restores one in a click, and can undo a restore. One is also made
automatically the first time you open the app each day. They are in `Personal App\backups`. For a copy somewhere else, use "Download a copy".

## How it is put together

| Where | What |
| --- | --- |
| `server/files.ts` | Reads and writes the data file and the backups. |
| `server/claude.ts` | Asks Claude Code to estimate a meal. |
| `src/data/format.ts` | What is saved, and the check it has to pass. |
| `src/data/store.ts` | Your data in the browser: shows a change at once, then saves it. |
| `src/data/sample.ts` | All sample data. |
| `src/data/derive.ts` | Every number on the main page, from the samples, your workouts and meals, and the time. |
| `src/health/` | The gym: muscles, logging, the strip of days, the mirror. |
| `src/food/` | Food: the plate, the jars, the shelf, checking an estimate. |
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
