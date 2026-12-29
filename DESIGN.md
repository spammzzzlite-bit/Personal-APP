# Design direction

Personal app. Laptop only, runs and stores data locally. Single user.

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

## One system: the quiet ground

Since December 28 every page but Home stands on the same ground, by day and by night. Nothing on a page is drawn in a look of its own. Only Home has one ("Home").

**Ground.** `--desk` for the page, `--panel` for what lies on it, `--slot` for what is sunk into it, `--rule` and `--edge` for hairlines, `--on-desk` for ink and `--mute` for what is said more
quietly. They come from `deskAt` in `src/day/theme.ts`: light by day, a little warmer towards evening, dark from 8 PM to 6 AM. Never write a colour into a component.

**One colour an area.** Health red, College blue, Calendar teal, Money ochre, Outreach green, Patterns ink. Inside `.of-college` and the others (`src/desk/kit.css`) these names mean that area's own colour:
`--m0` to `--m4` (from now to longest ago, or from most to least), `--area` and `--on-area` for the main button, `--area-line`, `--area-tint` and `--area-full` for things that stand on the page.
Different things in one area are told apart by where they stand and what they are called, never by a rainbow. Planned, supposed or not known yet is a light tint with an outline, or dashed. Done and real is filled.

**Type.** Names and big numbers in Bricolage Grotesque, 650. Everything else in Instrument Sans, 500 to 650. A page has one headline of 35 px, words of 16, small ones of 13 to 14.5, and no size between that has no reason.
Numbers that change or stand under each other are `tabular-nums`. Sentence case everywhere.

**Where things stand** (`deskPlaces` in `src/health/places.ts`): the words on the left, 400 wide, always in the same order: what it is about, one line under it, one line to write in, then what you can pick. The drawing
that is the page fills the rest. 28 days, one bar each, along the bottom, with the same gestures everywhere. What you switch between is at the top right in the header.

**Hands.** Each page has one thing you can only do there, and it is done by hand: pull, run along, lift out, throw. What moves says its number beside the hand. Everything answers at once, everything can be undone, a click never
waits for an animation, and with "reduce motion" things are simply where they end up. Whatever a hand can do, the keyboard can do too.

**Words.** Plain, short, never a judgement. What is a guess has a `~`. What is supposed says "if". What can't be read is said, never guessed.

**Always there:** a first look at an empty page that says what it will show and offers lines to begin with (`Empty`), never invented data; a sentence when something can't be done; a page that breaks takes nothing else with it (`Catch`).

**Not here:** gradients, glass, glow, shadows on things that don't float, rows of equal cards, rings, emoji, icons that only decorate, more than one accent.

## Home
The one page that doesn't stand on the quiet ground. The whole window is one surface of nine fields that touch: Calendar, Gym, College, Daily, Wall, Food, Patterns, Money, Outreach, each with the live drawing of its page, edge to edge. No
cards, no gaps, no frame. It answers three questions at a glance: what now, how the day stands, and how each area is going.

**Colour.** Old pigments (`FRONT` in `src/day/theme.ts`): ink, oxblood, cobalt, ochre, forest, clay and bone. Dark, middle and pale ones take turns, so no two neighbours are of the same weight. And one hot red (`LOUD`), always in exactly one
field: the one that matters now. By night everything sinks and stays rich. In the evening what isn't written down yet is pale, and takes its colour as you write.

**Type.** One huge thing, in the red field. All other words and numbers have one of two sizes, and a third under your hand (`SIZES` in `setting.ts`). Every name is at the top left of its field, the words right under it or on its lower edge.

**The layout says how the day stands** (`weightsFor` in `plan.ts`): the morning, a class, the gym, the evening and the day before an exam are different pictures. It changes only when you come back or write something down, never while you look.

**Hands.** A field swells under the pointer and the others give way. A stroke through a name, and it is done. A block slides along the hours, the water in Daily is pulled. In the evening one unwritten field after the other comes forward with its one question.

**Going in** is one movement: the field fills the window, and its drawing goes to exactly where the page has it, taking on the page's colours on the way. Back is the same in reverse.

## The Calendar
The ground is neutral and flat, lines are hair-thin, and colour belongs only to
what is on the day, one quiet colour per area. Planned is a light tint with an outline, done is the full colour. Classes are grey and stay in the background; exams are the darkest thing
there is, so they stand out without a warning colour. The page is light by day and dark from 8 PM, because that is when it is used most. No pictures, no faces, no confetti here.

The whole day is always there, from 6 AM to 6 AM, and nothing counts free time. Whatever is moved, drawn or pointed at says its time, at the pointer and on the hours. Everything you can add
stands above the day with its name. Whatever you click opens one small box right beside it, with only what is needed: its name, when, how long, and Done, Move, Delete. Every other
choice stays folded away until it is asked for. A day is picked from a month, never from a row of near days. Switches slide. The day is mostly written down at night, so roughly is always
enough.

## Health: the new look
Health is to look professional too: calm, but still yours and still fun. It stands on the Calendar's quiet ground, and the fun is in the hands: things are pulled, run along and painted, and they answer at
once. One red carries everything, strong for today and weaker for what is longer ago; black by day and white at night is what you are picking right now. The 28 bars along the bottom are the thread
through all places: always the last four weeks, always the same gestures, only what they measure changes.

Because it is filled in afterwards, a page asks what you did, not what you are doing. The usual answer is there already, roughly is enough, and nothing asks twice.

It is about 35 to 40 % professional. The rest is creative and fun: no health spreadsheet, no row of cards, no fitness rings.

All four places have it: Gym, Food, Daily and Wall.

## Health: signature interactions
How they work is in `CLAUDE.md`.

| Part | Interaction |
|---|---|
| Gym (new look) | The body as a chart, front and back. Paint the muscles you trained; run along the days and watch the red move over the body |
| Food (new look) | The day as threads: every meal runs to its protein, carbs and fat. Run over them and they swing; pull a meal for more of it; point at a usual one and it runs in as dashes |
| Daily (new look) | The day as one line: it hangs as your night, runs along your weight, is the surface of your water and winds up into your steps. Every part can be pulled, and what you take is thrown into the glass and floats |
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
