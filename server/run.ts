import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Trouble } from '../src/food/ask.ts'

/**
 * Runs the Claude Code installed on this laptop once, signed in with your own plan, and gives back one answer of a fixed form.
 *
 * - It never uses an API key, which would cost extra: keys are taken out of its surroundings, and if it says it would use
 *   one from its own settings, it is stopped.
 * - It gets no tools, unless `more` names some. What it is given goes in through its input, never through the command line.
 */
const words: Record<Trouble, string> = {
  missing: 'Claude Code isn’t on this laptop yet. Install it from claude.com/claude-code and sign in with your Pro plan.',
  old: 'Claude Code on this laptop is too old. Open a terminal and run: claude update',
  'signed-out': 'Claude Code isn’t signed in. Open a terminal, run: claude, and sign in with your Pro plan.',
  key: 'Claude Code is set to use an API key, which costs extra, so nothing was asked. Run: claude, then /login, and pick your Pro plan.',
  limit: 'Your Claude plan has reached its limit for now.',
  busy: 'Claude is too busy right now.',
  offline: 'Claude can’t be reached. You seem to be offline.',
  slow: 'Claude took too long to answer.',
  nothing: 'Claude found no food in that.',
  odd: 'Claude’s answer couldn’t be used.',
  away: 'Your laptop isn’t there.',
}

/** Where Claude Code is. Its own installer and npm put it in different places. */
function find(): { run: string; first: string[] } | null {
  const windows = process.platform === 'win32'
  const start = (at: string) => (/\.[cm]?js$/.test(at) ? { run: process.execPath, first: [at] } : { run: at, first: [] })
  if (process.env.PERSONAL_APP_CLAUDE) return existsSync(process.env.PERSONAL_APP_CLAUDE) ? start(process.env.PERSONAL_APP_CLAUDE) : null
  const places = [
    ...(process.env.PATH ?? '').split(path.delimiter).map((p) => p.replace(/^"|"$/g, '')),
    path.join(os.homedir(), '.local', 'bin'),
    process.env.APPDATA ? path.join(process.env.APPDATA, 'npm') : '',
  ].filter(Boolean)
  for (const place of places) {
    // npm leaves a claude.cmd, which can't safely be given arguments, so what it starts is started instead.
    const packaged = path.join(place, 'node_modules', '@anthropic-ai', 'claude-code')
    const tries = windows
      ? [path.join(place, 'claude.exe'), path.join(packaged, 'bin', 'claude.exe'), path.join(packaged, 'cli.js')]
      : [path.join(place, 'claude')]
    const at = tries.find((t) => existsSync(t))
    if (at) return start(at)
  }
  return null
}

/** Its surroundings, without anything that could make it bill an API key or another service. */
function surroundings() {
  const env = { ...process.env }
  for (const name of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_USE_|CLAUDE_CODE_SIMPLE)/i.test(name)) delete env[name]
  return env
}

