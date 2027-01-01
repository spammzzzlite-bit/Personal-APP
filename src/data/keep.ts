/*
 * What the phone holds by itself (IndexedDB): all that is written down, so that it opens and works without a net, and what
 * still has to go up. Where the browser allows none of it, everything lives as long as the page.
 */
const NAME = 'personal-app'
let opened: Promise<IDBDatabase | null> | null = null
const open = () => (opened ??= new Promise((done) => {
  try {
    const ask = indexedDB.open(NAME, 1)
    ask.onupgradeneeded = () => { for (const store of ['items', 'meta', 'out']) ask.result.createObjectStore(store) }
    ask.onsuccess = () => done(ask.result)
    ask.onerror = () => done(null)
  } catch {
    done(null)
  }
}))
type Place = 'items' | 'meta' | 'out'

/** Everything in a place, by its key. */
export async function all<T>(place: Place): Promise<[string, T][]> {
  const db = await open()
  if (!db) return []
  return new Promise((done) => {
    const from = db.transaction(place).objectStore(place)
    const [keys, values] = [from.getAllKeys(), from.getAll()]
    values.onsuccess = () => done(keys.result.map((k, i) => [String(k), values.result[i] as T]))
    values.onerror = () => done([])
  })
}
/** Writes several things in one go, all of them or none. undefined takes away. */
export async function write(what: [place: Place, key: string, value: unknown][]): Promise<boolean> {
  const db = await open()
  if (!db) return false
  return new Promise((done) => {
    const run = db.transaction([...new Set(what.map(([p]) => p))], 'readwrite')
    for (const [place, key, value] of what) value === undefined ? run.objectStore(place).delete(key) : run.objectStore(place).put(value, key)
    run.oncomplete = () => done(true)
    run.onerror = run.onabort = () => done(false)
  })
}
/** Forgets everything here, for when this device signs out. */
export async function forget() {
  const db = await open()
  if (!db) return
  await new Promise<void>((done) => {
    const run = db.transaction(['items', 'meta', 'out'], 'readwrite')
    for (const place of ['items', 'meta', 'out'] as const) run.objectStore(place).clear()
    run.oncomplete = run.onerror = () => done()
  })
}
