import test from 'node:test'
import assert from 'node:assert/strict'
import { asFlavour, pairs, reason, samePack, serving, spoons, stars, sugarNames } from './claims.ts'
import { samples } from './sample.ts'

const MOO = 'Ingredients: Toned Milk, Sugar, Flavour (Badam), Colour (INS 160). *Moomeadow is only a brand name and does not\nrepresent its true nature. Contains milk.'
test('a star on the front leads to its note', () => {
  const [p, q] = pairs('Moomeadow*\nBadam Milk', MOO)
  assert.equal(p.kind, 'star'); assert.equal(p.back, 'Moomeadow is only a brand name and does not represent its true nature.')
  assert.equal(q.kind, 'flavour'); assert.equal(q.front, 'Badam Milk'); assert.equal(q.back, 'Flavour (Badam)')
  assert.equal(pairs('2X more fibre*', 'Ingredients: Oats.')[0].kind, 'lost')
  assert.equal(pairs('ds oi —— Masala* WP', 'Ingredients: Oats.')[0].front, 'Masala*')
  assert.equal(pairs('2X more fibre*', 'Cereal Extract 56%*. Ingredients: Oats.')[0].kind, 'lost')
  assert.equal(pairs('2X more fibre*', 'Oats. * Compared with cornflakes. ')[0].back, 'Compared with cornflakes.')
})
test('real food in the list keeps the flavour card quiet', () => {
  const b = 'Ingredients: Maida, Sugar, Nuts (Almond (1%), Cashew (1%)), Artificial Flavouring Substances (Almond).'
  assert.deepEqual(pairs('Cashew Badam Cookies', b).map((p) => [p.kind, p.back]), [['amount', 'Almond (1%)'], ['amount', 'Cashew (1%)']])
  assert.deepEqual(pairs('Butter biscuits', 'Ingredients: Maida, Butter (4%).').map((p) => p.back), ['Butter (4%)'])
  assert.deepEqual(pairs('Peanut butter', 'Ingredients: Roasted Peanuts (91%), Peanut Butter (4%).'), [])
})
test('flours are shown in the order they are printed', () => {
  const b = 'Ingredients: Refined Wheat Flour (Maida) (52%), Whole Wheat Flour (Atta) (19.5%), Sugar.'
  assert.deepEqual(pairs('Bright Loaf\nWhole Wheat', b).map((p) => [p.back, p.note]), [['Refined Wheat Flour (Maida) (52%), Whole Wheat Flour (Atta) (19.5%)', 'Maida is listed before atta']])
  assert.deepEqual(pairs('100% Atta bread', 'Ingredients: Whole Wheat Flour (Atta) (62.2%), Water.'), [])
})
test('the front is asked for only when the back gives a reason', () => {
  assert.match(reason(MOO)!, /^Moomeadow is only a brand name/)
  assert.equal(reason('Total fat 23 5.8 9%\nMFD 18/08/26\n*Moomeadow is only a brand\nname.'), 'Moomeadow is only a brand name.')
  assert.equal(reason('Ingredients: Potatoes (62%), Salt.'), null)
  assert.equal(reason('Ingredients: Refined Wheat Flour (Maida), Sugar.'), null)
  assert.equal(reason('Ingredients: Water, Sugar. This product is not an ORS formula.'), 'This product is not an ORS formula.')
  assert.equal(samePack('Moomeadow Badam Milk', MOO), true); assert.equal(samePack('Zippy Hydrate', MOO), false)
})
test('servings, spoons and names for sugar', () => {
  assert.deepEqual(serving('Serving size: 25 g', 100), { size: 25, holds: 4 })
  assert.deepEqual(serving('Per serve (30 g)', 70), { size: 30, holds: 2.3 })
  for (const x of [serving('Serving size 25 ml', 100), serving('Serving size 25 g'), serving('Serving size 100 g', 100), serving('Per serving 12% RDA 25 g', 100)]) assert.equal(x, null)
  assert.deepEqual([20, 5, 2, 1].map(spoons), ['about 4 teaspoons', 'about 1 teaspoon', 'about half a teaspoon', 'less than half a teaspoon'])
  assert.deepEqual(sugarNames('Ingredients: Maida, Sugar, Invert Sugar Syrup, Liquid Glucose, Sugar. Nutrition: Total sugars 20 g, honey'), ['Sugar', 'Invert Sugar Syrup', 'Liquid Glucose'])
  assert.deepEqual(sugarNames('No added sugar. Ingredients: Oats, Dates.'), [])
})
test('the sample kitchen opens, and its fronts line up with its backs', () => {
  const { packs, log } = samples(), kinds = (id: string) => { const p = packs.find((x) => x.id === id)!; return pairs(p.says!, p.text).map((x) => x.kind) }
  assert.ok(packs.every((p) => log.some((l) => l.pack === p.id)))
  assert.deepEqual([kinds('s-moo'), kinds('s-brown'), kinds('s-biscuits')], [['star', 'flavour'], ['flour'], ['amount']])
})
test('a small sign after a word is noticed, with its note or without', () => {
  assert.deepEqual(stars('Twirlo\nMasala*\nCook for 2 minutes'), [{ claim: 'Masala', sign: '*', note: null, sure: true }])
  // a star in the table of numbers says nothing about the food, and ®, ™ and © are not stars
  for (const t of ['Milk Solids (23%*), Sugar. *Approximate Values.', 'Amount per 100 g*\n* Average values', 'Information^', 'EveryDay®\nDairy Creamer', 'Real™ Juice©']) assert.deepEqual(stars(t), [], t)
  assert.deepEqual(stars('#LetsmakeTWIRLO Net 70 g. *Moomeadow is only a brand name.'), [])
  assert.equal(stars('Quality spices^ and Masala®')[0].sign, '^')
})
test('a food named only as a flavour is not called contained', () => {
  assert.equal(asFlavour('Ingredients: Milk Solids, Flavour (Badam). Contains milk.', 'Tree nuts'), true)
  assert.equal(asFlavour('Ingredients: Almonds (1%), Flavour (Badam).', 'Tree nuts'), false)
  assert.equal(asFlavour('Ingredients: Sugar, Flavour (Badam). Contains tree nuts.', 'Tree nuts'), false)
  assert.equal(asFlavour('Ingredients: Milk Solids. Contains milk.', 'Milk'), false)
})
test('every small sign can be looked up, # too', () => { for (const s of ['*', '^', '†', '‡', '#']) assert.equal(pairs(`Munzo Gold${s}`, `Sugar, Salt. ${s}Gold is only a brand name.`)[0]?.kind, 'star', s) })
test('every small sign is followed, with its whole note', () => {
  const back = 'Ingredients: Oats. *High in fibre aids bowel function. Foods high in fibre help you feel fuller for a long time that aids in weight regulation. ^Oat beta glucan helps reduce cholesterol.', p = pairs('Helps manage weight*\nHelps reduce cholesterol^', back)
  assert.deepEqual(p.filter((x) => x.kind === 'star').map((x) => x.sign), ['*', '^']); assert.match(p[0].back, /weight regulation/)
  const two = pairs('Masala*\nQuality Spices*', 'Ingredients: Wheat. *Cumin, Chilli, Coriander, Turmeric.'); assert.equal(two.length, 1); assert.match(two[0].front, /Masala\*.*Quality Spices\*/); assert.match(two[0].note, /which/i)
  assert.doesNotMatch(pairs('Grow*', 'Ingredients: Sugar. *Only a brand name. Ingredients may vary. Store in a cool place.')[0].back, /Store/)
})
