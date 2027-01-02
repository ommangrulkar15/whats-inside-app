// Keeps the app on the phone. The build fills in the list of files and a name that changes with them.
// other sites, and other copies of this app, can live on the same address
const MINE = 'whats-inside-app ' + self.registration.scope, APP = `${MINE} files 2af1f8cfdb`, READER = `${MINE} reader fa42d6f363`, FILES = ["./","assets/index-BEqxjrmO.js","assets/add-dom-event-C1HpgJZP.js","assets/drag-measure-DuugIAlv.js","assets/early-press-DebE58wg.js","assets/engine-DqmB3OnA.js","assets/layout-fetched-BlEL843z.js","assets/measure-ENemmR-g.js","assets/ponyfill-dwG6o853.js","assets/reader-DBF7jBk9.js","assets/rolldown-runtime-Dl_DZoUm.js","assets/root-BXLFBW_Q.js","assets/sample-CIEnJB_s.js","assets/zxing_reader-BfrfrggN.js","assets/archivo-narrow-latin-700-normal-DtADLsoy.woff2","assets/archivo-narrow-latin-ext-700-normal-DCLoHMFv.woff2","assets/archivo-narrow-vietnamese-700-normal-VsvP8OcS.woff2","assets/atkinson-hyperlegible-latin-400-normal-BrHNak5F.woff2","assets/atkinson-hyperlegible-latin-700-normal-GZI4o3u0.woff2","assets/atkinson-hyperlegible-latin-ext-400-normal-DRk46D-x.woff2","assets/atkinson-hyperlegible-latin-ext-700-normal-BoVPHkS0.woff2","assets/index-DXjmXnyI.css","assets/reader.worker-TUqQdK_E.js","assets/zxing_reader-xXr49bmf.wasm","app.webmanifest","icon-180.png","icon-192.png","icon-512.png","icon-full.png","img/b-biscuits.webp","img/b-choco.webp","img/b-masala.webp","img/b-moo.webp","img/b-noodles.webp","img/b-salted.webp","img/c-moo-note.webp","img/c-moo-star.webp","img/doodles-ink.svg","img/doodles-lime.svg","img/f-back.webp","img/f-biscuits.webp","img/f-bread.webp","img/f-brown.webp","img/f-chips.webp","img/f-choco.webp","img/f-masala.webp","img/f-milk.webp","img/f-moo.webp","img/f-noodles.webp","img/f-peanut.webp","logo-small.svg","logo.svg"]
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
