// Finds the printed veg or non-veg mark in a photo by its shape: a filled dot (green) or triangle (brown), white around it, in a square line of the same colour.
export type Found = { mark: 'veg' | 'nonveg'; /** the middle and the width of its square, in pixels */ x: number; y: number; size: number }
type Tint = Float32Array
/** How much more green, or red, a point is than the other colours, from 0 to 1. Works in shade and in sun alike. */
function tint(d: ArrayLike<number>, n: number, red: boolean): Tint {
  const t = new Float32Array(n)
  for (let i = 0; i < n; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], top = Math.max(r, g, b, 40); t[i] = red ? (r - Math.max(g, b)) / top : (g - Math.max(r, b)) / top }
  return t
}
const TURNS = 48
/** White around the dot, then the square. Every direction has to agree, so grass, leaves and logos do not pass. */
function square(t: Tint, L: Float32Array, C: Float32Array, w: number, h: number, cx: number, cy: number, r: number, inside: number, thin: boolean): number {
  const at = (A: Float32Array, a: number, q: number) => { const x = Math.round(cx + q * Math.cos(a)), y = Math.round(cy + q * Math.sin(a)); return x < 0 || y < 0 || x >= w || y >= h ? NaN : A[y * w + x] }
  const hit: number[] = []; let white = 0, ends = 0
  for (let k = 0; k < TURNS; k++) {
    const a = (k * 2 * Math.PI) / TURNS; let paper = -1, tone = 1, colour = 1
    for (let q = r * 1.2; q <= r * 1.75; q += 0.5) { const l = at(L, a, q); if (l > paper) { paper = l; tone = at(t, a, q); colour = at(C, a, q) } }
    // the law asks for a white ground. Yellow, orange and skin are not white
    if (!(paper > inside + 22) || tone > 0.2 || colour > 0.34) { hit.push(0); continue }
    white++
    let best = 0, where = 0
    for (let q = r * 1.45; q <= r * 4.2; q += 0.5) { const c = at(t, a, q), l = at(L, a, q); if (c - tone > 0.055 && l < paper - 8) { const v = c - tone + (paper - l) / 400; if (v > best) { best = v; where = q } else if (where && q > where + r * 0.5) break } else if (where && q > where + 3) break }
    // a line stops again. White letters on a red band look the same up to here, but there the red goes on
    if (where) { let low = 1; for (let q = where + r * 0.35; q <= where + r * 1.1; q += 0.5) { const v = at(t, a, q); if (v < low) low = v } if (low < at(t, a, where) * 0.55) ends++ }
    hit.push(where)
  }
  if (white < TURNS * 0.75 || (thin && ends < TURNS * 0.6)) return 0
  // the distances must be those of a square, turned any way: short to its sides, long to its corners
  let most = 0, side = 0
  for (let deg = 0; deg < 90; deg += 6) {
    const reach = hit.map((q, k) => { const a = (k * 2 * Math.PI) / TURNS - (deg * Math.PI) / 180; return q * Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) }).filter(Boolean).sort((a, b) => a - b), half = reach[reach.length >> 1]
    if (!half) continue
    const ok = reach.filter((v) => Math.abs(v - half) < half * 0.16).length; if (ok > most) { most = ok; side = half * 2 }
  }
  // the letter O has the same distance all the way round. A square does not
  const all = hit.filter(Boolean).sort((a, b) => a - b), usual = all[all.length >> 1]; if (all.filter((q) => Math.abs(q - usual) < usual * 0.06).length > all.length * 0.7) return 0
  return most >= TURNS * (thin ? 0.66 : 0.62) && side > r * 2.6 && side < r * 7 ? side : 0
}
export function findMark(d: ArrayLike<number>, w: number, h: number): Found | null {
  const n = w * h, L = new Float32Array(n), C = new Float32Array(n); for (let i = 0; i < n; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], top = Math.max(r, g, b, 40); L[i] = 0.3 * r + 0.59 * g + 0.11 * b; C[i] = (top - Math.min(r, g, b)) / top }
  let best: (Found & { r: number }) | null = null
  for (const red of [false, true]) {
    const t = tint(d, n, red), seen = new Uint8Array(n), most = Math.max(w, h) * 0.16
    // two strengths: a pale mark needs the lower one, one that touches other colour needs the higher
    for (const cut of red ? [0.35, 0.5] : [0.2, 0.32]) { seen.fill(0)
      for (let i = 0; i < n; i++) {
        if (seen[i] || t[i] < cut) continue
        const part = [i]; seen[i] = 1; let x0 = w, x1 = 0, y0 = h, y1 = 0, sx = 0, sy = 0, sl = 0, warm = 0
        for (let k = 0; k < part.length; k++) { const p = part[k], x = p % w, y = (p - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; sy += y; sl += L[p]; if (red) { const u = p * 4, lo = Math.min(d[u + 1], d[u + 2]); warm += (d[u + 1] - d[u + 2]) / Math.max(1, d[u] - lo) } for (const q of [x ? p - 1 : p, x < w - 1 ? p + 1 : p, y ? p - w : p, y < h - 1 ? p + w : p]) if (!seen[q] && t[q] >= cut) { seen[q] = 1; part.push(q) } }
        const W = x1 - x0 + 1, H = y1 - y0 + 1, fill = part.length / (W * H), r = Math.sqrt(part.length / Math.PI)
        if (W < 7 || H < 7 || W > most || H > most || W / H < 0.62 || W / H > 1.6 || fill < (red ? 0.4 : 0.58) || fill > 0.95) continue
        // brown leans to orange. The red of a logo or a band does not
        if (red && warm / part.length < 0.08) continue
        const cx = sx / part.length, cy = sy / part.length, side = square(t, L, C, w, h, cx, cy, r, sl / part.length, red)
        if (side && (!best || r > best.r)) best = { mark: red ? 'nonveg' : 'veg', x: cx, y: cy, size: side, r }
      } }
  }
  if (!best) return null
  const { r: _, ...out } = best; return out
}
