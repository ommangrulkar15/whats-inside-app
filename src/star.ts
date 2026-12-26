// Finds a printed star by its shape. Text readers turn small raised stars into ®, quotes or stray letters.

/** Spokes around a filled middle: 5 to 8 of them, with gaps between. ® and letters have a ring, or fewer arms. */
function spokes(m: Uint8Array, w: number, h: number, cx: number, cy: number, rx: number, ry: number): boolean {
  const at = (a: number, q: number) => { const x = Math.round(cx + rx * q * Math.cos(a)), y = Math.round(cy + ry * q * Math.sin(a)); return x >= 0 && y >= 0 && x < w && y < h ? m[y * w + x] : 0 }
  let mid = 0; for (let k = 0; k < 12; k++) mid += at(k * Math.PI / 6, 0.15)
  if (mid < 10) return false
  const good = [0.6, 0.68, 0.76].filter((q) => {
    let runs = 0, on = 0, was = at(0, q)
    for (let k = 1; k <= 90; k++) { const v = at(k * Math.PI / 45, q); if (v && !was) runs++; on += v; was = v }
    return runs >= 5 && runs <= 8 && on > 15 && on < 65
  })
  return good.length > 1
}
/** Is there a star in this small grey piece, about `size` pixels or less across? */
export function hasStar(g: ArrayLike<number>, w: number, h: number, size: number): boolean {
  let lo = 255, hi = 0
  for (let i = 0; i < g.length; i++) { lo = Math.min(lo, g[i]); hi = Math.max(hi, g[i]) }
  if (hi - lo < 40) return false
  // a hand, a photo or a coloured edge behind the star moves the line between ink and paper, so several are tried.
  // a real star keeps its shape at three of them or more, noise does not
  for (const dark of [true, false]) { let n = 0; for (let k = 2; k < 8.6; k += 0.5) { const cut = lo + ((hi - lo) * k) / 10; if (look(Uint8Array.from(g, (v) => +(v < cut === dark)), w, h, size) && ++n > 2) return true } }
  return false
}
function look(m: Uint8Array, w: number, h: number, size: number): boolean {
  const seen = new Uint8Array(m.length)
  for (let i = 0; i < m.length; i++) {
    if (!m[i] || seen[i]) continue
    const part = [i]; seen[i] = 1; let x0 = w, x1 = 0, y0 = h, y1 = 0, sx = 0, sy = 0
    for (let k = 0; k < part.length; k++) {
      const p = part[k], x = p % w, y = (p - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x; sy += y
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const u = x + dx, v = y + dy, q = v * w + u; if (u >= 0 && v >= 0 && u < w && v < h && m[q] && !seen[q]) { seen[q] = 1; part.push(q) } }
    }
    const W = x1 - x0 + 1, H = y1 - y0 + 1
    // whole, big enough to have a shape at all, and at most squeezed to half, as in narrow type
    if (Math.min(W, H) < 11 || Math.max(W, H) > size || W / H < 0.5 || W / H > 1.5 || !x0 || !y0 || x1 === w - 1 || y1 === h - 1) continue
    if (spokes(m, w, h, sx / part.length, sy / part.length, W / 2, H / 2)) return true
  }
  return false
}
