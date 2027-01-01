import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, Plugin } from 'vite'
import { lists, type List } from '../src/data/format.ts'
import { estimate, readAsk } from './claude.ts'
import { readFile } from './handout.ts'
import { readMailAsk, syncMail } from './mail.ts'
import * as online from './online.ts'
import { addFile, addPicture, backUp, chooseSecond, download, openFile, put, putMany, read, readPicture, Refusal, remove, restore, startFresh } from './files.ts'

const MAX = 50_000_000
/** A downloaded copy holds every picture. */
const MAX_COPY = 1_000_000_000

/** Only pages served by this app, on this laptop, may read or change the data. */
function allowed(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  const name = host.replace(/:\d+$/, '')
  if (!['localhost', '127.0.0.1', '[::1]'].includes(name)) return false
  const { origin } = req.headers
  if (origin && origin !== `http://${host}`) return false
  if (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(String(req.headers['sec-fetch-site']))) return false
  // No form of another website can send either of these.
  const type = String(req.headers['content-type'])
  return req.method === 'GET' || type.startsWith('application/json') || (type === 'application/octet-stream' && !!req.url?.startsWith('/files?'))
}

async function body(req: IncomingMessage, most = MAX): Promise<unknown> {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of req) {
    size += (part as Buffer).length
    if (size > most) throw new Refusal('That file is too big.')
    parts.push(part as Buffer)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')
  } catch {
    throw new Refusal('That file can’t be read.')
  }
}

const LOG = new RegExp(`^/health/(${lists.join('|')})/([\\w-]{1,64})$`)

async function answer(req: IncomingMessage, res: ServerResponse) {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')
  const route = `${req.method} ${pathname}`
  if (route === 'GET /online') return online.devices()
  if (route === 'POST /online/pair') return online.pair()
  if (route === 'POST /online/password') return online.password(((await body(req)) as { password?: unknown }).password)
  if (route === 'POST /online/out') return online.letGo(((await body(req)) as { id?: unknown }).id)
  const [, list, id] = pathname.match(LOG) ?? []
  if (route === 'GET /data') return read()
  if (route === 'GET /download') {
    const { name, text } = await download()
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`)
    return text
  }
  if (id && req.method === 'PUT') return put(list as List, id, await body(req))
  if (id && req.method === 'DELETE') return remove(list as List, id)
  if (route === 'POST /backups') return backUp()
  if (route === 'POST /second') return chooseSecond(((await body(req)) as { at?: unknown }).at)
  if (route === 'POST /restore') return restore((await body(req, MAX_COPY)) as object)
  if (route === 'POST /many') return putMany(await body(req))
  if (route === 'POST /fresh') return startFresh()
  if (route === 'POST /files' && String(req.headers['content-type']) === 'application/octet-stream') return addFile(req, new URL(req.url!, 'http://localhost').searchParams.get('name') ?? '')
  if (route === 'POST /pictures') return addPicture(((await body(req)) as { data?: unknown }).data)
  return null
}

/** An estimate comes back line by line, while Claude is still writing. It never touches the data file. */
async function answerEstimate(req: IncomingMessage, res: ServerResponse) {
  const ask = readAsk(await body(req))
  if (!ask) throw new Refusal('There is no meal in that.')
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  const stop = estimate(ask, (told) => void res.write(`${JSON.stringify(told)}\n`), () => res.end())
  // The page went away or changed its mind.
  res.on('close', stop)
}

/** What a handout says, once it is read. The page compares it, and nothing is saved here. */
async function answerHandout(req: IncomingMessage, res: ServerResponse, send: (status: number, value: unknown) => void) {
  const { file, about } = (await body(req)) as { file?: unknown; about?: object }
  const found = typeof file === 'string' ? await openFile(file) : null
  if (!found) throw new Refusal('That file is no longer there.')
  let stop = () => undefined as void
  let gone = false
  res.on('close', () => { gone = true; stop() })
  stop = await readFile(found.at, about ?? {}, (handout) => send(200, { handout }), (trouble, error) => send(400, { trouble, error }))
  if (gone) stop()
}

/** What is new in your mail. It is only read, and nothing is saved here. */
async function answerMail(req: IncomingMessage, res: ServerResponse, send: (status: number, value: unknown) => void) {
  const ask = readMailAsk(await body(req))
  if (!ask) throw new Refusal('There is nothing to look for in that.')
  const stop = syncMail(ask, (found) => { if (!res.writableEnded) send(200, found) })
  res.on('close', stop)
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
    if (req.method === 'POST' && req.url === '/mail') return await answerMail(req, res, send)
    if (req.method === 'POST' && req.url === '/handout') return await answerHandout(req, res, send)
    if (req.method === 'POST' && req.url === '/estimate') return await answerEstimate(req, res)
    if (req.method === 'GET' && req.url?.startsWith('/pictures/')) {
      const found = await readPicture(req.url.slice('/pictures/'.length))
      if (!found) return send(404, { error: 'That picture is no longer there.' })
      res.setHeader('Content-Type', found.type)
      res.setHeader('X-Content-Type-Options', 'nosniff')
      // A name always means the same picture.
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
      return void res.end(found.bytes)
    }
    if (req.method === 'GET' && req.url?.startsWith('/files/')) {
      const at = new URL(req.url, 'http://localhost')
      const found = await openFile(at.pathname.slice('/files/'.length))
      if (!found) return send(404, { error: 'That file is no longer there.' })
      const called = (at.searchParams.get('name') || 'file').replace(/[\r\n"\\/]/g, ' ')
      res.setHeader('Content-Type', found.type ?? 'application/octet-stream')
      res.setHeader('Content-Length', found.size)
      res.setHeader('Content-Disposition', `${found.type ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(called)}`)
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
      return void found.stream().on('error', () => res.destroy()).pipe(res)
    }
    if (req.method === 'GET' && req.url === '/live') {
      // The page hears over this that something came in from the phone.
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
      res.write('\n')
      return void res.on('close', online.listen(() => void res.write('data: new\n\n')))
    }
    let value = await answer(req, res)
    if (value && typeof value === 'object' && 'saved' in value) value = { ...value, online: online.told() }
    if (value === null) send(404, { error: 'There is nothing here.' })
    else send(200, value)
  } catch (e) {
    if (e instanceof Refusal) return send(409, { error: e.message })
    console.error(e)
    send(500, { error: `Your laptop couldn’t write the file (${(e as NodeJS.ErrnoException).code ?? 'unknown reason'}).` })
  }
}

/** Once the pages are there, the file and the online copy are kept the same, if there is one. */
const begin = (http: { on: (what: 'listening' | 'close', f: () => void) => unknown; address: () => unknown } | null) => {
  http?.on('listening', () => void online.start((http.address() as { port: number }).port))
  http?.on('close', () => online.stop())
}
/** Reads and writes your data for the page, and passes meals to Claude, inside the same program that serves it. */
export function localData(): Plugin {
  return {
    name: 'local-data',
    configureServer: (server) => { server.middlewares.use('/api', handle); begin(server.httpServer) },
    configurePreviewServer: (server) => { server.middlewares.use('/api', handle); begin(server.httpServer) },
  }
}
