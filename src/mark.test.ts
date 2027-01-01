import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findMark } from './mark.ts'

type C = [number, number, number]
const W = 240, H = 200, GREEN: C = [20, 130, 50], BROWN: C = [115, 50, 22], WHITE: C = [250, 250, 248]
/** Draws with a rule for each point, two by two so edges are as soft as in a photo. */
const paint = (bg: C, at: (x: number, y: number) => C | null) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = [0, 0, 0]; for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) (at(x + u, y + v) ?? bg).forEach((c, i) => { s[i] += c / 4 }); d.set([...s, 255], (y * W + x) * 4) } return findMark(d, W, H) }
/** A mark in the middle: `a` is half the square, `turn` in degrees. */
const mark = (ink: C, a: number, turn: number, shape: 'dot' | 'tri', line = 3) => (px: number, py: number): C | null => { const t = (turn * Math.PI) / 180, x = (px - 120) * Math.cos(t) + (py - 100) * Math.sin(t), y = (py - 100) * Math.cos(t) - (px - 120) * Math.sin(t), m = Math.max(Math.abs(x), Math.abs(y)), r = a * 0.55; if (m > a) return null; if (m > a - line) return ink; if (shape === 'dot' ? Math.hypot(x, y) < r : y < r * 0.9 && y > -r * 1.1 && Math.abs(x) < (y + r * 1.1) * 0.58) return ink; return WHITE }

test('a green dot in a green square is the veg mark, on any colour and turned any way', () => {
  for (const bg of [[200, 40, 40], [30, 30, 30], [250, 210, 40], [240, 240, 235]] as C[]) for (const turn of [0, 12, 40, 90]) { const f = paint(bg, mark(GREEN, 26, turn, 'dot')); assert.equal(f?.mark, 'veg', `${bg} ${turn}`); assert.ok(Math.abs(f!.x - 120) < 3 && Math.abs(f!.size - 52) < 9) }
})
test('a brown triangle, or the older brown dot, is the non-veg mark', () => { for (const shape of ['tri', 'dot'] as const) for (const turn of [0, 15, 90, 180]) assert.equal(paint([240, 200, 60], mark(BROWN, 30, turn, shape))?.mark, 'nonveg', `${shape} ${turn}`) })
test('things that only look like it are left alone', () => {
  const ring = (ink: C, bg: C) => paint(bg, (x, y) => { const d = Math.hypot(x - 120, y - 100); return d < 14 ? ink : d < 24 ? WHITE : null })
  assert.equal(ring([215, 35, 40], [215, 35, 40]), null, 'the letter O on a red band'); assert.equal(ring(GREEN, GREEN), null, 'a white ring on green')
  assert.equal(paint([240, 240, 240], (x, y) => (Math.hypot(x - 120, y - 100) < 15 ? GREEN : null)), null, 'a dot with no square')
  assert.equal(paint([250, 215, 40], (x, y) => { const c = mark([210, 30, 30], 28, 0, 'dot')(x, y); return c === WHITE ? [250, 215, 40] : c }), null, 'red on yellow')
  assert.equal(paint([90, 90, 90], () => null), null)
})
test('lamp light and window light do not hide it', () => { for (const [n, k] of [['lamp', [1, 0.86, 0.6]], ['window', [0.8, 0.95, 1]], ['dark room', [0.5, 0.42, 0.33]]] as [string, C][]) { const lit = (c: C) => c.map((v, i) => v * k[i]) as C, m = mark(GREEN, 26, 8, 'dot'); assert.equal(paint(lit([40, 30, 28]), (x, y) => { const c = m(x, y); return c && lit(c) })?.mark, 'veg', n) } })
test('the corner of a QR code is not a mark, even when it is green', () => { const at = (v: number) => (v < 13 ? GREEN : v < 21 ? WHITE : v < 30 ? GREEN : null); assert.equal(paint(WHITE, (x, y) => at(Math.max(Math.abs(x - 120), Math.abs(y - 100)))), null) })
test('a green with blue in it, as many packs print it', () => { for (const ink of [[0, 130, 115], [20, 120, 105]] as C[]) assert.equal(paint([200, 30, 40], mark(ink, 26, 0, 'dot'))?.mark, 'veg', `${ink}`) })
test('brown print on orange foil, and red logo letters, are not a non-veg mark', () => {
  const on = (ink: C, paper: C, bg: C) => paint(bg, (x, y) => { const c = mark(ink, 30, 0, 'dot')(x, y); return c === WHITE ? paper : c })
  assert.equal(on([110, 50, 25], [235, 160, 130], [235, 160, 130]), null, 'letters on foil'); assert.equal(on([180, 54, 42], [165, 155, 168], [180, 54, 42]), null, 'a loop of a white letter on red')
  assert.equal(on([166, 74, 53], [229, 211, 191], [240, 200, 60])?.mark, 'nonveg', 'a real one, in lamp light')
})
