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
