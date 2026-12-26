// Keeps the app on the phone. The build fills in the list of files and a name that changes with them.
// other sites, and other copies of this app, can live on the same address
const MINE = 'whats-inside-app ' + self.registration.scope, APP = `${MINE} files __ID__`, READER = `${MINE} reader __READER__`, FILES = __FILES__
self.addEventListener('install', (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))))
self.addEventListener('message', (e) => { if (e.data === 'now') self.skipWaiting() })
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith(MINE + ' ') && x !== APP && x !== READER).map((x) => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return
  // the page and its files always come from the same version
  if (e.request.mode === 'navigate') return e.respondWith(caches.open(APP).then(async (c) => {
    const r = await c.match('./'); if (r) return r
    // something else on this address emptied our store: fill it again, so the app still opens without internet next time
    e.waitUntil(c.addAll(FILES).catch(() => {})); return fetch(e.request)
  }))
  e.respondWith(Promise.all([APP, READER].map((n) => caches.open(n).then((c) => c.match(e.request, { ignoreVary: true })))).then(([a, b]) => a || b || fetch(e.request).then((n) => {
    // the reader is big, so it is kept from its first use and stays when the app gets a new version
    if (n.ok && u.pathname.includes('/reader/')) { const x = n.clone(); e.waitUntil(caches.open(READER).then((c) => c.put(e.request, x))) }
    return n
  })))
})
