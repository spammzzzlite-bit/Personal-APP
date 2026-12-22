/** Days are plain local dates, "2026-12-22". */
const two = (n: number) => String(n).padStart(2, '0')
export const dateKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const serial = (key: string) => Date.parse(`${key}T00:00:00Z`) / 86_400_000
/** Whole days from a to b. */
export const daysBetween = (a: string, b: string) => Math.round(serial(b) - serial(a))
export const addDays = (key: string, by: number) => new Date((serial(key) + by) * 86_400_000).toISOString().slice(0, 10)
/** "Tue, Dec 22", with the year once it isn't this one. */
export const dayText = (key: string, today = dateKey(new Date())) =>
  fromKey(key).toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', year: key.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  })
