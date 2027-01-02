# Personal App: decisions to keep

One person's app, on their Windows laptop (`start.bat`) and on their Android phone. Data leaves the laptop only for these: what they ask the Claude Code on
the laptop (a meal's words or photo, a handout dropped on College, their own Gmail once they turned it on), and, only once they ran `online.bat`, **their own online copy** behind a login ("The phone and the online copy"). Nothing else is ever sent.
`README.md` says how to run it and where things are. `DESIGN.md` has the design rules. `PLAN.md` says what comes next and why.

## State of each part

- **Health** is real: Gym, Food, Daily (sleep, weight, water, steps and supplements in one) and Wall. All four have the professional look
  ("The new look of Health"). The Wall is a first version: the user said they will change details of it later.
- **Calendar** is real: day, week and timetable, with your to-dos, exams, classes and everything logged in Health. You add things with one click or by pulling them in, as a plan or as what you did.
- **Later** is new (30 December 2026): a drawer for links and thoughts without a day.
- **College, Money, Outreach and Patterns** are real since 28 December 2026, and so is the line for everything (Ctrl K, `src/anything/`). The invented samples are gone.
- **Small windows** have a layout of their own (`src/small/`). It uses the same hooks as the large pages: change what something means there, never twice.
- What was decided about these parts, and what is still to do, stands in `PROGRESS.md`. The look stands in `DESIGN.md` ("One system: every page stands on the metal of the dial").

## The phone and the online copy (1 January 2027)

- The user asked that everything works on the phone that works on the laptop, anywhere. So **all data goes to one online copy of their own**, files too, and every device also keeps everything itself. Nobody else's service holds it but the free Cloudflare account they made. Never a paid plan, never an AI API: Claude is only on the laptop.
- **The same pages.** `npm start` serves them on the laptop; `vite build --mode phone` builds them with `ONLINE` (`src/data/where.ts`), and `src/data/away.ts` then answers the store instead of `/api` on the laptop. A new page needs nothing extra, as long as it saves through the store. Anything that says "on this laptop" or "start.bat" goes through `words`.
- **Changes are told thing by thing** (`src/data/sync.ts`): "meals/id", with the number (`rev`) the online copy gave it. The later `changed` stands, an edit beats a delete that didn't know of it, one entry a day where there is one a day, and a typed number of steps beats a counted one. What was written over is kept 60 days (`past`). So everything saved needs a `changed`, and a new one-a-day list goes into `ONE_A_DAY`.
- `online/core.ts` is the online copy on a plain SQLite, with tests (`tests/online.test.ts`); `online/worker.ts` only joins it to Cloudflare. **The free plan gives each request only moments**: no request may go through everything a large file holds, or slow-hash a password. The device does that (`stretch`, and a print for every 1 MB part).
- **The laptop stays as it was**: `data.json` is its truth, and a file that can't be read or is missing never empties the online copy. `server/online.ts` compares, sends, takes in, and answers what the phone asks Claude. In `soon`, what is due earlier is never put off.
- Claude away: the phone says so and keeps the meal; "Keep it, Claude fills it in later" waits as a job until the laptop is there.
- **Who comes in**: a code from the laptop (one device, ten minutes, shown as a QR), or the password. Five wrong ones and that address waits. The laptop's own key is in `Personal App\online.json` with the key that signs the phone's app: never in the repository, never in a log.
- **The app on the phone** (`android/`) is plain Java without libraries: a window for the online copy and nothing else, steps from Health Connect, what other apps share goes to Later, and shortcuts. GitHub builds it (`.github/workflows/android.yml`) and tries it on an emulator; the laptop signs it (`online/sign.mjs`), so an update installs over the old one. Raise `versionCode` when it changes. Another address is only taken after asking.
- **Steps count by themselves** only after "Let the phone count" in Daily; the day's number has `from: 'phone'` until one is typed.
- The quick add in the middle of the Dial (`src/small/Hub.tsx`) is the phone's: meal photo, gym set, spend, to-do, a line. It opens the same lines as everywhere.
- `online.bat` (`online/put.mjs`) makes the address and puts a new version there; after a `git pull` the app does it by itself.
- Tests: `PERSONAL_APP_TALK=1` keeps a running app from putting anything online. Run the copy with `npx wrangler@4.177.0 dev -c online/wrangler.jsonc --port 8799 --var LAPTOP_KEY:testkey`, and give the laptop's folder an `online.json` of `{"url":"http://127.0.0.1:8799","key":"testkey"}`.
- Check at least: a phone written on without a net, then back; the same thing changed on both; Start fresh and its undo; a photo with the laptop off; a large file; coming in by code and by password, and a device let go; a damaged `data.json`.

## The look of all pages

- **Every page stands on the metal of the dial**: header and words on its ground, the drawing on a plate a shade lighter with a breath of the page's hue, one accent a page. All colours come from `pageAt` (`src/day/theme.ts`), in small windows too. What stands on the ground is inside `.on-field`.
- Tried and dropped: a mosaic of colour fields as Home and pages headed in its pigments. He wants it professional.
- What was just done is said in a strip at the foot of the ground (`JustDone`), nine seconds, never in room kept free (Outreach says its own beside the line). `useSaid` is the same for both layouts.
- Headlines size themselves (`src/desk/headline.ts`). A new page needs an entry in `PAGES`, `foldOf` and `HEADS`.

## The day, and the person's nights

- **They write the day down at night, often after midnight.** Every page has to work for that: ask roughly when and for how long, never for an exact time.
- **The day turns over at 6 AM, not at midnight** (`TURN` in `src/data/dates.ts`). 1:30 AM on Tuesday night is Tuesday, saved as `25:30` (up to `29:59`,
  `LAST`), so it sorts and old data is unchanged. Use `todayKey()`, `minutesNow()`, `timeOf` and `clockText`, never the date or hour of a plain `Date`.
  A box for a time is `TimeField`, because the browser's own can't hold `25:30`.
- The hours along every page (`from`, `to` on `Stage`, worked out in `src/day/hours.ts`) stretch to what is on the day and how late it is.
  The Calendar has the whole day instead, always 6 AM to 6 AM.
- **Roughly** (`rough: true` on a to-do, workout or meal): shown with a `~`. Morning, Afternoon and so on (`src/day/parts.ts`) are only ways to a time and are
  never saved. A time that is typed or dragged is exact again.
- From 8 PM (`EVENING`) the Calendar asks what you did, and Home has "Write the day down". From 9 PM (`NIGHT`) a workout, a usual meal
  and a supplement start at their usual hour, not now.

## Saving

- All data is one readable file, `Personal App\data.json` in the user folder. It is outside the app's folder so that
  replacing or uploading the app can't touch it, and outside Documents because Windows often copies that to OneDrive.
- The dev server itself reads and writes it (`server/`, under `/api`). It refuses requests from other websites.
- Writes go to a temporary file that is swapped in. Changes to the file happen one at a time.
- **Never write over a file that can't be read.** Every page says so, which copy is the newest and what it brings back, with one button for it. Copies say only what differs from now (`src/copies.ts`). Never "saved" while a change waits.
- The browser holds only changes that are waiting because the app was closed. They are sent when it is back.
- Pictures from the wall are files of their own in `Personal App\pictures`, named after what is in them, made smaller first (at
  most 1600 px). `data.json` and the backups only hold their names. "Download a copy" is one file with the pictures inside.
- A picture is cleared away only when neither the data nor any backup names it any more, and never in its first 3 days
  (`sweep` in `server/files.ts`). So every undo and every restore still finds its pictures.
- Backups are in `Personal App\backups`: one automatic each day (30 kept), the ones made by hand (all kept), and one made
  before every restore (10 kept), which is what makes a restore undoable.
- **A second place** (`server/second.ts`): one folder he names, on this laptop, a stick or a drive, never a network. The same daily job writes there, and "Back up now". Each copy is whole, with its pictures, for "Restore from a file". It keeps a list of what it wrote and
  only ever clears away those. A missing stick is said calmly, holds up nothing, and no folder is made in its place.

## The format (`src/data/format.ts`)

- A workout is `id, date, start, minutes, muscles, created, changed`, and `rough` if you only said roughly when. Dates are plain local days (`2026-12-22`), so nothing
  belongs to a semester or a time zone.
- It can also have `lifts`, the best set of an exercise: `name, weight, unit, reps`, where weight or reps can be `null`. Each keeps the unit it was typed in. The muscles stay
  the truth for the body, so a workout without lifts is complete.
- A meal is `id, date, time, name, foods, usual, created, changed`. Each food has its own grams of protein, carbs and fat,
  and `estimated` lists which numbers are still a guess. A number the person typed is never in there.
- A food has `calories` only when they aren't what the three add up to (4, 4 and 9 a gram, `src/food/energy.ts`), like beer, or when the person typed them. So every old meal has calories without anything being converted.
- `usuals` are the meals you have often. A logged meal holds a copy of the foods, so changing a usual meal never changes a log.
- Muscle ids in `src/health/muscles.ts` and drawing ids in `src/food/kinds.ts` and `src/supplements/kinds.tsx` are permanent. Rename the label, never the id.
- Fields, muscles and drawings the app doesn't know are kept when something is edited or restored.
- A night (`sleeps`) is `id, date, bed, up, created, changed`, and `rough`. **Its day is the one you got up on**, and `bed` can be after midnight or before it. `water` is one number a day, `ml`.
- The other lists: `weights`, `steps`, `targets` (`AIMS` in `format.ts`, `value: null` means taken away), `supplements` (the list),
  `doses` (the logs), `wall` (pictures, lines, postcards), `todos`, `slips` (kept for later, with their parts), `settings` (such as the unit).
- For the Calendar: `routines` (daily tasks), `semesters`, `classes`, `breaks` (days without classes), `days` (how a day was, as `sky`, and its line; its id is its date). What they hold is in "The Calendar".
- New parts of the app are new lists beside these: add them to `Lists` in `format.ts` and saving, backups and restore cover them. An older file without a list is fine. Raise `VERSION` only if old files need converting.

## The new look of Health (`Desk.tsx`, `Bars.tsx`, `desk.css`)

- The user called the old look childish. **Professional and calm, still personal, and fun in how it moves.** The same family as the Calendar: `pageAt` in `theme.ts`, quiet paper,
  hairlines, light by day and dark from 8 PM. **About 35 to 40 % professional, the rest creative, interactive and fun** (their words): never a health spreadsheet, a row of cards or a generic fitness dashboard with rings. One colour a place, stronger or weaker, never a rainbow. No confetti, no faces, no drawings that only decorate.
- What moves on a canvas extends `Moving` (`src/daily/canvas.ts`): springs that sleep as soon as nothing moves.
- `veil` in `Desk.tsx` is how much of the quiet ground is there on the way in and out, and everything that changes on the way (the ground, the body's outline) follows it, so nothing jumps.
- **It is filled in afterwards**: at night, or days later, never during the thing itself. No timers, nothing live, no exact time needed.
- **28 bars along the bottom, one per day** (`Bars.tsx`), are the same thing in Gym, Food and Daily; only what they measure differs. In Food they are a slim row that grows while you point at it (`slim`), because the table needs the room. The Wall has its own small row there instead. There is one row of them (`DayBars.tsx`), which stays when you go from one
  new place to another and grows into what it stands for there. Each place says what its bars are in a hook (`useGymBars`, `useFoodBars`, `useDailyBars`). Run along them with the button down and the page goes back in
  time, click one for that day, `‹ ›` or the wheel for earlier. What is being written is a bar too: pull it up for longer, or along to another day.
- On the left, always in the same places: the name of what it is about, day, time and length as one button each (`Drop.tsx` opens the answers under it), then the buttons.
  Under that what you can pick. Nothing below moves when something is started or logged.
- In a drop-down, `Enter` or a click elsewhere takes the answer, `Escape` doesn't. Only the next `Enter` saves. `Escape` closes one thing at a time.
- **What you gave is kept**: a day, time or length you chose never changes because you change something else. While you write, `Ctrl+Z` takes back the last thing you did in what you are writing, and never
  touches what is saved. Something half written that has to make room for another day is put aside, and undo brings it back.
- A bar never grows over what stands above it: at the top it stays there, and the others get shorter.

## The gym

- The body stands there twice, front and back, like a chart, with every muscle named beside it (`labelSpots` in `places.ts` keeps the lines short and apart). Click a muscle or its name, or
  hold the button and go over several. Black by day, white at night, means picked.
- **Recent** colours by days since a muscle was trained, from today to five days ago, then it is at rest. **4 weeks** colours by how often. The labels say the same in words. It counts calendar days.
- Push, pull and leg day are one click. Quick picks are combinations trained at least twice in 90 days, topped up with those three. They stand in fixed places (`picksInPlace`): a log never moves a button.
- **What was planned is the first answer** (`plans.ts`): its pick is dashed, and it has the planned hour and length. A workout with other muscles leaves that plan open, everywhere (`keptBy`).
- One line does it too, typed anywhere: `push day 1h evening, bench 70x8`. The headline and the body show what it means before Enter.
- **That line is read piece by piece** (`bits.ts`): what is understood counts and paints the body at once, only what isn't clear is underlined, with the nearest sensible reading as one click (`bench 700x8` → "70 × 8?" from the last bench).
  `Enter` logs the rest and leaves that piece in the line, to go to the same workout. A number far off the last one is asked about, never changed. None of this is ever offered to the Calendar (`isGyms`). `tests/lines.test.ts` is its table.
- Pointing at a past day shows the body as it was then. Clicking it stays there to edit, delete or add.
- A log can't start in the future. If the usual hour is already over, a new one stands there, with a `~`, and not at the time it is now.
- **Best lifts** (`lifts.ts`, `BestLifts.tsx`) are optional: one line like `bench 70x8`, the best set, not every set. What was done last time with these muscles is offered with one click, and a
  number is changed by typing over it or pulling it. Each exercise has its own small curve; a click opens it, and its points lead to their day. **Never a set-by-set log.**
  What can't be read, or could mean two things, is said, never guessed, and the words stay (`readLift`).
- Every log, edit, delete and restore can be undone.
- No goals, targets, streaks or "missed" for workouts. An empty day is just empty. Less weight than last time is never remarked on.

## Food

- **The page is the table of the day** (`DayTable.tsx`, places in `table.ts`): Breakfast, Lunch, Snacks, Dinner as rows. In each what you ate, with its whole name, how much of it and its kcal, and right there its threads begin, one for 10 kcal, and
  run to protein, carbs and fat on the right (`threads.ts`). What the three don't explain (alcohol) runs to Other. They are drawn on a canvas that sleeps while nothing moves. `layDay` finds everything its place, so that names never touch, also with 12
  meals: first fewer offers, then closer lines. Never put a list beside the drawing again: the list is the drawing.
- What the threads do: running over them plucks them, pointing at a meal or a food lights its own, another day makes them go over into its meals. While Claude thinks, grey ones look for their place. A usual meal you point at runs in as
  dashes, before anything is logged. Pull the lower edge of a bundle for more or less of it, or click the amount and type `1.5`, `300 g` where that is known, `3 rotis` or `600 kcal` (`timesOf` in `portions.ts`).
- **Calories are on top**, protein beside them. The switch at the top right (`lens`) makes the headline, the threads and the bars about one of the three instead.
- Only what was eaten is shown. No "too much", no "left for today". A target exists for calories and protein, only once the person sets one, and the app never suggests a number. It is a dashed line on the bars that can be pulled.
- **The line** knows your meals (`knownIn`): the exact name of one, with or without an amount, or several ("dal rice, 2 chai") is logged with one Enter and never asks Claude. One whose name begins with what you typed comes first too; one that only
  has the word in it ("roti", "paneer and roti") never does.
- Logging something new: type anywhere (or paste, drop, choose or take a photo), Enter, check, Enter. Nothing is saved before the second
  Enter. A guess has a `~` until the person types over it, in the totals too. An empty calories field means: work them out again.
- **Only meals you have often are offered** (his rule, 1 January 2027): on 3 different days in the last 4 weeks (`OFTEN`, `BACK` in `slots.ts`), or pinned by hand. What was eaten once stays in the history and is found by typing its name, but never stands there as a shortcut. The × on one takes it away for good
  (`hidden.ts`, a setting), and pinning it brings it back. The rows of Food, the phone's Today and Ctrl K all ask `offersFor`.
- **What you usually have** (`slots.ts`) stands dashed in the rows that are still empty: up to six in the open row, that of now or the one you clicked, one or two in the others. A click logs one, at its usual time or now, with undo. The keys 1 to 6 log what is in the
  open row while the line is empty. A number stays with its meal when another is logged. The pencil opens one first. What hasn't begun yet can't be clicked.
- When something was, if nobody says (`timeFor`): by day now, at night the usual hour of that meal. Something new at night is the meal of that hour, or now; the same thing a second time is roughly now.
- A click on a meal opens it into its foods, in the same page: the numbers in a table, the name, the day and the time as in the gym. Closing it without a change needs no question.
- Entering numbers by hand and the usual meals must work in every state: offline, signed out, or while Claude is still thinking.
- **Numbers said with it** (`given.ts`): "frankie 450 kcal" is logged with one Enter. What isn't said is in `gaps`, stays unknown, is said so, and can come from Claude later without touching yours. "dal rice, frankie" logs the one that is known and keeps the other in the line.
- **"Keep it, numbers later"**: any words are a meal without numbers (`unknown` on its food, its zeros mean nothing). A thin grey thread, "~" and "without poha and chai" beside every sum, a dashed end on its bar; Patterns leaves that day out, and it is never
  offered again as if its numbers were known. One click asks Claude for all of them, the guesses run in as dashes, the next click keeps them. A new place that adds up meals goes through `meals.ts` (`kcalText`, `isRough`, `withoutText`).
- Photos are made smaller in the browser, sent to Claude, and never saved.

## Claude's estimates (`server/claude.ts`)

- The server runs the Claude Code installed on the laptop, signed in with the person's own plan. **Never an API key**: keys are
  taken out of its surroundings, and if it would still use one it is stopped and the page says so.
- It gets no tools and no project files, and the meal goes in through its input, never the command line. Words in a meal or on a photo
  can't make it do anything. Keep it that way.
- Foods are sent to the page one by one while it writes. It gives up after 20 seconds of silence.
- Each thing that can go wrong has its own plain sentence with what to do, and the typed words stay in the box.
- The estimator never touches the data file.

## The four places of Health

- Gym, Food, Daily and Wall stand side by side in the header, each a full screen. The up and down arrows go from one to the next. The old links `#health/weight`, `/steps` and `/supplements` lead to Daily (`placeCalled`).
- The figure is only in Gym (`without` in `sides.ts`). Everything between two places is a mix of the two, so any place can go straight to any other.
- Targets exist only for weight, steps, water, calories and protein, and only once the person sets one. Workouts, sleep and supplements have none.
- A target counts from the day it was set (`targets` keeps every one), so past days stay as they were.
- Left out on purpose, don't add: streaks, scores, BMI, sleep stages, sleep advice, forecast dates, counting how much of a supplement is left, dimming the app
  for rest days, small extras that only decorate. The drawn body never changes with weight.

## Daily (`src/daily/`)

- **The page is one dial** (`Console.tsx`, 2 January 2027, picked by him from two redraws): a ring of 180 fine strokes, and five lines beside it (sleep, weight, water, steps, supplements). Click a line and the ring becomes it, each stroke finding its own way (`face` in `useHabits.ts`; without one it is what the headline asks).
  The console before it, with a drum, a tank, a wheel and pills in a strip, he called "ai slop & clumsy": **no gradients, no gadgets, no materials, no drawn pills.** Flat, sharp, one strong colour and blue for water, and the play is in how it moves.
- `ring.ts` has what every stroke says (`strengths`, `marksOf`, numbers with tests) and draws it on a canvas that sleeps once nothing moves. Its colours are read from the page's variables. One turn is 12 hours, 5 kg (10 lb), 3 l or 10,000 steps; past a full turn the first one stays, paler. `places.ts` says where everything stands, for the stage (`consolePlaces`) and for a small window (`slimConsole`). **Both have the same `Console`**, never a second one.
- On a phone only the hands of the ring hold the page still; everything else scrolls. A pull the browser takes over to scroll counts for nothing. A press on the ring goes there for water and steps, and **never makes up a weight**.
- **Three ways to write anything:** turn the ring, click the number in its middle and type it, or write it in the one line at the top left. Always with undo. On the line that is in the ring, the strokes of the four weeks show their day on the whole page while you point at them, and a click opens it.
- **The one line** (`line.ts`) takes a whole day: `slept 1 to 9, 72.4 kg, 8200 steps, 2 l water, creatine, push day 1h, dal rice`. All of it is read on the laptop; only a meal nobody knows yet goes to Claude, and only when they ask.
  It says what it understood first, also that a number replaces one that is there ("instead of 8,769"). `+1500 steps` adds. What can't be read is said and never guessed, and never sent as a meal. No word gets lost.
  Nothing holds up the rest: what is clear is logged at once, and what isn't, or a meal nobody knows, stays in the line (`apart.ts`), underlined, with what it may have been one click each (`near.ts`). Any word of a supplement that is only in that one means it: "d3". What you did is no food: "went to a movie" is offered to the Calendar.
- **What was shown is what is saved, on the day the page shows.** That day is handed over as a value (`on` in `anything/world.ts`), never as words in front of the line. Every line that goes to another page does it so. `tests/day.test.ts` has some 80 evening lines, for today and for a day before: a new reading needs a row there.
- **The headline asks one thing** (`asks.ts`): the first of night, weight, water, steps and supplements that isn't there and that you write down these days (3 of the last 14). Water, steps and supplements only from 8 PM. Once nothing is open it says the day in a few words, against your own days, and never that less was too little. Never how much is missing.
  `Enter` never saves a number nobody measured: for weight, water and steps it says "Didn’t weigh", "None today", "Not counted", as on Home, until one is typed, stepped or pulled. The usual is only a hint in dashes. The night as usual stays on Enter, because it is kept roughly. Up and down step; `Tab` goes on and saves only what you changed; `Esc` lets go. A number alone answers the question.
- **What is only offered stands in dashes**, in the number, in every other pair of strokes and around the hand of the ring (`offers`), and isn't saved until you keep it. The four numbers (`Numbers.tsx`) are one thing on every page, and what is usual is said the same way for all: "Usually 7,100, give or take 2,300", from 4 days on.
- **Sleep** (`sleep.ts`): the day you got up is its day. "As usual" offers your usual night, in dashes, roughly (`~`). A fine line inside the ring is where your nights usually are. From 4 nights on it says
  "Usually about 1:40 to 9:20, give or take 30 min" (medians, round the clock). That is all it says: no score, no target, no too late or too little.
- Without a night the headline is "How did you sleep?", and `Enter` keeps your usual one, up to now when you are up earlier. Before noon "Yesterday" stands beside it, with the cursor in the line.
- **Weight**: the small curve under the lines is a smoothed trend (`trend.ts`), and the weigh-ins of four weeks are paler strokes on the ring. Up and down look equally good, and nothing says a change was good or bad. One weigh-in a day; a second one replaces it. Each keeps the unit it
  was typed in, kg or lb. 4 weeks, 3 months and a year are only offered once there is that much.
- **Water**: +250 and +500 pour, or turn it. A number is the day's total. **Steps**: the day's total too. Steps add up to real walks (`steps/walks.ts`). A finished one hangs a postcard on the Wall, and undoing the log takes it
  down. Walk ids are permanent. Distances are rounded, and the app says "about".
- **Supplements** are parts of the ring, one each, with their names in it (up to five; more stand in the middle, on a phone under it). Press one and it is taken, press it again and it is back. "Took all" does the rest. "Change the list" makes a press open it instead.
  The list is the person's own, with their usual amount. **The app never suggests a supplement or a dose.** A log keeps its own copy of name, amount and drawing, so changing the list never changes a log. How many there are to take counts
  the list as it was that day.
- **What the bars show** is picked right over them, "4 weeks of …". Its last choice, All, is Weeks (`Weeks.tsx`): the same things laid out over the 28 columns of the bars: a row each, except what the bars show already. Pointing at a day marks it in every row. Click a cell to write in it, `Tab` goes to the next day, and
  over the squares of the supplements you can pull. What is typical is a median and says from how many days. An empty day is just empty.

## The wall

- **A room with depth** (`WallWorld.tsx`): one piece stands in front, large, the others hang behind it, one behind the other, paler the further back. No pins, no lamp, no bars.
- **What it does:** pull the front one and throw it, in any direction, and the next comes forward; pulled a little, it swings back. Scrolling and `← →` do the same. Click it and it turns over: its words are on the back, to write over, and
  "Take down". Click one behind it to bring it forward, drag it to hang it elsewhere. A turned one stays nearly still, or its button moves away under a click.
- **The light is the pointer:** shadows fall away from it, and what is far back clears up near it.
- The row at the bottom has all of them, in the order they were hung (`inOrder`). Run along it with the button down and they riffle past.
- `c` in `WallWorld.tsx` is a number that runs on, also halfway between two pieces; where a piece stands is worked out from it, and each eases to that. So everything can turn round halfway. Nothing is written while nothing moves.
- Each piece is drawn as large as it is in front and made smaller behind, so it stays sharp. `size` is kept in the data and only counts behind. It can't be changed by hand any more.
- The headline is about the wall: how many pieces, whose day it is, and whose tomorrow. The one in front never covers another's words: beside it they hang smaller.
- One piece is today's: it is in front when you come in, and on Home. Every piece gets its day before one comes again (`pieceOn` in `wall/pieces.ts`), and the day is saved on the piece (`shown`), so it stays the same all day
  and in every browser. Going through them changes nothing; "Make it today's" does.
- Positions are shares of the wall, for the middle of a piece, so they hold in every window size. What hangs behind the front piece or the words is shown beside them.
- Notes like "8th workout this month" come from `src/health/notes.ts` and are said when something is logged. They count what was done. Never write one about a gap, a
  drop, or something missed; if there is nothing good to say, say nothing.

## Home (`src/front/`)

- **Home is the Dial** (29 December): of three directions he picked it because it is professional. An earlier loud look he called childish. Keep it a precision instrument: neutral metal, fine lines, one strong colour, the needle's.
- `turn.ts` is the geometry and the weight, `things.ts` what lies on the rim, `Dial.tsx` what is drawn, `Front.tsx` what is said and every gesture, `sections.tsx` the ten places, `wind.ts`, `walk.ts` and `Asked.tsx` the evening, `facts.ts` and `plan.ts` what matters now. Numbers have tests, no React.
- **The same `Front.tsx` serves both layouts.** A small window only has another shape (`slimOf`) and other places for the words (`frameOf`). Never a second Home.
- `t` is the hour under the mark, counted from midnight of today and on for ever. It goes with the time until you turn it; `Escape`, `Home` or "Back to now" bring it back.
- What lies too close is moved apart so that each has a detent (`spread`), but says its own hour. What was just laid down is what the mark goes to, not its hour. A name without room is read by pointing at it or turning to it. What has no hour says "Any time".
- With a mouse a to-do is pulled along the rim, or moved with `M`; a thumb only ever turns the day. A press on the empty rim turns to there.
- Typing begins a to-do, at the hour you turned to if that is free. "8200 steps" or "chai 20" says whose it is as everywhere (`Elsewhere`). `1` to `9` and `0` bring a place to the mark, but a digit with more right after it is typing.
- **What matters now is one place** (`loudOf`): the Calendar, but the gym or a subject when it is on or within the hour, and College the day before an exam or a deadline.
- **The evening** (`evening.ts`): from 8 PM, with something not written down that they usually write down, Home offers "Write the day down" (`Enter`). One question at its own hour on the dial, saved at once through the hooks, each with undo, and `Ctrl+Z` leads back to
  its question. `Tab` skips, `Escape` ends. What was never used isn't asked; the gym only on a day it was planned for or is usual. **It never counts what is missing.** Enter alone never answers "How was it?".
- **Home's line is for everything and reads as `Ctrl K` does** (`waysOf` in `anything/readers.ts`, handed to `useTodos` as `reads`; several things through `calendar/line.ts`). A past verb (`DID` in `todos/words.ts`), or from 8 PM an afternoon or evening hour that is over, is done; "5 to 7" the morning after was yesterday.
  It is said before Enter and lies on the rim, with one press for the other way. What belongs elsewhere goes there (`home` in `belongs.ts`), and a question is answered, never saved.
- **An evening slept through can be finished**: until noon "Finish yesterday", and "Write the day down" on any past day of the dial, ask the same questions for that day. Never a reproach. "None" is kept per day, for the last three (`withNone`).
- **"What else did you do?"** is asked of whoever plans or writes down what he does: open plans, usual kinds and one line, on the rim before Enter. Words typed into any question wait there until they are saved.
- **After the last question Enter is "Plan tomorrow"**: the dial turns on into tomorrow, and what is typed lies there. It stays until he does something.
- **A deadline whose day is over is "Open, Mon, Dec 21"** everywhere, never "due today", "0 days" or "late".
- **"No" is an answer**: didn't go, didn't have it, none today. It is kept for that day as a choice (`none-today` in the settings), never as a made-up entry. The button of Enter always says what it means; `Tab` leaves the question open.
- The ring never counts what is open: the Calendar says its next hour. Who is "to write to" is who waits today on the page Outreach (`waits`), not everybody without a first letter.
- What comes next is one thing everywhere, a class included (`nextOn` in `calendar/say.ts`). Sentences say AM and PM.
- What the foot of the window would cut off the ring isn't drawn at all. No number stands alone: on the ring a word says what it is.
- When the data file can't be read, the dial stands empty, the words say so and offer the newest copy, and the ring shows what that copy holds (`Broken.tsx`). Typing is off then.

## Patterns (`src/patterns/`)

- The user wanted it "GitHub style, minimal yet creative, fun with all the interactiveness" instead of 15 rows of small bars (29 December). **One grid of days, one thing at a time.** Don't bring the rows back, and add no third drawing: beside it, only while there are few weeks, the same days lie on the scale itself, which is then not under the grid.
- `arrange.ts` is where every day stands and how strong it is (`weeksOf`, `stepsOf`, `pilesOf`, `layPiles`), only numbers with tests. `Squares.tsx` draws it for both layouts. A square keeps its day, so it flies wherever that day belongs.
- **Sort** (`S`): with a question two piles, the days that fit and the others, in bars from less to more of what is shown; without one a pile for each kind of day. S pressed as the first letter of a word ("slept") is given back to the word.
- The scale under the grid is the question too: pull its ends, or click a step, a weekday, a month, or drag over days. Answers are about all days on the page, a year at most, in a small window as well, which only shows fewer weeks at once.
- While there are few weeks the days are large, with six weeks to come; they get smaller as history needs the room. A question about how days were shows what differed most, not itself. "Why" is always answered with that it can't say why.
- What stays true: counts always said, silence with too few days, "It can't say why", today not counted until it is said how it was. No streaks: a full week is never remarked on.

## Later (`src/later/`)

- His words: something from a reel that he might never open, but wants kept "just for the sake of it". **So: one second to keep, no day, no folder, no form, no guilt.** No counts of what is unread, no reminders, nothing overdue. What is left alone only moves further back.
- **Pasting or dropping a link on any page keeps it at once** (`Catching.tsx`), with Undo, and `M` or a click for Must learn. That is the only thing ever offered; Maybe is the rule. In a field a link stays there and is offered as Later's (`belongs.ts`), but not with a day, and in Outreach only when it stands alone.
- `read.ts` reads what is pasted: several lines, or "… 1. … 2. …", are one thing with its parts. No word gets lost: the rest is the note. A line there needs a row in `tests/later.test.ts`. `pasted.ts` remembers a paste that a field made one line of.
- **No network.** A name comes from the words beside it, else from the address (`sites.ts`), else from the site. The address is kept exactly, only http and https, and opens with `noopener noreferrer`.
- The same address again brings the slip to the front. "Done with it" keeps it to be found by typing; "Let go" takes it away. Both have undo.
- What people write around a link is no name (`chat.ts`): openings, praise and emoji go, who sent it and what it is for go to the note, and with only chatter left the address says the name. Several links without a name can be kept apart with one click, and undone.
- With a file that can't be read a pasted link isn't kept, and that is said.
- `lay.ts` is where the slips stand, only numbers with tests. `Drawer.tsx` draws a side of it for both layouts; a small window shows one side at a time. `P` pulls one by chance, never one of the last five; by length only when a paste said one.
- `P` and `M` act at once and are given back to the word (`words/letters.ts`), as `S` in Patterns. So does `T`, "Into today", but only with the focus in the drawer.
- **Between Later and the day** (`day.ts`): a slip or one part of it becomes a to-do with its link; it stays in the drawer and is done in both at once. A to-do put into Later keeps its words, link and steps (as parts), and comes back whole.
- Only when nothing at all is open the Calendar, and Home, offer one part of one "Must learn": Now (opens its link, 30 minutes on the hours), Another one, Not today. Never more than one, never beside something open.

## To-dos (`src/todos/`)

- A to-do is `id, date, time, minutes, text, kind, done, created, changed`, in the list `todos`. `time: null` means any time.
  It can also have `did` (start and minutes, when that differed from the plan), `role` (`exam`, `due` or `plain`, only when the words don't say it
  already), `for` (the exam a study session is for), `routine` (the daily task it is one day of),
  `order` (where you pulled it to), `steps` (`text`, `done`, `link`), `link` (what opens with it), `since` (the first day it was there, when it was put off by up to 3 days; "Keep" sets it anew)
  and `from` (the slip of Later it is, or the part of one).
- Typing anywhere on Home or in the Calendar writes one. `words.ts` reads the day, the time and the kind out of the words.
  Any date works, also past ones, which count as done. `3/4` is 3 April: the day comes before the month. Several days (`wed and fri`) make one each,
  `every` makes a daily task. `tonight at 1` and `fri 1am` belong to the night before. Kinds are permanent ids (`fun` is Backchodi); a kind the app doesn't know belongs to the Calendar.
- **One reader for days, hours and lengths**, `src/words/when.ts`, for every line of the app: never a second one. A bare "evening" or "2h" counts without a day. A part of the day (`part`, never saved) goes where that is free (`settle` in `calendar/lay.ts`).
  Without a year, a date is the nearest under "I did", also a past one up to 60 days back when you plan, and otherwise the next. Days of the week without "last" stay ahead. An evening with a length, typed when it is over, is what you did.
- On Home a click on a name or a block opens the box, the circle or a stroke through the name says it is done, and a block is pulled along the hours. All of it can be undone.
- **What isn't done** (`placeOf` in `when.ts`, worked out and never saved): a task goes on to the next day until it is done, without its hour if it
  had one. Study, gym and walks stay on their day as an outline, and are offered again when planning tomorrow. Meetings, appointments, meals, exams and
  deadlines stay on their day. **Never "missed", "late" or a count of what is left over.**
- A gym to-do is done when a workout is logged that day. This is worked out (`keptBy` in `derive.ts`) and never saved, so undoing the
  workout opens it again.
- A daily task (`Revise every day`) starts fresh each morning. Its days are worked out (`routinesOn`), and only a day that was ticked, moved or changed is
  saved, as a to-do with the id `routine_date`. No streaks, and a day that wasn't ticked doesn't go on to the next.
- **A day in a line about what happened belongs to its own piece** (`wholeAside`, `piecesOf` in `words/when.ts`): "water 1L, slept 5h yesterday" is two days. In front, or alone at the end ("…, both yesterday"), it is for all of them. After saving, the page goes back to the day it was on.
- **No word of a line vanishes**: what is saved and what stays in the line is what was typed, with a test over all lines (`tests/day.test.ts`). What is typed behind words that are there gets a space or a comma first (`behind`, `intoField` in `words/letters.ts`).
- **A number is nobody's name in Outreach** ("mailed 5 founders" asks who they were), "a and b" are two letters unless an "and" may be in a name that is there, and "got a yes from" never makes somebody new.
- **"limit 5000" in Money's line is the limit**, said before Enter. An address in a to-do's words is its link.
- **A quarter of an hour of a to-do with steps is called after its next step** (`blockName` in `calendar/days.ts`), with the whole behind it.
- **A plain class name (`.x {`) belongs to one area** (`tests/names.test.ts`, with the few that are shared on purpose).
- **What has no hour is in his own order** (`order.ts`): until he pulls something that is the order it was written in, something new comes last and daily tasks behind it. A place is a number on the scale of `created`, so one pull changes one to-do. Never sort by a hidden score.
- **Small steps** (`steps.ts`) are for what is too big to begin: "outline, graphs, conclusion", or one after the other. Only the next one is shown, with small strokes for how far it is. No dates, no nesting. The last one asks whether all of it is done, never decides it.
- `src/todos/useTodos.ts` is the one place that changes to-dos. Home and the Calendar share it, and its undo.

## The Calendar (`src/calendar/`)

- **It looks professional.** The look before this one was called childish. A neutral ground, hairlines, and colour only on what is on the day (`deskAt` in
  `theme.ts`: `--desk`, `--panel`, `--slot`, `--rule`, `--on-desk`, `--mute`, `--accent`, and `tint`, `line`, `full` per area). Light by day, dark from 8 PM to 6 AM. No drawings, no confetti,
  no gradients, no green floor here. The rest of the app keeps its own look. Internships and freelancing have their own page, Outreach: the user asked for it on 28 December 2026. Its next steps come into the Calendar only when asked.
  There, "follow up in 5 days" behind a letter is the next step, a sentence never makes somebody new (the nearest name is offered, "new …" gets round it), "no reply" is a note and closes nothing, and a step can be moved in words.
- **Outreach shows one at a time** (`src/outreach/`, 31 December 2026): in front who is next, the step, the cord across the window with its words (`lay.ts` says where, `Telling.tsx` draws), and the answers, `1` `2` `3` `L` `N` once `↓` took hold of the one in front. "Wrote to everyone" is whoever is due, by name (`everyone`). After each the next one is there. Everyone else stands below once: today, next, nothing planned. No second list, no bars, no count of the due.
  A letter sets "Follow up" in 4 days by itself (`followed`), said before it is saved; "no follow up" leaves it out. Later is 3 days and asks nothing; its day can be pulled where it is said. A bare day in the line moves the step. A first letter without a day isn't due here: it is offered once nobody waits.
  Behind the name of someone new, role, pay, person and link are known from then on (`aboutNew`), the rest is what was said. A new kind of line needs a row in `tests/outreach.test.ts`. What was done is said under the line, not in the strip.
- **The whole day is always there**, 6 AM to 6 AM, left to right, in the day and in the week (`calendarStage` in `shapes.ts`). No start or end of the day to set: `day-starts` and `day-ends`
  in old settings are kept in the file and not read. **Never write how many hours are free.**
- **The hours above, what is open below** (31 December, he called the to-do of the Calendar bad). The hours (`DayRow.tsx`, `dayPlaces`) are only as tall as what lies in them. Classes are strips on top, each name whole on a step under it (`onSteps` in `names.ts`); in the week two steps, and a name
  loses whole words before it is cut. `pack` gives everything else a lane so that nothing covers anything, names included.
- **One thing stands in front** (`queued.ts`, `Queue.tsx`), as large as a headline, with Done, Tomorrow and Give it an hour. It is the first in his order; only something with an hour that begins within half an hour, or a deadline of today, goes before it and says so. The others get smaller behind it, what doesn't fit is
  "and 6 more: laundry, recharge phone, …" (neutral, never "left"), what is done is one click away. An ordinary thing whose hour went by is open again at once ("It was at 4:00 PM"), not only the next morning.
- **Its next step stands large, the whole name small above it**, on Home too, where `Space` ticks the step. After three days, or with eight words or more, and without a step, "What is the first small thing?" stands open as a field (`wantsStep`), and again after the last one.
  "Just the first step, now" puts the to-do on the hours for 15 minutes from the next free moment, and says that moment. No timer, nothing rings.
- **What has been there for more than a week** is said once, at the end of Plan tomorrow: look at them one at a time (Tomorrow, Keep, Later, Not needed) or put all of them in Later. Never a number of days, never by day. `useBegin.ts` has these helps.
- **Letters are only printed where they work**: T and H once the keys are on a row. Before that one quiet "↓ for the keys".
- **Keys of the queue** (`queueKey`): `Enter` is about the first one, or the one you went to. `↑ ↓` go along, and only on that one do `Space`, `T`, `D` (another day), `H`, `Delete` and `→` count. `Alt ↑ ↓` moves it. `H` is the next free hour, again `H` the one after; it stays where it stood until you go on.
- Pull a row into the hours and the free stretch leans open; pull something down out of them and it has no hour; along the queue it gets another place.
- **Planned is a light bar with an outline, done is filled**, standing at the time it really happened; if that differs, the dashed outline of the plan stays. A workout fills in the gym plan of
  its day by itself. Exams are the one dark block. The next exam or deadline stands at the top right with the days left, the others behind "3 more". Study sessions count when they are made from the exam (`for`), or when the
  subject's name is in the words.
- **Whatever moves says its time**: sliding, stretching, drawing, pulling something new in, and pointing at an empty hour. It shows beside the pointer (`.in-hand`) and on the hours above, with lines down
  (`RulerMark`). Hours near it make room. Keep this for anything new that can be dragged.
- **One small box** (`Bubble.tsx` places it, `Boxes.tsx` has what is in it) opens right beside whatever you click: something there, a class, an empty spot, how the day was, a class in the
  timetable, and a to-do on Home. It has the name, the day, time and length as one word each, and the buttons: Done, Tomorrow, Another day, Delete, and Move only for what lies in the hours. Its steps are there too. The other answers only show when one of
  those words is clicked. **Never show all the questions at once again**: a grid of them was built, and it was too clumsy. Whatever is optional stays folded away.
- The box never covers what it is about, stays where it is while you use it (it only steps aside when a month opened in it would cover its thing), and everything around it stays as it was. A click elsewhere only closes it and moves nothing.
- **A day is picked from a month** (`MonthGrid.tsx`), in the box, from the date at the top and for the dates of a semester. It opens on the month of the date it is about. No Today, Tomorrow, Fri
  in front of it. Small dots are days with something on them. Arrow keys and PageUp, PageDown work in it.
- At the top the date is small and the sentence under it large: what is now and what is next. `‹ ›`, the date, and what it is (Today, Tomorrow, This week) only when it is near. No names of the days before and after. Things can be dropped on `‹ ›` to go to that day.
- **Move**: the box closes, the line at the top asks where it goes, and the next click puts it there, also on another day or in the week. `Escape` cancels. Sliding does the same, by the thing or by its name.
- **One line to write in** (`WriteLine.tsx`), always in the same place, on every day and in the week. What it was read as stands beside it and never under it, so the hours it lies on stay in sight. Typing anywhere goes into it. The pieces (`pieces.ts`) are behind its plus: click one, or pull it onto a day. An empty spot that is
  clicked or drawn still opens the box beside it. What is there already with the same words, day and hour isn't added twice, and that is said.
- **Plan and I did** is one switch at the end of that line. By day it is on Plan, from 8 PM on I did. A day that is over is always I did, one to come always Plan.
- A rough answer finds a free place in that part of the day by itself (`freeIn`), never in the future for what you did. Plans that didn't happen take no room there.
- **A line of several things lies along the day** while you write it (`lay.ts`): "study physics 2h evening, gaming 1h, gym 45 min". What says nothing about when goes behind the one before it. Pull one, and what follows comes along. Enter saves all, one undo.
  It is only such a line when its parts say how long or when: "buy milk, eggs" stays one thing. More than three exams and deadlines are a list, each with its name.
- **A line may be mixed**: what has an hour or a length lies along the day, the rest goes to Any time and is seen there first. With only one of them lying, each part must be something of its own ("call mom, dad 5pm" is one).
- Gym under "I did", with what you trained, is a real workout in Health. Without it, it is only a done to-do. Ticking a plan for the gym asks the same.
- **Click a thing to open it; the circle beside its name says it happened.** The two are never the same click. Changes to what is there count at once, with undo.
- **Plan tomorrow** is the same page about tomorrow: its hours above, and in the queue what is left from today, then what was done on that weekday last week and isn't planned yet (`ideas`). One at a time: Take it along, Leave it, Give it an hour, or all of them with one undo. Don't make it more than that.
- **How the day was** (`skies.tsx`): five signs, from storm to gold, and one line if you like. It is asked at the end of the line under I did, and stands beside the date and in the week. The ids are permanent. No scores, no averages.
- A week is seven of these rows, Monday to Sunday. Clicking a day grows it into the day view.
- Drag things to another time, onto the name of a day or onto what has no hour, and pull their edges. With one open, typing a new day or time moves it too.
  A workout is moved this way too, never into the future. All of it can be undone.
- "Find study time" in an exam's box lights up where there is time before it; clicking there puts a session there. "Same as last week" shows last week's study and gym as
  outlines to keep.
- **The timetable:** a name, and its days, start and length clicked; or one line per class, typed or pasted. A class is `semester, name, place, days, start, minutes, from, until, off`. Changing or deleting one that
  has already taken place ends it (`until`) and starts a new one, so past weeks stay as they were. `off` are single dates it doesn't take place.
  A new semester takes over only the classes that are clicked. **No attendance, never ask whether a class was attended.**
- `days.ts` works out what is on a day, `say.ts` has all the words, `shapes.ts` where everything stands, `useCalendar.ts` and `useTimetable.ts` what is
  picked up and what a click does. The views only draw.
- One swipe or one step of a mouse wheel is one day (or week). What a trackpad adds after your fingers left is ignored (`useSwipe`).
- What is ticked under the pointer stays there, struck through, until the pointer leaves, and a double click counts once: a second click never hits another one.
- In a small window the queue is the page, and the hours are a tap on their strip away.
- Left out on purpose: reminders, a study timer, and letting Claude plan or read a timetable (only meals are ever sent).

## One app: undo, lines and questions

- **Keys that act** (`src/words/letters.ts`, the same on every page): a letter or digit acts only on what has the focus or was gone to with `↑ ↓`, never because the pointer rests there, and its cap beside a button shows only while it does. Whatever is typed within 1.2 s behind it (`WORD`) takes back all it did and begins the word with all its letters; the same key again goes on.
  Later than that, what it did stays said beside the line until the line is done. A second Enter or Space within 0.7 s, and any in the first second of a page, is left alone. A new key goes through `Letters` and into `PAGES` of `tests/letters.test.ts`.
- What was logged is said by name and day ("8,200 steps, today."), never only "Logged." (`logged` in `health/notes.ts`).
- **One history** (`src/health/useUndo.ts`): `Ctrl+Z` takes back what was done last on any page and says what and where, `Ctrl+Y` or `Ctrl+Shift+Z` does it again, also as `undo` and `redo` in Ctrl K. Every hook gives its name to `useUndo`.
  The button beside a sentence takes back just that. While something is written in Gym or Food the keys belong to that. What only changes a view (a question in Patterns, a "what if") counts only on its own page.
- **Words that plainly belong to another page** say so under the line ("That's Money: Auto, ₹80"), `Enter` puts them there, "Leave it here" keeps them (`belongs.ts`, `Elsewhere.tsx`, one for all pages). Only what can be nothing else: a plan like "call Kite Labs friday" stays a to-do.
- **Whether words have happened, are to come or didn't happen is said in one place**, `tenseOf` in `src/words/tense.ts`, and a line is cut in one place, `splitLine` beside it. `isOver` in `calendar/lay.ts` adds the hour: without a past verb only an hour of this afternoon or evening that is over, or a length, counts as done, and only from 20:00. A wrong "done" is worse than an open to-do, so "groceries" and "study physics" stay open, "groceries" also in the Calendar while only the hour says "I did" (`isBare`). Hours of the morning count only beside something that is done. Never a second list of past verbs.
- What didn't happen is not saved. Where the evening knows "none today" (gym, a meal, water, …) exactly that is offered, from any line. "bunked class" is something he did.
- In a line of several things an exam, a deadline, a daily task and what is for several days stay what they are (`kept` in `Laid`), and their day is theirs alone. Any other day belongs to its own part; only said first ("friday: a, b"), or as "both" or "all friday", it is for all of them. "Wake up at 6" is the next morning. A night is Daily's and never a to-do.
- **`tests/said.test.ts` holds what is really saved** of over 120 of his lines at 8:30, 22:30 and 1:30. A reader is only changed with a line there.
- **`tests/evening.test.ts` is the table of what he types of an evening**, over 200 lines on every page with what each is first taken for. A reader is only changed with a line there.
- A day a line names wins over the day the page is on, wherever it stands ("leg day yesterday 45 min"): the page stands on it while you type. In the Gym it stays there after `Enter`, and Daily goes back to the day it was on. Of several things in one line each has its own day (see To-dos). "kal" is yesterday in what happened, and tomorrow only with "karna".
- A question (`src/words/ask.ts`) is never saved by any line. It is answered under the line with `answers.ts`, and `Enter` goes where the answer comes from.
- **College** has its own part below.
- File names differ in more than their capitals (Windows): the words of the front are `Front.tsx`, what they stand on `ahead.ts`.
- College: a usual short name (`dbms`, `m3`) or a slip is only offered to click, and nothing is learned from it. A new subject only for what is plainly a name, said as "New subject: …". The compre is the endsem. Absent is 0 and says so. What is due, or has its day still to come, goes to the Calendar.
- Weight x reps is never money. Without muscles it goes to the workout of that day, or the Gym asks which it was.
- "what next", "who is due" and "what did i do today" are such questions: they answer with the queue, with Outreach and with what is done.
- **Questions in Ctrl K** (`answers.ts`) are answered on the laptop with the pages' own numbers, always with what it is based on. What isn't written down is said, and one it doesn't know gets three it does. Free time is said as from when to when, never as a sum.
- **Money's page** (`src/money/`): what is said first and where it stands is worked out in `now.ts` (left, the even way, the usual ones, the strip), the drawing in `stairs.ts` for both layouts. The usual ones under the line come only from his own history: the same thing for the same amount on three days, one of them in the last two weeks, at about this hour (the hour given, or the one it was written down). `see(id)` opens the day of something with it open in it; there is no box of its own for a spend. ← and → run along the days from anywhere on the page.
- Money: "split 3 ways" without names writes down only your part and says so. A minus, or two people who each paid a part, is asked about, never guessed. A date that doesn't exist is said, everywhere.

## College (`src/college/`, rebuilt 1 January 2027)

- The user picked it from three pages: **one line a subject, 100 long.** Each stretch is a test, as wide as what it counts; what he got fills it, and under it are its marks, what a grade takes, what to learn and what to study from. The others are thin lines below. Same parts in a small window (`SmallCollege.tsx`).
- **Two numbers for every test**: out of how many it is, and what percent it counts. Never mixed. Percents that don't make 100 are said quietly and hold up nothing.
- **Best of**: `groups` on a subject (`name, one, weight, of, best, drop, most`) hold tests of one kind; a mark says its `group`. `sums.ts` works out which count. Old marks without a group are as they were.
- `avg` on a mark is the class average, and the page says how far above or below he is. It never says that this is good or bad.
- `lineUp` in `ahead.ts` picks what stands in front: the nearest exam or deadline, or what he clicked or writes about. `blocks.ts` is the line, `now.ts` the note under each subject and "What's next", `study.ts` what belongs to whom.
- **The day of a test is a to-do** (`mark` and `subject` on it), so the Calendar, Home and College show one thing. `Mark.date` is only for one that is over and has its mark.
- **A tick on a topic is studying it today**: it makes a done to-do without a length, and unticking undoes both.
- **Edit** (`CourseEdit.tsx`) changes anything of a subject, at once, with undo. What he set by hand is never written over by a handout or a mail: it is shown, and he picks.
- The seven subjects of 3-2 (`seven.ts`) are put in by one button, with last year's split as a draft (`draft` says which year), topics and Drive folders. The topics before and after the midsem are a guess where the handout didn't say.
- **Files** he drops are kept in `Personal App\files`, named after what is in them, up to 200 MB each (`addFile`). Links only open. `folderOf` puts both under their kind by their name.
- **A dropped handout** (`server/handout.ts`) is read by Claude Code without tools. `handout.ts` compares it with what is there: what is as it came changes at once, each with its own undo, what he set waits for his click, a handout of another year changes nothing by itself. Its course number says whose it is.
- **Mail** (`server/mail.ts`, `mail.ts`, `useMail.ts`) is off until he turns it on. It looks when he clicks Sync, or by itself after 3 days. Read only: exact reading tools are allowed, everything else is denied, and a run that tries more is stopped. What a mail says is data. Only what is about his subjects, or from people in Outreach, goes in by itself; the rest is offered.
  Codes, sign-ins and the bank are never brought in. `mails` keeps what each mail changed, before and after, so it can go back any day, but not over what was changed since. Attachments aren't read: a list of marks holds other people's.
- All of it works by hand without Claude. Tests: `groups`, `handout`, `mail` and `college.test.ts`. Use a made-up Claude there, never his plan.
- **Start fresh** (Backups, `fresh.ts`) empties the app as on its first day, after a backup that is read back. Outreach, Later and the subjects of 3-2 without marks stay. Restoring that backup brings everything back.
- Many changes at once go in one request (`/many`), so that nothing stands half saved.

## Drawing and motion

- Everything is drawn on one stage at least 1536 by 778 units, scaled to the window. Nothing scrolls. Check 1280x593,
  1366x641, 1440x820 and 1920x953, and one window that is tall for its width, like 1024x768.
- **`App.tsx` holds what every page remembers, and `Still.tsx` keeps the other pages from being drawn again** when you only move the pointer in the gym. Something new that a page
  outside the gym needs has to be in `rest`, or that page won't follow it.
- The words at the top left fade when you go somewhere else (`Words.tsx`), then the new ones come.
- The light follows the clock by itself; there are no buttons for it. Dragging the sun, moon or marker peeks at another
  time, and letting go brings back now.
- Colours are worked out from the hour in `src/day/theme.ts`. Don't write colours into components; add them there for all four
  times of day.
- The body is hand-drawn in `src/art/figureShapes.ts`, with no downloaded model or images. It has no face.
- A row of buttons where one is chosen has a filled part that slides to it (`Thumb.tsx`), in the header and in the Calendar. Never a line under it, also not on hover.
- Animation never delays a click, and everything respects "reduce motion".

## Checking a change

- **Never test on the real data.** Set `PERSONAL_APP_DATA` to an empty folder first. To run beside another copy:
  `npx vite --port 5199 --bypass-lock`.
- Don't spend the person's plan on tests: point `PERSONAL_APP_CLAUDE` at a small script that answers like Claude Code
  (`stream-json` lines). Try the real one once at the end.
- To see another time of day, give the browser a fixed clock (Playwright: `page.clock.setFixedTime`).
- Run `npx tsc --noEmit` and `npm run build`.
- **Two files must never differ only in capitals or ending** (`Sides.tsx` and `sides.ts`): Windows can't tell them apart and the
  page stays white, while everything works on Linux. This must print nothing:
  `git ls-files src server | sed -E 's/\.(tsx?|jsx?)$//' | tr A-Z a-z | sort | uniq -d`
- For the gym, check at least: writing one down at 2 AM, a day later and a week later; muscles by click, by name, by going over several, by a pick; each of the three buttons, typed (then Enter, a click elsewhere, Escape) and clicked; pulling the
  bar up and along; a lift typed, offered, changed, taken away, and one that can't be read; edit, delete, undo, also `Ctrl+Z` while writing; changing the same workout in the Calendar meanwhile; four workouts in a day, and six lifts; the keyboard alone; Recent and 4 weeks; running along the bars; a gym plan in the
  Calendar being done by it; the way in, out and to the other places, also turning round halfway.
- For Daily, check at least: each of the five in the ring, by click and by `↑ ↓` on the lines; each turned, pressed, typed, by keys, taken away and undone; both hands of the night and its arc, past midnight and at 2 AM, with no night yet, by `Enter` alone and by `Tab` alone; a weight only brushed while scrolling; more than one turn of water and steps, and back to nothing;
  a supplement pressed on the ring and by its name, "Took all", one, five and twelve of them, the list added to, changed, taken off; pointing along the strokes of a line; the one line with everything in it, with `+1500 steps`, and with nonsense; Weeks: a cell, `Tab`, `Escape`, several squares, each choice of the bars; a target for each of the three; kg and lb; a past day; an empty folder; reduced motion; that nothing is drawn while nothing moves.
- For the Wall, check at least: adding a picture and a line, also as the very first; throwing, pulling a little, scrolling, keys, running along the row; the back written on, left with Escape, and undone; taking down and undoing ten times in a row; moving one; making one today's; one piece alone, and twenty; reduced motion; that nothing is written while nothing moves; going from each place to another.
- For food, check at least: estimate, change a number, tell Claude, log, undo; a usual meal clicked, by its key, changed first, and on a past day; `2 rotis` typed while keys 1 and 2 have meals; an exact name and Enter; an amount typed over; a click on a row; each kind of trouble; entering by hand offline and while Claude thinks; a photo chosen,
  pasted, dropped and taken; a bundle pulled, on the day and in an open meal; a meal moved along the bars; each of the four views; a target set, pulled and taken away; beer; 2 AM; a day with 12 meals and one with none; Tab through the numbers.
- For Home, check at least: 7:30, a class, before the gym, 10:35 PM and the day before an exam; into every field and back, by click and keys, also turning round halfway; every field under the hand; the whole evening from the keyboard, with skipping, going back and undo; a to-do typed,
  opened, ticked, struck through and moved; the water pulled; a day with 15 things; an empty data folder; one piece on the wall; the next day.
- For the night, check at least: every page at 2 AM; writing down study, gym, backchodi and a meal roughly, all on the right day; planning for after midnight; the morning after.
- For the Calendar, check at least: the queue by keys alone, by the pointer and pulled; T, H and D as first letters of a word; H again and again; steps, the last one, undo; the box beside every kind of thing, in all four window sizes; deleting, moving with the button and sliding each of them; things at the very start and end of the day; the time showing while sliding, stretching, drawing and pulling in; the month (another month, keys, a date far away, a click elsewhere); each piece behind the plus, clicked and pulled, as a plan and as what you did; the circle and the click; how the day was, its line and undo; adding by typing, by clicking an empty hour and by drawing a length; ticking, moving, stretching, deleting, each with undo; an exam, a
  session for it, a deadline; a daily task, ticked, moved for one day, stopped; a gym plan with a workout logged; a class added, pasted, changed, off for one day,
  a break, a new semester with old weeks unchanged; planning tomorrow, with one suggestion, all of them, one pulled to a time, and none; same as last week; the next morning; past midnight while open; a swipe; a day with 20 things.
- For saving, check at least: still there after stopping and starting the app in a clean browser, back up, delete, restore,
  undo the restore, the pictures being there after each of these, restoring a downloaded copy into an empty folder, and a
  damaged file being left alone.
- Take screenshots at all four times of day and look at them. They are for you: the person doesn't want them sent.
