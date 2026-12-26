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
/** The new version waits until someone says so, because changing it halfway through a scan would lose the photo. */
export const update = () => waiting?.postMessage('now')
export function offline() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  let had = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true })
  void navigator.serviceWorker.register('sw.js').then((r) => {
    const see = () => { if (r.waiting && navigator.serviceWorker.controller) { waiting = r.waiting; tell() } }
    see(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', see))
  }).catch(() => {})
  // fetch the reader early, so the first scan works in a shop with no signal. Not for people who asked to save data
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
  const get = () => setTimeout(() => ['engine.wasm.gz', 'find.onnx.gz', 'read.onnx.gz', 'ort-wasm-simd-threaded.mjs'].forEach((f) => void fetch(`reader/${f}?v=${READER_ID}`).catch(() => {})), 3000)
  if (had) get(); else navigator.serviceWorker.addEventListener('controllerchange', get, { once: true })
}
