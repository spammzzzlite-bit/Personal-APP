# Design direction

Personal app on one laptop and one phone. Single user.

## The feel
- Highly interactive and creative in every module, big or small.
- Never a generic dashboard of identical cards with forms.
- Logging something should feel good and take a few seconds.
- Designed for trackpad, mouse and keyboard, not touch.

## Rules
1. Every action gets instant visible feedback.
2. Animation never delays the next click.
3. Show progress as something that changes (fills, glows, grows), not only as a number.
4. One visual system across modules; each module may have one signature interaction.
5. Respect the system's "reduce motion" setting.
6. Bundle fonts and assets locally so the app works offline.
7. Missed days are shown calmly. No guilt, no punishing streaks.

## One system: every page stands on the metal of the dial

Home is a dial: pale metal by day, dark at night, fine lines, and one strong colour, the needle's. Every page is of the same material: the header and the words stand on its ground, and the page's one drawing lies on a plate a shade lighter.

**The ground** (`METAL` in `src/day/theme.ts`, `foldOf` in `src/desk/fold.ts`): the header and the words on the left stand on it, on a small window the head of the page (`Crest`), edge to edge. The Calendar, Money, Patterns, Outreach and the weeks of Daily read across, so theirs is a band. Whatever stands on it is inside
`.on-field`, which gives every name of a colour (`--desk`, `--panel`, `--mute` and so on) the value it has there. Never write a colour into a component.

**The plate.** `--desk` for the page, `--panel` for what lies on it, `--slot` for what is sunk into it, `--rule` and `--edge` for hairlines, `--on-desk` for ink and `--mute` for what is said more quietly. Each plate has a breath of its page's hue. They come from
`pageAt` in `src/day/theme.ts`: light by day, dark from 8 PM to 6 AM. Every text has at least 4.5 to 1 on what it stands on (`tests/pages.test.ts` checks it for all ten, by day and by night).

**Patterns is one grid** (`src/patterns/Squares.tsx`): a square a day, weeks as columns, Mondays on top. It shows one thing at a time in five strengths of the colour of the page that thing is written on. Shape says the rest, so it holds without colours: a full square fits the question, a small one doesn't, grey without colour is none, a dot is nothing written, an outline is still to come. Nothing is drawn beside it but names, months, a few weekdays, the scale and Sort.

**One colour a page.** Gym oxblood, Food clay, Daily wine, the Wall bone, College cobalt, the Calendar ink on bone, Money ochre, Outreach forest, Patterns ink, Later petrol. `--m0` to `--m4` go from now to longest ago, or from most to least. `--area` and `--on-area` are for the main button,
`--area-line`, `--area-tint` and `--area-full` for things that stand on the page. `.of-college` and the others (`src/desk/kit.css`) are the same colour where an area shows on another page; there all of Health is red.
Different things in one area are told apart by where they stand and what they are called, never by a rainbow. Planned, supposed or not known yet is a light tint with an outline, or dashed. Done and real is filled.
The colour of the needle (`--now`) is on a page only where now is: the line of this moment in the Calendar.

**Type.** Names and big numbers in Bricolage Grotesque, 650, a headline 700. Everything else in Instrument Sans, 500 to 650. A page has one headline, set as large as its words allow, up to 66 px, in one row or two (`src/desk/headline.ts`), words of 16, small ones of 13 to 14.5.
Numbers that change or stand under each other are `tabular-nums`. Sentence case everywhere.

**Where things stand** (`deskPlaces` in `src/health/places.ts`): the words on the left, 400 wide, always in the same order: what it is about, one line under it, one line to write in, then what you can pick. The drawing
that is the page fills the rest. Food and Money read across: their ground is one band with the line in it, and the table or the stairs have the whole width under that. 28 days, one bar each, along the bottom, with the same gestures everywhere (not in Outreach, whose cords are the days, nor in Money, whose stairs are, nor in College). What you switch between is at the top right in the header. What was just done, with its Undo, comes up as a strip at the foot of the ground for nine seconds
(`JustDone`), so no page keeps room free for it.

**Hands.** Each page has one thing you can only do there, and it is done by hand: pull, run along, lift out, throw. What moves says its number beside the hand. Everything answers at once, everything can be undone, a click never
waits for an animation, and with "reduce motion" things are simply where they end up. Whatever a hand can do, the keyboard can do too.

