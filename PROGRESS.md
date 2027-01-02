# Progress

## Daily as one dial, 2 January 2027

He found the weight, water, steps and pills of the console "ai slop & clumsy", and picked "One dial" from two redraws. It replaces the console. On a branch until he says yes to `main`.

| Part | State |
| --- | --- |
| The ring and its five lines, laptop and phone, day and night, empty and full | Done. Everything turned, pressed, typed and taken back by script on the real pages, looked at in pictures |
| Going from one thing to the next with `Enter` and `Tab`, a past day, more than five supplements, targets | Done the same way |

Not tried: how it moves under a real finger or mouse.

## Daily as a console, 1 January 2027

He asked for a Daily that feels like a niche product you pay for, and picked "Console" from five clickable drafts. On `main` since 1 January 2027, evening, on his yes.

| Part | State |
| --- | --- |
| Clock, drum, tank, wheel and strip, laptop and phone, day and night, empty and full | Done. Every control used by script on the real pages, saved and taken back, looked at in pictures |
| Only meals had on 3 days in 4 weeks, or pinned, are offered; × takes one away | Done, tested |

Not tried: how it moves and feels under a real finger or mouse. Offered and not picked, so not built: a tracker of his own, clicks and buzz, a phone widget, a Sunday picture.

## The phone, 1 January 2027

On `main` since 1 January 2027, evening. How it works stands in `CLAUDE.md` ("The phone and the online copy").

| Part | State |
| --- | --- |
| Changes told thing by thing, both ways, and after being offline | Done, tested, also against Cloudflare's own program run locally |
| Coming in by code or password, devices, backups and files online | Done, tested the same way |
| Quick add, the phone's Backups, Claude away | Done, used by script on the real pages |
| The Android app, signed on the laptop | Built by GitHub and used on an emulated Android 15: code, every page, shortcut, shared link, no net and back (`android/try.mjs`). That phone had no steps to count |
| `online.bat` | Every path tried with a stand-in for Cloudflare. **Not with a real account** |

Not tried: a real phone, a real Cloudflare account, steps from OxygenOS, motion and touch on glass.

## College, 1 January 2027: start here

All seven steps of the agreed plan are built and on `main`. 2,420 tests, the types and the build are clean. The full plan is in the project's folder (`college-plan/subjects-and-folders.md`).

| Part | State |
| --- | --- |
| Two numbers a test, best of, class average, old data unchanged | Done, tested |
| The seven subjects of 3-2 with topics and Drive folders, files of his own | Done, tested |
| Start fresh, with a backup first | Done, tested, also taking it back |
| The page: one line a subject, Edit, ticks, notes, what's next, phone layout | Done, looked at in pictures |
| A dropped handout sorts itself | Done with a made-up Claude. **Not tried with a real handout on his laptop** |
| Mail sync | Done. With the real Claude Code and a made-up mailbox it read two boxes, and a try to send was denied and stopped. **Not tried with his real Gmail** |

To check on his laptop, in this order: drop one handout; turn on "Sync mail" and see whether both addresses are found and how long it takes; the motion in a real browser.

Open: the topics before and after the midsem are a guess for most subjects, and those of PDE don't come from its handout. All splits are last year's until the new handouts are in. Lists of marks attached to a mail aren't read, because they hold other people's marks. Patterns has no row for marks.

## The round of 28 and 29 December 2026

Goal: from a good personal app to something you would pay for, without rebuilding what works. `PLAN.md` has the plan, this file says where it stands.

## Next (31 December, evening)

Everything is on `main`. This round gave Calendar, Food, Outreach, Money and College a new layout, Daily a headline that asks one thing at a time, and one rule for keys and lines on every page.

| Review (design, originality, polish, function) | Whole app |
| --- | --- |
| Start of the round | 8, 8.5, 7, 7 |
| After Calendar, Food, Outreach, Daily | 8.5, 8.5, 7, 7 |
| After Money, College and the keys | 8.5, 9, 7.5, 7.5 |

The last review's 15 findings are fixed since, and nobody has scored the app after that.

What was borrowed, and what for: Sunsama's keys on one task and its next free gap (Calendar: T, H), Structured's one at a time (old things in Plan tomorrow), Superhuman and Linear's triage (Outreach: answer, and the next is there), MacroFactor's count of actions for a known food (Food: keys 1 to 6). Emil Kowalski: what a key does is never animated.

