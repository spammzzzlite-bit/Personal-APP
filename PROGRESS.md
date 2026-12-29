# Progress: the round of 28 and 29 December 2026

Goal: from a good personal app to something you would pay for, without rebuilding what works. `PLAN.md` has the plan, this file says where it stands.

## Paused (30 December, 2:20 AM): pick up here

`main` has the first Dial with the older pages. This branch has more: the newest pages and, in the last commit but one, the finished Dial on large windows. **That Dial is unfinished work: it was stopped in the middle, and neither looked at nor fully tested here.**
Start with types, tests, build and pictures by day and night. Then go on with the list below: point 1 is begun for large windows, small windows still show the mosaic, the colour columns of the pages are not checked.

## Next (29 December, 4:45 PM): start here

Two reviews are done: design 7, originality 8, polish 6, function 6; after fixing 38 findings 8, 9, 7, 7. The 25 findings of the second one are fixed too, but not reviewed again.

Three home pages were built: a mosaic of colour fields (in the app now), a dial (branch `claude/personal-app-dial`) and a written sentence. The user wants Home to look professional and picked the **dial**; the mosaic and the sentence go.

1. Finish the dial in place of the mosaic (`src/front/`), large and small. Keep what is not the mosaic's look: the evening questions (`walk.ts`, `Ask.tsx`, `evening.ts`), undo, the shared rule for what comes next.
2. The colour columns of the pages came from the mosaic. Bring the pages to the dial's restraint: neutral ground, fine lines, one accent.
3. Pictures of one or two other professional home pages beside the dial, with an honest pick: a score (nine quiet lines through the hours, with a playhead) and an index (nine precise rows, each with its last 28 days, that open in place).
4. Patterns again, as a calm grid of days like GitHub's contribution graph: minimal, creative, fun, everything can be played with. What it is for stays: seeing what good days share.
5. A third review that judges every page against "professional", then the last polish.

## Bugs put right (saved outputs that changed on purpose)

| What | Before | Now |
| --- | --- | --- |
| `weekLine` in `src/calendar/say.ts` | "Databases report due due in 4 days" | "Databases report due in 4 days" |
| `alike` in `src/calendar/days.ts` | "Study Data Structures" counted for the Databases report, because "databases" begins with "data": 15 of 15 sessions there, none for the Data Structures assignment | Each counts for its own: 6 and 9. "math" and "maths", "chem" and "chemistry" still go together (`tests/words.test.ts`) |
| `readTodo` in `src/todos/words.ts` | "read chapter 4 in the evening" was at 7:00 PM sharp | Roughly then (`rough`, and `part`, which is never saved), as a click on Evening always was |

## Where it stands (29 December, 2 AM)

Done and joined: the shared look, Home, College, Money, Outreach, Patterns, the line for everything, small windows for every page, first run, loading, an unreachable server, a crash.
661 tests pass, types and build are clean. Taken out because nothing needs them any more: `src/data/sample.ts`, `src/areas/`, `src/art/Coins.tsx`, `src/day/Row.tsx`, `src/day/Ground.tsx` (invented samples and the old look).

Stopped here because the free credit no longer covered all of the work. Next, in this order:

0. **The new Home is there** (29 December, `src/front/`): nine fields, the one hot red, the evening from question to question. Three directions were built and this one was picked. The room with its doorways is gone, and what only it used. Not done: seeing it in a real browser, by hand.
1. A separate critical reviewer uses the running app and scores design, originality, polish and function. Fix, then review again. **Not done yet, so there are no scores.**
2. Known weak spots: the empty Calendar ("Nothing more planned today" is wrong for someone new), and Daily empty in a small window (its line looks like data). In a small window the bars of Outreach have the colours of Food. "wifi" and "wi-fi" are two bills in Money. A bill can't be split.
3. Then make Gym, Food, Daily, the Calendar and saving even better (the user asked for this as the last step, after the first round of fixes).
4. Look at it in a real browser: motion, scrolling, touch, hover, speed. Only drawn pictures and scripts were possible here.

## Decided in this round

- **Styles are global.** Start every selector with a class of its own area. `.small` and `.coming button` reached into other pages once.
- **An empty page** shows its finished drawing in dashes, without numbers, and one thing to begin with. Never a full line or a filled glass.
- **College.** The headline is where the semester can still end; what has settled so far stands under it. A number in a beam always says what it is. Sure is filled, supposed is dashed and says "if", open is an outline. What ifs are never saved. A subject counts for the SGPA once its grade can't change any more, or once what is left is supposed; the span stands beside it. Cut-offs are a guess until set, and say so. No ranking, no red for bad, no forecast.
- **Money.** Your own part counts. Paying back is neither spent nor earned. Everything is said before Enter, and nothing is saved from a line with something unreadable. A limit only once set. The currency is only a sign.
- **Outreach.** Nothing is ever sent. The knot at the end of a thread is the next step; letting it go before today asks what happened.
- **Patterns.** A typed question is a new one, and "and" adds to it. "sleep vs spending" and "do i sleep better when i train" work, and what was wondered about is answered also when nothing differs. At rest one row stands out with its line ready to pull. Counts are always said, silence with too few days (4 values, 5 days), never a cause. "At least" and "at most" include the number.
- **The line for everything** has no parsers of its own, it uses those of the pages. `tests/anything.test.ts` holds real lines with their first reading: add to it when a parser or the ranking changes. A new key belongs in `shortcuts.ts`, a new list in `thingsOf`, `goTo` and the pane.
- **The main page.** All names stand on one line. What has an hour stands at its hour. From 8 PM the line names what isn't written down, and only what was written down in the last 14 days. No "missed".
- **Small windows.** Nothing pulled sideways changes before it is clear that the hand doesn't scroll (`along()`). A box in a sheet is closed by the sheet. What is drawn in the dock needs its own `of-<area>`.