**Words.** Plain, short, never a judgement. What is a guess has a `~`. What is supposed says "if". What can't be read is said, never guessed.

**Always there:** a first look at an empty page that says what it will show and offers lines to begin with (`Empty`), never invented data; a sentence when something can't be done; a page that breaks takes nothing else with it (`Catch`).

**Not here:** gradients, glass, glow, shadows on things that don't float, rows of equal cards, rings of progress, emoji, icons that only decorate, more than one accent.

## Home: the Dial

The days are one enormous dial that turns under a fixed needle, a day to a turn. A precision instrument: calm, fine, exact. What is not needed to read it isn't there.

**Three rings** (`turn.ts`, `Dial.tsx`): on the rim what lies in the day, under it the hours, inside them the ten places. What lasts lies along the edge, what has only a moment under it, each kind with a shape of its own as on a watch. Filled is done, an outline is planned, usual or still open.

**One axis.** The needle parts what is said: the hour on its left, the big words on its right, one line and a few buttons under them. Everything keeps the same distance to it. Nothing that has to be read lies under it.

**Colour.** Metal and ink. The needle is the only strong colour. A thing on the rim has the colour of its page, and of the ten places only the one at the mark does.

**Weight.** The dial coasts, falls into the detent of the next thing and rocks once, and the needle flicks at each one that goes by. When nothing is touched nothing moves but the time.

**The evening.** What isn't written down yet lies open on the rim, and Enter winds the day on from one to the next. A bare question, never a count of what is missing.

**Going in**, the segment of the place opens like a fan until the page has the window, and closes again on the way back.

**Under a thumb** (`slimOf` and `frameOf` in `turn.ts`): the same dial and the same code, smaller around, at the foot of the window. The words stand above it, the hour on the left of the needle and the day on its right; from 640 wide they stand on both sides as on a large one. Its ring holds only the names. One screen, no scrolling. The day as a list is one tap away.

## Later
A file drawer seen from the front, never a list and never cards in a grid. The newest slip stands in front, the older ones closer and closer behind it, so three hundred take the room of thirty. The two sides are Maybe and Must learn. Leaf through it with the pointer, the wheel or the arrows and one comes up; click and it is out, with its parts, its note and Open; pull it aside and it is on the other side. Nothing in it has a day, a number or a reproach.

## Outreach
One at a time. Who is next stands in front as the headline, with the step in words, and their cord runs across the whole window: what came above it, what you sent below, each with its day and its words at its knot, so it reads like the conversation it was. Where both write it winds, where nothing happens it runs thin. Today is always at the same spot. What you point at among the answers is drawn on it before you say so. The open knot is the next step and is pulled to its day; the days ahead show their names only then.
Everyone else lies below on the plate, each once, in at most three columns: today, next, nothing planned. A row is the name, the step and a small cord, and no button. When nobody waits it says so, shows who comes next, and offers one person. No funnel, no rate, no bars.

## Money
The month is one flight of stairs across the whole window, a step a day, made of what was bought on it. The headline is what is left and for how many days, of the limit or of what came in; without either it is what was spent. What is still to come lies on the same drawing: a bill as a dashed step on its day with its own Paid, and with a limit the even way up to it, never another forecast. A day opens in its place, beside its step. Under the stairs is where it went, as one strip as wide as the month, with names only where there is room for them, and one line of who owes whom. Pulled out of the stairs or the strip, something is gone from the month and what stood on it sinks. No bars, no list of kinds, no red.

## College
Every subject is one line, 100 long, and nothing else is a chart. In front stands the one whose exam or deadline comes next, its line as tall as a hand from edge to edge: each test a stretch as wide as what it counts, filled as far as he got, a small handle where nothing is known yet to pull and see what it comes to. Under the stretch he looks at are four plain columns: marks with the class beside them, what each grade takes, what to learn with boxes to tick, and what to study from with a way out to Drive. The way to its Drive folder is the one filled button.
The other subjects are thin lines on the plate below, with one short note each. What is only last year's has a dashed edge and says so. What a handout or a mail changed is a list in the same place, a line for each thing with its own undo. No rings, no rows of cards, no red, and nothing says that a mark is good or bad.

## The Calendar
Its head is ink and its paper bone. The ground is flat, lines are hair-thin, and colour belongs only to
what is on the day, one quiet colour per area. Planned is a light tint with an outline, done is the full colour. Classes are grey and stay in the background; exams are the darkest thing
there is, so they stand out without a warning colour. The page is light by day and dark from 8 PM, because that is when it is used most. No pictures, no faces, no confetti here.

