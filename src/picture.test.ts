import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HELPER, backWords, pictured, send, toSend, together, withSeen, type PicPack } from './picture.ts'
import { samples } from './sample.ts'

const row = (food: string, list: string) => { const [c] = pictured([food], `Ingredients: ${list}`); return c && [c.back, c.look] }
test('in the list as a food: the printed words, with the percentage', () => {
  assert.deepEqual(pictured(['mango'], 'Ingredients: Water, Mango Pulp (12.5%), Sugar.'), [{ about: 'picture', front: 'A picture of mango', back: 'Mango Pulp (12.5%)', note: 'It is in the ingredients list', look: false }])
  assert.deepEqual(row('wheat', 'Whole Wheat Flour (Atta) (88%), Yeast'), ['Whole Wheat Flour (Atta) (88%)', false])
  assert.deepEqual(row('milk', 'Skimmed Milk Powder, Milk Solids 22%, Sugar'), ['Milk Solids 22%', false])
  assert.deepEqual(row('mango', 'Sugar, Mango Pulp and Mango Flavour'), ['Mango Pulp', false])
  assert.deepEqual(row('cheese', 'Corn, Cheese Flavour Seasoning (Milk Solids, Cheese Powder)'), ['Cheese Powder', false])
  assert.deepEqual(row('milk', 'Strawberry Flavoured Milk (Toned Milk, Sugar)')?.[1], false)
})
test('only a flavour: that phrase', () => {
  assert.deepEqual(pictured(['strawberry'], 'Ingredients: Sugar, Maida, Artificial Strawberry Flavour, Salt.'), [{ about: 'picture', front: 'A picture of strawberry', back: 'Artificial Strawberry Flavour', note: 'It is listed as a flavour', look: true }])
  assert.deepEqual(row('almonds', 'Milk Solids (70%), Sugar, Flavour (Badam)'), ['Flavour (Badam)', true])
  assert.deepEqual(row('orange', 'Water, Sugar, Nature Identical Flavouring Substances (Orange, Lemon)'), ['Nature Identical Flavouring Substances (Orange, Lemon)', true])
  assert.deepEqual(row('strawberry', 'Strawberry Flavoured Milk (Toned Milk, Sugar)'), ['Strawberry Flavoured', true])
  assert.deepEqual(row('butter', 'Milk Solids, Butter Flavour'), ['Butter Flavour', true])
})
test('not found, and only the list counts', () => {
  assert.deepEqual(pictured(['mango'], 'Ingredients: Water, Sugar. Contains milk. Try our mango drink. Nutrition per 100 g'), [{ about: 'picture', front: 'A picture of mango', back: '', note: 'We did not find mango in the part of the list we read', look: true }])
  assert.deepEqual(row('almond', 'Sugar, Maida. May contain traces of almonds.'), ['', true])
  assert.deepEqual(row('butter', 'Sugar, Cocoa Butter, Peanut Butter'), ['', true])
  assert.deepEqual(row('milk', 'Water, Coconut Milk'), ['', true])
})
test('no list, no answer', () => {
  for (const t of ['', 'Net weight 70 g. Best before 6 months', 'Ingredients:', 'Mango drink']) assert.deepEqual(pictured(['mango'], t), [], t)
  assert.deepEqual(pictured([], 'Ingredients: Sugar'), [])
})
test('misread or in Hindi: silent, never "not found"', () => {
  assert.deepEqual(pictured(['almond'], 'Ingredients: Sugar, Almomd, Salt'), [])
  assert.deepEqual(pictured(['almond'], 'Ingredients: Sugar, बादाम, Salt'), [])
})
test('names used in India', () => {
  const pairs: [string, string][] = [['almond', 'Badam'], ['saffron', 'Kesar'], ['cashews', 'Kaju'], ['pistachio', 'Pista'], ['cardamom', 'Elaichi Powder'], ['corn', 'Maize Flour'], ['red chilli', 'Lal Mirch'], ['chili pepper', 'Red Chilli Powder'], ['red pepper', 'Chilli'], ['black pepper', 'Kali Mirch'], ['bell pepper', 'Capsicum'], ['chillies', 'Chilly Powder'], ['wheat', 'Atta'], ['wheat ears', 'Wheatflour'], ['milk', 'Whey Powder'], ['peanuts', 'Groundnut'], ['cocoa beans', 'Cocoa Solids'], ['coconut', 'Nariyal'], ['lime', 'Lemon Juice Concentrate'], ['garlic', 'Lahsun'], ['onion', 'Pyaz'], ['coriander leaves', 'Dhania'], ['tomato slices', 'Tomato Powder'], ['potatoes', 'Aloo'], ['cherries', 'Cherry'], ['oats', 'Rolled Oats'], ['chickpeas', 'Besan']]
  for (const [see, print] of pairs) assert.deepEqual(row(see, `Sugar, ${print}, Salt`), [print, false], `${see}: ${print}`)
})
test('the product itself says nothing, and one food is one row', () => {
  assert.deepEqual(pictured(['chips', 'potato chips', 'milk chocolate', 'orange juice', 'ice cream'], 'Ingredients: Sugar, Salt'), [])
  assert.deepEqual(pictured(['biscuit', 'nuts', 'noodles', 'curd', 'cake'], 'Ingredients: Sugar, Salt'), [])
  assert.equal(pictured(['almond', 'badam', 'almonds'], 'Ingredients: Sugar').length, 1)
  assert.deepEqual(pictured(['<b>', '.*', 'x'.repeat(30)], 'Ingredients: Sugar'), [])
})
test('sample packs', () => {
  const text = (id: string) => samples().packs.find((p) => p.id === id)!.text ?? ''
  assert.deepEqual(pictured(['almond', 'milk'], text('s-moo')).map((c) => [c.back, c.look]), [['Flavour (Badam)', true], ['Milk Solids (70%)', false]])
  assert.deepEqual(pictured(['chips', 'chilli', 'tomato'], text('s-masala')).map((c) => [c.back, c.look]), [['Chilli', false], ['', true]])
  assert.deepEqual(pictured(['butter', 'wheat'], text('s-biscuits')).map((c) => c.back), ['Butter (4%)', 'Refined Wheat Flour (Maida) (62%)'])
})
test('a long list without commas stays quick and short', () => {
  const t = Date.now(), [c] = pictured(['mango'], 'Ingredients ' + 'sugar salt water oil '.repeat(400) + 'mango pulp ' + 'starch gum '.repeat(400))
  assert.ok(c.back.length < 60); assert.ok(Date.now() - t < 500)
})

