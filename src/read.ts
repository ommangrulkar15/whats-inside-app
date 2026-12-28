// Turns a photo into text on this device. Nothing is uploaded.
import type { Close } from './data.ts'
import { middle, trouble, type Why } from './clear.ts'
import type { Reader, Seen, Word } from './reader.ts'
import { ALLERGENS, CHOICES, addsUp, around, check, readNutrition, withTable, type Nutrition } from './engine.ts'
import { details } from './details.ts'
import { findMark } from './mark.ts'

type Box = { x: number; y: number; w: number; h: number }
async function picture(src: Blob | string) {
  const img = new Image()
  // onload, not decode(): browsers may pause decode() while the page is in the background
  await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('photo did not open')); img.src = typeof src === 'string' ? src : URL.createObjectURL(src) })
  return img
}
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
export const thumb = async (src: Blob | string, max = 640) => (await toCanvas(src, max)).toDataURL('image/webp', 0.74)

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
/** `date`: a photo of only the date and price. `front`: one quick look, for the name and the claims. */
export type Photo = Blob | string | { src: Blob | string; date?: true; front?: true }
export type Reading = { /** the largest words, which are usually the name */ name: string; text: string; sure: number; words: Spot[]; page: string; zoom: { star?: Close; note?: Close }; /** patches with print that we could not read */ dim: Box[]; /** whole lines that were there but too unclear to use */ lost: number; /** what is wrong with the photo itself */ why: Why | null }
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
  const l = words.filter((x) => /^\W*(?:m\.?r\.?p|packed|pkd|pkg|exp(?:iry)?\b|mfd|mfg|batch|lot\b|usp|b\.?n\b|expiry|packaging|below|taxes)/i.test(x.text)); if (l.length < 2) return null
  const x = Math.max(0, Math.min(...l.map((o) => o.x)) - 0.06), y = Math.max(0, Math.min(...l.map((o) => o.y)) - 0.03), r = Math.min(1, Math.max(...l.map((o) => o.x + o.w)) + (wide ? 0.26 : 0.08)), d = Math.min(1, Math.max(...l.map((o) => o.y + o.h)) + 0.2)
  return { x, y, w: r - x, h: d - y }
}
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
/** `first`, and those lines of `rest` that name a food `first` lost. */
const merge = (first: string, rest: string) => [first, ...rest.split('\n').filter((l) => [...ALLERGENS, ...CHOICES].some((a) => check(l, a) && !check(first, a)))].join('\n')
/** The page as the reader sees it, for the person who waits. */
const small = (c: HTMLCanvasElement) => { const k = Math.min(1, 900 / Math.max(c.width, c.height)), o = document.createElement('canvas'); o.width = c.width * k; o.height = c.height * k; o.getContext('2d')!.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/webp', 0.7) }
/** One reader, kept for the next photo of the same pack and then let go. It holds a lot of memory, and phones close apps that do. */
let awake: Promise<Reader> | undefined, busy = 0, sleep: ReturnType<typeof setTimeout> | undefined
const shut = () => { clearTimeout(sleep); void awake?.then((r) => r.close(), () => {}); awake = undefined }
const reader = (onStep: () => void) => (awake ??= import('./reader.ts').then((m) => m.openReader(onStep, closed())).catch((e) => { awake = undefined; throw e }))
/** Still set when the app opens: the phone ran out of memory in the middle of a photo. From then on we read the light way. */
const HALF = 'whats-inside-reading', LIGHT = 'whats-inside-light'
const mark = (on: boolean) => { try { if (on) localStorage.setItem(HALF, '1'); else localStorage.removeItem(HALF) } catch { /* no light mode then */ } }
const closed = () => { try { return !!localStorage.getItem(LIGHT) } catch { return false } }
// leaving the page is not a crash
addEventListener('pagehide', () => mark(false))
/** True once, on the first start after a photo closed the app. */
export const wasCut = () => { try { const x = !!localStorage.getItem(HALF); if (x) { localStorage.setItem(LIGHT, '1'); mark(false) } return x } catch { return false } }
export async function readPhotos(photos: Photo[], onStep: (done: number) => void, stop: AbortSignal, see?: (s: Seen | { page: string }) => void): Promise<Reading> {
  clearTimeout(sleep); busy++; mark(true)
  let pass = 0, last = Date.now()
  // stop when asked, or when nothing has moved for 40 seconds
  let tick: ReturnType<typeof setInterval> | undefined
  const ended = new Promise<never>((_, no) => { stop.addEventListener('abort', () => no(new DOMException('stopped', 'AbortError'))); tick = setInterval(() => Date.now() - last > 40000 && no(new Error('reading stalled')), 1000) })
  // we do not know how many looks a photo needs, so each one fills half of what is left
  const step = (n: number) => { last = Date.now(); onStep(1 - 0.5 ** (pass + n)) }, making = reader(() => { last = Date.now() })
  const work = async (): Promise<Reading> => {
    const w = await making, out: string[] = [], sides: string[] = []; let sure = 100, words: Spot[] = [], page = '', zoom: Reading['zoom'] = {}, name = '', dim: Box[] = [], lost = 0, why: Why | null = null
    const look = async (f: Blob | string, max: number, turn: number, part?: Box, faint = false) => {
      const c = await toCanvas(f, max, turn, part); if (faint) lift(c); if (see) see({ page: small(c) })
      const data = await w.recognize(c, step, see), all = data.words
      pass++
      // a line we are unsure of still counts when it may be about an allergy: the rules ask about odd words
      const maybe = data.lost.filter((l) => /cont|trace|aller|may /i.test(l) || ALLERGENS.some((a) => check(l, a)))
      return { c, turn, lie: data.turn, all, lost: data.lost.length, text: [data.text, ...maybe].join('\n'), sure: data.confidence, good: all.filter(clear).reduce((n, x) => n + x.text.length, 0) }
    }
    const spots = ({ c, all }: { c: HTMLCanvasElement; all: Word[] }): Spot[] => all.map(({ text, bbox: o }) => ({ text, x: o.x0 / c.width, y: o.y0 / c.height, w: (o.x1 - o.x0) / c.width, h: (o.y1 - o.y0) / c.height }))
    for (const p of photos) {
      const kind = typeof p === 'object' && 'src' in p ? p : undefined, f = kind ? kind.src : p as Blob | string, only = kind?.date
      if (kind?.front) {
        let r = await look(f, 1400, 0); if (r.lie) r = await look(f, 1400, r.lie)
        const s = starred(r.all)[0]?.bbox; out.push(r.text); name = nameOf(r.all); page = r.c.toDataURL('image/webp', 0.85); if (s) zoom.star = close(r.c, s.x1, s.y0 + (s.y1 - s.y0) * 0.3, Math.max(60, (s.y1 - s.y0) * 2.4))
        continue
      }
      if (only) {
        // the print may be grey on black, or run up the side: as it is first, then with the faint parts made strong
        let r = await look(f, 1600, 0); if (r.lie) r = await look(f, 1600, r.lie)
        const plain = r.text; if (!details(plain).useBy) r = await look(f, 1600, r.turn, undefined, true)
        out.push(`${plain}\n${r.text}`); if (!page) { page = r.c.toDataURL('image/webp', 0.85); words = spots(r) }
        continue
      }
      let best = await look(f, 2200, 0)
      // the pack was lying on its side, or upside down
      if (best.lie) { best = await look(f, 2200, best.lie); if (best.lie) best.sure = 0 }
      // print that fills only a small part of the photo is read again, larger. Each look costs a phone many seconds, so only then
      const seen = best.all.filter(clear), at = (k: 'x0' | 'x1' | 'y0' | 'y1', q: number) => { const l = seen.map((x) => x.bbox[k]).sort((a, b) => a - b); return l[Math.round((l.length - 1) * q)] }
      let text = best.text, part: Box = { x: 0, y: 0, w: 1, h: 1 }
      if (seen.length > 7) {
        const { width: W, height: H } = best.c, x0 = Math.max(0, at('x0', 0.03) / W - 0.12), y0 = Math.max(0, at('y0', 0.03) / H - 0.04), x1 = Math.min(1, at('x1', 0.97) / W + 0.12), y1 = Math.min(1, at('y1', 0.97) / H + 0.04)
        // a line of the first look stays when it names a food the closer look lost
        if ((x1 - x0) * (y1 - y0) < 0.4) { const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, near = await look(f, 2400, best.turn, box); if (near.good >= best.good * 0.8) { text = merge(near.text, best.text); part = box; best = near } }
      }
      const at01 = spots(best), list = best.sure < 85 ? listBox(at01) : null
      // packs print in columns, and reading straight across mixes them: look at the ingredients alone.
      // `sure` stays that of the wider look, because a warning may be printed outside this box
      if (list && list.w * list.h < 0.7) text = merge((await look(f, 2400, best.turn, { x: part.x + list.x * part.w, y: part.y + list.y * part.h, w: list.w * part.w, h: list.h * part.h })).text, text)
      const found = starred(best.all)
      // the date and the price are often in a box of their own, faint and small. Look there again, closer
      const has = details([...sides, text].join('\n')), missing = !has.useBy || !has.mrp
      // the last try is wider: on some packs the price stands far to the right of its name
      if (missing) for (const [faint, box] of [[false, dateBox(at01)], [true, dateBox(at01)], [false, dateBox(at01, true)]] as const) { if (!box) break; const near = await look(f, 1500, best.turn, { x: part.x + box.x * part.w, y: part.y + box.y * part.h, w: box.w * part.w, h: box.h * part.h }, faint); const more = details(near.text); if ((!has.useBy && more.useBy) || (!has.mrp && more.mrp)) { text += `\n${near.text}`; break } }
      // the numbers check each other. If they do not add up, or one is missing, the table alone is read again, larger
      const nut = readNutrition(text), table = !addsUp(readNutrition(sides.join('\n'))) && nut.kcal !== undefined && !addsUp(nut) ? tableBox(at01) : null
      if (table && table.w * table.h < 0.8) text = withTable(text, (await look(f, 1800, best.turn, { x: part.x + table.x * part.w, y: part.y + table.y * part.h, w: table.w * part.w, h: table.h * part.h })).text)
      // another side of a bottle may hold only a picture. That is not print we failed to read
      sides.push(text); if (sides.length < 2 || best.all.length > 8) sure = Math.min(sure, best.sure); lost += best.lost
      if (!page) { 
        page = best.c.toDataURL('image/webp', 0.85); words = at01; name = nameOf(best.all); dim = unread(best.c, best.all)
        // measured on the photo as it was taken, not on our enlarged copy
        const o = await picture(f); why = trouble(middle(o, o.naturalWidth, o.naturalHeight)); drop(o)
        const s = found[0]?.bbox, n = best.all.find((w) => /^[*^†‡][A-Za-z]{2,}/.test(w.text))?.bbox
        if (s) zoom.star = close(best.c, s.x1, s.y0 + (s.y1 - s.y0) * 0.3, Math.max(60, (s.y1 - s.y0) * 2.4))
        if (n) zoom.note = close(best.c, n.x0 + (n.y1 - n.y0) * 4, (n.y0 + n.y1) / 2, Math.max(80, (n.y1 - n.y0) * 10))
      }
    }
    return { text: [around(sides), ...out].join('\n'), sure, words, page, zoom, name, dim, lost, why }
  }
  try { return await Promise.race([work(), ended]) } catch (e) { if (busy < 2) shut(); if (!stop.aborted) try { localStorage.setItem(LIGHT, '1') } catch { /* stays as it was */ } throw e } finally { clearInterval(tick); if (!--busy) { mark(false); clearTimeout(sleep); sleep = setTimeout(shut, 4000) } }
}

/** The veg or non-veg mark on any of these photos, with a picture of it. */
export async function seeMark(files: Blob[]): Promise<{ mark: 'veg' | 'nonveg'; markPic: string } | undefined> {
  for (const f of files) {
    const c = await toCanvas(f, 2000, 0, undefined, 1), m = findMark(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, c.width, c.height)
    if (m) return { mark: m.mark, markPic: close(c, m.x, m.y, m.size * 1.7).src }
  }
}
/** The browser's own reader where it has one. iPhones do not, so they load ours. */
async function detector() {
  const own = (window as unknown as { BarcodeDetector?: typeof import('barcode-detector/ponyfill').BarcodeDetector }).BarcodeDetector
  if (own && (await own.getSupportedFormats().catch(() => [] as string[]) as string[]).includes('ean_13')) return own
  const [m, { default: file }] = await Promise.all([import('barcode-detector/ponyfill'), import('zxing-wasm/reader/zxing_reader.wasm?url')])
  m.prepareZXingModule({ overrides: { locateFile: () => file } })
  return m.BarcodeDetector
}
export async function readBarcode(f: Blob): Promise<string | null> {
  const D = await detector(), find = new D({ formats: ['ean_13', 'ean_8', 'upc_a'] })
  // on a photo of a whole pack the lines are very thin, so it is tried once more, larger
  for (const size of [1600, 3200]) { const r = await find.detect(await toCanvas(f, size)); if (r[0]) return r[0].rawValue }
  return null
}
export type WebPack = { name: string; text: string; nut: Nutrition; grams?: number; img?: string; updated?: string }
export type Near = { code: string; name: string; brand: string; size?: string }
/** The same free list, searched by the words someone typed. For packs whose own barcode is missing there. */
export async function searchName(words: string): Promise<Near[]> {
  const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(words)}&page_size=8&fields=code,product_name,brands,quantity`); if (!r.ok) throw new Error('search ' + r.status)
  const text = (x: unknown) => (typeof x === 'string' ? x.slice(0, 80) : '')
  return ((await r.json()).hits ?? []).map((h: Record<string, unknown>) => ({ code: text(h.code), name: text(h.product_name), brand: text(Array.isArray(h.brands) ? h.brands[0] : h.brands).replace(/^\w\w:/, ''), size: text(h.quantity) || undefined })).filter((h: Near) => h.code && h.name)
}
/** Open Food Facts, a free public list. Only the barcode number is sent. */
export async function lookUp(code: string): Promise<WebPack | null> {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,product_quantity,ingredients_text_en,ingredients_text,allergens_tags,traces_tags,nutriments,image_front_small_url,last_modified_t`)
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
