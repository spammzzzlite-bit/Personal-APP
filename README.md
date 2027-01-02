# Personal App

A personal all-in-one app that runs on this laptop and, if you want, on your phone. Everything in Health is real and saved: Gym, Food, Daily (sleep, weight,
water, steps, supplements) and your Wall. So are your to-dos and the Calendar. College (marks, grades, topics), Money (what you spend and
who owes whom), Outreach (who you wrote to and what is next) and Patterns (a square for every day, to ask what the good ones share) are real too, and start empty.

Ctrl K opens one line that finds, opens and logs anything, on every page. `?` in it shows all keys.

## Run it

Double-click `start.bat`. The first run installs what it needs (internet required once); after that it works offline,
except for asking Claude about a meal, a handout or your mail.
Close the window it opens to stop the app. Needs [Node.js](https://nodejs.org) 20.19+ or 22.12+.

From a terminal: `npm install` once, then `npm start`.

### Claude, for meals, handouts and mail

The app asks the Claude Code on this laptop, using your own Claude plan. There is no API key and no extra bill; estimates count
towards your plan's normal limits. It needs Claude Code installed and signed in. To check, open a terminal and run:

```bash
claude auth status
```

If you aren't signed in, run `claude` and sign in. If it is old, run `claude update`. Without Claude you can still enter
numbers yourself and use your saved meals.

**Mail** is off until you turn it on (College, "Sync mail"). Connect Gmail on [claude.ai](https://claude.ai) under Settings, Connectors, with the account Claude
Code is signed in to, both addresses if you want both. It can only search and read. It never sends, deletes or marks anything, and looks only when you click Sync,
or by itself when the last time was three days ago or more.

## On your phone

Everything works there too, anywhere, also without internet for a while. Once, on the laptop:

1. Double-click `online.bat`. It opens Cloudflare in your browser: make a free account (confirm their mail), then allow it. It may ask for a name for your address; any is fine.
2. Open the app, press **Backups**, then "Add a phone", and point the phone's camera at the code.
3. On the phone: "Get the app", install it, then "Open it in the app".
4. In the app, open Daily and press "Let the phone count", and your steps come in by themselves. Android's Health Connect has to have them; if the number stays away, let your steps app share with Health Connect.

What you write on one shows on the other at once. Claude is on the laptop, so a meal photo taken while it is off is kept and gets its numbers later. Share a link from any app to "Personal App" and it lies in Later.
Hold the app's icon for its shortcuts. Under Backups you see every device that is in, and can let one go. "Set a password" lets you in from any other browser.

## Using it

- Home is the whole app at once: nine fields, one for each part. Go over a field and it opens up, click it and you are in it. The red one is what matters now. `Esc`, the browser's Back button or "Home" returns.
- The arrow keys go from field to field, `Enter` opens one. Inside, left and right go from page to page.
- **In the evening** Home offers "Write the day down": `Enter`, and one question after the other comes to you. `Enter` goes on, `Tab` skips, `Esc` stops, `Ctrl+Z` takes the last answer back. What isn't written down yet is pale.
- **To-dos**: type anywhere on Home or in the Calendar, like `Pay rent 8pm`, `Dentist tomorrow at 10` or just `Pack bag`, then `Enter`. Draw a
  stroke through its name when it is done, or click the circle. Click its name to change or delete it, or pull its block along the hours.
- A gym to-do ticks itself off when you log a workout.
- **College**: every subject is one line of 100. Type `quiz 1 15/20 avg 11`, `fa midsem on 9 mar` or `soil tut 1 8/10`, or click a stretch. Paste a link or drop a file and it
  lies under the exam in front. Drop this year's handout and its split, days and topics go in, each with an undo. Tick a topic when you studied it. "Edit" changes anything.
- Most things can be logged right in their field: a usual meal, water (pull it up), steps and weight, what you spent, who you wrote to.
- **Calendar**: the whole day from 6 AM to 6 AM, with your classes on top. Light colour is planned, full colour is done. Day, Week and Timetable are at the top. Use `‹ ›`,
  the arrow keys or two fingers for other days, or click the date to pick one from a month. Click a day in the week to open it.
  - **To add something**, click a button above the day (Study, Gym, Backchodi, To-do, Exam, Assignment, Class) or pull it to where it goes. A small box opens beside it:
    click the day, the time or the length only if you want another one, then "Add".
  - **To write down what you did**, use "I did" in front of them. It is there by itself from 8 PM,.
    Roughly is enough: Afternoon, 2 h. `~` means about that time.
  - The five small signs on the right are for how the day was. The one you click stays beside the date and in the week.
  - The day ends at 6 in the morning, so what you write down at 2 AM still belongs to the day before.
  - You can also type anywhere: `Study maths fri 4-6pm`, `Physics exam 14 jan 9am`, `Lab report due 6 jan`, `Revise 20 cards every day`. Or click a time, or drag across it.
    `3/4` is 3 April.
  - **To change, move or delete something**, click it. The box beside it has Done, Move and Delete. After Move, click where it goes. Or just slide it there: the time
    it will have shows beside the pointer and on the hours above. Pull an edge to make it longer.
    `Ctrl+Z` or "Undo" brings anything back.
  - The circle beside something says it's done.
  - Click an exam and then "Find study time" to see where you have time before it, and click there to study then.
  - **Timetable**: click "Add a class", type its name and click its days and hours. Or paste one line per class, like `Physics mon wed 10-11:30 room 204`. A break is `Winter break 24 dec to 2 jan`. Click a class
    in a day to cancel it once, change it or delete it. "New semester" keeps the classes you click, and past weeks stay as they were.
  - "Plan tomorrow" shows tomorrow, with suggestions below it: what is left from today, and what you did on that weekday last week. Click one to add it, pull it to a time, or "Add all". In a week, "Same as last week" offers last week's study and gym again.
- **Gym**: click the muscles you trained, their names, or Push, Pull or Leg day. Holding the button and going over several works too. The day, the time and the length are filled in
  already; click one to change it, or pull the bar at the bottom up for longer and along for another day. Then `Enter`.
  - A best lift is optional: type `bench 70x8`, or click one from last time. Click an exercise in the list to see how it went.
  - "Recent" shows what you trained in the last five days, "4 weeks" how often. Hold the button and run along the bars to go back in time.
- Switch between the six places of Health at the top, or with the up and down arrows.
- **Food**: type what you ate and press `Enter`, or add a photo: paste it, drop it on the page, choose a file or use the
  camera. Check the numbers, then press `Enter` again to log it. `~` means a guess; type over it to correct it, or tell Claude in the line below what is off.
  - What you have often (on 3 days in the last 4 weeks, or pinned by you) stands under Breakfast, Lunch, Snacks and Dinner. One click logs it; the pencil changes it first; the × stops offering it; `+` is for something else.
  - Each meal runs in threads to its protein, carbs and fat. Click a meal to open it, or pull the lower edge of its bar for more or less of it.
  - Calories, Protein, Carbs and Fat at the top right choose what the page is about. "Set a target" puts a line on the bars at the bottom, which you can pull.
  No time for numbers? "Keep it, numbers later" keeps the words as a meal, and one click later asks for all of them.
- **Daily** has sleep, weight, water, steps and supplements on one dial. Type anything about the day at the top left, like `slept 1 to 9, 72.4 kg, 8200 steps, 2 l water, creatine`, and press `Enter`.
  - Or pick one of the five lines and the ring becomes it: turn the moon and the sun, your weight, your water or your steps. Or click the number in the middle and type it.
  - What you take is the ring in parts: press one, and press it again to take it back. "Took all" does the rest, "Add one" and "Change the list" are under it.
  - Point along the small strokes of the line you picked and the page shows that day. Click to stay there.
  - "Set a target" is there for weight, water and steps, if you want one. Finished walks send a postcard to your wall. While you type a weight you can switch between kg and lb.
  - **Weeks** shows the last four weeks of all of it. Click any day to write in it, `Tab` goes to the next one.
- **Wall**: drop, paste or choose pictures, or type a line. One piece stands in front: throw it away (or scroll, or `← →`) and the next comes forward. Click it to turn it over and write on its back
  or take it down. Click one behind it to bring it forward, or drag it to hang it elsewhere. Run along the small row at the bottom to go through all of them. A different one is today's each day, and hangs on Home.
- **Later**: saw a reel, a video or a document you might want one day? Copy its link and press `Ctrl+V` on any page (or drop it there), and it is kept. A message with several links or numbered topics becomes one thing with its parts.
  - It stands in a drawer, the newest in front. Run over it, scroll or use the arrow keys to leaf through; click one to open it, tick its parts, name it or write a note. `M` or a pull to the side puts it under Must learn. Type to look for one.
  - "Pull one out" (`P`) takes one by chance when you have ten minutes. "Done with it" and "Let go" take it out of the drawer.
- Point at a past day to see it as it was. Click it to edit, delete or add something there.
- `Ctrl+Z` takes back the last thing you did, on whichever page that was, and says which. `Ctrl+Y` does it again.
- Ctrl K answers questions too, like "how much did I spend on food", "what do I need in physics" or "when did I last train legs".
- Colours and content follow the clock. In the Calendar, drag the line of now to peek at another time.

## Your data

Everything is in one file, `Personal App\data.json`, in your Windows user folder (`C:\Users\<you>`). Clearing the browser or
replacing the app doesn't touch it. The pictures on your wall are beside it in `Personal App\pictures`. Nothing of it leaves the
laptop, unless you ran `online.bat`: then your own online copy has it too, behind your login. Photos of meals are sent to Claude for the estimate and not kept.

**Start fresh**, in Backups, empties the app as on its first day. It makes a backup first, and restoring that one brings everything back. Outreach, Later and your
subjects of 3-2 stay, without marks.

**Backups**, at the top of every page, makes a backup, restores one in a click, and can undo a restore. One is also made
automatically the first time you open the app each day. They are in `Personal App\backups`. "Also keep a copy in another folder" names one more place, like a stick (`E:\Copies`): one copy a day goes there too, whole, with the pictures. For a copy somewhere else, use "Download a copy":
it is one file with your pictures inside.

## How it is put together

| Where | What |
| --- | --- |
| `server/files.ts` | Reads and writes the data file, the pictures and the backups. |
| `server/second.ts` | The second place for the copies, one folder you name. |
| `server/claude.ts`, `handout.ts`, `mail.ts` | Ask Claude Code about a meal, a handout and your mail. `run.ts` starts it. |
| `src/data/format.ts` | What is saved, and the check it has to pass. |
| `src/data/store.ts` | Your data in the browser: shows a change at once, then saves it. |
| `server/online.ts`, `src/data/sync.ts` | Keep the laptop, the phone and the online copy the same. |
| `online/`, `online.bat` | The online copy, and what puts it there. |
| `android/` | The app on the phone. |
| `src/data/derive.ts` | Every number on Home and in the Calendar, from what you logged, your to-dos, and the time. |
| `src/front/` | Home: how the window is divided, what each field says and draws, what moves, and writing the day down. |
| `src/todos/` | To-dos and daily tasks: reading what you typed, adding, ticking, moving, undoing. |
| `src/calendar/` | The Calendar: the pieces, the box beside what you click, the day, the week, the timetable, exams, planning tomorrow. |
| `src/health/` | The gym, the new look (`Desk`, `Bars`, `desk.css`), and what the six places share: the scene, the strip of days, notes, celebrations. |
| `src/food/` | Food: the threads, calories, your usual meals, checking an estimate. |
| `src/daily/` | Daily: the dial (`Console.tsx`, drawn by `ring.ts`), the weeks, and reading what you type. |
| `src/weight/`, `src/steps/`, `src/supplements/` | The trend of the weight, the long walks and their postcards, and the drawings of supplements. |
| `src/wall/` | The wall: pictures and lines, one behind the other. |
| `src/data/copy.ts` | The sentences. |
| `src/day/theme.ts` | The four palettes and the blending between them. |
| `src/day/` | The line of today inside every area, its hours, the parts of the day, and the clock. |
| `src/college/`, `src/money/`, `src/outreach/`, `src/patterns/` | The four newer areas. |
| `src/later/` | Later: reading what is pasted, catching it on every page, and the drawer. |
| `src/anything/` | The line for everything (Ctrl K). |
| `src/small/` | The layout for small windows. |
| `src/art/` | The illustrations. |

## Add a module

1. Add it to the list in `src/modules.ts`.
2. Give it a colour in each of the four palettes in `src/day/theme.ts`.
3. Give it a field in `src/front/plan.ts`, what it says in `facts.ts`, and its drawing in `pictures.tsx`.
4. Draw its opening view in `src/areas/`, and place it in `src/App.tsx`, next to the others.
