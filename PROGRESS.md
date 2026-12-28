# Progress: the round of 28 and 29 December 2026

Goal: from a good personal app to something you would pay for, without rebuilding what works. `PLAN.md` has the plan, this file says where it stands.

## Bugs put right (saved outputs that changed on purpose)

| What | Before | Now |
| --- | --- | --- |
| `weekLine` in `src/calendar/say.ts` | "Databases report due due in 4 days" | "Databases report due in 4 days" |
| `alike` in `src/calendar/days.ts` | "Study Data Structures" counted for the Databases report, because "databases" begins with "data": 15 of 15 sessions there, none for the Data Structures assignment | Each counts for its own: 6 and 9. "math" and "maths", "chem" and "chemistry" still go together (`tests/words.test.ts`) |
