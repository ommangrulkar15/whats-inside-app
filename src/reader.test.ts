import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boxes, cut, decode, half, order, quarter, toLook, words, type Line } from './reader-core.ts'

const line = (text: string, cx: number, cy: number, more: Partial<Line> = {}): Line => {
  const w = text.length * 10
  return { cx, cy, w, h: 20, ux: 1, uy: 0, sure: 0.9, letters: [...text].map((c, i) => ({ c, p: 0.9, t: (i + 0.5) / text.length })), ...more }
}
/** A line that starts at x. */
const at = (text: string, x: number, y: number, more?: Partial<Line>) => line(text, x + text.length * 5, y, more)

test('it finds each line of print, also a tilted one', () => {
  const W = 120, H = 80, map = new Float32Array(W * H)
  for (let y = 10; y < 16; y++) for (let x = 10; x < 60; x++) map[y * W + x] = 0.9
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = x - 60, b = y - 50, u = a * Math.cos(0.2) + b * Math.sin(0.2), v = b * Math.cos(0.2) - a * Math.sin(0.2); if (Math.abs(u) < 40 && Math.abs(v) < 4) map[y * W + x] = 0.8 }
  map[79 * W + 119] = 1 // a speck
  for (let x = 90; x < 115; x++) for (let y = 5; y < 15; y++) map[y * W + x] = 0.35 // too faint to be print
  const [a, b, ...rest] = boxes(map, W, H); assert.equal(rest.length, 0)
  assert.ok(Math.abs(a.cx - 35) < 1 && Math.abs(a.cy - 13) < 1 && a.uy === 0 && a.w > 50 && a.h > 6)
  assert.ok(Math.abs(b.cx - 60) < 1.5 && Math.abs(b.cy - 50) < 1.5); assert.ok(Math.abs(Math.atan2(b.uy, b.ux) - 0.2) < 0.05)
})
test('it cuts a line out the way the print runs, in blue, green, red', () => {
  // 4 by 2 points: the left half is red
  const data = new Uint8ClampedArray(32); for (let i = 0; i < 8; i++) { data[i * 4] = i % 4 < 2 ? 255 : 0; data[i * 4 + 3] = 255 }
  const r = { cx: 2, cy: 1, w: 4, h: 2, ux: 1, uy: 0 }, img = { data, width: 4, height: 2 }
  assert.deepEqual([...cut(img, r, 4, 2)].slice(16, 20), [1, 1, -1, -1]); assert.equal(cut(img, r, 4, 2)[0], -1)
  assert.deepEqual([...cut(img, half(r), 4, 2)].slice(16, 20), [-1, -1, 1, 1])
  // print that runs down: its top is on the right of the photo
  assert.deepEqual([...cut(img, quarter(r), 2, 4)].slice(16), [-1, -1, -1, -1, 1, 1, 1, 1])
})
test('it turns steps into letters: repeats are one letter unless a gap is between them', () => {
  const steps = [1, 1, 0, 2, 2, 0, 2, 3], p = steps.flatMap((k) => [0, 1, 2, 3].map((i) => (i === k ? 0.7 : 0.1)))
  assert.deepEqual(decode(p, 'abc').map((x) => [x.c, x.t]), [['a', 0], ['b', 3], ['b', 6], ['c', 7]])
})
test('words share the box of their line, also when it is tilted', () => {
  const [a, b] = words(line('oat milk', 100, 50)); assert.deepEqual([a.text, b.text], ['oat', 'milk'])
  assert.ok(Math.abs(a.bbox.x0 - 60) < 1 && Math.abs(a.bbox.x1 - 90) < 1 && Math.abs(b.bbox.x0 - 100) < 1 && Math.abs(b.bbox.x1 - 140) < 1); assert.equal(Math.round(a.confidence), 90)
  const t = words(line('oat milk', 100, 50, { ux: Math.cos(0.3), uy: Math.sin(0.3) })); assert.ok(t[1].bbox.y0 > t[0].bbox.y0)
})
test('two columns are read one after the other, and a table row stays together', () => {
  const tilt = (l: Line): Line => ({ ...l, cx: l.cx * Math.cos(0.08) - l.cy * Math.sin(0.08), cy: l.cx * Math.sin(0.08) + l.cy * Math.cos(0.08), ux: Math.cos(0.08), uy: Math.sin(0.08) })
  const page = [at('Best before six months from packing', 0, 0), at('Ingredients: wheat,', 0, 40), at('Energy', 250, 40), at('384', 340, 42), at('13%', 420, 40), at('sugar, milk solids.', 0, 65), at('Protein', 250, 65), at('8.2', 340, 65), at('Contains milk', 0, 90), at('and wheat.', 129, 91), at('Keep in a cool and dry place, away from sun', 0, 130)]
  const want = 'Best before six months from packing\nIngredients: wheat,\nsugar, milk solids.\nContains milk and wheat.\nEnergy 384 13%\nProtein 8.2\nKeep in a cool and dry place, away from sun'
  for (const l of [page, page.map(tilt)]) assert.equal(order([...l].reverse()).map((r) => r.map((x) => x.letters.map((o) => o.c).join('')).join(' ')).join('\n'), want)
})
test('a table that stands right beside the ingredients is never read into them', () => {
  const text = (l: Line[]) => order([...l].reverse()).map((r) => r.map((x) => x.letters.map((o) => o.c).join('').trim()).join(' ')).join('\n')
  // the boxes of the two columns touch, and in the last row the camera saw one box
  const page = [at('Ingredients: wheat flour,', 0, 0), at('Energy (kcal)', 251, 0), at('384', 400, 1), at('clove powder, palm oil,', 0, 25), at('Total Fat (g)', 231, 25), at('12.5', 400, 26), at('milk solids, ginger Sodium (mg)', 0, 50), at('1000', 400, 51)]
  assert.equal(text(page), 'Ingredients: wheat flour,\nclove powder, palm oil,\nmilk solids, ginger\nEnergy (kcal) 384\nTotal Fat (g) 12.5\nSodium (mg) 1000')
  assert.equal(text([at('Energy 62 kcal, Protein 3.7 g, Total Fat 3 g', 0, 0)]), 'Energy 62 kcal, Protein 3.7 g, Total Fat 3 g', 'a table printed as a sentence stays whole')
})
test('a guess is left out of the text, but the app still learns where it was', () => {
  const l = toLook([at('Contains milk', 0, 0), at('xq#', 0, 60, { sure: 0.3 })]); assert.equal(l.text, 'Contains milk'); assert.equal(l.words.length, 3); assert.equal(Math.round(l.confidence), 90)
  assert.deepEqual(toLook([]), { text: '', confidence: 0, words: [], turn: 0, lost: [] })
})
test('a line of print we could not read is named, a scrap is not', () => {
  const l = toLook([at('Ingredients: wheat, sugar', 0, 0), at('May contxin peanuts', 0, 30, { sure: 0.4 }), at('lil', 0, 60, { sure: 0.2 })]); assert.deepEqual(l.lost, ['May contxin peanuts'])
})
test('a line that bends round a bottle is found, and cut out straight', () => {
  const W = 400, H = 120, map = new Float32Array(W * H), mid = (x: number) => 40 + ((x - 200) / 180) ** 2 * -26 + 30, px = { data: new Uint8ClampedArray(W * H * 4).fill(255), width: W, height: H }
  for (let x = 20; x < 380; x++) for (let y = Math.round(mid(x)) - 4; y <= Math.round(mid(x)) + 4; y++) { map[y * W + x] = 0.9; px.data.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 3) }
  const l = boxes(map, W, H); assert.equal(l.length, 1); assert.ok(l[0].bend && l[0].h < 30, `one thin line, not a tall box: ${l[0].h}`)
  // straight again: ink along the whole middle row, none along the top
  const c = cut(px, l[0], 200, 24), row = (j: number) => Array.from({ length: 170 }, (_, i) => c[j * 200 + i + 15]).filter((v) => v < 0).length; assert.ok(row(12) > 165, `middle ${row(12)}`); assert.ok(row(1) < 5, `top ${row(1)}`)
})
