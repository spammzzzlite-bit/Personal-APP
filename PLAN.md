# Plan

What is being built, in small steps. One step at a time, each checked and merged before the next one starts.
`CLAUDE.md` says how the finished parts work. This file only says what comes and why.

## What was wrong (22 December 2026)

1. **Putting something in the Calendar is hard to understand.** An empty day is a big coloured slab with a tiny "Add". Clicking it
   gives a grey "What is it?" and nothing says what you can do. You had to know that you can type, and what.
2. **Everything is logged at night, often after midnight.** At 2 AM the app had already gone on to the next day, so all of it
   landed on the wrong day, at 2 AM.
3. Nobody remembers at 3 AM that they studied from 4:10 to 5:35. The app asked for exact times.

## Step 1: easy to put up, made for the night (built)

**The day lasts until you have slept.** It turns over at 6 in the morning, everywhere in the app, not at midnight. What you do
at 1:30 AM on Tuesday night is Tuesday's. In the file it is `25:30` on Tuesday, so nothing old changes and everything still sorts.
The hours along every page run on past midnight, further when you are up later.

**The pieces.** Above the day lies a row of glass pieces with their names: Study, Gym, Class, Exam, Assignment, To-do, Backchodi.
Pull one onto the day, or click it. Then there are a few plain questions, all on screen at once, and every answer is one click:
what (your own subjects, your own workouts), when, and how long. Typing still works everywhere, it is just no longer the only way in.

**Plan and I did.** One switch in front of the pieces. In the daytime it is on Plan, from 8 PM on I did. A day that is over is always
I did. So the night screen is the same screen, only the question changes.

**Roughly is enough.** When: Morning, Afternoon, Evening, Night, Late. How long: 30 min, 1 h, 2 h, 3 h. The piece finds a free
place in that part of the day by itself and says `~6:00`. Pull it if you want it exact.

- A gym piece with the kind of day picked (Leg day, Push day) is a real workout, so the body in Health changes too.
- The same rough answers in Gym and Food, so a lunch written down at 2 AM is not a 2 AM lunch.

**How the day was.** At the end of the evening: five skies, from storm to gold. The sky you pick stays in the windows of that day,
so a week shows at a glance how it went. One line about the day if you feel like it. No scores, no averages.

**Opening and ticking are two things.** A click on something opens it, the circle on top of it says it happened.

Not in this step: anything on the pages of College and Money, and nothing on the main page moves.

## Step 1b: one small box (built)

After using step 1: it was not clear how to delete or slide something, and the grid of questions was too clumsy. So the grid is gone. Clicking anything opens one small box right
beside it with its name, when, how long, and Done, Move, Delete. Everything optional is folded away. It is the same on the main page and in the timetable. Things can be slid by
their name too, and what stands at the very start of the day can be clicked again.

## Step 1c: a calendar that looks professional (built)

After using step 1b: the colours looked childish, "17 h free" said nothing useful, the day ran from 9 to 1, the time was not shown while sliding, the day chooser said Tomorrow and Fri
next to a date in January, the switches only had a line under them, and planning tomorrow was thin. So the wall with windows is gone. The Calendar is a quiet page with the whole day on it,
and colour only on what is there. Every slide says its time, days are picked from a month, the switches glide, and planning tomorrow is tomorrow itself with a row of suggestions.

**Keep in mind, not built:** it may later be used for internships, freelancing and meetings (founders, agencies). A meeting would be one more kind of thing with a person, a place or link, and
maybe free slots to offer. Nothing in the present design should get in the way of that, and nothing of it is to be added before it is asked for.

## Health, professional (approved 23 December 2026)

The Calendar looks professional now, Health looked childish. It may be personal and fun, and as creative and interactive as possible without being too much. The app is filled in at the end of the
day or later, never during the thing itself. Professional doesn't mean plain: it should still look cool. First Gym, then Food, then the remaining places together.

**The look:** the Calendar's quiet ground, one red, no confetti. The fun is in how it moves. 28 bars along the bottom in every place, one per day; going to another place grows them into the new thing.

