import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocks, type Kind } from './label.ts'
import { ALLERGENS, checkAll } from './engine.ts'

const PACK = ['Crunchy oat mix', 'Ingredients: Rolled oats, Sugar,', 'Palm oil, Salt.', 'Allergen advice: Contains oats.', 'May contain traces of milk.', 'Nutrition information per 100 g', 'Energy (kcal) 389', 'Protein (g) 12', 'Cooking instructions', 'Boil water and add the mix.', 'MFD: 01/12/26 USE BY: 30/11/27', 'Marketed by: Green Dairy Pvt Ltd,', 'Nut Lane 4, Pune'].join('\n')
const kinds = (t: string) => blocks(t).map((b): Kind => b.kind), found = (t: string) => Object.fromEntries(checkAll(t, ALLERGENS).map((f) => [f.avoid, f.kind + (f.away ? ' away' : '')]))

test('every line of a label belongs to a block', () => {
  assert.deepEqual(kinds(PACK), ['other', 'ingredients', 'ingredients', 'allergy', 'allergy', 'table', 'table', 'table', 'cooking', 'cooking', 'dates', 'maker', 'maker'])
})
test('a food word outside the ingredients and the warnings is asked about, never dropped and never stated', () => {
  const f = found(PACK); assert.deepEqual([f.Gluten, f.Milk], ['contains', 'may']); assert.equal(f['Tree nuts'], 'unsure away', 'the maker lives in Nut Lane')
  assert.equal(found('Ingredients: Sugar, Salt.\nMarketed by: Almond House, Pune')['Tree nuts'], 'unsure away')
})
test('without a known block everything counts as before, so a bad photo hides nothing', () => {
  assert.equal(found('Sugar, Milk solids, Salt').Milk, 'contains'); assert.equal(found('Milk solids\nStore in a cool place').Milk, 'contains')
})
test('a line that only follows the list still belongs to it', () => {
  assert.equal(found('Ingredients: Sugar,\nKNOW YOUR PORTION\nMilk solids, Salt.\nContains soy.').Milk, 'contains')
  assert.equal(found('INGREDIENTS\nWheat flour, Sugar,\nButter (4%), Salt\nAllergen: Contains wheat').Milk, 'contains')
  assert.equal(found('Nutrition information\nEnergy 400 kcal\nIngredients: Milk, Sugar').Milk, 'contains', 'the list may come last')
})
test('two columns read into each other: list lines between the lines of an address still count', () => {
  const t = 'INGREDIENTS\nsolids (35%), Sugar, Hydrogenated vegetable\nMfg by: Green Foods Ltd\nfats, Emulsifier (Soya\nlecithin) and flavouring substance. Lic.No.1\nllergen Note: Contains Milk, Sesame and Soy.\nPune'
  const f = found(t); assert.deepEqual([f.Milk, f.Sesame, f.Soy], ['contains', 'contains', 'contains'])
})
test('a side with only the maker on it: the name of a dairy is no ingredient, and is asked about', () => {
  assert.equal(found('Marketed by:\nMOTHER DAIRY FRUIT & VEGETABLE PVT LTD.,\nManufactured By:\nMother Dairy Fruit').Milk, 'unsure away')
})
test('a warning whose first word is misread is still a warning', () => {
  const f = found('Ingredients: Maida, Salt\nNutrition information\nIron (mg\nCantains Wheat and Nut.'); assert.deepEqual([f.Wheat, f['Tree nuts']], ['contains', 'contains'])
  assert.equal(found('FRUIT & NUT\nC Soy & Nut.\nIngredients: Oats')['Soy'], 'contains')
})
