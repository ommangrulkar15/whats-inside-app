// The parts of the text reader that are only sums, so they can be tested without a browser.
export type Word = { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }
/** `turn`: quarter turns, clockwise, that would put the print the right way up. When it is not 0 only a few lines were read. */
export type Look = { text: string; confidence: number; words: Word[]; turn: 0 | 1 | 2 | 3; /** print that is there, but was too unsure to use */ lost: string[] }
/** What the reader is doing, so the wait can show it: the lines it found, in parts of the picture, then each one as it is read. */
export type Seen = { lines: { x: number; y: number; w: number; h: number }[] } | { line: number; text: string }
/** A turned rectangle: middle, size, and the direction the print runs in, as (cos, sin). */
export type Rect = { cx: number; cy: number; w: number; h: number; ux: number; uy: number }
export type Letter = { c: string; p: number; t: number }
export type Line = Rect & { letters: Letter[]; sure: number }
type Pixels = { data: Uint8ClampedArray; width: number; height: number }

/** Smallest turned rectangle around points given from top to bottom. */
function around(pts: number[][]): Rect {
  const side = (list: number[][]) => { const o: number[][] = []; for (const p of list) { while (o.length > 1) { const a = o[o.length - 2], b = o[o.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; o.pop() } o.push(p) } return o }
  const sorted = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), hull = [...side(sorted).slice(0, -1), ...side(sorted.reverse()).slice(0, -1)]
  let best: Rect = { cx: pts[0][0], cy: pts[0][1], w: 0, h: 0, ux: 1, uy: 0 }, area = Infinity
  hull.forEach(([x, y], i) => {
    const [X, Y] = hull[(i + 1) % hull.length], l = Math.hypot(X - x, Y - y); if (!l) return
    let ux = (X - x) / l, uy = (Y - y) / l
    // the direction nearest to left-to-right
    if (Math.abs(ux) < Math.abs(uy)) [ux, uy] = [uy, -ux]
    if (ux < 0) { ux = -ux; uy = -uy }
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity
    for (const [p, q] of hull) { const u = p * ux + q * uy, v = q * ux - p * uy; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v) }
    if ((b - a) * (d - c) < area) { area = (b - a) * (d - c); const u = (a + b) / 2, v = (c + d) / 2; best = { cx: u * ux - v * uy, cy: u * uy + v * ux, w: b - a, h: d - c, ux, uy } }
  })
  return best
}
/** Lines of print in the map the first model makes: how likely each point is print. The numbers are those the model was made with. */
export function boxes(map: ArrayLike<number>, W: number, H: number): Rect[] {
  const on = new Uint8Array(W * H), out: Rect[] = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map[y * W + x] > 0.3) { const i = y * W + x; on[i] = 1; if (x + 1 < W) on[i + 1] = 1; if (y + 1 < H) { on[i + W] = 1; if (x + 1 < W) on[i + W + 1] = 1 } }
  for (let s = 0; s < on.length; s++) {
    if (!on[s]) continue
    const part = [s], ends = new Map<number, [number, number]>(); on[s] = 0
    while (part.length) {
      const i = part.pop()!, x = i % W, y = (i - x) / W, e = ends.get(y)
      if (!e) ends.set(y, [x, x]); else if (x < e[0]) e[0] = x; else if (x > e[1]) e[1] = x
      for (let b = Math.max(0, y - 1); b <= Math.min(H - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(W - 1, x + 1); a++) if (on[b * W + a]) { on[b * W + a] = 0; part.push(b * W + a) }
    }
    const r = around([...ends].flatMap(([y, [a, b]]) => [[a, y], [b, y]])); if (Math.min(r.w, r.h) < 3) continue
    let sum = 0, n = 0; const rx = (r.w * r.ux + r.h * Math.abs(r.uy)) / 2, ry = (r.w * Math.abs(r.uy) + r.h * r.ux) / 2
    for (let y = Math.max(0, Math.floor(r.cy - ry)); y <= Math.min(H - 1, r.cy + ry); y++) for (let x = Math.max(0, Math.floor(r.cx - rx)); x <= Math.min(W - 1, r.cx + rx); x++) {
      const a = x - r.cx, b = y - r.cy
      if (Math.abs(a * r.ux + b * r.uy) <= r.w / 2 && Math.abs(b * r.ux - a * r.uy) <= r.h / 2) { sum += map[y * W + x]; n++ }
    }
    if (sum < n * 0.5) continue
    // the map marks only the core of a line: grow it back
    const d = (r.w * r.h * 1.6) / (r.w + r.h)
    out.push({ ...r, w: r.w + d, h: r.h + d })
  }
  return out
}
/** The same place, read a quarter turn (print runs down the photo) or half a turn round. */
export const quarter = (r: Rect): Rect => ({ ...r, w: r.h, h: r.w, ux: -r.uy, uy: r.ux })
export const half = (r: Rect): Rect => ({ ...r, ux: -r.ux, uy: -r.uy })
/** Cuts the rectangle out of the photo as blue, green, red from -1 to 1, w by h. */
export function cut({ data, width: W, height: H }: Pixels, r: Rect, w: number, h: number): Float32Array {
  const out = new Float32Array(3 * w * h), sx = r.w / w, sy = r.h / h
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = (i + 0.5) * sx - r.w / 2, b = (j + 0.5) * sy - r.h / 2
    const x = Math.max(0, Math.min(W - 1, r.cx + a * r.ux - b * r.uy - 0.5)), y = Math.max(0, Math.min(H - 1, r.cy + a * r.uy + b * r.ux - 0.5))
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, p = (y0 * W + x0) * 4, q = x0 + 1 < W ? 4 : 0, d = y0 + 1 < H ? W * 4 : 0
    for (let c = 0; c < 3; c++) out[(2 - c) * w * h + j * w + i] = ((data[p + c] * (1 - fx) + data[p + q + c] * fx) * (1 - fy) + (data[p + d + c] * (1 - fx) + data[p + d + q + c] * fx) * fy) / 127.5 - 1
  }
  return out
}
/** The second model gives, for each step along the line, how likely each letter is. Letter 0 means "nothing new here". */
export function decode(p: ArrayLike<number>, letters: string): Letter[] {
  const C = letters.length + 1, out: Letter[] = []
  for (let t = 0, last = 0; t * C < p.length; t++) {
    let k = 0; for (let i = 1; i < C; i++) if (p[t * C + i] > p[t * C + k]) k = i
    if (k && k !== last) out.push({ c: letters[k - 1], p: p[t * C + k], t })
    last = k
  }
  return out
}
export const mean = (l: Letter[]) => l.length ? l.reduce((n, x) => n + x.p, 0) / l.length : 0
const mid = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0
/** Words of a line, each with its share of the line's box. `sure` of letters is 0 to 1, and `t` a part of the line's width. */
export function words(l: Line): Word[] {
  const out: Word[] = [], step = l.letters.length > 1 ? (l.letters[l.letters.length - 1].t - l.letters[0].t) / (l.letters.length - 1) : 1
  let part: Letter[] = []
  const end = () => {
    if (part.length) {
      const a = (Math.max(0, part[0].t - step / 2) - 0.5) * l.w, b = (Math.min(1, part[part.length - 1].t + step / 2) - 0.5) * l.w, xs: number[] = [], ys: number[] = []
      for (const u of [a, b]) for (const v of [-l.h / 2, l.h / 2]) { xs.push(l.cx + u * l.ux - v * l.uy); ys.push(l.cy + u * l.uy + v * l.ux) }
      out.push({ text: part.map((x) => x.c).join(''), confidence: mean(part) * 100, bbox: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } })
    }
    part = []
  }
  for (const x of l.letters) if (x.c === ' ') end(); else part.push(x)
  end()
  return out
}
const number = (l: Line) => /^[\s\d.,%<>()~-]+(k?cal|kj|m?g|mcg|µg|ml)?\)?$/i.test(l.letters.map((x) => x.c).join(''))
/** Rows of print in the order a person reads them: down one column, then down the next. */
export function order(lines: Line[]): Line[][] {
  // straighten first: a pack is rarely held level
  const a = mid(lines.filter((l) => l.w > l.h * 3 && Math.abs(l.uy) < 0.6).map((l) => Math.atan2(l.uy, l.ux))), c = Math.cos(a), s = Math.sin(a)
  type Row = { x0: number; x1: number; y: number; h: number; l: Line[] }
  const rows: Row[] = []
  for (const l of [...lines].sort((p, q) => p.cx * c + p.cy * s - q.cx * c - q.cy * s)) {
    const x = l.cx * c + l.cy * s, y = l.cy * c - l.cx * s, up = Math.abs(l.uy * c - l.ux * s) > 0.7, w = up ? l.h : l.w, h = up ? l.w : l.h, x0 = x - w / 2, x1 = x + w / 2
    // numbers belong to the row of their table, however far; words only when the boxes touch, which already have a margin
    const far = number(l) ? 14 : 0.1
    const row = up ? undefined : rows.filter((r) => Math.abs(r.y - y) < Math.min(r.h, h) * 0.5 && Math.max(r.h, h) < Math.min(r.h, h) * 2 && x0 - r.x1 < Math.min(r.h, h) * far && x0 - r.x1 > -h).sort((p, q) => q.x1 - p.x1)[0]
    if (row) { row.l.push(l); row.x1 = Math.max(row.x1, x1); row.y = y; row.h = h } else rows.push({ x0, x1, y, h, l: [l] })
  }
  // cut the page where nothing is printed: first into columns, and where a line runs across them, into bands
  rows.sort((p, q) => p.y - q.y)
  const usual = mid(rows.map((r) => r.h)) || 1
  const gaps = (l: Row[], from: (r: Row) => number, to: (r: Row) => number) => { const o = [...l].sort((p, q) => from(p) - from(q)), out: { at: number; size: number }[] = []; let end = to(o[0]); for (const r of o.slice(1)) { if (from(r) > end) out.push({ at: (from(r) + end) / 2, size: from(r) - end }); end = Math.max(end, to(r)) } return out.sort((p, q) => q.size - p.size) }
  const read = (l: Row[]): Row[] => {
    if (l.length < 2) return l
    const x = gaps(l, (r) => r.x0, (r) => r.x1)[0]
    if (x && x.size > usual * 0.5) return [...read(l.filter((r) => r.x0 < x.at)), ...read(l.filter((r) => r.x0 >= x.at))]
    const y = gaps(l, (r) => r.y - r.h * 0.42, (r) => r.y + r.h * 0.42)[0]
    if (y && y.size > 0) return [...read(l.filter((r) => r.y < y.at)), ...read(l.filter((r) => r.y >= y.at))]
    return l
  }
  const out = read(rows)
  return out.map((r) => r.l)
}
/** Lines this unsure are mostly pictures and shine. They stay in `words`, and the ones as big as the print around them are named in `lost`. */
const GUESS = 0.5
const say = (l: Line) => l.letters.map((x) => x.c).join('').trim()
export function toLook(lines: Line[], turn: Look['turn'] = 0): Look {
  const rows = order(lines.filter((l) => l.letters.some((x) => x.c !== ' '))), good = rows.map((r) => r.filter((l) => l.sure >= GUESS)).filter((r) => r.length), all = good.flat().flatMap((l) => l.letters)
  const h = good.flat().map((l) => l.h).sort((a, b) => a - b)[good.flat().length >> 1] ?? 0
  const lost = rows.flat().filter((l) => l.sure < GUESS && l.h > h * 0.5 && l.h < h * 2 && l.w > l.h * 4 && say(l).replace(/[^a-z]/gi, '').length > 5).map(say)
  return { text: good.map((r) => r.map(say).join(' ')).join('\n'), confidence: mean(all) * 100, words: rows.flat().flatMap(words), turn, lost }
}
