/** What a student writes down of an evening, on the page he happens to be on, and what each line is first taken for. Said as it stands, so that every reading can be judged. */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { emptyLists, readSaved, problemWith, type List } from '../src/data/format'
import type { World } from '../src/anything/world'
import { seed } from './seed'

const caught = vi.hoisted(() => {
  Object.assign(globalThis, { window: { location: { hash: '' }, addEventListener() {}, matchMedia: () => ({ matches: true }) }, document: { querySelector: () => null } })
  return { store: null as never, saved: [] as [string, unknown][] }
})
vi.mock('../src/data/store', () => ({
  useStore: () => caught.store,
  save: (list: string, x: unknown) => caught.saved.push([list, x]),
  remove: (list: string, id: string) => caught.saved.push([list, id]),
  setChoice: () => undefined, backUp: async () => null, keepPicture: async () => '', pictureUrl: (n: string) => n,
  saveWorkout: () => undefined, removeWorkout: () => undefined, saveMeal: () => undefined, removeMeal: () => undefined, saveUsual: () => undefined, removeUsual: () => undefined,
}))

import { askedIn, elsewhere, whereOf } from '../src/anything/belongs'
import { dayAside } from '../src/words/when'
import { draftWhen, readAll, waysOf } from '../src/anything/readers'
import { readLine as readDay } from '../src/daily/line'
import { layLine } from '../src/calendar/line'
import { examWhen } from '../src/calendar/say'
import { NONE, nonesOn, withNone } from '../src/front/evening'
import { under, type Thing } from '../src/front/things'
import { draftOf } from '../src/todos/when'
import { atNight, readTodo } from '../src/todos/words'
import { minutesNow } from '../src/data/dates'
import { nameFor } from '../src/health/workouts'
import { readLine as readCollege } from '../src/college/read'
import { isRead, read as readLead } from '../src/outreach/read'
import { useCalendar } from '../src/calendar/useCalendar'
import { useCollege } from '../src/college/useCollege'
import { useHabits } from '../src/daily/useHabits'
import { useFood } from '../src/food/useFood'
import { isGyms, readTyped, useGym } from '../src/health/useGym'
import { useMoney } from '../src/money/useMoney'
import { useOutreach } from '../src/outreach/useOutreach'
import { useLater } from '../src/later/useLater'
import { usePatterns } from '../src/patterns/usePatterns'
import { useTodos } from '../src/todos/useTodos'
import { fold } from '../src/money/sums'
import { useWall } from '../src/wall/useWall'

const today = '2026-12-17'
const saved = readSaved(JSON.parse(JSON.stringify(seed(today)))).health