export interface Asked {
  system: string
  /** The form of the answer, as a JSON schema. */
  schema: string
  /** The parts of the one message it gets. */
  content: object[]
  /** Gives up after this long without a word, and after this long in all. */
  quiet: number
  longest: number
  /** What it may do. Left out it has no tools at all. */
  more?: string[]
  /** The folder it is started in, and what its surroundings have besides. */
  cwd?: string
  env?: Record<string, string>
}
export interface Hears {
  event?: (m: any, stop: (trouble: Trouble, more?: string) => void) => void
  done: (answer: any) => void
  fail: (trouble: Trouble, text: string) => void
}
const MODEL = 'sonnet'
export const textOfTrouble = (t: Trouble) => words[t]
/** Starts it. Returns a way to stop it; then nothing more is told. */
export function runClaude(asked: Asked, on: Hears): () => void {
  let ended = false
  let child: ChildProcess | null = null
  const timers = { quiet: 0 as unknown as NodeJS.Timeout, longest: 0 as unknown as NodeJS.Timeout }
  const end = (told?: () => void) => {
    if (ended) return
    ended = true
    clearTimeout(timers.quiet)
    clearTimeout(timers.longest)
    if (child && child.exitCode === null) child.kill()
    told?.()
  }
  const fail = (trouble: Trouble, more = '') => end(() => on.fail(trouble, words[trouble] + more))
  const heard = () => {
    clearTimeout(timers.quiet)
    timers.quiet = setTimeout(() => fail('slow'), asked.quiet)
  }

  const claude = find()
  if (!claude) {
    fail('missing')
    return () => undefined
  }
  child = spawn(
    claude.run,
    [
      ...claude.first, '-p', '--model', MODEL, ...(asked.more ?? ['--safe-mode', '--tools', '', '--strict-mcp-config']), '--no-session-persistence',
      '--system-prompt', asked.system, '--json-schema', asked.schema,
      '--input-format', 'stream-json', '--output-format', 'stream-json', '--include-partial-messages', '--verbose',
    ],
    { cwd: asked.cwd ?? os.tmpdir(), env: { ...surroundings(), ...asked.env }, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
  )
  heard()
  timers.longest = setTimeout(() => fail('slow'), asked.longest)

  const onEvent = (m: any) => {
    if (m.type === 'system' && m.subtype === 'init' && !['none', 'oauth', undefined].includes(m.apiKeySource)) return fail('key')
    if (m.type === 'system' && m.subtype === 'api_retry') {
      if (m.error_status === 401 || m.error_status === 403) return fail('signed-out')
      // No status at all means nobody answered.
      if (m.error_status == null && m.attempt >= 3) return fail('offline')
      if (m.attempt >= 4) return fail('busy')
    }
    heard()
    on.event?.(m, fail)
    if (ended || m.type !== 'result') return
    if (m.is_error || !m.structured_output) return fail(...reasonFor(String(m.result ?? '')))
    end(() => on.done(m.structured_output))
  }

  let buffer = ''
  child.stdout!.setEncoding('utf8').on('data', (part: string) => {
    buffer += part
    for (let at = buffer.indexOf('\n'); at >= 0 && !ended; at = buffer.indexOf('\n')) {
      const line = buffer.slice(0, at)
      buffer = buffer.slice(at + 1)
      try {
        if (line.startsWith('{')) onEvent(JSON.parse(line))
      } catch (e) {
        console.error(e)
        fail('odd')
      }
    }
  })
  let complaint = ''
  child.stderr!.setEncoding('utf8').on('data', (part: string) => (complaint = (complaint + part).slice(-2000)))
  child.on('error', (e) => fail((e as NodeJS.ErrnoException).code === 'ENOENT' ? 'missing' : 'odd'))
  child.on('close', () => {
    if (ended) return
    if (complaint) console.error(`Claude Code: ${complaint}`)
    fail(...reasonFor(complaint + buffer))
  })
  // It may be gone before it has read everything.
  child.stdin!.on('error', () => undefined)
  child.stdin!.end(`${JSON.stringify({ type: 'user', message: { role: 'user', content: asked.content } })}\n`)
  return () => end()
}

/** What Claude Code's own complaint comes down to. */
function reasonFor(said: string): [Trouble, string?] {
  if (/unknown option|unknown argument/i.test(said)) return ['old']
  if (/limit/i.test(said) && !/rate.?limit.?error/i.test(said)) {
    const until = said.match(/resets?\s+(?:at\s+)?([^.\n"·|]{2,40})/i)?.[1]?.trim()
    return ['limit', until ? ` It resets ${until}.` : '']
  }
  if (/log ?in|logged|sign(ed)? in|authenticat|credential|oauth|\b40[13]\b/i.test(said)) return ['signed-out']
  if (/overloaded|busy|rate.?limit|\b(429|5\d\d)\b/i.test(said)) return ['busy']
  if (/connect|network|ENOTFOUND|ECONN|offline/i.test(said)) return ['offline']
  return ['odd']
}