1. Look at everything in a real browser: motion, touch, speed, focus after a click, pulling along the cord, the stairs and the queue.
2. Gym, Wall, Later and Patterns were only checked, not redone. The Gym stays on the day a line names after Enter; Daily goes back.
3. In a very full day at 1280x620 the Calendar shows only two open things, because the classes take the room.
4. The second backup folder on Windows itself: drive letters, a slow stick.
5. "met priya at 5, paid 60" stays one to-do. A letter pressed on something chosen acts at once; a word begun more than 1.2 s later misses that letter, and the line says what the key did.
6. Set aside until the user has a plan: joining Outreach with other tools.

## Bugs put right (saved outputs that changed on purpose)

| What | Before | Now |
| --- | --- | --- |
| `weekLine` in `src/calendar/say.ts` | "Databases report due due in 4 days" | "Databases report due in 4 days" |
| `alike` in `src/calendar/days.ts` | "Study Data Structures" counted for the Databases report, because "databases" begins with "data": 15 of 15 sessions there, none for the Data Structures assignment | Each counts for its own: 6 and 9. "math" and "maths", "chem" and "chemistry" still go together (`tests/words.test.ts`) |
| `readTodo` in `src/todos/words.ts` | "read chapter 4 in the evening" was at 7:00 PM sharp | Roughly then (`rough`, and `part`, which is never saved), as a click on Evening always was |
| `didLine` in `src/calendar/say.ts` | "Buy notebooks. Tick the rest if you did it." could not be understood | "Done: buy notebooks." |

## Where it stands (29 December, 2 AM)

Done and joined: the shared look, Home, College, Money, Outreach, Patterns, the line for everything, small windows for every page, first run, loading, an unreachable server, a crash.
661 tests pass, types and build are clean. Taken out because nothing needs them any more: `src/data/sample.ts`, `src/areas/`, `src/art/Coins.tsx`, `src/day/Row.tsx`, `src/day/Ground.tsx` (invented samples and the old look).

Stopped here because the free credit no longer covered all of the work. Next, in this order:

0. **The new Home is there** (29 December, `src/front/`): nine fields, the one hot red, the evening from question to question. Three directions were built and this one was picked. The room with its doorways is gone, and what only it used. Not done: seeing it in a real browser, by hand.
1. A separate critical reviewer uses the running app and scores design, originality, polish and function. Fix, then review again. **Not done yet, so there are no scores.**
2. Known weak spots: the empty Calendar ("Nothing more planned today" is wrong for someone new), and Daily empty in a small window (its line looks like data). "wifi" and "wi-fi" are two bills in Money. A bill can't be split.
3. Then make Gym, Food, Daily, the Calendar and saving even better (the user asked for this as the last step, after the first round of fixes).
4. Look at it in a real browser: motion, scrolling, touch, hover, speed. Only drawn pictures and scripts were possible here.

## Decided in this round

- **Styles are global.** Start every selector with a class of its own area. `.small` and `.coming button` reached into other pages once.
- **An empty page** shows its finished drawing in dashes, without numbers, and one thing to begin with. Never a full line or a filled glass.
- **College.** What comes next stands in front, with its beam across the window and what each grade takes in it; where the semester can still end is one quiet sentence at the foot. A number in a beam always says what it is. Sure is filled, supposed is dashed and says "if", open is an outline. What ifs are never saved. A subject counts for the SGPA once its grade can't change any more, or once what is left is supposed. Cut-offs are a guess until set, and say so. No ranking, no red for bad, no forecast.
- **Money.** Your own part counts. Paying back is neither spent nor earned. Everything is said before Enter, and nothing is saved from a line with something unreadable. A limit only once set. The currency is only a sign. Since 31 December the stairs are the page: what is left on top, no column, no bars.
- **Outreach.** Nothing is ever sent. One stands in front on their cord. The open knot is the next step; letting it go before today is the answer it was planned as.
- **Patterns.** A typed question is a new one, and "and" adds to it. "sleep vs spending" and "do i sleep better when i train" work, and what was wondered about is answered also when nothing differs. It is a grid of days since 30 December, see CLAUDE.md. Counts are always said, silence with too few days (4 values, 5 days), never a cause. "At least" and "at most" include the number.
- **The line for everything** has no parsers of its own, it uses those of the pages. `tests/anything.test.ts` holds real lines with their first reading: add to it when a parser or the ranking changes. A new key belongs in `shortcuts.ts`, a new list in `thingsOf`, `goTo` and the pane.
- **The main page.** All names stand on one line. What has an hour stands at its hour. From 8 PM the line names what isn't written down, and only what was written down in the last 14 days. No "missed".
- **Small windows.** Nothing pulled sideways changes before it is clear that the hand doesn't scroll (`along()`). A box in a sheet is closed by the sheet. What is drawn in the dock needs its own `of-<area>`.
