/*
 * Uses the app on an emulated phone with a made-up online copy on this computer, as you would: coming in with a code, a
 * shortcut, a shared link, steps, and no net. It looks into the page through Android's own line for that, which real phones keep shut.
 */
import { execFileSync } from 'node:child_process'
import { setTimeout as rest } from 'node:timers/promises'

const COPY = 'http://localhost:8799/api'
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const shell = (line) => adb('shell', line)
const ask = async (method, path, body) => (await fetch(COPY + path, { method, headers: { Authorization: 'Bearer testkey', 'X-Personal-App': '1', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json()
const online = async () => (await ask('GET', '/download')).health

let line = null
/** Runs something in the page that is open now. */
async function page(text) {
  const pid = shell('pidof app.personal').trim()
  adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`)
  const [open] = (await (await fetch('http://localhost:9222/json')).json()).filter((p) => p.type === 'page')
  if (line?.url !== open.webSocketDebuggerUrl || line.ws.readyState !== 1) {
    line?.ws.close()
    const ws = new WebSocket(open.webSocketDebuggerUrl)
    await new Promise((done, no) => { ws.onopen = done; ws.onerror = () => no(new Error('The page can’t be looked into.')) })
    line = { ws, url: open.webSocketDebuggerUrl, n: 0 }
  }
  const id = ++line.n
  const { ws } = line
  return new Promise((done, no) => {
    const late = setTimeout(() => no(new Error('The page doesn’t answer.')), 5000)
    ws.addEventListener('message', function on({ data }) {
      const got = JSON.parse(data)
      if (got.id !== id) return
      clearTimeout(late)
      ws.removeEventListener('message', on)
      if (got.result?.exceptionDetails) no(new Error(JSON.stringify(got.result.exceptionDetails).slice(0, 400)))
      else done(got.result?.result?.value)
    })
    ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: text, awaitPromise: true, returnByValue: true } }))
  })
}
const text = () => page('location.href.replace(/join=.*/, "join") + " | " + document.body.innerText.replace(/\\s+/g, " ").slice(0, 600)')
let failed = 0
/** Waits until something is so, and says how long it took or what the page shows instead. */
async function so(what, is, most = 12_000) {
  const from = Date.now()
  let why = ''
  for (;;) {
    try { if (await is()) { console.log(`ok     ${what} (${((Date.now() - from) / 1000).toFixed(1)} s)`); return true } } catch (e) { why = e.message }
    if (Date.now() - from > most) break
    await rest(300)
  }
  failed++
  console.log(`NEVER  ${what}. ${why}\n       the page: ${await text().catch((e) => e.message)}`)
  return false
}
/** What a thumb can press or read has to lie inside the window, unless it stands in a row that scrolls. */
const over = () => page(`[...document.querySelectorAll('button, a, input:not([hidden]), h1, p')].filter((e) => {
  const r = e.getBoundingClientRect()
  if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('svg, [aria-hidden=true], [inert]')) return false
  for (let up = e.parentElement; up; up = up.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(up).overflowX) && up.clientWidth < innerWidth + 1 && up !== document.body && up !== document.documentElement && !up.matches('main')) return false
  return r.right > innerWidth + 1 || r.left < -1
}).slice(0, 6).map((e) => e.tagName + ' ' + (e.ariaLabel || e.textContent || e.placeholder).slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().left) + ' to ' + Math.round(e.getBoundingClientRect().right) + ' of ' + innerWidth).join('; ')`)
const fits = (what) => so(`${what} lies inside the window`, async () => { const out = await over(); if (out) throw new Error(out); return true }, 3000)
const open = (link) => shell(`am start -a android.intent.action.VIEW -d '${link}'`)
const again = () => { shell('am force-stop app.personal'); line = null; shell('am start -W -n app.personal/.Main') }

await so('the online copy answers', async () => !!(await ask('GET', '/devices')).devices, 30_000)
adb('reverse', 'tcp:8799', 'tcp:8799')
adb('install', '/tmp/signed.apk')
const day = new Date().toISOString().slice(0, 10)
const note = { id: 't1', date: day, time: null, minutes: 30, text: 'Buy notebooks', kind: 'other', done: null, created: `${day}T00:00:00.000Z`, changed: `${day}T00:00:00.000Z` }
const { refused } = await ask('POST', '/sync', { since: 0, changes: [['todos/t1', note, 0]] })
if (refused.length) console.log('refused', refused)

shell('am start -W -n app.personal/.Main')
await rest(2000)
open(`personalapp://open?at=${encodeURIComponent('http://localhost:8799')}`)
await so('the way in asks for the password', () => page('!!document.querySelector(".door-line .solid")'), 30_000)
await fits('the way in')
const { code } = await ask('POST', '/pair', {})
open(`personalapp://open?at=${encodeURIComponent('http://localhost:8799')}&join=${code}`)
if (!(await so('comes in with the code, and Home is there', () => page('!!document.querySelector(".s-hub")'), 40_000))) process.exit(1)
await so('the device is in the list', async () => (await ask('GET', '/devices')).devices.length === 1)
console.log('       its name:', (await ask('GET', '/devices')).devices[0]?.name)
await so('what the laptop wrote is on it', () => page('document.body.textContent.includes("Buy notebooks")'))

await fits('Home')
for (const at of ['health', 'health/food', 'health/daily', 'health/wall', 'calendar', 'college', 'money', 'outreach', 'patterns', 'later']) {
  await page(`location.hash = '${at}'`)
  await rest(900)
  await fits(at)
}

open('personalapp://do/spend')
await so('the shortcut has the line of Money open', () => page('document.activeElement?.ariaLabel?.includes("spent")'))
shell('input text "chai%s20"')
await rest(500)
shell('input keyevent ENTER')
await so('what was typed is online', async () => (await online()).spends.some((s) => s.amount === 20))

shell(`am start -a android.intent.action.SEND -t text/plain -n app.personal/.Main --es android.intent.extra.TEXT 'How to cook https://example.com/rice'`)
await so('a shared link is in Later', async () => (await online()).slips.some((s) => JSON.stringify(s).includes('example.com/rice')))

shell('pm grant app.personal android.permission.health.READ_STEPS')
again()
await so('it is still in after a start', () => page('!!document.querySelector(".s-hub")'), 30_000)
await so('it may read the steps', () => page('window.Phone.mayCount()'))
await so('Android gives an answer about steps', () => page('new Promise((done) => { addEventListener("counted", (e) => done(Array.isArray(e.detail) || typeof e.detail === "object"), { once: true }); window.Phone.count(); setTimeout(() => done(false), 4000) })'))
console.log('       the answer:', await page('new Promise((done) => { addEventListener("counted", (e) => done(JSON.stringify(e.detail)), { once: true }); window.Phone.count(); setTimeout(() => done("none"), 4000) })').catch((e) => e.message))

shell('svc wifi disable; svc data disable')
adb('reverse', '--remove-all')
again()
await so('without a net it opens with everything in it', () => page('!!document.querySelector(".s-hub") && document.body.textContent.includes("Buy notebooks")'), 30_000)
open('personalapp://do/spend')
await so('and the line is there', () => page('document.activeElement?.ariaLabel?.includes("spent")'))
shell('input text "auto%s80"')
await rest(500)
shell('input keyevent ENTER')
await rest(1500)
adb('reverse', 'tcp:8799', 'tcp:8799')
shell('svc wifi enable; svc data enable')
await so('what was typed without a net goes up by itself', async () => (await online()).spends.some((s) => s.amount === 80), 30_000)

open(`personalapp://open?at=${encodeURIComponent('https://somebody-else.workers.dev')}&join=${'0'.repeat(32)}`)
await rest(1500)
await so('a link to another copy asks first', () => shell('uiautomator dump /sdcard/w.xml > /dev/null; cat /sdcard/w.xml').includes('Another online copy'))

const log = adb('logcat', '-d', '-s', 'PersonalApp:V', 'AndroidRuntime:E')
console.log(log.split('\n').slice(-40).join('\n'))
line?.ws.close()
console.log(failed ? `${failed} didn’t work` : 'All of it works')
process.exit(failed ? 1 : 0)
