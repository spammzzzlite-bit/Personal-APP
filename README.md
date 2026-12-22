# Personal App

Home page for a personal app that runs only on this laptop.

## Run it

Double-click `start.bat`. The first run installs what it needs (internet required once); after that it works offline.
Close the window it opens to stop the app. Needs [Node.js](https://nodejs.org) 20.19+ or 22.12+.

From a terminal: `npm install` once, then `npm start`.

## Add a module

1. Draw its illustration in `src/illustrations/` (see `types.ts` for what it receives).
2. Add one entry to the list in `src/panels.ts`.

The layout, name sizes, keyboard order and full-screen view follow from that list.
