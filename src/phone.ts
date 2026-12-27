// Living on the home screen, and working without internet.
declare const READER_ID: string
type Ask = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let ask: Ask | undefined, waiting: ServiceWorker | undefined
const heard = new Set<() => void>(), tell = () => heard.forEach((f) => f())
export const listen = (f: () => void) => { heard.add(f); return () => { heard.delete(f) } }
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e as Ask; tell() })
addEventListener('appinstalled', () => { ask = undefined; tell() })
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
/** 'ask': the browser can do it. 'apple': only by hand, from the share menu. */
export const canInstall = () => installed() ? null : ask ? 'ask' : /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'apple' : null
export const install = async () => { const a = ask; ask = undefined; await a?.prompt(); tell() }
export const hasUpdate = () => !!waiting
/** A new version starts by itself when the app was just opened or is put away, but only from Home: halfway through a scan it would lose the photo. */
const quiet = () => (performance.now() < 15000 || document.hidden) && !!document.querySelector('.home') && !document.querySelector('[role=dialog]')
export const update = () => waiting?.postMessage('now')
export function offline() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  let had = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true })
  void navigator.serviceWorker.register('sw.js').then((r) => {
    const see = () => { if (r.waiting && navigator.serviceWorker.controller) { waiting = r.waiting; if (quiet()) update(); else tell() } }
    see(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', see))
    // an app on the home screen can stay open for days, so it looks each time it comes back
    document.addEventListener('visibilitychange', () => { if (document.hidden) see(); else void r.update().catch(() => {}) })
  }).catch(() => {})
  // fetch the reader early, so the first scan works in a shop with no signal. Not for people who asked to save data
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
  const get = () => setTimeout(() => ['engine.wasm.gz', 'find.onnx.gz', 'read.onnx.gz', 'ort-wasm-simd-threaded.mjs'].forEach((f) => void fetch(`reader/${f}?v=${READER_ID}`).catch(() => {})), 3000)
  if (had) get(); else navigator.serviceWorker.addEventListener('controllerchange', get, { once: true })
}