/** All hooks of the app, drawn once at an hour of the day. */
function worldAt(time: string, health: typeof saved = saved): World {
  // "25:30" is half past one of that night.
  const late = Number(time.slice(0, 2)) >= 24
  vi.setSystemTime(new Date(late ? `2026-12-18T0${Number(time.slice(0, 2)) - 24}${time.slice(2)}:00` : `${today}T${time}:00`))
  caught.store = { ...emptyLists(), ...health, ready: true, backups: [], file: 'data.json', problem: null, waiting: 0, refused: null } as never
  const hour = Number(time.slice(0, 2)) + Number(time.slice(3)) / 60
  let world: World | null = null
  const All = () => {
    const todos = useTodos()
    world = {
      today, hour, gym: useGym(), food: useFood(), daily: useHabits(), wall: useWall(), todos, calendar: useCalendar(todos, hour, false), college: useCollege(), money: useMoney(), outreach: useOutreach(), patterns: usePatterns(), later: useLater(),
      links: { go: vi.fn(), day: vi.fn(), health: vi.fn(), money: vi.fn(), subject: vi.fn() }, openBackups: vi.fn(),
      history: { undo: () => 'Taken back in Money: Chai, ₹20.', redo: () => 'There is nothing to do again.', next: () => ({ by: ['money'], what: 'Chai, ₹20', where: 'Money' }), again: () => null },
    }
    return null
  }
  renderToString(createElement(All))
  return world!
}
type Page = 'ask' | 'gym' | 'daily' | 'money' | 'college' | 'outreach' | 'patterns' | 'todos' | 'wall'
const bits = (all: (string | number | false | null | undefined)[]) => all.filter(Boolean).join(', ')
/** What the page itself makes of it. */
function own(page: Page, text: string, w: World): string {
  if (page === 'gym') {
    const t = readTyped(text, { workouts: w.gym.workouts, unit: 'kg', today, pinned: null })
    if (!t?.part || t.why) return `? ${t?.why}`
    const { muscles, minutes, time, part, lifts } = t.part
    return bits([t.to ? `to ${nameFor(t.to.muscles as never)}` : nameFor(muscles), t.date, time ?? part, minutes && `${minutes} min`, ...lifts.map((l) => `${l.name} ${l.weight ?? ''}x${l.reps ?? ''}`), ...t.bits.map((b) => `? ${b.words}${b.offer ? `: ${b.offer.name}` : ''}`)])
  }
  if (page === 'daily') {
    const aside = dayAside(text, today)
    return bits([aside?.date, ...readDay(aside?.rest ?? text, w.daily.knownOn(aside?.date ?? today)).map((p) => (p.is === 'puzzle' ? `? ${p.why}` : p.is === 'steps' ? `${p.count} steps` : p.is === 'water' ? `${p.ml} ml` : p.is === 'weight' ? `${p.value} kg` : p.is === 'sleep' ? `slept ${p.night.from} to ${p.night.to}` : p.is === 'dose' ? p.of.name : p.is === 'meal' ? `meal ${p.name}` : bits([nameFor(p.muscles), p.time ?? p.part, p.minutes && `${p.minutes} min`])))])
  }
  if (page === 'money') return w.money.readFor(text).parts.map((p) => (p.is === 'puzzle' ? `? ${p.why}` : bits([p.is === 'settle' ? `${p.who} ${p.way}` : p.is === 'spend' ? p.what : `${p.is} ${p.what}`, p.amount / 100, p.is === 'spend' && p.split.map((s) => `${s.who} ${s.part / 100}`).join(' '), p.is === 'bill' ? p.every : p.date !== today && p.date]))).join(' + ')
  if (page === 'college') {
    const r = readCollege(text, { courses: w.college.courses, open: null, scale: w.college.scale, terms: w.gym.store.terms, ifs: {}, today })!
    return r.read.is === 'puzzle' ? `? ${r.read.why}${r.read.offer ? ` [${r.read.offer.map((o) => o.line).join(' | ')}]` : ''}` : r.lines.join(' ')
  }
  if (page === 'outreach') { const r = readLead(text, w.outreach.leads, today, minutesNow()); return isRead(r) ? `${r.who}: ${r.says}` : `? ${r?.why}` }
  if (page === 'patterns') { const r = w.patterns.reads(text); return bits([...r.rules.map((x) => `${x.row} ${'from' in x ? x.from ?? '' : ''}..${'to' in x ? x.to ?? '' : ''}`), r.look && `look ${r.look}`, ...r.puzzles.map((p) => `? ${p.why}`)]) }
  if (page === 'todos') { const r = atNight(readTodo(text, today, minutesNow(), { date: today }), text); return r ? `${r.text}, ${draftWhen(draftOf(r, today, minutesNow()), today)}` : '?' }
  return 'a line'
}
function first(page: Page, text: string, w: World): string {
  const plain = (t: string) => t.replace(/[\u202f\u00a0]/g, ' ')
  if (page === 'ask') { const [r] = readAll(text, w); return plain(r ? `${whereOf(r)}: ${r.title} | ${r.detail}` : 'nothing') }
  const is = { ...w, money: { ...w.money, parts: w.money.readFor(text).parts }, daily: { ...w.daily, parts: readDay(dayAside(text, today)?.rest ?? text, w.daily.knownOn(today)) } } as World
  const line = { by: page, text, day: null, clear: () => {} }
  if (page === 'gym' && isGyms(readTyped(text, { workouts: w.gym.workouts, unit: 'kg', today, pinned: null }))) return own(page, text, w)
  const there = elsewhere(line, is)
  if (there) return plain(`→ ${whereOf(there)}: ${there.title} | ${there.detail}`)
  const asked = askedIn(line, is)
  return plain(asked ? (typeof asked === 'string' ? `! ${asked}` : `= ${asked.title}`) : own(page, text, w))
}
/* It is a Thursday, half past nine at night. "→" is the page Enter puts it on, "=" the answer to a question, "?" what is asked back or can't be read, and everything else is read by the page itself. */
const TABLE: Record<Page, [typed: string, first: string][]> = {
  gym: [
    ['leg day yesterday 45 min', 'Leg day, 2026-12-16, 45 min'],
    ['legs yesterday 45 min', 'Leg day, 2026-12-16, 45 min'],
    ['push day yesterday 6-7pm', 'Push day, 2026-12-16, 18:00, 60 min'],
    ['chest triceps 6 to 7:30', 'Chest and triceps, 18:00, 90 min'],
    ['gym 6 to 7:30, chest and triceps', 'Chest and triceps, 18:00, 90 min'],
    ['trained back and biceps this evening', 'Biceps, upper back and lower back, evening'],
    ['push day, bench 80x5, ohp 45x6', 'Push day, Bench 80x5, Ohp 45x6'],
    ['legs 45 min', 'Leg day, 45 min'],
    ['pull day 1h 10 min', 'Pull day, 70 min'],
    ['back bicep 1.5 hrs morning', 'Biceps, upper back and lower back, morning, 90 min'],
    ['chest and shoudlers 50 mins', 'Shoulders and chest, 50 min'],
    ['kal legs kiya 1h', 'Leg day, 2026-12-16, 60 min'],
    ['gym gaya, chest kiya 1h', 'Chest, 60 min'],
    ['leg day on monday 1h', 'Leg day, 2026-12-14, 60 min'],
    ['last night push day 1h', 'Push day, 2026-12-16, 60 min'],
    ['chest day at 6, 1 hr', 'Chest, 18:00, 60 min'],
    ['squat 100x5', '? “squat 100x5”: Say which day it was too, like push day.'],
    ['bench 80x5, incline press 30x10', '? “bench 80x5”: Say which day it was too, like push day.'],
    ['upper body 7pm for 1h', 'Shoulders, chest and 3 more, 19:00, 60 min'],
    ['leg day tomorrow 6pm', '→ the Calendar: To-do: Leg day | tomorrow at 6:00 PM'],
    ['chai 20', '→ Money: Chai, ₹20 | food, today'],
    ['8200 steps', '→ Daily: 8,200 steps | today'],
    ['push day 1h, 8200 steps', '→ Daily: 2 things for today | Push day, 8,200 steps'],
    ['when did i last train legs', '= Leg day: 5 days ago'],
    ['shoulders 6:30 to 7:15', 'Shoulders, 18:30, 45 min'],
    ['abs 15 min', 'Abs, 15 min'],
    ['did chest and back today for 1 hour', 'Chest, upper back and lower back, 60 min'],
    ['legs 45', 'Leg day, ? 45: 45 min?'],
    ['bench 700x8 push day', 'Push day, ? bench 700x8: 70 × 8?'],
    ['push day bench 80x5', 'Push day, Bench 80x5'],
    ['psh day 1h', '? “psh”: This can’t be read.'],
    ['cardio 30 min', '→ the Calendar: Done: Cardio | today around 6:00 PM, 30 min'],
    ['arms at 7 in the evening 40 min', 'Biceps, forearms and triceps, 19:00, 40 min'],
    ['yesterday evening chest 1h', 'Chest, 2026-12-16, evening, 60 min'],
    ['gym 1h', '? “gym 1h”: What did you train? Like push day, legs, or chest and abs.'],
    ['pull 1.5h, deadlift 120x5, row 60x8', 'Pull day, 90 min, Deadlift 120x5, Row 60x8'],
    ['ran 5 km', '→ the Calendar: Done: Ran 5 km | today around 6:00 PM, 1 h'],
    ['legs 100x5', '? “legs 100x5”: Say which day it was too, like push day.'],
    ['upper 1 hr 7am', 'Shoulders, chest and 3 more, 07:00, 60 min'],
    ['day before yesterday leg day 1h', 'Leg day, 2026-12-15, 60 min'],
    ['biceps & triceps 40min 8pm', 'Biceps and triceps, 20:00, 40 min'],
  ],
  daily: [
    ['slept 1 to 9', 'slept 60 to 540'],
    ['slept 1:30-8:45, 8200 steps', 'slept 90 to 525, 8200 steps'],
    ['yesterday 8200 steps', '2026-12-16, 8200 steps'],
    ['2.5 l water, creatine', '2500 ml, Creatine'],
    ['leg day yesterday 45 min', '2026-12-16, Leg day, 45 min'],
    ['72.4 kg', '72.4 kg'],
    ['water 3 glasses', '750 ml'],
    ['push day 6 to 7:30, 9k steps', 'Push day, 18:00, 90 min, 9000 steps'],
    ['bed 1:30, up 9:15', 'slept 90 to 555'],
    ['dal rice, 8200 steps', 'meal Dal rice, 8200 steps'],
    ['auto 80', '→ Money: Auto, ₹80 | travel, today'],
    ['how did i sleep this week', '= Usually 7 h 19 a night in the last 7 days'],
    ['sleep 7h', 'slept 130 to 550'],
    ['walked 6500 steps kal', '2026-12-16, 6500 steps'],
    ['bench 80x5', '→ Gym: Go on in Gym: Bench 80 kg × 5 | which workout was it? Like push day'],
    ['2 roti sabzi, 7500 steps, slept 2 to 9', 'meal 2 roti sabzi, 7500 steps, slept 120 to 540'],
    ['took creatine', 'Creatine'],
    ['kal 9000 steps, slept 1 to 8', '2026-12-16, 9000 steps, slept 60 to 480'],
    ['did i take creatine today', '! That question isn’t known here. Try “what do I need in Data Structures”, “how much did I spend on food this month” or “when did I last train legs”.'],
    ['10k steps', '10000 steps'],
    ['paani 2l', '2000 ml'],
    ['studied maths 2h', '→ the Calendar: Done: Studied maths | today around 6:00 PM, 2 h'],
  ],
  money: [
    ['https://www.amazon.in/Little-Lamp/dp/B0', '→ Later: Little Lamp | for later, Amazon'],
    ['chai 20', 'Chai, 20'],
    ['auto 80, lunch 120', 'Auto, 80 + Lunch, 120'],
    ['swiggy 340 with raj', 'Swiggy, 340, Raj 170'],
    ['chai 2x20', 'Chai, 40'],
    ['wi-fi 450', 'Wi-Fi, 450'],
    ['bench 80x5', '→ Gym: Go on in Gym: Bench 80 kg × 5 | which workout was it? Like push day'],
    ['squats 100x5', '→ Gym: Go on in Gym: Squats 100 kg × 5 | which workout was it? Like push day'],
    ['8200 steps', '→ Daily: 8,200 steps | today'],
    ['raj gave back 170', 'Raj got, 170'],
    ['200 petrol yesterday', 'Petrol, 200, 2026-12-16'],
    ['maggi 40 kal', 'Maggi, 40, 2026-12-16'],
    ['zomato 260 split with karan and neha', 'Zomato, 260, karan 86.66 neha 86.66'],
    ['recharge 299', 'Recharge, 299'],
    ['2 samosa 30', '2 samosa, 30'],
    ['1 kg chicken 240', '1 kg chicken, 240'],
    ['got 5000 from papa', 'income From papa, 5000'],
    ['how much did i spend on food', '= ₹3,035 on food this month'],
    ['how much does raj owe me', '= Raj owes you ₹535'],
    ['pay rent tomorrow', '→ the Calendar: To-do: Pay rent | tomorrow'],
    ['rent 6000 every month on the 5th', 'bill Rent, 6000, month'],
    ['protein 2400', 'Protein, 2400'],
    ['paid 150 for printouts', 'Printouts, 150'],
    ['haircut 120 on tuesday', 'Haircut, 120, 2026-12-15'],
    ['chai 10 rs, vada pav 25', 'Chai, 10 + Vada pav, 25'],
    ['lent raj 200', 'Raj gave, 200'],
    ['split dinner 900 with raj and karan', 'Dinner, 900, Raj 300 karan 300'],
    ['Wi-Fi 450', 'Wi-Fi, 450'],
    ['netflix 199 every month', 'bill Netflix, 199, month'],
    ['when did i last pay rent', '= Hostel rent: 12 days ago'],
    ['2.5 l water', '→ Daily: 2.5 l of water | today, 750 ml so far'],
    ['slept 1 to 9', '→ Daily: 8 h of sleep | 1:00 AM to 9:00 AM, up today, instead of 7 h 01'],
    ['physics quiz 2 8/10 5%', '→ College: Physics, Quiz 2: 8 of 10 | counts 5 of 100'],
    ['chicken 200g 180', 'Chicken 200g, 180'],
  ],
  college: [
    ['physics quiz 2 8/10 5%', 'Physics, Quiz 2, 8 of 10, counts 5 of 100'],
    ['lab record due friday', '→ the Calendar: Deadline: Lab record | tomorrow'],
    ['physics endsem is 40%', 'Physics, Endsem, not known yet, out of 40, counts 40 of 100'],
    ['maths endsem got 62 out of 80', 'Maths III, Endsem, 62 of 80, counts 40 of 100 Instead of 58 of 80.'],
    ['physics quiz 2 absent', 'Physics, Quiz 2, absent, so nothing for it.'],
    ['phy endsem 31/40', 'Physics, Endsem, 31 of 40, counts 40 of 100'],
    ['dbms quiz 1 9/10 5%', '? Is that Databases? [Databases quiz 1 9/10 5%]'],
    ['ds midsem 45/60', 'Data Structures, Midsem, 45 of 60, counts 30 of 100 Instead of 41 of 60.'],
    ['os midsem 20/30', '? Which subject? Yours are Data Structures, Maths III, Physics, Databases and Economics. A new one begins with “add”.'],
    ['m3 endsem 60/75', '? Is that Maths III? [Maths III endsem 60/75]'],
    ['what do i need in physics for an A', '= Physics: A takes 88 % of what is left'],
    ['physics endsem absent', 'Physics, Endsem, absent, so 0 of 40, counts 40 of 100'],
    ['got 31 out of 40 in physics endsem', 'Physics, Endsem, 31 of 40, counts 40 of 100'],
    ['maths compre 62/80', 'Maths III, Endsem, 62 of 80, counts 40 of 100 Instead of 58 of 80.'],
    ['submit dbms project monday', '→ the Calendar: Deadline: Submit dbms project | Mon, Dec 21'],
    ['thermodynamics', 'New subject: Thermodynamics'],
    ['Machine Learning 3 credits', 'New subject: Machine Learning, 3 credits'],
    ['add optics 2 credits', 'New subject: Optics, 2 credits'],
    ['eco assignment 8/10 10%', 'Economics, Assignment, 8 of 10, counts 10 of 100'],
    ['phsyics lab 19/20', '? Is that Physics? [Physics lab 19/20]'],
    ['physics quiz 1 8 on 10 5%', 'Physics, Quiz 1, 8 of 10, counts 5 of 100'],
    ['attended physics class', '→ the Calendar: Done: Attended physics class | today around 6:00 PM, 1 h 30 min'],
    ['maths assignment 2 tomorrow', '→ the Calendar: To-do: Maths assignment 2 | tomorrow'],
    ['physics a-', 'Physics: A- takes 69 % of what is left'],
    ['dsa quiz 1 was 9/10', '? Is that Data Structures? [Data Structures quiz 1 was 9/10]'],
    ['what if physics endsem 30', 'If Physics, Endsem gives 30 of 40. Only supposed, not saved'],
    ['chai 20', '→ Money: Chai, ₹20 | food, today'],
    ['sem 3 8.1 20 credits', 'Sem 3, average 8.1, 20 credits'],
    ['physics quiz 9 is 40%', 'Physics, Quiz 9, not known yet, taken as out of 40, counts 40 of 100 All its marks would then count 125 of 100.'],
    ['physics end sem 35/40', 'Physics, Endsem, 35 of 40, counts 40 of 100'],
    ['physics quiz 2 on friday', '→ the Calendar: Exam: Physics quiz 2 | tomorrow'],
    ['databases quiz 2 7/10 counts 5', 'Databases, Quiz 2, 7 of 10, counts 5 of 100'],
    ['study physics 2h', '→ the Calendar: Done: Study physics | today around 6:00 PM, 2 h'],
    ['physics topics optics, waves', 'Physics, 2 topics: Optics and Waves'],
    ['economics midsem 40/60 30%', 'Economics, Midsem, 40 of 60, counts 30 of 100'],
    ['physics assignment 1 due monday', '→ the Calendar: Deadline: Physics assignment 1 | Mon, Dec 21'],
    ['chemistry lab', 'New subject: Chemistry lab'],
    ['need to revise maths', '→ the Calendar: To-do: Need to revise maths | any time today'],
    ['operating systems', 'New subject: Operating systems'],
    ['when is my physics exam', '= Physics exam: Sat, Dec 26, 9:30 AM to 12:30 PM'],
    ['physics quiz 2 5/10 worth 5', 'Physics, Quiz 2, 5 of 10, counts 5 of 100'],
    ['got 8/10 in dbms quiz', '? Is that Databases? [got 8/10 in Databases quiz]'],
    ['maths quiz 2 17/20 10% yesterday', 'Maths III, Quiz 2, 17 of 20, counts 10 of 100, Wed, Dec 16 All its marks would then count 110 of 100.'],
  ],
  outreach: [
    ['https://orbit.example/notes', '→ Later: A page on orbit.example | for later, orbit.example'],
    ['nova labs intern https://nova.example/jobs', 'Nova Labs: New, to write to. Intern, at nova.example.'],
    ['moss and tide: no reply, try again monday', 'Moss & Tide: A note: “No answer yet”. To put it away, write “went quiet”. Next: Follow up, Mon, Dec 21.'],
    ['got offer from humble robots 15k', 'Humble Robots: An offer, 15k.'],
    ['call lantern friday', 'The Extraordinarily Long Named Lantern & Paper Company: Call, tomorrow. Instead of the follow-up today. For someone new, begin with “new”.'],
    ['wrote to kite labs, ping again next week', 'Kite Labs: You wrote today. Next: Follow up, Mon, Dec 21. Instead of “Call at 4 PM” tomorrow.'],
    ['kite labs remind me friday', 'Kite Labs: Follow up, tomorrow. Instead of “Call at 4 PM” tomorrow.'],
    ['kite labs ko mail kiya', 'Kite Labs: You wrote today.'],
    ['got a reply from fernway', 'Fernway: Answered today. Follow up for Mon, Dec 21 goes.'],
    ['kite labs replied, wants a call friday 4pm', 'Kite Labs: Answered today: “Wants a call friday 4pm”. Next: Call at 4 PM, tomorrow. Instead of “Call at 4 PM” tomorrow.'],
    ['follow up with moss next week', 'Moss & Tide: Follow up, Mon, Dec 21.'],
    ['rejected by paper boat', 'Paper Boat: A no. It is put away with the closed ones. Hand in the task goes.'],
    ['applied to zepto growth intern', 'Zepto: New: Growth intern. You wrote today. Next: Follow up, Mon, Dec 21.'],
    ['fernway no', 'Fernway: A no. It is put away with the closed ones. Follow up goes.'],
    ['heard back from fernway yesterday', 'Fernway: Answered yesterday. Follow up for Mon, Dec 21 goes.'],
    ['mailed orbit tea', 'Orbit Tea: You wrote today. Next: Follow up, Mon, Dec 21.'],
    ['pay rent tomorrow', '→ the Calendar: To-do: Pay rent | tomorrow'],
    ['when did i last write to kite', '= Kite Labs: Thu, Dec 3'],
    ['nova offered 12k', 'Nova Studio: An offer, 12k.'],
    ['sent portfolio to humble robots', 'Humble Robots: You wrote today: “Portfolio”. Next: Follow up, Mon, Dec 21.'],
    ['humble robots call monday 5pm', 'Humble Robots: Call at 5 PM, Mon, Dec 21.'],
    ['fernway ne reply kiya', 'Fernway: Answered today. Follow up for Mon, Dec 21 goes.'],
    ['lantern said no', 'The Extraordinarily Long Named Lantern & Paper Company: A no. It is put away with the closed ones. Follow up goes.'],
    ['no reply from moss', 'Moss & Tide: A note: “No answer yet”. To put it away, write “went quiet”.'],
    ['wrote to zoho for growth intern, follow up in 5 days', 'Zoho: New: Growth intern. You wrote today. Next: Follow up, Tue, Dec 22.'],
    ['kite labs', 'Kite Labs: Open it, or go on: replied, talked, call friday 4pm.'],
    ['humbel robots replied', 'Humble Robots: Answered today. For someone new, begin with “new”.'],
    ['buy milk', '→ the Calendar: To-do: Buy milk | any time today'],
    ['study dbms 2h', '→ the Calendar: Done: Study dbms | today around 6:00 PM, 2 h'],
    ['orbit tea applied yesterday', 'Orbit Tea: You wrote yesterday. Next: Follow up, Sun, Dec 20.'],
    ['try again with moss next monday', 'Moss & Tide: Try again, Mon, Dec 21.'],
    ['kite: remind me to follow up friday', 'Kite Labs: Follow up, tomorrow. Instead of “Call at 4 PM” tomorrow.'],
  ],
  patterns: [
    ['how much did i spend on food', '= ₹3,035 on food this month'],
    ['do i sleep better when i train', 'gym 1.., look sleep'],
    ['chai 20', '→ Money: Chai, ₹20 | food, today'],
    ['slept over 7 h', 'sleep 420..'],
    ['what do i need in physics', '= Physics: A takes 88 % of what is left'],
    ['8200 steps', 'steps 8200..'],
    ['sleep vs spending', 'sleep 450.., look spent'],
    ['which subject is worst', '! That question isn’t known here. Try “what do I need in Data Structures”, “how much did I spend on food this month” or “when did I last train legs”.'],
  ],
  todos: [
    ['how to become an AI PM https://docs.google.com/document/d/1x', '→ Later: How to become an AI PM | for later, Google Docs'],
    ['later: that ramen place', '→ Later: That ramen place | for later'],
    ['apply at https://orbit.example/jobs friday', 'Apply at https://orbit.example/jobs, tomorrow'],
    ['learn docker', 'Learn docker, any time today'],
    ['maths assignment due friday', 'Maths assignment, tomorrow'],
    ['study physics 2h', 'Study physics, any time today, 2 h'],
    ['8200 steps', '→ Daily: 8,200 steps | today'],
    ['bench 80x5', '→ Gym: Go on in Gym: Bench 80 kg × 5 | which workout was it? Like push day'],
    ['call lantern friday', 'Call lantern, tomorrow'],
    ['kal physics lab record submit karna', 'Physics lab record submit, tomorrow'],
    ['dentist tomorrow at 10', 'Dentist, tomorrow at 10:00 AM'],
    ['physics endsem 14 jan 9am', 'Physics endsem, Thu, Jan 14, 2027 at 9:00 AM'],
    ['what do i have tomorrow', '= Starts with Data Structures at 10:00 AM'],
    ['lent raj 200', '→ Money: To Raj, ₹200 | today. Neither spent nor earned. Then Raj owes you ₹735'],
    ['creatine', 'Creatine, any time today'],
    ['meeting with mira friday 4pm', 'Meeting with mira, tomorrow at 4:00 PM'],
    ['aaj raat ko movie 9pm', 'Movie, today at 9:00 PM'],
  ],
  wall: [
    ['https://youtu.be/abc123', '→ Later: A video on YouTube | for later, YouTube'],
    ['chai 20', '→ Money: Chai, ₹20 | food, today'],
    ['do it tired, do it badly', 'a line'],
  ],
  ask: [
    ['https://youtu.be/abc123', 'Later: A video on YouTube | for later, YouTube'],
    ['how to become an AI PM https://docs.google.com/document/d/1x 1. Evals https://youtu.be/a 2. Prompts https://youtu.be/b', 'Later: How to become an AI PM | for later, 2 parts, Google Docs'],
    ['later: that ramen place', 'Later: That ramen place | for later'],
    ['learn docker', 'Later: Learn docker | for later'],
    ['must learn git rebase', 'Later: Learn git rebase | on the side of must learn'],
    ['watch dune', 'Later: Watch dune | for later'],
    ['watch dune friday 9pm', 'the Calendar: To-do: Watch dune | tomorrow at 9:00 PM'],
    ['read chapter 4', 'the Calendar: To-do: Read chapter 4 | any time today'],
    ['gym 45 min, read 30 min', 'the Calendar: Done: Gym and Read | Gym, today around 6:00 PM, 45 min. Read, today around 6:45 PM, 30 min'],
    ['leg day yesterday 45 min', 'Daily: Leg day | 45 min, yesterday around 5:51 PM'],
    ['push day yesterday 6-7pm', 'Daily: Push day | 1 h, yesterday at 6:00 PM'],
    ['chest triceps 6 to 7:30', 'Daily: Chest and triceps | 1 h 30 min, today at 6:00 PM'],
    ['bench 80x5', 'Gym: Go on in Gym: Bench 80 kg × 5 | which workout was it? Like push day'],
    ['chai 20, slept 1 to 9', 'Money and Daily: 2 things at once | Chai, ₹20 (food, today), 8 h of sleep (1:00 AM to 9:00 AM, up today, instead of 7 h 01)'],
    ['8200 steps, study physics 2h, auto 80', 'Daily, the Calendar and Money: 3 things at once | 8,200 steps (today), Done: Study physics (today around 6:00 PM, 2 h), Auto, ₹80 (travel, today)'],
    ['physics endsem got 31 out of 40', 'College: Physics, Endsem: 31 of 40 | counts 40 of 100'],
    ['moss and tide no reply', 'Outreach: Moss & Tide | A note: “No answer yet”. To put it away, write “went quiet”'],
    ['lab record due friday', 'the Calendar: Deadline: Lab record | tomorrow'],
    ['got offer from humble robots 15k', 'Outreach: Humble Robots | An offer, 15k'],
    ['dbms quiz 1 9/10 5%', 'College: Databases, Quiz 1: 9 of 10 | if you mean Databases. counts 5 of 100'],
    ['wifi 450', 'Money: Wi-Fi, ₹450 | phone and net, today. Pays the bill that is due Tue, Dec 22'],
    ['studied maths 2 hrs in the evening', 'the Calendar: Done: Studied maths | today around 6:00 PM, 2 h'],
    ['slept at 2 woke up at 10', 'Daily: 8 h of sleep | 2:00 AM to 10:00 AM, up today, instead of 7 h 01'],
    ['chai 20 aur samosa 15', 'Money: 2 things for Money | Chai ₹20, Samosa ₹15, today'],
    ['physics quiz 2 absent 5%', 'College: Physics, Quiz 2: absent | so 0 of 5, counts 5 of 100'],
    ['kal legs 1h', 'Daily: Leg day | 1 h, yesterday around 5:51 PM'],
    ['bunked maths class', 'the Calendar: Done: Bunked maths class | today around 6:00 PM, 1 h 30 min'],
    ['call mom 9pm', 'the Calendar: Done: Call mom | today at 9:00 PM'],
    ['wrote to kite labs, ping again next week', 'Outreach: Kite Labs | You wrote today. Next: Follow up, Mon, Dec 21. Instead of “Call at 4 PM” tomorrow'],
    ['push day 6 to 7:30, chai 20, 9k steps', 'Daily and Money: 3 things at once | Push day, 9,000 steps, Chai, ₹20 (food, today)'],
    ['gym 1h, chai 20', 'the Calendar and Money: 2 things at once | Done: Gym (today around 6:00 PM, 1 h), Chai, ₹20 (food, today)'],
    ['cardio 30 min', 'the Calendar: Done: Cardio | today around 6:00 PM, 30 min'],
  ],
}
for (const [page, lines] of Object.entries(TABLE) as [Page, [string, string][]][])
  it.each(lines)(`${page}: %s`, (typed, is) => expect(first(page, typed, worldAt('21:30'))).toBe(is))

