// Words as they stand on real packs (brand names left out), where the app once gave a wrong answer.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALLERGENS, checkAll, flatLabel, readNutrition, tidy, unclear } from './engine.ts'
import { details } from './details.ts'

const found = (t: string) => Object.fromEntries(checkAll(t, ALLERGENS).map((f) => [f.avoid, f.kind]))
const days = (t: string, today = '2027-01-01') => { const d = details(t, today); return [d.packed?.iso, d.useBy?.iso, d.how] }

// 1
test('two labels in one row: each date goes to its own label', () => {
  for (const t of ['Date of Manufacture   Use By\n11.12.2026 10.03.2027', 'Mfg Date  Exp Date\n11/12/26 10/03/27', 'MFD\nUSE BY\n11/12/2026\n10/03/2027', 'PKD: EXP:\n11/DEC/26 10/MAR/27']) assert.deepEqual(days(t), ['2026-12-11', '2027-03-10', 'label'], t)
  assert.deepEqual(days('Use By   Date of Manufacture\n10.03.2027 11.12.2026'), ['2026-12-11', '2027-03-10', 'label'])
})
test('one date under two labels could be either, so the app asks', () => { assert.deepEqual(days('PKD: EXP:\n10/MAR/27'), [undefined, '2027-03-10', 'order']) })
test('a label with its own date still works', () => { assert.deepEqual(days('MFD 11/12/26 USE BY 10/03/27'), ['2026-12-11', '2027-03-10', 'label']) })
// 2
test('food named in cooking steps and eating advice is not an ingredient', () => {
  const oats = 'Ingredients: Rolled Oats. Contains Oats.'
  for (const t of ['Pour 312 ml of milk into the pan.', 'Serve with milk for best taste.', 'Add 1 cup of hot milk and stir.', 'Mix 2 spoons in warm milk.', 'Cook the oats in 200 ml milk.', 'Consume a variety of other foods like vegetables, fruits and milk.']) assert.equal(found(`${oats}\n${t}`).Milk, undefined, t)
})
test('an ingredient beside a cooking word is still found', () => {
  assert.equal(found('Cooking instructions: boil water. Ingredients: Milk Solids, Sugar').Milk, 'contains')
  assert.equal(found('Ingredients: Sugar\nAdd to hot water\nMilk solids, Salt').Milk, 'contains')
  assert.equal(found('Serve chilled. Contains milk.').Milk, 'contains'); assert.equal(found('Ingredients: Cake mix (wheat flour, milk powder)').Milk, 'contains')
  assert.equal(found('Serve hot. May contain milk.').Milk, 'may'); assert.equal(found('Spice mix, milk solids').Milk, 'contains')
})
// 3
test('a warning cut off in a fold is unsure, and never a plain "contains"', () => {
  const f = found('Ingredients: Refined wheat flour (Maida), Palm oil.\nNote: Contains Wheat & Nut.\nin Milk, Oats and Soy.')
  assert.deepEqual([f.Milk, f.Soy, f.Wheat, f['Tree nuts']], ['unsure', 'unsure', 'contains', 'contains'])
  assert.equal(found(tidy('Ingredients: Palm oil.\nNote: Contains Wheat & Nut.\nin Milk, Oats and Soy.')).Milk, 'unsure', 'also after the clean-up')
  assert.equal(found('Contains Wheat & Nut.\nMilk, Oats and Soy.').Milk, 'unsure', 'also when the camera lost the small word')
  assert.equal(found('Contains wheat, milk and soy.').Milk, 'contains')
  assert.equal(found('Ingredients: Milk, Sugar. Contains Milk.\nin Milk, Oats and Soy.').Milk, 'contains', 'a clear line stays stronger')
  assert.equal(found('Contains permitted colour in milk chocolate').Milk, 'contains', 'this is not a cut line')
})
// 4
test('the serving column in front is never called 100 g', () => {
  for (const head of ['Per 70 g serve Per 100 g', 'Per serve (70 g) Per 100 g', 'Per serve* Per 100 g']) { const n = readNutrition(`Nutrition information ${head}\nEnergy (kcal) 299 427\nProtein (g) 5.7 8.2\nTotal Fat (g) 10.9 15.7\nSodium (mg) 700 1000`); assert.deepEqual([n.sodium, n.kcal], [1000, 427], head) }
  assert.deepEqual(readNutrition('Nutrition information Per 70 g serve Per 100 g\nEnergy (kcal) 299 427\nSodium (mg) 700 1000').sodium, 1000, 'also with only two rows')
  assert.equal(readNutrition('Nutrition information Per 100 g Per serve (70 g)\nEnergy (kcal) 427 299\nSodium (mg) 1000 700').sodium, 1000)
})
// 6
test('words of the nutrition table are never taken for an allergy word', () => {
  const t = 'Ingredients: Peanut (60%), Jaggery Per Serve Servings Per Pack: 2, Liquid Glucose\nContains Added Flavour (Monounsaturated Fat (g) 17 Natural flavouring substances)\nAllergen Information: Contains Peanut'
  assert.deepEqual(unclear(t), []); assert.deepEqual(unclear('Contains guideline daily amounts for an average adult, polyunsaturated fat, cholesterol'), [])
  assert.deepEqual(flatLabel(t).items.map((x) => x.name), ['Peanut', 'Jaggery', 'Liquid Glucose'])
  assert.deepEqual(unclear('Contains wheat and zorblat.'), ['zorblat'], 'a word we do not know is still asked about')
})
// 7
test('a dotted date without its signs is read under a label, or as a pair', () => {
  assert.deepEqual(days('Date of Manufacture Use By\n11 12 2026 10 03 2027'), ['2026-12-11', '2027-03-10', 'label'])
  assert.deepEqual(days('Date of Manufacture   Use By\nRs.0.48.P 9 11 12 2026 10 03 2027'), ['2026-12-11', '2027-03-10', 'label'])
  assert.deepEqual(days('Rs.0.48.P 9 11 12 2026 10 03 2027'), ['2026-12-11', '2027-03-10', 'order'], 'without labels the app asks')
  assert.equal(details('Energy 12 10 2026 kcal').useBy, undefined, 'three loose numbers alone are no date')
})
test('values one row away from their labels: nothing is packed in the future, and a date is no batch', () => {
  const d = details('BATCH: 26NOV2026\nMFD: 26NOV2027\nUSE BY:', '2027-01-01'); assert.deepEqual([d.packed?.iso, d.useBy?.iso, d.how, d.batch], ['2026-11-26', '2027-11-26', 'order', undefined])
})
// 8. FSSAI Labelling and Display Regulations 2020, 5(14): wheat, rye, barley, oats and spelt are "cereals containing gluten"
test('oats, barley and rye are gluten cereals', () => {
  assert.equal(found('Ingredients: Rolled Oats.').Gluten, 'contains'); assert.equal(found('Ingredients: Sugar, Barley malt').Gluten, 'contains')
  assert.equal(found('Ingredients: Rolled Oats.').Wheat, undefined); assert.equal(found('May contain traces of other gluten containing cereals.').Gluten, 'may')
  const w = found('Ingredients: Wheat flour.'); assert.deepEqual([w.Wheat, w.Gluten], ['contains', undefined], 'wheat is named once')
  const both = found('Ingredients: Wheat flour, Wheat gluten.'); assert.deepEqual([both.Wheat, both.Gluten], ['contains', undefined])
  assert.equal(checkAll('Ingredients: Wheat flour.', ['Gluten'])[0].kind, 'contains', 'who avoids gluten is still warned about wheat')
  assert.equal(found('Ingredients: Sugar, Salt. Gluten free.').Gluten, undefined)
})
// 9
test('"free from nuts" is not a warning, and the words after it still count', () => {
  assert.deepEqual(found('Ingredients: Sugar. Made in a facility free from nuts.'), {}); assert.deepEqual(found('Free from milk, egg and nuts.'), {})
  assert.equal(found('Free from preservatives, milk solids, sugar').Milk, 'contains'); assert.equal(found('Free from nuts. Contains milk.').Milk, 'contains'); assert.equal(found('Free from egg. May contain nuts.')['Tree nuts'], 'may')
})
// 13
test('a pack that says where its date is', () => {
  for (const [t, where] of [['& Use by. see lid', 'see lid'], ['Expiry date: See under the seal', 'See under the seal'], ['For Batch No., Pkd. & Use by see on the cap', 'see on the cap'], ['Best before date printed on the side of pack', 'printed on the side of pack']]) assert.equal(details(t).where, where)
  for (const t of ['MFD, Use by: see below', 'Use by 10/03/27', 'Close the lid tightly']) assert.equal(details(t).where, undefined, t)
})
test('small things real packs print in their own way', () => {
  assert.equal(readNutrition('NUTRITIONAL VALUE PER 100g APPROX\nTOTAL CALORIES 383\nPROTEIN 0.25g').kcal, 383); assert.equal(readNutrition('Based on a 2000 calories 5 diet per 100').kcal, undefined)
  assert.equal(details('00071 B N. k KIF3431').batch, 'KIF3431'); assert.match(tidy('Batch No., Date of Manufacture\n& Use by. see lid\nxq'), /see lid/)
})
test('saturated fat with "not more than" in its row, or with its last letter misread', () => {
  const t = (row: string) => readNutrition('Nutrition information per 100 g\nEnergy (kcal) 384\nTotal Fat (g) 12.5 8.8 13%\n' + row).satfat
  assert.equal(t('-Saturated Fat (g)(not more than) 8.2 5.8 29%'), 8.2); assert.equal(t('Saturated Fal(g) 10.5 0.4 2%'), 10.5)
})