| Step | Place | What it becomes |
| --- | --- | --- |
| H1 (built) | The look, and Gym | The body front and back as a chart. Click or paint muscles, or Push, Pull, Legs. Recent or 4 weeks. Optional best lifts like `bench 70x8`, and how they changed. |
| H2 (built) | Food, with calories | The day as one long bar became the day as threads: each meal as thick as its calories, running to its protein, carbs and fat. Pull a meal's edge for more or less. Breakfast, lunch, snacks and dinner each offer your usual meals in one click. Old meals got their calories from protein, carbs and fat, and Claude guesses them too. |
| H3 (built) | Daily: weight, sleep, steps, water and supplements in one place | One line that runs through the whole day. See "Daily, one line" below. |
| H4 (built) | Wall | A room with depth instead of pins and a lamp: one piece in front, the rest behind it, thrown away, turned over, lit by the pointer. A first version; the user wants to change details later. |

**Goes, with each step:** the sun and hills, the plate and jars, the balloon, the mountain, the green day line in Health. **Stays:** all data, undo, backups, photo estimates, the long walks as one thin line.
Targets for calories, protein or water only once you set one; the app never suggests a number. The main page keeps its room.

## Daily, one line (asked for 23 December 2026)

Weight, steps, supplements, water and sleep in one place. 35 to 40 percent professional, the rest creative, interactive and fun. Not a spreadsheet, not a fitness dashboard. Three ideas were compared after
looking at other apps and at research: a round dial (built as a test, and it looks like every fitness ring), a strip of days (the best history, but it reads as a table), and one line. **One line it is, with the strip's rows as its history.**

**The day.** One line, like a cord you can pluck, runs through the page and becomes each thing in turn:

| Part | What the line does there | How you write it down |
| --- | --- | --- |
| Sleep | Hangs between going to bed and getting up, on a scale of hours. Longer sleep hangs deeper. Your last 28 nights hang behind it, faintly: where they lie on top of each other you are regular. | One click takes your usual night. Or pull either end, slide the whole night, draw it, or type `1 to 9`. |
| Weight | Becomes your trend and ends in a bead on a fine scale. 4 weeks, 3 months or a year. | Slide the bead and the line bends with it, or type. |
| Water | Drops into a glass and is the surface of the water. | Pour 250 ml, 500 ml or 1 l, pull the surface, or type. |
| Supplements | Small solid pills beside the glass, with their dose. | Click one, or throw it: it splashes and floats there for the day. "Took all" rains them in. |
| Steps | Winds into a coil, one loop for every 500 steps. A target is a mark on its way. | Pull the end, or type. |

And one line of words for everything: `slept 1 to 9, 72.4 kg, 8200 steps, 2.5 l water, creatine, dal rice`.

**4 weeks.** A switch folds the day into rows over the same 28 dates as the bars along the bottom: nights as floating bars, the weight as a line, steps, water, and a square per supplement and day. Point at a day and it is
marked in all of them. Every square can be written in, so several days are caught up in one go: click, type, Tab to the next day.

**Sleep, the rules.** A night belongs to the day you got up. Getting up from 4 AM on counts as that morning. How regular you are is said in plain words, "about 1:30 to 9:15, give or take 45 min", from four nights on, worked out so
that one odd night or a gap hardly changes it. No sleep score, no stages, no target, no advice.

**Changes:** the Weight page goes, everything it had is in Daily. The balloon goes with it. **Stays:** all data, targets only once you set one, up and down in weight look equally good, every change can be undone.

**Only if you want them, not built:** naps beside the night; reading the export file of a phone or watch for steps and sleep; pulling a line on the sleep row to light up all days with more sleep than that.

## Next steps, from your list

| Step | From the list | What it would be here |
| --- | --- | --- |
| 2 | 365-day canvas, memory stamps, weekly retrospective | The year at once: every day a small field, coloured by what you did and how it was, with room for a photo or a note. Step 1 starts collecting what it needs. |
| 3 | Subject page, assignment tracker, semester mode, GPA | College becomes real: your books are your subjects, each with its classes, exams, assignments and grades. |
| 4 | Focus mode | A session you start from a study piece: the bar fills while you work, and it is logged when it ends. |

Already there: the hour-by-hour day, exams and deadlines with the days left, tasks for every day, the timetable with semesters and
days off, planned against done.

Not planned: streaks, scores for days, "you missed".
