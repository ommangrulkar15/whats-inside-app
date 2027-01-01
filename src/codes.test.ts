import { test } from 'node:test'
import assert from 'node:assert/strict'
import { full, known, learn, unlearn } from './codes.ts'
import { goodCode } from './details.ts'

const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
const DAY = 864e5, NOW = Date.parse('2027-01-01')

// The example of the GS1 General Specifications and every way a UPC-E can be packed
test('a short UPC-E is made into the full number before its check digit is tested', () => {
  for (const [short, long] of [['04252614', '042100005264'], ['01234505', '012000003455'], ['01234531', '012300000451'], ['01234543', '012340000053']]) { assert.equal(full(short), long, short); assert.ok(goodCode(long), long) }
  assert.equal(full('01234565'), '01234565', 'this is also a good EAN-8'); assert.equal(full('01234565', true), '012345000065', 'so the scanner says which kind it saw')
  assert.equal(full('96385074'), '96385074', 'a real EAN-8 stays as it is'); assert.equal(full('8901262070676'), '8901262070676'); assert.equal(full('04252615'), '04252615', 'a wrong digit is not repaired')
  assert.equal(full('04252614', true), '042100005264'); assert.ok(goodCode('04252614'), 'and the app takes it for a good number')
})
test('a pack looked up once is remembered for 30 days, and "not on the list" for one day', () => {
  const b = box(), web = { name: 'Oat bar', text: 'Oats', nut: {} }
  assert.equal(known('1', NOW, b), undefined); learn('1', web, NOW, b); learn('2', null, NOW, b)
  assert.deepEqual(known('1', NOW + 29 * DAY, b), web); assert.equal(known('1', NOW + 31 * DAY, b), undefined); assert.equal(known('2', NOW + DAY / 2, b), null); assert.equal(known('2', NOW + 2 * DAY, b), undefined)
  unlearn(b); assert.equal(known('1', NOW, b), undefined)
})
test('the memory stays small, and broken or full storage never stops a lookup', () => {
  const b = box(); for (let i = 0; i < 240; i++) learn(String(i), null, NOW + i, b)
  assert.equal(known('239', NOW + 240, b), null); assert.equal(known('0', NOW + 240, b), undefined)
  const bad = { getItem: () => '{not json', setItem: () => { throw new Error('full') }, removeItem: () => {} }; assert.equal(known('1', NOW, bad), undefined); learn('1', null, NOW, bad)
})
