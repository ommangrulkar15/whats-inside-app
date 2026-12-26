import test from 'node:test'
import assert from 'node:assert/strict'
import { hasStar } from './star.ts'

/** Draws ink where the shape says so, on a 40 by 40 piece. */
const draw = (on: (r: number, a: number, x: number, y: number) => boolean) => Float32Array.from({ length: 1600 }, (_, i) => { const x = (i % 40) - 20, y = Math.floor(i / 40) - 20; return on(Math.hypot(x, y), Math.atan2(y, x), x, y) ? 30 : 210 })
const star = (n: number) => draw((r, a) => r < 4 || (r < 14 && Math.abs(((a * n) / (2 * Math.PI)) - Math.round((a * n) / (2 * Math.PI))) * ((2 * Math.PI) / n) * r < 2))
test('a star is told from other small shapes', () => {
  for (const n of [5, 6, 8]) assert.equal(hasStar(star(n), 40, 40, 34), true, `${n} spokes`)
  assert.equal(hasStar(draw((_, __, x, y) => { const r = Math.hypot(x * 1.8, y), a = Math.atan2(y, x * 1.8), d = (2 * Math.PI) / 6; return r < 4 || (r < 15 && Math.abs(a / d - Math.round(a / d)) * d * r < 2.4) }), 40, 40, 34), true, 'narrow type')
  assert.equal(hasStar(star(4), 40, 40, 34), false, 'x or +')
  assert.equal(hasStar(draw((r) => (r > 11 && r < 14) || r < 5), 40, 40, 34), false, 'ring, like ®')
  assert.equal(hasStar(draw((r) => r < 12), 40, 40, 34), false, 'dot')
  assert.equal(hasStar(draw((_, __, x, y) => Math.abs(x) < 3 && Math.abs(y) < 12), 40, 40, 34), false, 'bar')
  assert.equal(hasStar(star(6), 40, 40, 20), false, 'too big beside its word')
})