const pack = (more: Partial<PicPack> = {}): PicPack => ({ id: 'a', name: 'Quick bite', text: 'Ingredients: Sugar, Salt.', nut: {}, source: 'photo', added: '2026-12-28', img: 'data:front', frontPic: true, ...more })
test('only a photo we know is the front may be sent, and never when the AI is off', () => {
  assert.equal(toSend(pack()), 'data:front'); assert.equal(toSend(pack(), true), 'data:front'); assert.equal(toSend(pack(), false), undefined)
  assert.equal(toSend(pack({ frontPic: undefined })), undefined, 'this may be the back'); assert.equal(toSend(pack({ img: undefined })), undefined)
  assert.equal(toSend(pack({ frontPic: undefined, img: 'img/f-chips.webp' })), 'img/f-chips.webp', 'our own drawn fronts')
  assert.equal(toSend(pack({ text: 'Net weight 70 g' })), undefined, 'no ingredients to compare with')
})
test('the kind only fills a gap', () => {
  const food = (more: Partial<PicPack>, kind = 'Namkeen') => withSeen(pack(more), { foods: ['peanut'], kind }).food
  assert.equal(food({}), 'Namkeen'); assert.equal(food({}, 'Other'), undefined)
  assert.equal(food({ food: 'Other' }), 'Other', 'someone chose it'); assert.equal(food({ food: 'Chips' }), 'Chips'); assert.equal(food({ name: 'Butter biscuits' }), undefined, 'the name already says it')
})
test('the page may talk to the helper', () => assert.ok(readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8').includes(` ${HELPER}; img-src`)))

const reply = (status: number, body: string) => async () => new Response(body, { status })
test('sending, and every way it can fail', async (t) => {
  const net = t.mock.method(globalThis, 'fetch', reply(200, '{"foods":["Mango","<b>","mango"],"kind":"Drinks"}')), jpeg = new Blob(['x']), go = (s?: AbortSignal) => send('https://x.test', jpeg, 'Milk 4%', s), says = (m: string) => ({ name: 'Error', message: m })
  assert.deepEqual(await go(), { foods: ['mango'], kind: 'Drinks', lines: [] })
  const [url, o] = net.mock.calls[0].arguments as unknown as [string, RequestInit]
  assert.equal(url, 'https://x.test/check'); assert.deepEqual([...(o.body as FormData).keys()], ['photo', 'back'], 'the photo and the words of the back, and nothing else'); assert.equal((o.body as FormData).get('back'), 'Milk 4%'); assert.equal(o.credentials, 'omit'); assert.equal(o.headers, undefined)
  // a helper that does not know the new question is asked the old one, with the photo alone
  net.mock.mockImplementation(async (u) => String(u).endsWith('/check') ? new Response('{"error":"not found"}', { status: 404 }) : new Response('{"foods":["milk"],"kind":"Milk"}')); assert.deepEqual(await go(), { foods: ['milk'], kind: 'Milk', lines: [] })
  const [u2, o2] = net.mock.calls.at(-1)!.arguments as unknown as [string, RequestInit]; assert.equal(u2, 'https://x.test/look'); assert.equal(o2.body, jpeg); assert.deepEqual(o2.headers, { 'content-type': 'image/jpeg' })
  for (const kind of ['', ',"kind":"Safe"', ',"kind":7']) { net.mock.mockImplementation(reply(200, `{"foods":["mango"]${kind}}`)); assert.deepEqual(await go(), { foods: ['mango'], kind: 'Other', lines: [] }, 'a missing or odd kind keeps the foods') }
  for (const [status, body, m] of [[503, '{"error":"used up"}', 'used up'], [503, '{"error":"busy"}', 'busy'], [429, '{"error":"busy"}', 'busy'], [413, '{"error":"too big"}', 'busy'], [502, '<html>', 'busy'], [200, '{"foods":"x"}', 'busy']] as const) { net.mock.mockImplementation(reply(status, body)); await assert.rejects(go(), says(m), body) }
  net.mock.mockImplementation(async () => { throw new TypeError('Failed to fetch') }); await assert.rejects(go(), says('offline'))
  // the real fetch stops when it is told to
  net.mock.mockImplementation((_, o) => new Promise((_, no) => { const s = o!.signal!, end = () => no(s.reason); if (s.aborted) end(); else s.addEventListener('abort', end) }))
  const c = new AbortController(), p = go(c.signal); c.abort(); await assert.rejects(p, says('offline')); await assert.rejects(go(AbortSignal.abort()), says('offline'))
  t.mock.timers.enable({ apis: ['setTimeout'] }); const slow = go(); t.mock.timers.tick(22_000); await assert.rejects(slow, says('busy'))
})
test('a picture of the product itself, or of a serving suggestion, is no reason to look', () => {
  assert.deepEqual(pictured(['chikki'], 'Ingredients: Peanut, Jaggery.'), [])
  const s = pictured(['tomato'], 'Ingredients: Wheat flour, Palm oil.', 'Suggested garnishing')[0]; assert.equal(s.look, false); assert.match(s.note, /serving suggestion/)
  assert.equal(pictured(['tomato'], 'Ingredients: Wheat flour, Palm oil.')[0].look, true)
})
test('lines the AI puts together count only when both are really printed, and our own rules agree', () => {
  const front = 'CRUNCHY BITES\n100% ATTA#\nNO PRESERVATIVES\nRICH IN VITAMIN C\nCHOCOLATE FLAVOURED', back = 'Ingredients: Wheat flour (Atta) (65.5%), Sugar, Stabiliser (INS 407), Flavours (Nature Identical Flavouring Substances), Juice 60%'
  const go = (f: string, b: string) => together([{ front: f, back: b }], front, back)
  assert.deepEqual(go('100% ATTA#', 'Wheat flour (Atta) (65.5%)'), [{ about: 'lines', front: '100% ATTA#', back: 'Wheat flour (Atta) (65.5%)', note: 'AI put these two lines side by side', look: true }])
  assert.equal(go('CHOCOLATE FLAVOURED', 'Flavours (Nature Identical Flavouring Substances)').length, 1)
  assert.deepEqual(go('MADE WITH REAL ATTA', 'Wheat flour (Atta) (65.5%)'), [], 'not on the front we read'); assert.deepEqual(go('100% ATTA#', 'Wheat flour (Atta) (80%)'), [], 'not on the back')
  assert.deepEqual(go('NO PRESERVATIVES', 'Stabiliser (INS 407)'), [], 'our rules answer a "no"'); assert.deepEqual(go('RICH IN VITAMIN C', 'Juice 60%'), [], 'no word in common')
})
test('the maker, the dates and the address are not sent', () => {
  const t = backWords('Ingredients: Sugar, Milk solids.\nContains milk.\nEnergy (kcal) 400\nMFD: 01/12/26\nMarketed by: Green Foods Pvt Ltd,\n12 Hill Road, Pune\ncare@green.test')
  assert.match(t, /Milk solids/); assert.match(t, /Energy/); assert.doesNotMatch(t, /Pune|Green|01\/12|@/); assert.ok(backWords('Sugar, '.repeat(2000)).length <= 3000)
})