it('a question is never saved, and what is put elsewhere is what the file takes', () => {
  const w = worldAt('21:30')
  for (const page of ['money', 'daily', 'college', 'outreach', 'gym'] as const) expect(first(page, 'how much did i spend on food', w)).toMatch(/^=/)
  for (const line of ['gym 45 min, read 30 min', 'leg day yesterday 45 min', 'dbms quiz 1 9/10 5%', 'wrote to kite labs, ping again next week', 'got offer from humble robots 15k']) {
    caught.saved.length = 0
    readAll(line, w)[0].does()
    expect(caught.saved.length).toBeGreaterThan(0)
    for (const [list, x] of caught.saved) expect(problemWith[list as List](x)).toBeNull()
  }
})

it('a lift goes to the workout of its day', () => {
  const w = worldAt('21:30')
  expect(first('ask', 'bench 82x5 on tuesday', w)).toMatch(/^Gym: Bench 82 kg × 5 \| added to .*Dec 15/)
  expect(first('gym', 'bench 82x5 on tuesday', w)).toMatch(/^to .*2026-12-15, Bench 82x5$/)
})
it('“Wi-Fi”, “wi-fi” and “wifi” are one thing', () => expect(new Set(['Wi-Fi', 'wi-fi', 'wifi', 'wi fi'].map(fold)).size).toBe(1))

