// Finds lines of print in a photo and reads them, away from the page so it never freezes. Nothing leaves the phone.
// @ts-expect-error by its path: under the package's own name Vite would ship a second copy of the 15 MB engine
import * as engine from '../node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'
import { boxes, cut, decode, half, mean, quarter, toLook, type Letter, type Line, type Look, type Rect, type Seen } from './reader-core.ts'
const ort: typeof import('onnxruntime-web') = engine
export type Job = { data: Uint8ClampedArray; width: number; height: number }
/** `side`: the longest side given to the model that finds print. */
export type Begin = { base: string; side: number }
export type News = { part: number } | { seen: Seen } | { look: Look } | { ready: true } | { error: string }

/** The models and the letters below belong together, so their address changes when they do. */
declare const READER_ID: string
const V = '?v=' + READER_ID
const FILES = ['engine.wasm.gz', 'find.onnx.gz', 'read.onnx.gz'], TOTAL = 8400000
/** Lines are read wider than printed: the model steps 8 points at a time and jumps over the thin letters of small print ("Mik"). */
const WIDE = 1.6
async function load(base: string, onStep: (part: number) => void) {
  let done = 0
  const [wasm, find, read] = await Promise.all(FILES.map(async (f) => {
    const r = await fetch(base + f + V); if (!r.ok || !r.body) throw new Error(`${f} ${r.status}`)
    const all = await new Response(r.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({ transform(b, c) { done += b.length; onStep(Math.min(0.9, (done / TOTAL) * 0.9)); c.enqueue(b) } }))).blob()
    const [a, b] = new Uint8Array(await all.slice(0, 2).arrayBuffer())
    // some servers unpack .gz files on the way
    return a === 0x1f && b === 0x8b ? new Response(all.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : all.arrayBuffer()
  }))
  return { wasm, find, read }
}
async function open(wasm: ArrayBuffer, model: ArrayBuffer, base: string) {
  // one thread: more needs special headers that plain web hosting does not send. So several of these workers read side by side
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.wasmPaths = { mjs: base + 'ort-wasm-simd-threaded.mjs' + V }
  const s = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false })
  return async (x: Float32Array, w: number, h: number) => (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, h, w]) }))[s.outputNames[0]].data as Float32Array
}
/** What the model can read, in its own order. Made with the model: change both together. */
const LETTERS = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz§©®°±²³µ·¼½¾ÈÉ×àáâäæçèéêëíîïñóôöûüœ–—‘’“”†‡•₹℃℉™√✓ '
type Read = (x: Float32Array, w: number) => Promise<Letter[]>
async function look(find: Awaited<ReturnType<typeof open>>, read: Read[], side0: number, img: Job, onStep: (part: number) => void, tell: (s: Seen) => void): Promise<Look> {
  const { width: W, height: H } = img, k = Math.min(1, side0 / Math.max(W, H)), w = Math.max(32, Math.round((W * k) / 32) * 32), h = Math.max(32, Math.round((H * k) / 32) * 32)
  const map = await find(cut(img, { cx: W / 2, cy: H / 2, w: W, h: H, ux: 1, uy: 0 }, w, h), w, h)
  onStep(0.4)
  const all = boxes(map, w, h).map((r) => ({ ...r, cx: ((r.cx + 0.5) * W) / w, cy: ((r.cy + 0.5) * H) / h, w: (r.w * W) / w, h: (r.h * H) / h, bend: r.bend && [r.bend[0], (r.bend[1] * w) / W] as [number, number] }))
  const tall = all.map((r) => Math.min(r.w, r.h)).sort((a, b) => a - b)[all.length >> 1] * 1.6
  // print that runs down the photo; a single letter or "1" is also higher than wide, but not longer than its neighbours are high
  const list = all.map((r) => r.h > r.w * 1.5 && r.h > tall ? quarter(r) : r)
  tell({ lines: list.map((r) => { const w = Math.abs(r.w * r.ux) + Math.abs(r.h * r.uy), h = Math.abs(r.w * r.uy) + Math.abs(r.h * r.ux); return { x: (r.cx - w / 2) / W, y: (r.cy - h / 2) / H, w: w / W, h: h / H } }) })
  const line = async (r: Rect, by: number): Promise<Line> => {
    const n = Math.max(48, Math.min(2400, Math.ceil((48 * WIDE * r.w) / r.h / 8) * 8)), l = await read[by](cut(img, r, n, 48), n)
    return { ...r, letters: l.map((x) => ({ ...x, t: ((x.t + 0.5) * 8) / n })), sure: mean(l) }
  }
  /** A stamp up the side of a pack can run up or down. The one read upside down gives only guesses.
   *  Never for the lines that tell which way up the photo is: read both ways, they would fit every way. */
  const upOrDown = async (r: Rect, by: number) => { const l = await line(r, by); if (r.uy < 0.7 || l.sure > 0.9) return l; const o = await line(half(r), by); return o.sure > l.sure ? o : l }
  /** All of them, shared between the readers. Two at a time each, so none waits for its next line. */
  const each = async (todo: Rect[], onLine = (_: Rect) => {}, read1 = line) => {
    const left = [...todo], out: Line[] = []
    await Promise.all([...read, ...read].map(async (_, i) => { for (let r; (r = left.shift());) { const l = await read1(r, i % read.length), at = list.indexOf(r); out.push(l); if (at >= 0) tell({ line: at, text: l.sure < 0.5 ? '' : l.letters.map((x) => x.c).join('') }); onLine(r) } }))
    return out
  }
  // is the photo the right way up? Try a few long lines both ways
  const side = (l: Rect[]) => l.reduce((n, r) => n + r.w, 0), down = side(list.filter((r) => r.uy > 0.7)) > side(list) / 2
  // only lines that run the way most of them do: an address up the side of the pack must not turn the page
  const long = list.filter((r) => r.uy > 0.7 === down && r.w < r.h * 15).sort((a, b) => b.w / b.h - a.w / a.h).slice(0, 5)
  const sure = (l: Line[]) => mean(l.flatMap((x) => x.letters))
  const read1 = await each(long), read2 = sure(read1) < 0.85 ? await each(long.map(half)) : []
  const over = sure(read2) > sure(read1), turn = down ? (over ? 1 : 3) : over ? 2 : 0, few = over ? read2 : read1
  if (turn && sure(few) > 0.8) { onStep(1); return toLook(few, turn) }
  const rest = list.filter((r) => !long.includes(r)), total = side(rest); let done = 0
  return toLook([...read1, ...await each(rest, (r) => { done += r.w; onStep(0.45 + (0.55 * done) / total) }, upOrDown)], turn)
}
type Model = { wasm: ArrayBuffer; model: ArrayBuffer; base: string }
type Lines = { x: Float32Array<ArrayBuffer>; w: number }
/** A second kind of worker, that only reads lines for the first one. */
function help(port: MessagePort) {
  let run: ReturnType<typeof open>, last: Promise<unknown> = Promise.resolve()
  port.onmessage = ({ data: d }: MessageEvent<Model | Lines>) => {
    if ('model' in d) { run = open(d.wasm, d.model, d.base); run.then(() => port.postMessage([]), (e) => port.postMessage(String(e))); return }
    last = last.then(async () => port.postMessage(decode(await (await run)(d.x, d.w, 48), LETTERS))).catch((e) => port.postMessage(String(e)))
  }
}
/** Answers come back in the order the questions were asked. */
function ask(port: MessagePort) {
  const waiting: { ok(l: Letter[]): void; no(e: Error): void }[] = []
  port.onmessage = ({ data: d }: MessageEvent<Letter[] | string>) => { const q = waiting.shift()!; if (typeof d === 'string') q.no(new Error(d)); else q.ok(d) }
  return (d: Model | Lines, give: Transferable[] = []) => new Promise<Letter[]>((ok, no) => { waiting.push({ ok, no }); port.postMessage(d, give) })
}
async function start({ base, side }: Begin, ports: readonly MessagePort[]) {
  const { wasm, find, read } = await load(base, (part) => say({ part })), asks = ports.map(ask)
  await Promise.all(asks.map((q) => q({ wasm, model: read, base })))
  if (!asks.length) { const f = await open(wasm, find, base), r = await open(wasm, read, base); return { side, find: f, read: [async (x: Float32Array, w: number) => decode(await r(x, w, 48), LETTERS)] } }
  return { side, find: await open(wasm, find, base), read: asks.map((q): Read => (x, w) => q({ x: x as Float32Array<ArrayBuffer>, w }, [x.buffer as ArrayBuffer])) }
}
const say = (n: News, port: { postMessage(m: News): void } = self) => port.postMessage(n)
let ready: ReturnType<typeof start>, last: Promise<unknown> = Promise.resolve()
self.onmessage = ({ data: d, ports }: MessageEvent<'' | Begin | Job>) => {
  if (d === '') return help(ports[0])
  if ('base' in d) { ready = start(d, ports); ready.then(() => say({ ready: true }), (e) => say({ error: String(e) })); return }
  last = last.then(async () => { const { side, find, read } = await ready; say({ look: await look(find, read, side, d, (part) => say({ part }, ports[0]), (seen) => say({ seen }, ports[0])) }, ports[0]) }).catch((e) => say({ error: String(e) }, ports[0]))
}
