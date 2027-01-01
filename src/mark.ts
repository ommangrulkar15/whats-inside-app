// Finds the printed veg or non-veg mark in a photo by its shape: a filled dot (green) or triangle (brown), white around it, in a square line of the same colour.
export type Found = { mark: 'veg' | 'nonveg'; /** the middle and the width of its square, in pixels */ x: number; y: number; size: number }
type Tint = Float32Array
/** Many packs print the green with a lot of blue in it. */
const TEAL = 0.8
/** How much more green, or red, a point is than the other colours, from 0 to 1. Works in shade and in sun alike. */
function tint(d: ArrayLike<number>, n: number, red: boolean): Tint {
  const t = new Float32Array(n)
  for (let i = 0; i < n; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], top = Math.max(r, g, b, 40); t[i] = red ? (r - Math.max(g, b)) / top : (g - Math.max(r, b * TEAL)) / top }
  return t
}
const TURNS = 48
type Photo = { d: ArrayLike<number>; w: number; h: number; lamp: number }
/** White around the dot, then the square. Every direction has to agree, so grass, leaves and logos do not pass.
 *  Colours are judged against the white of the mark itself, because a lamp makes everything yellow and a window makes it blue. */
function square({ d, w, h, lamp }: Photo, cx: number, cy: number, r: number, red: boolean): number {
  const at = (a: number, q: number): number => { const x = Math.round(cx + q * Math.cos(a)), y = Math.round(cy + q * Math.sin(a)); return x < 0 || y < 0 || x >= w || y >= h ? -1 : (y * w + x) * 4 }, light = (p: number) => 0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]
  // the lightest point between dot and square, in each direction
  const paper: number[] = [], from: number[] = []
  for (let k = 0; k < TURNS; k++) { let best = -1, l = -1, f = 0; for (let q = r * 1.05; q <= r * 1.75; q += 0.5) { const p = at((k * 2 * Math.PI) / TURNS, q); if (p >= 0 && light(p) > l) { l = light(p); best = p; f = q } } paper.push(best); from.push(f) }
  const known = paper.filter((p) => p >= 0); if (known.length < TURNS * 0.8) return 0
  const middle = (o: number) => known.map((p) => d[p + o]).sort((a, b) => a - b)[known.length >> 1], W = [middle(0), middle(1), middle(2)], top = Math.max(...W)
  // white in lamp light is still nearly white. The yellow of a pack is not: it has hardly any blue
  // orange foil in the sun is nearly as light as paper, and black print on it looks brown: for a brown mark the paper must be whiter
  if (Math.min(...W) < top * (red ? 0.62 : 0.52) || top < 60 || top < lamp * 0.42) return 0
  const tone = (p: number) => { const R = d[p] / W[0], G = d[p + 1] / W[1], B = d[p + 2] / W[2], m = Math.max(R, G, B, 0.12); return red ? (R - Math.max(G, B)) / m : (G - Math.max(R, B * TEAL)) / m }
  const c0 = at(0, 0), ink = light(c0), ground = 0.3 * W[0] + 0.59 * W[1] + 0.11 * W[2]
  if (tone(c0) < (red ? 0.25 : 0.13) || ink > ground - 18) return 0
  // black print looks brown in lamp light, but it is much darker than the brown of the mark
  if (red && d[c0] / W[0] < 0.3) return 0
  if (red) { const R = d[c0] / W[0], G = d[c0 + 1] / W[1], B = d[c0 + 2] / W[2]; /* brown leans to orange. The red of a logo or a band does not */ if ((G - B) / Math.max(0.01, R - Math.min(G, B)) < 0.06) return 0; /* nor is it as bright as the red of a logo */ if (R > 0.85 && (R - Math.max(G, B)) / R > 0.6) return 0 }
  const hit: number[] = []; let white = 0, ends = 0
  for (let k = 0; k < TURNS; k++) {
    const a = (k * 2 * Math.PI) / TURNS, p0 = paper[k]
    if (p0 < 0 || light(p0) < ink + 18 || Math.abs(tone(p0)) > 0.17 || light(p0) < ground * 0.62) { hit.push(0); continue }
    white++
    const base = tone(p0), l0 = light(p0); let best = 0, where = 0, peak = 0
    for (let q = from[k]; q <= r * 4.2; q += 0.5) { const p = at(a, q); if (p < 0) break; const c = tone(p) - base; if (c > 0.05 && light(p) < l0 - 7) { const v = c + (l0 - light(p)) / 400; if (v > best) { best = v; where = q; peak = tone(p) } else if (where && q > where + r * 0.5) break } else if (where && q > where + 3) break }
    // a line stops again. White letters on a red band look the same up to here, but there the red goes on
    if (where) { let low = 1; for (let q = where + r * 0.35; q <= where + r * 1.1; q += 0.5) { const p = at(a, q); if (p >= 0) low = Math.min(low, tone(p)) } if (low < peak * 0.55) ends++ }
    hit.push(where)
  }
  if (white < TURNS * 0.72 || (red && ends < TURNS * 0.6)) return 0
  // the letter O has the same distance all the way round. A square does not
  const all = hit.filter(Boolean).sort((a, b) => a - b), usual = all[all.length >> 1]; if (all.filter((q) => Math.abs(q - usual) < usual * 0.06).length > all.length * 0.7) return 0
  // the distances must be those of a square, turned any way: short to its sides, long to its corners
  let most = 0, side = 0
  for (let deg = 0; deg < 90; deg += 6) {
    const reach = hit.map((q, k) => { const a = (k * 2 * Math.PI) / TURNS - (deg * Math.PI) / 180; return q * Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) }).filter(Boolean).sort((a, b) => a - b), half = reach[reach.length >> 1]
    if (!half) continue
    const ok = reach.filter((v) => Math.abs(v - half) < half * 0.16).length; if (ok > most) { most = ok; side = half * 2 }
  }
  return most >= TURNS * (red ? 0.66 : 0.58) && side > r * 2.6 && side < r * 7 ? side : 0
}
export function findMark(d: ArrayLike<number>, w: number, h: number): Found | null {
  // how bright the light parts of this photo are: the white of a mark is one of them
  const tones = new Uint32Array(256), n = w * h; for (let i = 0; i < n; i += 7) tones[Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])]++
  let lamp = 255; for (let left = n / 7 / 20; lamp > 0 && (left -= tones[lamp]) > 0;) lamp--
  let best = null as (Found & { r: number }) | null
  for (const red of [false, true]) {
    const t = tint(d, n, red), seen = new Uint8Array(n), most = Math.max(w, h) * 0.16
    // several strengths: a pale mark needs a low one, one that touches other colour needs a high one
    for (const cut of red ? [0.3, 0.42, 0.54] : [0.13, 0.22, 0.34]) { seen.fill(0)
      for (let i = 0; i < n; i++) {
        if (seen[i] || t[i] < cut) continue
        const part = [i]; seen[i] = 1; let x0 = w, x1 = 0, y0 = h, y1 = 0, sx = 0, sy = 0
        for (let k = 0; k < part.length; k++) { const p = part[k], x = p % w, y = (p - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; sy += y; for (const q of [x ? p - 1 : p, x < w - 1 ? p + 1 : p, y ? p - w : p, y < h - 1 ? p + w : p]) if (!seen[q] && t[q] >= cut) { seen[q] = 1; part.push(q) } }
        const W = x1 - x0 + 1, H = y1 - y0 + 1, fill = part.length / (W * H), r = Math.sqrt(part.length / Math.PI)
        if (Math.min(W, H) < (red ? 14 : 9) || W > most || H > most || W / H < 0.6 || W / H > 1.65 || fill < (red ? 0.4 : 0.52) || fill > 0.95) continue
        const cx = sx / part.length, cy = sy / part.length
        // the corner of a QR code is also a dot in a square, but that dot has corners
        if (!red) { const far = part.map((p) => { const x = p % w; return Math.hypot(x - cx, (p - x) / w - cy) }).sort((a, b) => a - b); if (far[Math.floor(far.length * 0.985)] > r * 1.17) continue }
        const side = square({ d, w, h, lamp }, cx, cy, r, red)
        if (side && (!best || r > best.r)) best = { mark: red ? 'nonveg' : 'veg', x: cx, y: cy, size: side, r }
      } }
    // a green mark settles it: no pack prints both
    if (best) break
  }
  if (!best) return null
  return { mark: best.mark, x: best.x, y: best.y, size: best.size }
}
