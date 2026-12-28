/** Invented money data for tests and screenshots, worked out from the day it is given. `stamp` gives created and changed. */
export function seedMoney(today: string, _days: string[], stamp: (day: string) => { created: string; changed: string }) {
  const DAY = 86_400_000
  const add = (key: string, by: number) => new Date(Date.parse(`${key}T00:00:00Z`) + by * DAY).toISOString().slice(0, 10)
  const month = `${today.slice(0, 7)}-01`
  const before = `${add(month, -1).slice(0, 7)}-01`
  const all: string[] = []
  for (let d = before; d <= today; d = add(d, 1)) all.push(d)
  const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay()
  let n = 0
  const one = (date: string, what: string, amount: number, kind: string, more: object = {}) => ({ id: `sp${n++}`, date, time: null, what, amount, way: 'out', kind, ...more, ...stamp(date) })
  const half = (who: string, amount: number) => ({ split: [{ who, part: amount / 2 }] })

  const spends = all.flatMap((d, i) => {
    const w = weekday(d)
    const day = Number(d.slice(8))
    const out = [one(d, 'Chai', i % 4 === 0 ? 40 : 20, 'food')]
    if (i % 3 !== 1) out.push(one(d, 'Lunch', 90 + ((i * 7) % 5) * 15, 'food'))
    if (w > 0 && w < 6 && i % 2 === 0) out.push(one(d, 'Auto', 60 + ((i * 3) % 4) * 15, 'travel'))
    if (i % 6 === 2) out.push(one(d, 'Swiggy', 210 + ((i * 11) % 7) * 25, 'food', { time: '21:20' }))
    if (i % 9 === 5) out.push(one(d, 'Xerox', 35 + (i % 3) * 20, 'study'))
    if (i % 11 === 6) out.push(one(d, 'Metro card', 200, 'travel'))
    if (w === 6 && i % 2 === 1) out.push(one(d, 'Dinner', 900 + (i % 4) * 90, 'food', { time: '21:00', ...half('Raj', 900 + (i % 4) * 90) }))
    if (w === 0 && i % 3 === 0) out.push(one(d, 'Movie', 560, 'fun', half('Dev', 560)))
    if (day === 5) out.push(one(d, 'Hostel rent', 4500, 'home', { bill: 'bill-rent', due: d }))
    if (day === 9) out.push(one(d, 'Recharge', 299, 'phone', { bill: 'bill-phone', due: d }))
    if (day === 11) out.push(one(d, 'Shoes', 1850, 'shopping'))
    if (day === 14) out.push(one(d, 'Cab', 640, 'travel', { paidBy: 'Raj', split: [{ who: 'Raj', part: 320 }] }))
    if (day === 16) out.push(one(d, 'Medicine', 185, 'health'))
    if (day === 20) out.push(one(d, 'Books', 720, 'study'))
    return out
  })
  const income = [before, month].flatMap((m, i) => [
    { ...one(m, 'From papa', 12_000, 'family'), way: 'in' },
    ...(i === 0 ? [{ ...one(add(m, 14), 'Tutoring', 2500, 'work'), way: 'in' }] : []),
  ])
  return {
    spends: [...spends, ...income],
    settles: [{ id: 'set1', date: add(before, 25), who: 'Raj', amount: 400, way: 'got', ...stamp(add(before, 25)) }],
    bills: [
      { id: 'bill-rent', what: 'Hostel rent', amount: 4500, kind: 'home', every: 'month', from: `${before.slice(0, 8)}05`, until: null, off: [], ...stamp(before) },
      { id: 'bill-phone', what: 'Recharge', amount: 299, kind: 'phone', every: 'month', from: `${before.slice(0, 8)}09`, until: null, off: [], ...stamp(before) },
      { id: 'bill-wifi', what: 'Wi-Fi', amount: 450, kind: 'phone', every: 'month', from: `${before.slice(0, 8)}22`, until: null, off: [`${before.slice(0, 8)}22`], ...stamp(before) },
    ],
    limits: [{ id: `limit-${before.slice(0, 7)}`, date: before, value: 15_000, ...stamp(before) }],
  }
}