The whole day is always there, from 6 AM to 6 AM, and nothing counts free time. It is a ruler: only as tall as what lies on it, with every name whole, on steps where they stand close. Whatever is moved, drawn or pointed at says its time, at the pointer and on the hours.

Under the ruler is what is open. One thing stands in front, as large as a headline, with its three answers at its end; the others stand behind it and get smaller, like a row of people. When it goes, the next one comes forward and grows. The order is his, and a line under the name says why something else goes first. Names stand on the line of 6 AM, circles before it. What is large is always the next thing a hand can do: with steps that is the step, and the whole name stands small above it. Two things on a day are two large things with air, so that the page under them is no leftover. What is folded away is said by name.

One line to write in, always in the same place, and what it was read as beside it. Whatever you click opens one small box right beside it, with only what is needed. Every other choice stays folded away until it is asked for. A day is picked from a month, never from a row of near days. Switches slide. The day is mostly written down at night, so roughly is always enough.

## Health: the new look
Health is to look professional too: calm, but still yours and still fun. It stands on the same paper as every page, and the fun is in the hands: things are pulled, run along and painted, and they answer at
once. One colour a place carries everything, strong for today and weaker for what is longer ago; black by day and white at night is what you are picking right now. The 28 bars along the bottom are the thread
through all places: always the last four weeks, always the same gestures, only what they measure changes.

Because it is filled in afterwards, a page asks what you did, not what you are doing. The usual answer is there already, roughly is enough, and nothing asks twice.

It is about 35 to 40 % professional. The rest is creative and fun: no health spreadsheet, no row of cards, no fitness rings.

All four places have it: Gym, Food, Daily and Wall.

## Health: signature interactions
How they work is in `CLAUDE.md`.

| Part | Interaction |
|---|---|
| Gym (new look) | The body as a chart, front and back. Paint the muscles you trained; run along the days and watch the red move over the body |
| Food (new look) | The day as a table that is also the drawing: each meal stands in its row, and from its name threads open out to protein, carbs and fat. Run over them and they swing; pull a meal for more of it, or type how much; point at a usual one and it runs in as dashes, click it or press its number and it is yours |
| Daily (one dial) | One ring of 180 fine strokes and five lines beside it. The line you pick is what the ring becomes: a night with a moon and a sun, a weight, water, steps, or what you take as parts of it. Flat: hairlines, one strong colour, blue for water, no gradients, no gadgets, no drawn things. All the play is in the strokes: each finds its own way when the ring changes, they stand up near your hand, and then all of it is still. What is only usual stands in dashes until you keep it. On a small window the ring is on top and the lines under it |
| Wall | A room with depth. One piece stands in front, the others hang behind it. Throw it away and the next comes forward, turn it over and write on its back. Your pointer is the light: shadows fall away from it, and what is far back clears up where it goes |

## References (borrow the idea, do not copy the look)
| App | Borrow | Note |
|---|---|---|
| [Duolingo](https://www.duolingo.com) | Lively response to finishing something | Apple Design Award 2023 |
| [Gentler Streak](https://gentler.app) | Kind, readable fitness progress | Apple Design Award 2024 |
| Any Distance | Workout data turned into graphics | Apple Design Award 2023 |
| [Flighty](https://flighty.com) | Dense information made clear at a glance | Apple Design Award 2023 |
| Moonlitt | Exploring data by direct interaction | Apple Design Award 2026, Interaction |

Most of these are phone apps. Adapt their motion and feedback to a laptop screen.

## Toolbox (candidates only)
The app uses React, Vite and Motion, and the muscle map is hand-drawn. Check each licence and dependency before adding more.

| Tool | Use |
|---|---|
| [Motion](https://motion.dev) | General animation and transitions |
| [React Bits](https://reactbits.dev) | Animated text, cards, backgrounds |
| [Magic UI](https://magicui.design) | Animated components |
| [Aceternity UI](https://ui.aceternity.com) | Dramatic effects; use sparingly |
| [shadcn/ui](https://ui.shadcn.com) | Solid base components |

Pick a few. Do not mix every library.

## How to check the design
Run the app, take screenshots, click through each interaction, and fix what looks off before saying it is done.
