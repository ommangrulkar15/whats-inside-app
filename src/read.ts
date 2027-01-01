// Turns a photo into text on this device. Nothing is uploaded.
import type { Close } from './data.ts'
import { middle, trouble, type Why } from './clear.ts'
import type { Reader, Seen, Word } from './reader.ts'
import { ALLERGENS, CHOICES, HEAD, addsUp, around, check, flatLabel, readNutrition, withTable, type Nutrition } from './engine.ts'
import { full, known, learn } from './codes.ts'
import type { Barcode, BarcodeNow } from './barcode.ts'
import { details, stampLeft } from './details.ts'
import { findMark } from './mark.ts'

type Box = { x: number; y: number; w: number; h: number }
async function picture(src: Blob | string) {
  const img = new Image()
  // onload, not decode(): browsers may pause decode() while the page is in the background
  await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('photo did not open')); img.src = typeof src === 'string' ? src : URL.createObjectURL(src) })
  return img
}
/** Gives the memory of a picture back at once. Phones run out before the browser gets round to it. */
const free = (c: HTMLCanvasElement) => { c.width = c.height = 0 }
const drop = (img: HTMLImageElement) => { if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src) }
/** The photo as pixels: turned by quarter turns, then cut to a part of itself. */
async function toCanvas(src: Blob | string, max: number, turn = 0, part: Box = { x: 0, y: 0, w: 1, h: 1 }, most = 2) {
  const img = await picture(src)
  const side = turn % 2 === 1, W = side ? img.naturalHeight : img.naturalWidth, H = side ? img.naturalWidth : img.naturalHeight, k = Math.min(max / Math.max(W * part.w, H * part.h), most)
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!
  c.width = Math.max(1, Math.round(W * part.w * k)); c.height = Math.max(1, Math.round(H * part.h * k))
  x.translate((W / 2 - part.x * W) * k, (H / 2 - part.y * H) * k); x.rotate((turn * Math.PI) / 2); x.scale(k, k); x.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2); x.resetTransform()
  drop(img)
  return c
}
/** `max` 768 for a front, the size the picture check was measured with. */
export const thumb = async (src: Blob | string, max = 640) => { const c = await toCanvas(src, max), url = c.toDataURL('image/webp', 0.74); free(c); return url }

/** Where a word is on the page we show, in parts of its width and height. */
export type Spot = Box & { text: string }
/** `page` is the photo the right way up and close to the print. `sure` is 0 to 100. */
/** Patches inside the print where the reader found only guesses, or shine. At most three, largest first. */
function unread(c: HTMLCanvasElement, all: Word[]): Box[] {
  const good = all.filter(clear); if (good.length < 8) return []
  const nx = 12, ny = 16, W = c.width / nx, H = c.height / ny, cell = (w: Word) => Math.min(ny - 1, Math.floor((w.bbox.y0 + w.bbox.y1) / 2 / H)) * nx + Math.min(nx - 1, Math.floor((w.bbox.x0 + w.bbox.x1) / 2 / W))
  const fine = new Set(good.map(cell)), bad = new Set(all.filter((w) => w.confidence < 45 && w.text.length > 1).map(cell).filter((k) => !fine.has(k)))
  // only where there is readable print around: a hand or a table is not a missing word
  const near = (k: number) => [-1, 1, -nx, nx].filter((d) => fine.has(k + d) && (Math.abs(d) > 1 || Math.floor((k + d) / nx) === Math.floor(k / nx))).length > 0
  const left = new Set([...bad].filter(near)), out: (Box & { n: number })[] = []
  for (const k of left) {
    const part = [k]; left.delete(k)
    for (let i = 0; i < part.length; i++) for (const d of [-1, 1, -nx, nx]) { const q = part[i] + d; if (left.has(q) && (Math.abs(d) > 1 || Math.floor(q / nx) === Math.floor(part[i] / nx))) { left.delete(q); part.push(q) } }
    const xs = part.map((q) => q % nx), ys = part.map((q) => Math.floor(q / nx)), x = Math.min(...xs), y = Math.min(...ys)
    out.push({ x: x / nx, y: y / ny, w: (Math.max(...xs) - x + 1) / nx, h: (Math.max(...ys) - y + 1) / ny, n: part.length })
  }
  return out.filter((b) => b.n > 1 && b.w * b.h < 0.3).sort((a, b) => b.n - a.n).slice(0, 3).map(({ n: _, ...b }) => b)
}
/** `date`: a photo of only the date and price. `front`: one quick look, for the name and the claims.
 *  People mix the sides up, so both are only a hint: a photo that shows the ingredients is always read in full. */
