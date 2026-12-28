import { test } from 'node:test'
import assert from 'node:assert/strict'
import { samples } from './sample.ts'
import { check, opened } from './saved.ts'

const k = samples(), split = (x: typeof k) => ({ packs: [...x.packs].reverse(), rest: { people: x.people, eaten: x.eaten, log: x.log, started: true, order: x.packs.map((p) => p.id) } })
test('a first visit is empty, not damaged', () => assert.deepEqual(opened({ packs: [], rest: undefined }), {}))
test('a kitchen comes back whole, in the same order', () => {
  const x = opened(split(k))!
  assert.deepEqual(x.packs!.map((p) => p.id), k.packs.map((p) => p.id)); assert.deepEqual(x.people, k.people); assert.equal(x.log!.length, k.log.length)
})
test('packs without their people never open as if nobody avoids anything', () => {
  assert.equal(opened({ packs: k.packs, rest: undefined }), null)
  assert.equal(opened({ ...split(k), rest: { ...split(k).rest, people: [{ id: 'a', name: 'Asha' }] } }), null)
})
test('a file that is not ours, or half of one, is refused', () => {
  const ok = { packs: k.packs, people: k.people, eaten: k.eaten, log: k.log }, bad = (x: unknown) => assert.equal(check(x), null)
  assert.ok(check(JSON.parse(JSON.stringify(ok)))); assert.ok(check({ ...ok, log: undefined })); assert.equal(check({ ...ok, log: undefined })!.log.length > 0, true)
  for (const x of [null, [], 'x', {}, { ...ok, people: undefined }, { ...ok, people: [{ id: 'a', name: 'A', avoids: [1] }] }, { ...ok, packs: [{ ...k.packs[0], nut: { sugar: '3' } }] }, { ...ok, packs: [{ ...k.packs[0], text: undefined }] }, { ...ok, log: [{ id: 'l', at: '2026-01-01', name: 'x', did: 'hacked' }] }]) bad(x)
})
test('the answer about the AI is kept, and anything odd means ask again', () => {
  for (const [ai, is] of [[true, true], [false, false], [undefined, undefined], ['yes', undefined], [1, undefined]]) assert.equal(opened({ ...split(k), rest: { ...split(k).rest, ai } })!.ai, is)
})
