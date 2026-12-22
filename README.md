# Personal App

A personal all-in-one app that runs only on this laptop. For now it has the main page and the
opening view of each module, filled with invented sample data. Nothing is saved.

## Run it

Double-click `start.bat`. The first run installs what it needs (internet required once); after that it works offline.
Close the window it opens to stop the app. Needs [Node.js](https://nodejs.org) 20.19+ or 22.12+.

From a terminal: `npm install` once, then `npm start`.

## Using it

- Click a hill, or its name in the header, to enter a module. `Esc`, the browser's Back button or "Today" returns.
- Left and right arrows move between modules, `Enter` opens one.
- Colours and content follow the clock. Preview another time with the buttons at the top right, or drag the sun, the
  moon or the marker on the day line. "Now" goes back to the real time.

## How it is put together

| Where | What |
| --- | --- |
| `src/data/sample.ts` | All sample data. One list of entries feeds every page. |
| `src/data/derive.ts` | Every number in the app, worked out from that list and the time. |
| `src/data/copy.ts` | The sentences. |
| `src/day/theme.ts` | The four palettes and the blending between them. |
| `src/day/` | Sky, day line, calendar. |
| `src/areas/` | The other modules' opening views. |
| `src/art/` | The illustrations. |

## Add a module

1. Add it to the list in `src/modules.ts` (name, menu position, hill) and to `depth` below it.
2. Give it a colour in each of the four palettes in `src/day/theme.ts`.
3. Draw what stands on its hill in `src/art/`, and its opening view in `src/areas/`.
4. Place both in `src/App.tsx`, next to the others.
