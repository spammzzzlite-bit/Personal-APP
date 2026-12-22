import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, Plugin } from 'vite'
import { backUp, deleteWorkout, download, putWorkout, read, Refusal, restore } from './files.ts'

const MAX = 50_000_000

/** Only pages served by this app, on this laptop, may read or change the data. */
function allowed(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  const name = host.replace(/:\d+$/, '')
  if (!['localhost', '127.0.0.1', '[::1]'].includes(name)) return false
  const { origin } = req.headers
  if (origin && origin !== `http://${host}`) return false
  if (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(String(req.headers['sec-fetch-site']))) return false
  return req.method === 'GET' || String(req.headers['content-type']).startsWith('application/json')
}

async function body(req: IncomingMessage): Promise<unknown> {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of req) {
    size += (part as Buffer).length
    if (size > MAX) throw new Refusal('That file is too big to be a backup.')
    parts.push(part as Buffer)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')
  } catch {
    throw new Refusal('This is not a Personal App backup.')
  }
}

async function answer(req: IncomingMessage, res: ServerResponse) {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')
  const route = `${req.method} ${pathname}`
  const workout = pathname.match(/^\/health\/workouts\/([\w-]{1,64})$/)?.[1]
  if (route === 'GET /data') return read()
  if (route === 'GET /download') {
    const { name, text } = await download()
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`)
    return text
  }
  if (workout && req.method === 'PUT') return putWorkout(workout, await body(req))
  if (workout && req.method === 'DELETE') return deleteWorkout(workout)
  if (route === 'POST /backups') return backUp()
  if (route === 'POST /restore') return restore((await body(req)) as object)
  return null
}

const handle: Connect.NextHandleFunction = async (req, res) => {
  const send = (status: number, value: unknown) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(typeof value === 'string' ? value : JSON.stringify(value))
  }
  if (!allowed(req)) return send(403, { error: 'Only this app can use your data.' })
  try {
    const value = await answer(req, res)
    if (value === null) send(404, { error: 'There is nothing here.' })
    else send(200, value)
  } catch (e) {
    if (e instanceof Refusal) return send(409, { error: e.message })
    console.error(e)
    send(500, { error: `Your laptop couldn’t write the file (${(e as NodeJS.ErrnoException).code ?? 'unknown reason'}).` })
  }
}

/** Reads and writes your data for the page, inside the same program that serves it. */
export function localData(): Plugin {
  return {
    name: 'local-data',
    configureServer: (server) => void server.middlewares.use('/api', handle),
    configurePreviewServer: (server) => void server.middlewares.use('/api', handle),
  }
}