export type Photo = Blob | string | { src: Blob | string; date?: true; front?: true }
/** A photo that gave us little or nothing. `i` is its place in the list. `open`: the file did not open. `stop`: the phone gave up on it. `date`: no date on the date photo. `print`: too few words. */
export type Bad = { i: number; why: Why | 'open' | 'stop' | 'date' | 'print' }
/** What the wait can show. `photo` is the place in the list of the photo being read. */
export type See = (s: Seen | { page: string; photo: number }) => void
type Front = { name: string; text: string; star?: Close }
export type Reading = { /** the largest words, which are usually the name */ name: string; text: string; /** every look at the photos: its words, and how sure their weakest letter is */ looks: [string, number][][]; sure: number; words: Spot[]; page: string; zoom: { star?: Close; note?: Close }; /** patches with print that we could not read */ dim: Box[]; /** whole lines that were there but too unclear to use */ lost: number; /** what is wrong with the photo itself */ why: Why | null; /** which photo `page` is: the one with the ingredients, or the first */ at: number; /** the front, when one was among the photos */ front?: Front; /** which photo that was */ frontAt?: number; bad: Bad[] }
/** Letters in words the reader is confident about. Sideways or upside-down print gives almost none. */
const clear = (w: Word) => w.confidence > 65 && /^\W*[a-z]{3,}\W*$/i.test(w.text)
/** A box around the words that look like the ingredients and their warning, or null. */
export function listBox(words: Spot[]): Box | null {
  const l = words.filter((x) => /ingred|edients|contain|flour|sugar|solids|powder|\boil\b/i.test(x.text))
  if (l.length < 3) return null
  const x = Math.max(0, Math.min(...l.map((o) => o.x)) - 0.1), y = Math.max(0, Math.min(...l.map((o) => o.y)) - 0.06)
  return { x, y, w: Math.min(1 - x, Math.max(...l.map((o) => o.x + o.w)) - x + 0.06), h: Math.min(1 - y, Math.max(...l.map((o) => o.y + o.h)) - y + 0.06) }
}
/** The part of the photo around "MRP", "Pkd.", "Exp." and "see below", with room under it for the stamp. */
export function dateBox(words: Spot[], wide = false): Box | null {
  const all = words.filter((x) => /^\W*(?:m\.?r\.?p|packed|packing|pkd|pkg|exp(?:iry)?\b|mfd|mfg|batch|lot\b|usp|b\.?n\b|expiry|packaging|below|taxes|before\b)/i.test(x.text)).sort((a, b) => a.y - b.y)
  // the same words also stand in sentences far away. The stamp is where most of them are close together
  const l = all.map((o) => all.filter((q) => q.y >= o.y && q.y - o.y < 0.18)).sort((a, b) => b.length - a.length)[0] ?? []; if (l.length < 2 && !/before|expiry/i.test(l[0]?.text ?? '')) return null
  const x = Math.max(0, Math.min(...l.map((o) => o.x)) - 0.06), y = Math.max(0, Math.min(...l.map((o) => o.y)) - 0.03), r = Math.max(...l.map((o) => o.x + o.w)) + (wide ? 0.6 : 0.08), d = Math.max(...l.map((o) => o.y + o.h)) + 0.25
  return { x, y, w: r - x, h: d - y }
}
/** A strip with print that runs up the side of the pack, where many pouches have their stamp. In the photo as it is, before a turn. */
export function sideBox(words: Spot[], W: number, H: number): Box | null {
  const up = words.filter((o) => o.h * H > o.w * W * 1.5 && o.text.replace(/[^a-z\d]/gi, '').length > 2); if (!up.length) return null
  // the strip with the most of it
  const l = up.map((o) => up.filter((q) => Math.abs(q.x + q.w / 2 - o.x - o.w / 2) < 0.06)).sort((a, b) => b.reduce((n, q) => n + q.h, 0) - a.reduce((n, q) => n + q.h, 0))[0], x = Math.max(0, Math.min(...l.map((o) => o.x)) - 0.05), r = Math.min(1, Math.max(...l.map((o) => o.x + o.w)) + 0.05)
  return { x, y: 0, w: r - x, h: 1 }
}
/** The same part after one more quarter turn, clockwise. */
export const turned = (b: Box): Box => ({ x: 1 - b.y - b.h, y: b.x, w: b.h, h: b.w })
/** The part of the photo with the nutrition table, with room for its numbers, which stand to the right of the names. */
export function tableBox(words: Spot[]): Box | null {
  const l = words.filter((x) => /^\W*(?:energy|protein|carbohyd|total|satur|added|trans|sodium|cholest)[^,]*$/i.test(x.text))
  // the same words also stand in sentences. In the table the names start right under each other
  const under = (o: Spot) => l.filter((q) => Math.abs(q.x - o.x) < 0.05), c = l.map(under).sort((a, b) => b.length - a.length)[0] ?? []; if (c.length < 3) return null
  const x = Math.max(0, Math.min(...c.map((o) => o.x)) - 0.04), y = Math.max(0, Math.min(...c.map((o) => o.y)) - 0.05), r = Math.min(1, Math.max(...c.map((o) => o.x + o.w)) + 0.24), d = Math.min(1, Math.max(...c.map((o) => o.y + o.h)) + 0.05)
  return { x, y, w: r - x, h: d - y }
}
/** The few largest words. A name printed up the side of a box counts too, so size is the short side. */
export function nameOf(words: Word[]): string {
  const l = words.map((w) => ({ t: w.text.replace(/[^\p{L}\p{N}&'’-]/gu, ''), ok: w.confidence, s: Math.min(w.bbox.x1 - w.bbox.x0, w.bbox.y1 - w.bbox.y0), y: w.bbox.y0, x: w.bbox.x0 })).filter((w) => w.ok > 80 && /^\p{L}{3,}/u.test(w.t) && !/^(?:net|mrp|ingredients?|nutrition\w*|information|best|before|contains?)$/i.test(w.t))
  const top = Math.max(0, ...l.map((w) => w.s)), usual = l.map((w) => w.s).sort((a, b) => a - b)[l.length >> 1] ?? 0
  // on a side full of small print, only something really large is a name
  if (l.length > 25 && top < usual * 4) return ''
  const big = l.filter((w) => w.s > top * 0.42).sort((a, b) => b.s - a.s).slice(0, 4).sort((a, b) => a.y - b.y || a.x - b.x), seen = new Set<string>()
  return big.map((w) => (w.t === w.t.toUpperCase() ? w.t[0] + w.t.slice(1).toLowerCase() : w.t)).filter((t) => !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).join(' ')
}
/** Makes print stand out from a background of nearly the same colour: every spot is compared with what is around it. */
function lift(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!, W = c.width, H = c.height, im = g.getImageData(0, 0, W, H), a = im.data, L = new Float32Array(W * H), S = new Float64Array((W + 1) * (H + 1)), Q = new Float64Array((W + 1) * (H + 1)), T = Math.round(Math.max(W, H) / 12)
  for (let v = 0; v < H; v++) { let s1 = 0, s2 = 0; for (let u = 0; u < W; u++) { const o = v * W + u, z = (L[o] = 0.3 * a[o * 4] + 0.59 * a[o * 4 + 1] + 0.11 * a[o * 4 + 2]); s1 += z; s2 += z * z; S[(v + 1) * (W + 1) + u + 1] = S[v * (W + 1) + u + 1] + s1; Q[(v + 1) * (W + 1) + u + 1] = Q[v * (W + 1) + u + 1] + s2 } }
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const x0 = Math.max(0, u - T), x1 = Math.min(W, u + T), y0 = Math.max(0, v - T), y1 = Math.min(H, v + T), n = (x1 - x0) * (y1 - y0), sum = (B: Float64Array) => B[y1 * (W + 1) + x1] - B[y0 * (W + 1) + x1] - B[y1 * (W + 1) + x0] + B[y0 * (W + 1) + x0], mean = sum(S) / n, dev = Math.sqrt(Math.max(1, sum(Q) / n - mean * mean)), o = (v * W + u) * 4
    a[o] = a[o + 1] = a[o + 2] = 128 + ((L[v * W + u] - mean) / Math.max(6, dev)) * 45
  }
  g.putImageData(im, 0, 0)
}
/** Words the reader saw a star behind. It tells * from ®, ™ and © by itself. */
const starred = (words: Word[]) => words.filter((w) => w.confidence > 50 && /[a-z]{3,}\*$/i.test(w.text))
/** A square of the photo around a point, small enough to keep with the pack. */
function close(c: HTMLCanvasElement, x: number, y: number, size: number): Close {
  const o = document.createElement('canvas'); o.width = o.height = 260
  o.getContext('2d')!.drawImage(c, x - size / 2, y - size / 2, size, size, 0, 0, 260, 260)
  return { src: o.toDataURL('image/webp', 0.8), x: x / c.width, y: y / c.height }
}
/** `first`, and those lines of `rest` that name a food, or hold a stamp, that `first` lost. */
const merge = (first: string, rest: string) => [...new Set([first, ...rest.split('\n').filter((l) => [...ALLERGENS, ...CHOICES].some((a) => check(l, a) && !check(first, a))), ...stampLeft(first, rest)])].join('\n')
/** The page as the reader sees it, for the person who waits. */
const small = (c: HTMLCanvasElement) => { const k = Math.min(1, 900 / Math.max(c.width, c.height)), o = document.createElement('canvas'); o.width = c.width * k; o.height = c.height * k; o.getContext('2d')!.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/webp', 0.7) }
/** One reader, kept for the next photo of the same pack and then let go. It holds a lot of memory, and phones close apps that do. */
let awake: Promise<Reader> | undefined, busy = 0, sleep: ReturnType<typeof setTimeout> | undefined
const shut = () => { clearTimeout(sleep); void awake?.then((r) => r.close(), () => {}); awake = undefined }
const reader = (onStep: () => void) => (awake ??= import('./reader.ts').then((m) => m.openReader(onStep, closed())).catch((e) => { awake = undefined; throw e }))
/** Still set when the app opens: the phone ran out of memory in the middle of a photo. From then on we read the light way. */
const HALF = 'whats-inside-reading', LIGHT = 'whats-inside-light-2' // the first one was also set by a lost connection, and then stayed
const mark = (on: boolean) => { try { if (on) localStorage.setItem(HALF, '1'); else localStorage.removeItem(HALF) } catch { /* no light mode then */ } }
const closed = () => { try { return !!localStorage.getItem(LIGHT) } catch { return false } }
// leaving the page is not a crash
addEventListener('pagehide', () => mark(false))
/** True once, on the first start after a photo closed the app. */
export const wasCut = () => { try { const x = !!localStorage.getItem(HALF); if (x) { localStorage.setItem(LIGHT, '1'); mark(false) } return x } catch { return false } }
/** Enough of a list to be the side that matters, whatever the person called it. */
const isBack = (t: string) => HEAD.test(t) && (flatLabel(t).items.length > 2 || /\bcontains?\b/i.test(t))
/** The reader itself failed, not the photo. */
class Broke extends Error {}
/** This long without any sign of life. The slowest step we measured took 7 seconds on a computer slowed 7 times. */
const STALL = 60000
export async function readPhotos(photos: Photo[], onStep: (done: number) => void, stop: AbortSignal, see?: See): Promise<Reading> {
  clearTimeout(sleep); busy++; mark(true)
  let over = false, pass = 0, idle = 0, was = Date.now(), broke = 0, giveUp = (_: Error) => {}
  // a phone that sleeps, or shows another app, stops this clock too: only time in which we really waited counts
  const tick = setInterval(() => { const now = Date.now(); idle += Math.min(now - was, 2000); was = now; if (idle > STALL) giveUp(new Broke('reading stalled')) }, 1000)
  const alive = () => { idle = 0 }, halt = () => giveUp(new DOMException('stopped', 'AbortError')); stop.addEventListener('abort', halt)
  const within = <T,>(p: Promise<T>) => new Promise<T>((ok, no) => { giveUp = no; alive(); if (stop.aborted) halt(); p.then(ok, no) })
  // we do not know how many looks a photo needs, so each one fills half of what is left
  // news still on its way when we stopped must not bring the reading screen back
  const step = (n: number) => { alive(); if (!over) onStep(1 - 0.5 ** (pass + n)) }
  const bad: Bad[] = [], out: string[] = [], sides: { i: number; text: string; sure: number; many: boolean; lost: number; back: boolean; front: Front }[] = [], hunts: (() => Promise<void>)[] = []
  let words: Spot[] = [], page = '', at = 0, zoom: Reading['zoom'] = {}, name = '', dim: Box[] = [], why: Why | null = null, front: Front | undefined, frontAt: number | undefined, first: unknown
  let used: HTMLCanvasElement[] = []; const looks: Reading['looks'] = []
  const tidyUp = () => { used.forEach(free); used = [] }
  const look = async (i: number, f: Blob | string, max: number, turn: number, part?: Box, faint = false) => {
    const w = await within(reader(alive)).catch((e) => { throw stop.aborted || e instanceof Broke || /fetch|network|load failed|\.gz \d/i.test(String(e?.message ?? e)) ? e : new Broke(String(e)) }), c = await within(toCanvas(f, max, turn, part)); used.push(c); if (faint) lift(c); if (see) see({ page: small(c), photo: i })
    const data = await within(w.recognize(c, step, (s) => { alive(); if (!over) see?.(s) })).catch((e) => { throw stop.aborted || e instanceof Broke ? e : new Broke(String(e?.message ?? e)) }), all = data.words
    pass++; looks.push(all.map((w) => [w.text, Math.round(w.low)]))
    // a line we are unsure of still counts when it may be about an allergy: the rules ask about odd words
    const maybe = data.lost.filter((l) => /cont|trace|aller|may /i.test(l) || ALLERGENS.some((a) => check(l, a)))
    return { c, turn, lie: data.turn, all, lost: data.lost.length, text: [data.text, ...maybe].join('\n'), sure: data.confidence, good: all.filter(clear).reduce((n, x) => n + x.text.length, 0) }
  }
  const spots = ({ c, all }: { c: HTMLCanvasElement; all: Word[] }): Spot[] => all.map(({ text, bbox: o }) => ({ text, x: o.x0 / c.width, y: o.y0 / c.height, w: (o.x1 - o.x0) / c.width, h: (o.y1 - o.y0) / c.height }))
  // measured on the photo as it was taken, not on our enlarged copy
  const wrong = async (f: Blob | string) => { const o = await picture(f), y = trouble(middle(o, o.naturalWidth, o.naturalHeight)); drop(o); return y }
  const letters = (t: string) => t.replace(/[^a-z]/gi, '').length
  const read = async (p: Photo, i: number) => {
    const kind = typeof p === 'object' && 'src' in p ? p : undefined, f = kind ? kind.src : p as Blob | string
    if (kind?.front) {
      let r = await look(i, f, 1400, 0); if (r.lie) r = await look(i, f, 1400, r.lie)
      if (!isBack(r.text)) {
        const s = starred(r.all)[0]?.bbox; front = { name: nameOf(r.all), text: r.text, ...(s && { star: close(r.c, s.x1, s.y0 + (s.y1 - s.y0) * 0.3, Math.max(60, (s.y1 - s.y0) * 2.4)) }) }; frontAt = i
        if (letters(r.text) < 3) { const y = await wrong(f); if (y) bad.push({ i, why: y }) }
        return
      }
    }
    if (kind?.date) {
      // the print may be grey on black, or run up the side: as it is first, then with the faint parts made strong
      let r = await look(i, f, 1600, 0); if (r.lie) r = await look(i, f, 1600, r.lie)
      if (!isBack(r.text)) {
        const plain = r.text; if (!details(plain).useBy) r = await look(i, f, 1600, r.turn, undefined, true)
        out.push(`${plain}\n${r.text}`); if (!page) { page = r.c.toDataURL('image/webp', 0.85); words = spots(r); at = i }
        if (!details(out.at(-1)!).useBy) bad.push({ i, why: 'date' })
        return
      }
    }
    let best = await look(i, f, 2200, 0)
    // the pack was lying on its side, or upside down
    if (best.lie) { best = await look(i, f, 2200, best.lie); if (best.lie) best.sure = 0 }
    // print that fills only a small part of the photo is read again, larger. Each look costs a phone many seconds, so only then
    const seen = best.all.filter(clear), edge = (k: 'x0' | 'x1' | 'y0' | 'y1', q: number) => { const l = seen.map((x) => x.bbox[k]).sort((a, b) => a - b); return l[Math.round((l.length - 1) * q)] }
    const whole = { words: spots(best), W: best.c.width, H: best.c.height }; let text = best.text, part: Box = { x: 0, y: 0, w: 1, h: 1 }
    if (seen.length > 7) {
      const { width: W, height: H } = best.c, x0 = Math.max(0, edge('x0', 0.03) / W - 0.12), y0 = Math.max(0, edge('y0', 0.03) / H - 0.04), x1 = Math.min(1, edge('x1', 0.97) / W + 0.12), y1 = Math.min(1, edge('y1', 0.97) / H + 0.04)
      // a line of the first look stays when it names a food the closer look lost
      if ((x1 - x0) * (y1 - y0) < 0.4) { const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, near = await look(i, f, 2400, best.turn, box); if (near.good >= best.good * 0.8) { text = merge(near.text, best.text); part = box; best = near } }
    }
    const { turn } = best, at01 = spots(best), list = best.sure < 85 ? listBox(at01) : null, inside = (b: Box): Box => { const x = part.x + b.x * part.w, y = part.y + b.y * part.h; return { x, y, w: Math.min(1 - x, b.w * part.w), h: Math.min(1 - y, b.h * part.h) } }
    // packs print in columns, and reading straight across mixes them: look at the ingredients alone.
    // `sure` stays that of the wider look, because a warning may be printed outside this box
    if (list && list.w * list.h < 0.7) text = merge((await look(i, f, 2400, turn, inside(list))).text, text)
    const found = starred(best.all)
    // the numbers check each other. If they do not add up, or one is missing, the table alone is read again, larger
    const nut = readNutrition(text), table = !addsUp(readNutrition(sides.map((x) => x.text).join('\n'))) && nut.kcal !== undefined && !addsUp(nut) ? tableBox(at01) : null
    if (table && table.w * table.h < 0.8) text = withTable(text, (await look(i, f, 1800, turn, inside(table))).text)
    const s = found[0]?.bbox, n = best.all.find((w) => /^[*^†‡][A-Za-z]{2,}/.test(w.text))?.bbox, star = s && close(best.c, s.x1, s.y0 + (s.y1 - s.y0) * 0.3, Math.max(60, (s.y1 - s.y0) * 2.4)), back = isBack(text), called = nameOf(best.all)
    const y = best.sure < 75 || letters(text) < 15 || back || !page ? await wrong(f) : null
    // another side of a bottle may hold only a picture. That is not print we failed to read
    const many = best.all.length > 8, side = { i, text, sure: best.sure, many, lost: best.lost, back, front: { name: called, text, star } }; sides.push(side)
    if (letters(text) < 15 ? y === 'dark' || y === 'blur' : best.sure < 75 && many) bad.push({ i, why: y ?? 'print' })
    name ||= called
    if (!page || (back && !sides.some((x) => x.back && x.i === at))) {
      page = best.c.toDataURL('image/webp', 0.85); words = at01; dim = unread(best.c, best.all); why = y; at = i; zoom = { ...(star && { star }), ...(n && { note: close(best.c, n.x0 + (n.y1 - n.y0) * 4, (n.y0 + n.y1) / 2, Math.max(80, (n.y1 - n.y0) * 10)) }) }
    }
    // the date and the price are often in a box of their own, faint and small. Look there again, closer,
    // but only when no photo has them. The last try is wider: on some packs the price stands far to the right of its name
    hunts.push(async () => { for (const [faint, box] of [[false, dateBox(at01)], [false, dateBox(at01, true)], [true, dateBox(at01, true)]] as const) {
      const has = details([...sides.map((x) => x.text), ...out].join('\n')); if (!box || (has.useBy && has.mrp !== undefined)) return
      const near = await look(i, f, 1500, turn, inside(box), faint), more = details(near.text); tidyUp()
      if ((!has.useBy && more.useBy) || (!has.packed && more.packed) || (has.mrp === undefined && more.mrp !== undefined)) side.text += `\n${near.text}`
    }
      // still no date: the stamp may run up the side, too small to be found in the whole photo
      if (details([...sides.map((x) => x.text), ...out].join('\n')).useBy) return
      const strip = sideBox(whole.words, whole.W, whole.H); if (!strip) return
      const box = turned(strip); let up = await look(i, f, 2000, (turn + 1) % 4, box); if (up.lie === 2) up = await look(i, f, 2000, (turn + 3) % 4, turned(turned(box)))
      const more = details(up.text); if (more.useBy || more.packed || more.mrp !== undefined) side.text += `\n${up.text}`; tidyUp()
    })
  }
  try {
    for (const [i, p] of photos.entries()) for (let again = false; ; again = true) {
      try { await read(p, i); break } catch (e) {
        if (stop.aborted) throw e
        first ??= e
        // one photo that does not open never costs the others. Without the reader nothing can be read, so what we have is all there is
        if (!(e instanceof Broke)) { if (!awake && !page && !front) throw e; bad.push({ i, why: awake ? 'open' : 'stop' }); break }
        // a reader that stopped is let go, and a lighter one tries the same photo once more
        shut(); try { localStorage.setItem(LIGHT, '1') } catch { /* stays as it was */ }
        if (again || ++broke > 2) { bad.push({ i, why: 'stop' }); break }
      } finally { tidyUp() }
    }
    if (!page && !front) throw first
    for (const h of hunts) try { await h() } catch (e) { if (stop.aborted) throw e; if (e instanceof Broke) { shut(); break } } finally { tidyUp() }
    // the photo called front was the back, so the one called back is most likely the front
    const swap = !front && sides.length > 1 && !sides[0].back && sides.some((x) => x.back && isFront(photos[x.i])) ? sides[0] : undefined, count = sides.filter((x) => x !== swap)
    if (swap) { front = swap.front; frontAt = swap.i }
    const all = around(sides.map((x) => x.text)), dated = !!details([all, ...out].join('\n')).useBy
    return { text: [all, ...out].join('\n'), looks, sure: Math.min(100, ...count.filter((x) => x.i === at || x.many).map((x) => x.sure)), words, page, zoom, name, dim, lost: count.reduce((n, x) => n + x.lost, 0), why, at, front, frontAt, bad: bad.filter((x) => x.i !== swap?.i && (x.why !== 'date' || !dated)) }
  } catch (e) { if (busy < 2) shut(); throw e } finally { over = true; clearInterval(tick); stop.removeEventListener('abort', halt); if (!--busy) { mark(false); clearTimeout(sleep); sleep = setTimeout(shut, 4000) } }
}
const isFront = (p: Photo) => typeof p === 'object' && 'src' in p && !!p.front

/** The veg or non-veg mark on any of these photos, with a picture of it. */
export async function seeMark(files: Blob[]): Promise<{ mark: 'veg' | 'nonveg'; markPic: string } | undefined> {
  // brown print can look like a mark by chance, a green one hardly can, and no pack prints both: so green on any side settles it
  let brown: { mark: 'veg' | 'nonveg'; markPic: string } | undefined
  for (const f of files) {
    const c = await toCanvas(f, 2000, 0, undefined, 1), m = findMark(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, c.width, c.height)
    const got = m && { mark: m.mark, markPic: close(c, m.x, m.y, m.size * 1.7).src }; free(c)
    if (got?.mark === 'veg') return got
    brown ??= got ?? undefined
  }
  return brown
}
type Find = InstanceType<typeof import('barcode-detector/ponyfill').BarcodeDetector>
const LINES = { formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as ('ean_13' | 'ean_8' | 'upc_a' | 'upc_e')[] }
let own: Promise<Find | undefined> | undefined, ours: Promise<Find> | undefined
/** The browser's own reader where it has one. */
const theirs = async () => {
  const D = (window as unknown as { BarcodeDetector?: typeof import('barcode-detector/ponyfill').BarcodeDetector }).BarcodeDetector; if (!D) return
  // asking for a kind the browser does not know stops it, so it only gets the kinds it has
  const has = await D.getSupportedFormats().catch(() => [] as string[]) as string[]; return has.includes('ean_13') ? new D({ formats: LINES.formats.filter((f) => has.includes(f)) }) : undefined
}
/** Ours, for iPhones, and for browsers whose own reader says it works and then does not. */
const load = async () => {
  const [m, { default: file }] = await Promise.all([import('barcode-detector/ponyfill'), import('zxing-wasm/reader/zxing_reader.wasm?url')])
  m.prepareZXingModule({ overrides: { locateFile: () => file } }); return new m.BarcodeDetector(LINES)
}
async function lines(c: HTMLCanvasElement) {
  const d = await (own ??= theirs())
  if (d) try { return await Promise.race([d.detect(c), new Promise<never>((_, no) => setTimeout(() => no(new Error('no answer')), 5000))]) } catch { own = Promise.resolve(undefined) }
  return (await (ours ??= load().catch((e) => { ours = undefined; throw e }))).detect(c)
}
export async function readBarcode(f: Blob): Promise<string | null> {
  // on a photo of a whole pack the lines are very thin, so it is tried once more, larger
  for (const size of [1600, 3200]) { const c = await toCanvas(f, size); try { const r = await lines(c); if (r[0]) return full(r[0].rawValue, r[0].format === 'upc_e') } finally { free(c) } }
  return null
}
export type Coded = { code?: string; barcode: Barcode; web?: WebPack | null }
/** Asks the free public list about a number, and always says how that ended. */
export async function askList(code: string, on: boolean): Promise<Coded> {
  if (!on) return { code, barcode: 'off' }
  if (!navigator.onLine) return { code, barcode: 'offline' }
  try { const web = await lookUp(code); return { code, web, barcode: web ? 'listed' : 'unlisted' } } catch { return { code, barcode: 'offline' } }
}
/** Looks for a barcode on every photo until one has it, then asks the list. `typed` is a number the person gave before. */
export async function findCode(files: Blob[], typed: string | undefined, on: boolean, tell: (s: BarcodeNow, code?: string) => void): Promise<Coded> {
  tell('looking'); let code: string | null | undefined
  for (const f of files) if ((code = await readBarcode(f).catch(() => null))) break
  if (!(code ||= typed)) { tell('none'); return { barcode: 'none' } }
  tell('found', code); const r = await askList(code, on); tell(r.barcode, code); return r
}
export type WebPack = { name: string; text: string; nut: Nutrition; grams?: number; img?: string; updated?: string }
export type Near = { code: string; name: string; brand: string; size?: string }
/** The same free list, searched by the words someone typed. For packs whose own barcode is missing there. */
export async function searchName(words: string): Promise<Near[]> {
  const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(words)}&page_size=8&fields=code,product_name,brands,quantity`); if (!r.ok) throw new Error('search ' + r.status)
  const text = (x: unknown) => (typeof x === 'string' ? x.slice(0, 80) : '')
  return ((await r.json()).hits ?? []).map((h: Record<string, unknown>) => ({ code: text(h.code), name: text(h.product_name), brand: text(Array.isArray(h.brands) ? h.brands[0] : h.brands).replace(/^\w\w:/, ''), size: text(h.quantity) || undefined })).filter((h: Near) => h.code && h.name)
}
/** What the free public list says. The answer is kept on this phone, so the same pack is not asked about again. */
export async function lookUp(short: string): Promise<WebPack | null> {
  const code = full(short), kept = known(code); if (kept !== undefined) return kept
  const web = await ask(code); learn(code, web); return web
}
/** Open Food Facts, API version 3: https://openfoodfacts.github.io/openfoodfacts-server/api/ Only the barcode number is sent. */
async function ask(code: string): Promise<WebPack | null> {
  const r = await fetch(`https://world.openfoodfacts.org/api/v3/product/${encodeURIComponent(code)}?fields=product_name,brands,product_quantity,ingredients_text_en,ingredients_text,allergens_tags,traces_tags,nutriments,image_front_small_url,last_modified_t`)
  if (r.status === 404) return null
  if (!r.ok) throw new Error('lookup ' + r.status)
  const j = await r.json(), p = j.product
  if (!p || !(p.product_name || p.ingredients_text)) return null
  const tags = (a?: string[]) => (a ?? []).map((x) => x.replace(/^\w\w:/, '').replace(/-/g, ' ')).join(', ')
  const n = p.nutriments ?? {}, v = (k: string) => (typeof n[k + '_100g'] === 'number' ? n[k + '_100g'] as number : undefined)
  const nut: Nutrition = { kcal: v('energy-kcal'), sugar: v('sugars'), added: v('added-sugars'), fat: v('fat'), satfat: v('saturated-fat'), carbs: v('carbohydrates'), protein: v('proteins'), fibre: v('fiber'), sodium: v('sodium') === undefined ? undefined : v('sodium')! * 1000 }
  for (const k in nut) if (nut[k as keyof Nutrition] === undefined) delete nut[k as keyof Nutrition]
  const ing = p.ingredients_text_en || p.ingredients_text || ''
  return {
    name: [p.product_name, p.brands?.split(',')[0]].filter(Boolean).join(', ') || 'Unnamed pack', nut, grams: +p.product_quantity || undefined, img: p.image_front_small_url, updated: p.last_modified_t ? new Date(p.last_modified_t * 1000).toISOString().slice(0, 10) : undefined,
    text: [ing && `Ingredients: ${ing}.`, p.allergens_tags?.length && `Contains ${tags(p.allergens_tags)}.`, p.traces_tags?.length && `May contain ${tags(p.traces_tags)}.`].filter(Boolean).join(' '),
  }
}
