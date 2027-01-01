/*
 * Puts the phone's version online, in your own free Cloudflare account. online.bat runs it the first time. After that the app
 * runs it by itself (--update) when something in it is new, and it says nothing unless it fails.
 */
import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeKey, sign } from './sign.mjs'

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const folder = path.resolve(process.env.PERSONAL_APP_DATA || path.join(os.homedir(), 'Personal App'))
const file = path.join(folder, 'online.json')
const quiet = process.argv.includes('--update')
/** The program that talks to Cloudflare. It is fetched when it is needed, and always this version. */
const WRANGLER = 'wrangler@4.177.0'
const say = (text = '') => { if (!quiet) console.log(text) }

const read = () => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return null } }
function keep(place) {
  mkdirSync(folder, { recursive: true })
  writeFileSync(`${file}.tmp`, `${JSON.stringify(place, null, 2)}\n`, { mode: 0o600 })
  renameSync(`${file}.tmp`, file)
}
/** A print of everything the phone's version is made of. */
function version() {
  const hash = createHash('sha256')
  const walk = (at) => { for (const name of readdirSync(at).sort()) { if (name.startsWith('.')) continue; const to = path.join(at, name); if (statSync(to).isDirectory()) walk(to); else hash.update(path.relative(app, to).replaceAll('\\', '/')).update(readFileSync(to)) } }
  for (const part of ['src', 'online', 'public']) walk(path.join(app, part))
  for (const part of ['package-lock.json', 'index.html', 'vite.config.ts']) hash.update(readFileSync(path.join(app, part)))
  return hash.digest('hex').slice(0, 16)
}
/** Runs something in the app's folder. Nothing given to it has a space in it, because Windows needs a shell to start npx. */
const run = (args, { hear = false, env = {} } = {}) => new Promise((done) => {
  const child = spawn('npx', args, { cwd: app, shell: process.platform === 'win32', stdio: hear ? ['ignore', 'pipe', 'pipe'] : quiet ? 'ignore' : 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...(quiet ? { CI: '1' } : {}), ...env } })
  let heard = ''
  child.stdout?.on('data', (d) => (heard += d))
  child.stderr?.on('data', (d) => (heard += d))
  child.on('error', () => done({ fine: false, heard }))
  child.on('close', (code) => done({ fine: code === 0, heard }))
})
const stop = (text) => { say(); say(text); process.exit(1) }

const was = read()
const now = version()
if (quiet && (!was || was.version === now)) process.exit(0)

const wrangler = ['--yes', WRANGLER]
say('1 of 3  Your Cloudflare account. The first time this takes a minute.')
const { heard } = await run([...wrangler, 'whoami'], { hear: true })
if (!/@|Account ID/i.test(heard) || /not authenticated/i.test(heard)) {
  if (quiet) process.exit(3)
  say('        A page opens in your browser. Make a free account there or sign in, then allow it.')
  say('        If you made a new account, confirm the mail Cloudflare sends you first.')
  if (!(await run([...wrangler, 'login'])).fine) stop('That didn’t work. Run online.bat again when you are signed in.')
}

say('2 of 3  Making the phone’s version')
const made = await run(['vite', 'build', '--mode', 'phone', '--logLevel', 'error'], { hear: true, env: { VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' } })
if (!made.fine) say(made.heard.slice(-2000))
if (!made.fine) stop('The phone’s version couldn’t be made. Open start.bat once, then run online.bat again.')
const place = { ...(was ?? {}), key: was?.key ?? randomBytes(32).toString('hex'), signs: was?.signs ?? makeKey() }
writeFileSync(path.join(app, 'dist-phone', 'personal-app.apk'), sign(readFileSync(path.join(app, 'online', 'phone', 'app.apk')), place.signs))

say('3 of 3  Putting it online. The first time it may ask for a name for your address: any name is fine.')
const secret = path.join(app, 'online', '.secret.json')
const told = path.join(app, 'dist-phone-told.local')
rmSync(told, { force: true })
// The key is kept before it goes up, so that it is never only there.
keep(place)
let fine
try {
  writeFileSync(secret, JSON.stringify({ LAPTOP_KEY: place.key }), { mode: 0o600 })
  ;({ fine } = await run([...wrangler, 'deploy', '-c', 'online/wrangler.jsonc', '--secrets-file', 'online/.secret.json'], { env: { WRANGLER_OUTPUT_FILE_PATH: told } }))
} finally {
  rmSync(secret, { force: true })
}
const lines = existsSync(told) ? readFileSync(told, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []
rmSync(told, { force: true })
const url = lines.find((l) => l.type === 'deploy')?.targets?.map((t) => t.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/)?.[0]).find(Boolean) ?? was?.url
if (!fine || !url) stop('It didn’t get online. Nothing of yours was sent. What went wrong stands above; run online.bat again to go on.')

// A new address takes a moment until it is known everywhere.
say('        Waiting for the address to answer…')
let there = false
for (let i = 0; i < 60 && !there; i++) {
  there = await fetch(`${url}/api/devices`, { headers: { Authorization: `Bearer ${place.key}` }, signal: AbortSignal.timeout(10_000) }).then((r) => r.ok, () => false)
  if (!there) await new Promise((d) => setTimeout(d, 3000))
}
keep({ ...place, url, version: now })
say()
say(there ? 'It is online.' : 'It is online, but its address doesn’t answer yet. That can take a few minutes.')
say('Open the app on this laptop, press Backups, then "Add a phone", and point your phone’s camera at the code.')
