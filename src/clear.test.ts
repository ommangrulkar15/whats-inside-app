import test from 'node:test'
import assert from 'node:assert/strict'
import { look, trouble } from './clear.ts'

const N = 120, draw = (f: (x: number, y: number) => number) => Float32Array.from({ length: N * N }, (_, i) => f(i % N, Math.floor(i / N)))
/** Rows of small strokes, like print. */
const print = (x: number, y: number) => (y % 12 < 7 && (x * 7 + Math.floor(y / 12) * 5) % 11 < 4 ? 40 : 150)
const soft = (g: Float32Array, r: number) => { for (let n = 0; n < 2; n++) g = g.map((_, i) => { let t = 0; for (let k = -r; k <= r; k++) t += g[Math.min(N * N - 1, Math.max(0, i + k * (n ? N : 1)))]; return t / (2 * r + 1) }); return g }
const say = (g: Float32Array) => trouble(look(g, N, N))
test('a photo is told what is wrong with it, one thing at a time', () => {
  assert.equal(say(draw(print)), null)
  const big = (x: number, y: number) => ((Math.floor(x / 9) * 7 + Math.floor(y / 14) * 5) % 4 < 2 ? 40 : 150)
  assert.equal(say(draw(big)), null); assert.equal(say(soft(draw(big), 4)), 'blur')
  assert.equal(say(draw((x, y) => print(x, y) / 8)), 'dark')
  assert.equal(say(draw((x, y) => (Math.hypot(x - 60, y - 60) < 14 ? 255 : print(x, y)))), 'shine')
  assert.equal(say(draw(() => 130)), 'far')
  // a white label is bright all over, and that is not shine
  assert.equal(say(draw((x, y) => (print(x, y) < 100 ? 40 : 250))), null)
})
