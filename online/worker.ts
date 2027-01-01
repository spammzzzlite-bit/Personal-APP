/// <reference types="@cloudflare/workers-types" />
import { DurableObject } from 'cloudflare:workers'
import { Core, No, same } from './core.ts'

/*
 * The address your phone opens. The pages themselves are only files and hold nothing of yours. Everything under /api goes to
 * one small database (core.ts), and only for a device that came in with your password or with a code from your laptop.
 */
interface Env {
  VAULT: DurableObjectNamespace<Vault>
  /** Made on your laptop, known to nobody else. */
  LAPTOP_KEY: string
}

export default {
  async fetch(req: Request, env: Env) {
    return env.VAULT.get(env.VAULT.idFromName('mine')).fetch(req)
  },
}

/** On this computer alone, for a try, there is no https, and a browser refuses this name without it. */
const COOKIE = '__Host-key', TRIED = 'key'
/** Chrome forgets a cookie after 400 days at the latest. It is given anew each time the app opens. */
const cookieAt = (name: string) => (key: string, age = 400 * 86_400) => `${name}=${key}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`
const say = (status: number, value: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } })

/** Only what a browser shows without running anything in it opens in the page. */
const SHOWN: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8' }

export class Vault extends DurableObject<Env> {
  private core: Core
  /** Who waits for an answer of Claude on the laptop right now. */
  private waits = new Map<string, { ask: unknown; told: (chunk: string | null, status: number) => void }>()

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    const { sql } = ctx.storage
    this.core = new Core({ run: <T,>(text: string, ...values: unknown[]) => sql.exec(text, ...values).toArray() as T[] })
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  private get here() { return this.ctx.getWebSockets('laptop').length > 0 }
  private laptop() { return { seen: this.here ? new Date().toISOString() : this.core.laptop, here: this.here } }
  private nudge(what: object, to?: 'laptop') {
    for (const ws of to ? this.ctx.getWebSockets(to) : this.ctx.getWebSockets()) try { ws.send(JSON.stringify(what)) } catch { /* it is gone already */ }
  }
  webSocketClose(ws: WebSocket) {
    if (this.ctx.getTags(ws).includes('laptop')) { this.core.laptopSeen(); this.nudge({ laptop: false }) }
  }

  alarm() { this.ctx.storage.transactionSync(() => this.core.daily()) }

  async fetch(req: Request): Promise<Response> {
    try {
      return await this.answer(req)
    } catch (e) {
      if (e instanceof No) return say(e.status, { error: e.message })
      console.error(e)
      return say(500, { error: 'The online copy couldn’t do that. Try again in a moment.' })
    }
  }

