/* The app opens from here, with a net or without. What you wrote isn't in this: that is kept by the page (src/data/keep.ts). */
const SHELL = __SHELL__
const NOW = 'shell-__VERSION__'
/** Pictures and files, each of which never changes. */
const KEPT = 'kept'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NOW).then((c) => c.addAll(SHELL.map((at) => new Request(at, { cache: 'reload' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('shell-') && n !== NOW).map((n) => caches.delete(n)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  if (request.mode === 'navigate' && !url.pathname.startsWith('/api/') && !url.pathname.includes('.')) return e.respondWith(caches.match('/').then((page) => page ?? fetch(request)))
  if (/^\/api\/(pictures|files)\/[0-9a-f]{32}\./.test(url.pathname)) return e.respondWith(kept(request, url))
  if (!url.pathname.startsWith('/api/')) e.respondWith(caches.match(request).then((found) => found ?? fetch(request)))
})
async function kept(request, url) {
  const here = await caches.open(KEPT)
  const found = await here.match(url.pathname)
  if (found) return found
  const got = await fetch(request)
  // A long book is only fetched when it is read.
  if (got.ok && Number(got.headers.get('Content-Length')) < 15_000_000) await here.put(url.pathname, got.clone()).catch(() => undefined)
  return got
}
