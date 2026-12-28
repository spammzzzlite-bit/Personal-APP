/** Invented college data for tests and screenshots, worked out from the day it is given. `stamp` gives created and changed. */
export function seedCollege(today: string, days: string[], stamp: (day: string) => { created: string; changed: string }) {
  const add = (by: number) => new Date(Date.parse(`${today}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10)
  // `created` keeps them in this order.
  let n = 0
  const at = (day: string) => {
    const { created } = stamp(day)
    const time = created.replace(/\.\d{3}Z$/, `.${String(n++).padStart(3, '0')}Z`)
    return { created: time, changed: time }
  }
  const subject = (id: string, name: string, credits: number | null, more: object = {}) => ({ id, semester: 'sem', name, credits, ...more, ...at(days[0]) })
  const mark = (id: string, of: string, name: string, got: number | null, most: number, weight: number, date?: string) => ({ id, subject: of, name, got, most, weight, ...(date ? { date } : {}), ...at(days[1]) })
  const topic = (id: string, of: string, text: string, done: string | null) => ({ id, subject: of, text, done, ...at(days[2]) })
  return {
    // Economics has none: nothing was written down about it yet.
    subjects: [subject('s-dsa', 'Data Structures', 4), subject('s-math', 'Maths III', 3), subject('s-phy', 'Physics', 4), subject('s-dbms', 'Databases', null, { cuts: [85, 75, 65, 55, 45, 38, 30, 0] })],
    marks: [
      mark('k-dsa1', 's-dsa', 'Quiz 1', 8, 10, 5, add(-70)), mark('k-dsa2', 's-dsa', 'Midsem', 41, 60, 30, add(-48)), mark('k-dsa3', 's-dsa', 'Lab', 17.5, 20, 20, add(-20)), mark('k-dsa4', 's-dsa', 'Quiz 2', null, 10, 5), mark('k-dsa5', 's-dsa', 'Endsem', null, 80, 40),
      mark('k-ma1', 's-math', 'Quiz 1', 14, 20, 10, add(-66)), mark('k-ma2', 's-math', 'Midsem', 52, 70, 35, add(-45)), mark('k-ma3', 's-math', 'Assignments', 13, 15, 15, add(-18)), mark('k-ma4', 's-math', 'Endsem', 58, 80, 40, add(-3)),
      mark('k-ph1', 's-phy', 'Midsem', 31, 50, 30, add(-46)), mark('k-ph2', 's-phy', 'Lab', 18, 20, 15, add(-10)), mark('k-ph3', 's-phy', 'Endsem', null, 40, 40, add(9)),
      mark('k-db1', 's-dbms', 'Midsem', 38, 60, 35, add(-44)), mark('k-db2', 's-dbms', 'Project', 22, 25, 25, add(-12)),
    ],
    topics: [
      topic('tp1', 's-phy', 'Waves and oscillations', days[20]), topic('tp2', 's-phy', 'Interference', days[24]), topic('tp3', 's-phy', 'Diffraction', days[30]), topic('tp4', 's-phy', 'Polarisation', null), topic('tp5', 's-phy', 'Lasers', null),
      topic('tp6', 's-phy', 'Quantum mechanics, one dimension', null), topic('tp7', 's-phy', 'Band theory', null),
      topic('tp8', 's-dsa', 'Trees and heaps', days[18]), topic('tp9', 's-dsa', 'Graphs', null), topic('tp10', 's-dsa', 'Dynamic programming', null),
    ],
    terms: [{ id: 't-1', name: 'Sem 1', credits: 22, points: 8.2, ...at(days[0]) }, { id: 't-2', name: 'Sem 2', credits: 21, points: 7.65, ...at(days[0]) }],
  }
}