  private async answer(req: Request): Promise<Response> {
    const { core } = this
    const url = new URL(req.url)
    const path = url.pathname.slice('/api'.length)
    const route = `${req.method} ${path}`
    const near = url.protocol !== 'https:'
    if (near && !['localhost', '127.0.0.1'].includes(url.hostname)) return say(403, { error: 'Open the address with https.' })
    const called = near ? TRIED : COOKIE
    const cookie = cookieAt(called)
    // No other website can send this header, or open the live line from its own address.
    const origin = req.headers.get('Origin')
    if (origin && new URL(origin).host !== url.host) return say(403, { error: 'Only this app can use your data.' })
    if (!['GET', 'HEAD'].includes(req.method) && !req.headers.get('X-Personal-App')) return say(403, { error: 'Only this app can use your data.' })
    const body = async <T = Record<string, unknown>>() => { try { return (await req.json()) as T } catch { throw new No('That can’t be read.', 400) } }

    const from = req.headers.get('CF-Connecting-IP') ?? 'somewhere'
    if (route === 'POST /login') { const b = await body(); return say(200, {}, { 'Set-Cookie': cookie(await core.login(b.password, b.name, from)) }) }
    if (route === 'POST /join') { const b = await body(); return say(200, {}, { 'Set-Cookie': cookie(await core.join(b.code, b.name)) }) }

    const bearer = req.headers.get('Authorization')?.replace(/^Bearer /, '')
    const laptop = !!bearer && !!this.env.LAPTOP_KEY && same(bearer, this.env.LAPTOP_KEY)
    const key = req.headers.get('Cookie')?.match(new RegExp(`(?:^|; )${called}=([0-9a-f]+)`))?.[1]
    const me = !laptop && key ? await core.who(key) : null
    if (!laptop && !me) return say(401, { error: 'Sign in first.' })

    if (route === 'GET /live') {
      if (req.headers.get('Upgrade') !== 'websocket') return say(426, { error: 'There is nothing here.' })
      const { 0: theirs, 1: ours } = new WebSocketPair()
      this.ctx.acceptWebSocket(ours, [laptop ? 'laptop' : 'device'])
      if (laptop) { core.laptopSeen(); this.nudge({ laptop: true }) }
      return new Response(null, { status: 101, webSocket: theirs })
    }
    /** After anything that changed what is saved: the others hear of it, and the one who asked gets the whole state of things. */
    const changed = (run: () => object) => {
      const was = core.rev
      const got = this.ctx.storage.transactionSync(run)
      if (core.rev > was) this.nudge({ rev: core.rev })
      return say(200, { ...got, backups: core.backups() })
    }
    if (route === 'POST /sync') {
      const ask = await body()
      const was = core.rev
      const got = this.ctx.storage.transactionSync(() => core.sync(ask))
      // The copy of the day is made right after, as a piece of work of its own.
      if (core.due) await this.ctx.storage.setAlarm(Date.now())
      if (laptop) core.laptopSeen()
      if (core.rev > was) this.nudge({ rev: core.rev })
      return say(200, { ...got, laptop: this.laptop(), ...(laptop ? { jobs: core.jobs() } : {}) }, me ? { 'Set-Cookie': cookie(key!) } : {})
    }

    if (route === 'GET /backups') return say(200, { backups: core.backups() })
    if (route === 'POST /backups') return changed(() => ({ name: core.backUp('manual') }))
    if (route === 'POST /restore') { const b = await body(); return changed(() => ({ undo: core.restore(b) })) }
    if (route === 'POST /fresh') return changed(() => ({ undo: core.startFresh() }))
    if (route === 'GET /download') return say(200, core.saved(), { 'Content-Disposition': `attachment; filename="personal-app-${new Date().toISOString().slice(0, 10)}.json"` })

    if (route === 'POST /files/missing') return say(200, { missing: core.missing((await body()).names) })
    const [, kind, name, n] = path.match(/^\/(files|pictures)\/([0-9a-f]{32}\.[a-z0-9]{1,8})(?:\/(\d{1,4}))?$/) ?? []
    if (name && n !== undefined && req.method === 'PUT') return say(200, await core.putPart(name, Number(n), Number(url.searchParams.get('size')), await req.arrayBuffer(), req.headers.get('X-Print') ?? ''))
    if (name && req.method === 'GET') return this.file(kind, name, url.searchParams.get('name') ?? '')

    if (route === 'POST /pair') return say(200, { code: await core.pair() })
    if (route === 'GET /devices') return say(200, { devices: core.devices(me), password: core.hasPassword, laptop: this.laptop() })
    if (route === 'POST /password') {
      const b = await body()
      // Only the laptop may set it without knowing the one before.
      if (!laptop && core.hasPassword) core.out(await core.who(await core.login(b.before, 'check', from)) ?? '')
      await core.password(b.password)
      return say(200, {})
    }
    const out = route.match(/^DELETE \/devices\/([0-9a-f]{16})$/)?.[1]
    if (out) {
      core.out(out)
      for (const ws of this.ctx.getWebSockets()) ws.close(1000, 'signed out')
      return say(200, {}, out === me ? { 'Set-Cookie': cookie('', 0) } : {})
    }

    // Claude is only on the laptop. What the phone asks goes there over its open line, and comes back as it is written.
    if (!laptop && ['POST /estimate', 'POST /handout', 'POST /mail'].includes(route)) return this.relay(path, await body())
    if (!laptop && route === 'POST /later') {
      core.ask(await body())
      this.nudge({ rev: core.rev }, 'laptop')
      return say(200, { laptop: this.laptop() })
    }
    const [, job, told] = path.match(/^\/jobs\/([\w-]{1,40})(\/told)?$/) ?? []
    if (laptop && job) {
      if (req.method === 'GET') return say(200, { ask: this.waits.get(job)?.ask ?? core.job(job) })
      if (req.method === 'DELETE') { core.drop(job); return say(200, {}) }
      const wait = this.waits.get(job)
      if (told) {
        const text = await req.text()
        if (text) wait?.told(text, Number(url.searchParams.get('status')) || 200)
        if (url.searchParams.get('over')) wait?.told(null, 200)
        return say(200, { wanted: !!wait })
      }
    }
    return say(404, { error: 'There is nothing here.' })
  }

  private file(kind: string, name: string, called: string): Response {
    const is = this.core.file(name)
    if (!is) return say(404, { error: kind === 'files' ? 'That file is on your laptop and not online yet.' : 'That picture is not online yet.' })
    const { core } = this
    let n = 0
    const type = SHOWN[name.split('.')[1]]
    return new Response(new ReadableStream({
      pull(to) {
        if (n < is.parts) to.enqueue(new Uint8Array(core.part(name, n++)!))
        if (n >= is.parts) to.close()
      },
    }, { highWaterMark: 1 }), {
      headers: {
        'Content-Type': type ?? 'application/octet-stream', 'Content-Length': String(is.size), 'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': `${type ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent((called || name).replace(/[\r\n"\\/]/g, ' '))}`,
        // Nothing in a file may do anything as this app.
        'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'", 'Cache-Control': 'private, max-age=31536000, immutable',
      },
    })
  }

  private relay(path: string, ask: object): Response | Promise<Response> {
    const off = 'Claude is on your laptop, and the app isn’t open there right now.'
    if (!this.here) return path === '/estimate' ? new Response(`${JSON.stringify({ trouble: 'away', text: off })}\n`, { headers: { 'Content-Type': 'application/x-ndjson' } }) : say(400, { trouble: 'away', error: off })
    const id = crypto.randomUUID()
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
    const writer = writable.getWriter()
    return new Promise((done) => {
      let begun = false
      const begin = (status: number) => {
        if (begun) return
        begun = true
        done(new Response(readable, { status, headers: { 'Content-Type': path === '/estimate' ? 'application/x-ndjson; charset=utf-8' : 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }))
      }
      const end = () => { clearTimeout(timer); this.waits.delete(id); writer.close().catch(() => undefined) }
      const timer = setTimeout(() => {
        // The laptop fell asleep in the middle of it.
        if (!begun) { begin(path === '/estimate' ? 200 : 400); void writer.write(new TextEncoder().encode(`${JSON.stringify({ trouble: 'away', text: off, error: off })}\n`)).catch(() => undefined) }
        end()
      }, path === '/estimate' ? 75_000 : 300_000)
      this.waits.set(id, {
        ask,
        told: (chunk, status) => {
          begin(status)
          if (chunk === null) return end()
          void writer.write(new TextEncoder().encode(chunk)).catch(end)
        },
      })
      this.nudge({ job: id, path }, 'laptop')
    })
  }
}
