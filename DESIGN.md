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
A wall with windows. Classes are the wall, free time is open sky with its length written in it, and the sun crosses it. What you plan is a dashed
arch; doing it turns it into coloured glass. Exams are the only round windows, so they stand out without a warning colour. The week is seven of the
same walls. Free time is the largest and brightest thing on the page, because that is what you look for.

Everything you can put up lies above the day as a piece of glass with its name, so nobody has to guess what can be done or type in a certain way. Whatever
you click opens one small box right beside it, with only what is needed: its name, when, how long, and Done, Move, Delete. Every other choice stays folded away until it is asked for. The day is mostly written down at night, so roughly is always enough. Looking back, a day gets
a sky, from storm to gold: a picture of how it was, never a score.

## Health module: signature interactions
All of them are built; how they work is in `CLAUDE.md`. The sun is a different thing in each.

| Part | Interaction |
|---|---|
| Gym | Front/back muscle map. Click muscles to log them; they glow, then fade over days |
| Macros | The sun is a plate. Meals land on it food by food and pour into three jars as beads |
| Weight | The sun is a hot-air balloon with you in it. It flies as high as the number, and its path is the trend line |
| Steps | You walk up a mountain to a flag, leaving footprints. The days before are the mountains behind |
| Supplements | They float around you. A tap sends one to you, and its share of the sun's rays lights up |
| Wall | The sun is a lamp on a rail, shining on today's picture or line. Pictures swing when you drag them |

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