/** What the line of Home saves, as it is said before Enter: another page, an answer, several things, or one with the other way it can be meant. */
function home(text: string, w: World): string {
  const plain = (t: string) => t.replace(/[\u202f\u00a0]/g, ' ')
  const line = { by: 'todos' as const, text, day: null, clear: () => {}, home: true }
  const there = elsewhere(line, w)
  if (there) return plain(`→ ${whereOf(there)}: ${there.title}`)
  const asked = askedIn(line, w)
  if (asked) return plain(typeof asked === 'string' ? '! not known' : `= ${asked.title}`)
  const laid = layLine(text, { today, now: minutesNow(), evening: w.hour >= 20 }, w.gym.store, w.calendar.days)
  if (laid) return plain([...laid.strokes, ...laid.loose.map((s) => ({ ...s, time: null }))].map((s) => `${s.past ? 'Done' : 'To do'}: ${s.text}, ${draftWhen({ ...s, said: { day: true, time: true } } as never, today)}`).join(' + '))
  const [d, other] = waysOf(text, w)
  return d ? plain(`${d.past ? 'Done' : d.role === 'due' ? 'Due' : d.role === 'exam' ? 'Exam' : 'To do'}: ${d.text}, ${draftWhen(d, today)}${other ? ' (or the other)' : ''}`) : '?'
}
/* What the line of Home saves, at half past ten, at half past one that night, the morning after at half past eight, and at five past two. “(or the other)”: one press makes it done, or still to do. */
const HOME: Record<string, [typed: string, is: string][]> = {
  '22:30': [
    ['played cricket 5 to 7', 'Done: Played cricket, today, 5:00 PM to 7:00 PM (or the other)'],
    ['met rahul at 4pm', 'Done: Met rahul, today at 4:00 PM (or the other)'],
    ['gym 6pm tomorrow, call mom 8pm', 'To do: Gym, tomorrow, 6:00 PM to 7:00 PM + To do: Call mom, tomorrow, 8:00 PM to 8:30 PM'],
    ['study physics 2h evening, gaming 1h, gym 45 min', 'Done: Study physics, today around 6:00 PM, 2 h + Done: Gaming, today around 8:00 PM, 1 h + Done: Gym, today around 9:00 PM, 45 min'],
    ['studied dbms 1h, scrolled 40 min', 'Done: Studied dbms, today around 6:00 PM, 1 h + Done: Scrolled, today around 7:00 PM, 40 min'],
    ['call mom 8pm', 'Done: Call mom, today at 8:00 PM (or the other)'],
    ['pay rent 8pm', 'Done: Pay rent, today at 8:00 PM (or the other)'],
    ['pay rent tomorrow', 'To do: Pay rent, tomorrow'],
    ['buy milk', 'To do: Buy milk, any time today'],
    ['gym 45 min', 'Done: Gym, today around 6:00 PM, 45 min (or the other)'],
    ['gym 7am tomorrow', 'To do: Gym, tomorrow at 7:00 AM'],
    ['study maths 2h', 'Done: Study maths, today around 6:00 PM, 2 h (or the other)'],
    ['study 6 to 8', 'Done: Study, today, 6:00 PM to 8:00 PM (or the other)'],
    ['went to mess with rahul', 'Done: Went to mess with rahul, today around 6:00 PM, 1 h (or the other)'],
    ['had poha for breakfast', '→ Daily: Open in Food: Poha'],
    ['good day', '→ the Calendar: A good day'],
    ['rough day: the lab broke', '→ the Calendar: A rough day'],
    ['how much did i study this week', '= 5 h of study this week'],
    ['what is due', '= 7 things due in the next 30 days. First: Databases report due'],
    ['when did i last play', '! not known'],
    ['8200 steps, studied dbms 1h', '→ Daily and the Calendar: 2 things at once'],
    ['studied dbms 1h, chai 20', '→ the Calendar and Money: 2 things at once'],
    ['studied dbms 1h, gym tomorrow 6pm', 'Done: Studied dbms, today around 6:00 PM, 1 h + To do: Gym, tomorrow, 6:00 PM to 7:00 PM'],
    ['finished dbms assignment', 'Done: Finished dbms assignment, today around 6:00 PM, 1 h 30 min (or the other)'],
    ['dbms assignment due friday', 'Due: Dbms assignment, tomorrow'],
    ['submit lab record friday', 'Due: Submit lab record, tomorrow'],
    ['dinner with rahul 8pm , mess', 'Done: Dinner with rahul, mess, today at 8:00 PM (or the other)'],
    ['watched dune 9pm', 'Done: Watched dune, today at 9:00 PM (or the other)'],
    ['chai 20', '→ Money: Chai, ₹20'],
    ['slept 1 to 9', '→ Daily: 8 h of sleep'],
    ['trained chest 45 min', '→ Daily: Chest'],
    ['leg day 45 min', '→ Daily: Leg day'],
    ['cricket khela 5 to 7', 'Done: Cricket khela, today, 5:00 PM to 7:00 PM (or the other)'],
    ['fifa 11pm', 'To do: Fifa, today at 11:00 PM'],
    ['call mom', 'To do: Call mom, any time today'],
    ['backchodi 2h', 'Done: Backchodi, today around 9:00 PM, 2 h (or the other)'],
    ['backchodi 2h, study 1h', 'Done: Backchodi, today around 7:30 PM, 2 h + Done: Study, today around 9:30 PM, 1 h'],
    ['read 30 min', 'Done: Read, today around 6:00 PM, 30 min (or the other)'],
    ['study physics tomorrow 10 to 12', 'To do: Study physics, tomorrow, 10:00 AM to 12:00 PM'],
    ['slept 1 to 9, study 2h', '→ Daily and the Calendar: 2 things at once'],
    ['met rahul at 4pm, buy milk', 'Done: Met rahul, today, 4:00 PM to 4:30 PM + To do: Buy milk, any time today'],
  ],
  '25:30': [
    ['played fifa 2h', 'Done: Played fifa, today around 6:00 PM, 2 h (or the other)'],
    ['studied dbms 1h, scrolled 40 min', 'Done: Studied dbms, today around 6:00 PM, 1 h + Done: Scrolled, today around 7:00 PM, 40 min'],
    ['call mom tomorrow 6pm', 'To do: Call mom, tomorrow at 6:00 PM'],
    ['gaming 11 to 1', 'Done: Gaming, today, 11:00 PM to 1:00 AM (or the other)'],
    ['wake up 9am', 'To do: Wake up, tomorrow at 9:00 AM'],
    ['laundry tomorrow', 'To do: Laundry, tomorrow'],
  ],
  '08:30': [
    ['played cricket 5 to 7', 'Done: Played cricket, yesterday, 5:00 PM to 7:00 PM (or the other)'],
    ['gym 6pm, call mom 8pm', 'To do: Gym, today, 6:00 PM to 7:00 PM + To do: Call mom, today, 8:00 PM to 8:30 PM'],
    ['met rahul yesterday 4pm', 'Done: Met rahul, yesterday at 4:00 PM'],
    ['dentist 10am', 'To do: Dentist, today at 10:00 AM'],
    ['studied dbms 2h', 'Done: Studied dbms, today around 6:30 AM, 2 h (or the other)'],
    ['yesterday played fifa 2h', 'Done: Played fifa, yesterday, 2 h'],
    ['ran 5 km', 'Done: Ran 5 km, today around 7:30 AM, 1 h (or the other)'],
  ],
  '14:05': [
    ['gym 6pm, call mom 8pm', 'To do: Gym, today, 6:00 PM to 7:00 PM + To do: Call mom, today, 8:00 PM to 8:30 PM'],
    ['met rahul at 11', 'Done: Met rahul, today at 11:00 AM (or the other)'],
    ['studied dbms 1h, gaming 40 min', 'Done: Studied dbms, today around 12:15 PM, 1 h + Done: Gaming, today around 1:15 PM, 40 min'],
    ['buy milk, eggs', 'To do: Buy milk, eggs, any time today'],
    ['pay rent 8pm', 'To do: Pay rent, today at 8:00 PM'],
    ['leg day', 'To do: Leg day, any time today'],
    ['poha', '→ Daily: Open in Food: Poha'],
    ['call lantern friday', 'To do: Call lantern, tomorrow'],
    ['study physics 2h evening, gaming 1h, gym 45 min', 'To do: Study physics, today around 5:30 PM, 2 h + To do: Gaming, today around 11:00 PM, 1 h + To do: Gym, tonight around 12:00 AM, 45 min'],
  ],
}
for (const [time, lines] of Object.entries(HOME))
  it.each(lines)(`Home at ${time}: %s`, (typed, is) => {
    const w = worldAt(time)
    w.hour = Number(time.slice(0, 2)) + Number(time.slice(3)) / 60
    expect(home(typed, w)).toBe(is)
  })
it('what was said to be none of a day is kept for that day, of the last three', () => {
  const at = (value: string) => [{ id: NONE, value, changed: '' }]
  const one = withNone(at('2026-12-17 gym lunch'), '2026-12-16', 'spent')
  expect(one).toBe('2026-12-17 gym lunch; 2026-12-16 spent')
  expect(nonesOn(at(one), '2026-12-16')).toEqual(['spent'])
  expect(nonesOn(at(one), '2026-12-17')).toEqual(['gym', 'lunch'])
  expect(withNone(at(one), '2026-12-17', 'did')).toBe('2026-12-17 gym lunch did; 2026-12-16 spent')
})
it('in the middle of your sleep the dial knows that you slept', () => {
  const night = { key: 'n', as: 'night', at: 8.6, to: 1.6 } as Thing
  expect(under([night], 4)).toBe(night)
  expect(under([night], 9)).toBeNull()
})
it('a deadline whose day is over is open, and never due today', () => expect(examWhen({ id: 'a', text: 'Databases report due', kind: 'study', date: '2026-12-21', time: null, done: null, created: '', changed: '' }, '2026-12-24')).toBe('Open, Mon, Dec 21'))
