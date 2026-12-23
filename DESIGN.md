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

## The main page
A room with a doorway in every wall, so all modules are in one picture and going into one is walking there. The floor is the
day, and the light from the last door falls on what is now or next. It answers three questions at a glance: what now, what is done, and how
each area is going. Anything that answers none of them doesn't belong there.

## The Calendar
The one part that is meant to look professional: it may be used for internships, clients and meetings later. The ground is neutral and flat, lines are hair-thin, and colour belongs only to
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
