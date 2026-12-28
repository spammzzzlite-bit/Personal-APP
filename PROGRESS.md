# Progress: the round of 28 and 29 December 2026

Goal: from a good personal app to something you would pay for, without rebuilding what works. `PLAN.md` has the plan, this file says where it stands.

## Bugs put right (saved outputs that changed on purpose)

| What | Before | Now |
| --- | --- | --- |
| `weekLine` in `src/calendar/say.ts` | "Databases report due due in 4 days" | "Databases report due in 4 days" |
| `alike` in `src/calendar/days.ts` | "Study Data Structures" counted for the Databases report, because "databases" begins with "data": 15 of 15 sessions there, none for the Data Structures assignment | Each counts for its own: 6 and 9. "math" and "maths", "chem" and "chemistry" still go together (`tests/words.test.ts`) |

## Where it stands (29 December, 2 AM)

Done and joined: the shared look, the main page as a room, College, Money, Outreach, Patterns, the line for everything, small windows for every page, first run, loading, an unreachable server, a crash.
661 tests pass, types and build are clean. Taken out because nothing needs them any more: `src/data/sample.ts`, `src/areas/`, `src/art/Coins.tsx`, `src/day/Row.tsx`, `src/day/Ground.tsx` (invented samples and the old look).

Stopped here because the free credit no longer covered all of the work. Next, in this order:

0. **First: a wholly new home page** (asked for on 29 December, for after the reset at 2:30 PM). The user finds the present Today page weak in its theme, its motion and the way things are shown. What they want: a Home that opens
   first and leads into each section, not the usual dashboard, with the most creativity and interactivity, ideas learned from well-known sites and apps (never copied), and own judgment rather than only what they said.
   So the room with its doorways is not sacred any more. What the page does stays (to-dos, the day, quick logging), and old links keep working. Way: three clearly different working directions, scored in the running app, pictures of
   all three to the user with a pick, then the best one built fully.
1. A separate critical reviewer uses the running app and scores design, originality, polish and function. Fix, then review again. **Not done yet, so there are no scores.**
2. Known weak spots: the empty pages of Food (right half), Daily (its lines look like data), College (a large void), Calendar ("Nothing more planned today" is wrong for someone new) and Patterns (rows without names). In a small window the bars of Outreach have the colours of Food. "wifi" and "wi-fi" are two bills in Money. A bill can't be split.
3. Then make Gym, Food, Daily, the Calendar and saving even better (the user asked for this as the last step, after the first round of fixes).
4. Look at it in a real browser: motion, scrolling, touch, hover, speed. Only drawn pictures and scripts were possible here.

## Decided in this round

- **Styles are global.** Start every selector with a class of its own area. `.small` and `.coming button` reached into other pages once.
- **College.** Sure is filled, supposed is dashed and says "if", open is an outline. What ifs are never saved. A subject counts for the SGPA once its grade can't change any more, or once what is left is supposed; the span stands beside it. Cut-offs are a guess until set, and say so. No ranking, no red for bad, no forecast.
- **Money.** Your own part counts. Paying back is neither spent nor earned. Everything is said before Enter, and nothing is saved from a line with something unreadable. A limit only once set. The currency is only a sign.
- **Outreach.** Nothing is ever sent. The knot at the end of a thread is the next step; letting it go before today asks what happened.
- **Patterns.** Counts are always said, silence with too few days (4 values, 5 days), never a cause. "At least" and "at most" include the number.
- **The line for everything** has no parsers of its own, it uses those of the pages. `tests/anything.test.ts` holds real lines with their first reading: add to it when a parser or the ranking changes. A new key belongs in `shortcuts.ts`, a new list in `thingsOf`, `goTo` and the pane.
- **The main page.** All names stand on one line. What has an hour stands at its hour. From 8 PM the line names what isn't written down, and only what was written down in the last 14 days. No "missed".
- **Small windows.** Nothing pulled sideways changes before it is clear that the hand doesn't scroll (`along()`). A box in a sheet is closed by the sheet. What is drawn in the dock needs its own `of-<area>`.
