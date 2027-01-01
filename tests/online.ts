/** The online copy on a plain SQLite, for the tests. */
import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { Core } from '../online/core.ts'

export function core(now?: () => number) {
  const db = new DatabaseSync(':memory:')
  return new Core(
    { run: <T>(text: string, ...values: unknown[]) => {
      const made = db.prepare(text)
      const given = values.map((v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v)) as never[]
      const rows = made.all(...given) as Record<string, unknown>[]
      return rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Uint8Array ? v.slice().buffer : v]))) as T[]
    } },
    async (parts) => { const h = createHash('sha256'); for (const p of parts) h.update(new Uint8Array(p)); return new Uint8Array(h.digest()).slice().buffer },
    now,
  )
}
