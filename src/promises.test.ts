import test from 'node:test'
import assert from 'node:assert/strict'
import { NOT_FOUND, claims, type Claim } from './promises.ts'
import { pairs } from './claims.ts'
import { samples } from './sample.ts'
import { readNutrition } from './engine.ts'

const LIST = 'Ingredients: Oats, Milk Solids, Salt. '
const table = (rows: string) => `Nutrition information per 100 g\nEnergy 400 kcal\n${rows}`
const run = (front: string, back: string, unit?: 'g' | 'ml') => claims(front, back, readNutrition(back), unit)
const one = (front: string, back: string, about: string, unit?: 'g' | 'ml') => run(front, back, unit).find((c) => c.about === about)
/** What is shown, in short: the back and whether to look. */
const see = (c?: Claim) => c && [c.back, c.look]
const silent = (front: string, back: string, about?: string) => { const got = run(front, back); assert.deepEqual(about ? got.filter((c) => c.about === about) : got, [], `${front} | ${back}`) }

test('numbers: at most', () => {
  for (const [front, row, about, back, look] of [
    ['Sugar Free', 'Total sugars 0.3 g', 'sugar', 'Total sugars 0.3 g in 100 g', false],
    ['ZERO SUGAR', 'Total sugars 9 g', 'sugar', 'Total sugars 9 g in 100 g', true],
    ['Sugarless', 'Total sugars 9 g', 'sugar', 'Total sugars 9 g in 100 g', true],
    ['Low in sugar', 'Total sugars 5 g', 'sugar', 'Total sugars 5 g in 100 g', false],
    ['LOW FAT', 'Total fat 12 g', 'fat', 'Fat 12 g in 100 g', true],
    ['0% Fat', 'Total fat 0.4 g', 'fat', 'Fat 0.4 g in 100 g', false],
    ['Low sodium', 'Sodium 400 mg', 'sodium', 'Sodium 400 mg in 100 g', true],
    ['Low salt', 'Sodium 100 mg', 'sodium', 'Sodium 100 mg in 100 g', false],
    ['Low calorie', 'Protein 2 g', 'calorie', 'Energy 400 kcal in 100 g', true],
    ['Trans fat free', 'Total fat 20 g\nSaturated fat 9 g\nTrans fat 0.1 g', 'trans fat', 'Trans fat 0.1 g in 100 g', false],
    ['0g Trans Fat', 'Total fat 20 g\nTrans fat 0.6 g', 'trans fat', 'Trans fat 0.6 g in 100 g', true],
    ['Zero cholesterol', 'Total fat 20 g\nSaturated fat 9 g\nCholesterol 0 mg', 'cholesterol', 'Saturated fat 9 g in 100 g', true],
    ['Low cholesterol', 'Total fat 3 g\nSaturated fat 1 g\nCholesterol 12 mg', 'cholesterol', 'Cholesterol 12 mg in 100 g', false],
    ['Low saturated fat', 'Total fat 9 g\nSaturated fat 4 g', 'saturated fat', 'Saturated fat 4 g in 100 g', true],
  ] as const) assert.deepEqual(see(one(front, LIST + table(row), about)), [back, look], front)
  assert.equal(one('Low fat', table('Total fat 12 g'), 'fat')!.note, 'FSSAI’s mark for “low fat” is up to 3 g in 100 g')
  assert.deepEqual(run('0% Fat 0% Sugar', table('Total sugars 9 g\nTotal fat 0.2 g')).map((c) => [c.about, c.look]), [['fat', false], ['sugar', true]])
  // drinks have half the limit
  assert.equal(one('Low sugar', 'Per 100 ml\nEnergy 20 kcal\nTotal sugars 4 g', 'sugar', 'ml')!.look, true)
  // no number was read, but the list names sugar
  assert.deepEqual(see(one('Sugar free', 'Ingredients: Maida, Sugar, Salt.', 'sugar')), ['Sugar', true])
})
test('numbers: at least', () => {
  for (const [front, row, about, look] of [
    ['High Protein', 'Protein 7 g', 'protein', true], ['HIGH PROTEIN', 'Protein 24 g', 'protein', false], ['Protein rich', 'Protein 24 g', 'protein', false],
    ['Source of protein', 'Protein 7 g', 'protein', false], ['Rich in fibre', 'Dietary fibre 4 g', 'fibre', true], ['Source of fibre', 'Dietary fibre 4 g', 'fibre', false],
    ['High in protein & fibre', 'Protein 24 g\nDietary fibre 7 g', 'fibre', false], ['Rich in calcium', 'Calcium 120 mg', 'calcium', true], ['Rich in Iron', 'Iron 9 mg', 'iron', false], ['Source of Vitamin C', 'Vitamin C 40 mg', 'vitamin C', false],
  ] as const) assert.equal(one(front, table(row), about)?.look, look, front)
  assert.equal(one('High protein', table('Protein 7 g'), 'protein')!.note, 'FSSAI’s mark for “high protein” is 10.8 g in 100 g, or 5.4 g in 100 kcal')
  // few calories: 6 g in 60 kcal meets the second way
  assert.equal(one('High protein', 'Per 100 g\nEnergy 60 kcal\nProtein 6 g', 'protein')!.look, false)
  // between the RDA of women and men, without calories, or for a child: we do not know which mark counts
  silent('High protein', table('Protein 10 g')); silent('High protein', 'Per 100 g Protein 7 g'); silent('High protein drink for kids', table('Protein 7 g'), 'protein')
})
test('numbers: look-alikes stay silent', () => {
  for (const [front, row] of [['97% fat free', 'Total fat 3 g'], ['Low fat paneer', 'Total fat 9 g'], ['Low sodium salt', 'Sodium 20000 mg'], ['Low fat', 'Protein 7 g'], ['Solids not fat', 'Total fat 9 g'], ['Sugar Free gift inside', 'Protein 3 g'], ['Very low sodium', 'Sodium 60 mg'], ['10% fat', 'Total fat 10 g'], ['Salt free', 'Sodium 60 mg'], ['Total sugars 9 g 0 g Added Fat', 'Total fat 30 g'], ['Light and crispy', 'Total fat 30 g']] as const) silent(front, table(row))
  silent('', table('Total fat 9 g')); silent('Low fat', '')
})
test('no added sugar', () => {
  const see1 = (front: string, back: string) => see(one(front, back, 'added sugar'))
  assert.deepEqual(see1('NO ADDED\nSUGAR', 'Ingredients: Oats, Honey, Liquid Glucose.'), ['Honey, Liquid Glucose', true])
  assert.equal(one('No added sugar', 'Ingredients: Oats, Honey, Liquid Glucose.', 'added sugar')!.note, 'The ingredients list names 2 kinds of sugar')
  assert.deepEqual(see1('No added sugar', LIST + table('Total sugars 20 g\nAdded sugars 12 g')), ['Added sugars 12 g in 100 g', true])
  assert.deepEqual(see1('No sugar added', LIST + table('Total sugars 4 g\nAdded sugars 0 g')), ['Added sugars 0 g in 100 g', false])
  assert.deepEqual(one('Unsweetened', LIST, 'added sugar'), { about: 'added sugar', front: 'Unsweetened', back: '', note: NOT_FOUND, look: false })
  // spaces lost by the reader
  assert.deepEqual([see1('NOADDEDSUGAR', 'Ingredients: Oats, Honey.'), see(one('0%MAIDA', 'Ingredients: Maida, Salt.', 'maida')), see(one('HIGHPROTEIN', table('Protein 24 g'), 'protein'))], [['Honey', true], ['Maida', true], ['Protein 24 g in 100 g', false]])
  // juice, a slogan on the back, a flavour, an enzyme and a sugar alcohol are not added sugar
  for (const l of ['Water, Fruit juice concentrate (17%)', 'Mango juice. No added sugar. Contains naturally occurring sugar', 'Oats, Flavour (Honey)', 'Maida, Improver (Glucose oxidase)', 'Oats, Sugar alcohol (965)']) assert.equal(one('No added sugar', `Ingredients: ${l}.`, 'added sugar')!.look, false, l)
  silent('No added sugar', 'Best before 6 months'); silent('Sugar', 'Ingredients: Sugar.'); assert.equal(one('No added sugar', LIST, 'sugar'), undefined)
})
test('"no ..." claims and the list', () => {
  for (const [front, list, about, back] of [
    ['No preservatives', 'Tomato, Preservative (INS 211)', 'preservative', 'Preservative (INS 211)'], ['Preservative-free', 'Tomato, Class II (INS 202)', 'preservative', 'Class II (INS 202)'],
    ['No artificial colours, flavours or preservatives', 'Sugar, Synthetic food colour (INS 102)', 'colour', 'Synthetic food colour (INS 102)'], ['No added colours', 'Sugar, Colour (INS 150d)', 'colour', 'Colour (INS 150d)'],
    ['No artificial flavours', 'Maida, Artificial flavouring substances (Vanilla)', 'flavour', 'Artificial flavouring substances (Vanilla)'], ['No added MSG', 'Salt, Flavour enhancer (INS 621)', 'MSG', 'Flavour enhancer (INS 621)'],
    ['No artificial sweeteners', 'Water, Sweetener (INS 955)', 'sweetener', 'Sweetener (INS 955)'], ['ZERO MAIDA', 'Ragi, Refined Wheat Flour (Maida) (20%)', 'maida', 'Refined Wheat Flour (Maida)'], ['No Palm Oil', 'Potato, Palmolein', 'palm oil', 'Palmolein'],
    ['No hydrogenated fat', 'Maida, Hydrogenated vegetable fat', 'hydrogenated fat', 'Hydrogenated vegetable fat'], ['No onion no garlic', 'Potato, Garlic powder', 'onion and garlic', 'Garlic powder'], ['No added salt', 'Peanuts, Salt', 'added salt', 'Salt'], ['No refined sugar', 'Oats, Sugar', 'refined sugar', 'Sugar'], ['Caffeine free', 'Water, Caffeine', 'caffeine', 'Caffeine'],
  ]) {
    assert.deepEqual(see(one(front, `Ingredients: ${list}.`, about)), [back, true], front)
    assert.deepEqual(one(front, 'Ingredients: Rice, Jeera, Turmeric.', about) && see(one(front, 'Ingredients: Rice, Jeera, Turmeric.', about)), ['', false], front)
  }
  // not the same thing, or said by the pack itself
  assert.equal(one('No artificial colours', 'Ingredients: Sugar, Colour (INS 150d).', 'colour')!.look, false)
  assert.equal(one('No artificial flavours', 'Ingredients: Sugar, Natural flavouring substances.', 'flavour')!.look, false)
  assert.equal(one('No added flavours', 'Ingredients: Sugar, Flavour enhancer (627).', 'flavour')!.look, false)
  assert.equal(one('No preservatives', 'Ingredients: Oats, Salt. Contains no added preservatives.', 'preservative')!.look, false)
  assert.equal(one('No refined sugar', 'Ingredients: Oats, Coconut sugar.', 'refined sugar')!.look, false)
  assert.deepEqual(see(one('No MSG', 'Ingredients: Salt, Flavour enhancers (627, 631).', 'MSG')), ['Flavour enhancers (627, 631)', false])
  silent('No compromise on flavour', LIST); silent('No preservatives', 'Best before 6 months'); silent('Colour may vary', 'Ingredients: Sugar, Colour (INS 102).')
})
test('words FSSAI has a meaning for', () => {
  const SOUP = 'Ingredients: Water, Tomato, Acidity Regulator (INS 330), Natural and Artificial Flavouring Substances.'
  assert.equal(one('100% Natural', SOUP, 'natural')!.look, true); assert.deepEqual(see(one('All natural', 'Ingredients: Almonds.', 'natural')), ['Almonds', false])
  silent('Natural flavour', SOUP); silent('Naturally tasty', SOUP)
  assert.equal(one('Pure', 'Ingredients: Milk, Sugar, Salt.', 'pure')!.note, 'FSSAI’s “pure” is for one ingredient. This list names 3'); assert.equal(one('100% Pure Honey', 'Ingredients: Honey.', 'pure')!.look, false)
  silent('Pure Veg', LIST); silent('Made with pure ghee', LIST)
  assert.equal(one('Farm fresh', SOUP, 'fresh')!.back, 'Acidity Regulator (INS 330)'); silent('Keep fresh in the fridge', SOUP); assert.match(one('Farm fresh', LIST, 'fresh')!.note, /only washed, peeled, cut or chilled/); silent('Farm fresh', 'Ingredients: Spinach.')
  assert.equal(one('Homemade taste', SOUP, 'homemade')!.look, true); assert.match(one('Homemade', LIST, 'homemade')!.note, /wrong impression/); silent('Home delivery', SOUP)
  assert.equal(one('Chemical free', SOUP, 'chemical free')!.look, true); silent('Chemical free', LIST)
  assert.equal(one('Traditional recipe', LIST, 'traditional')!.back, ''); silent('Trade mark', LIST)
  assert.deepEqual(see(one('Organic oats', LIST + 'Jaivik Bharat', 'organic')), ['Jaivik Bharat', false]); assert.match(one('Organic', LIST, 'organic')!.note, /We did not find this in the part we read$/); silent('Organic acid', LIST)
  assert.equal(one('Fortified', 'Ingredients: Milk. Fortified with Vitamin A and D.', 'fortified')!.back, 'Fortified with Vitamin A and D'); assert.equal(one('Fortified', LIST, 'fortified')!.look, true); silent('Fort brand', LIST)
  assert.equal(one('Probiotic dahi', 'Ingredients: Milk, Lactobacillus acidophilus.', 'probiotic')!.look, false); assert.equal(one('Probiotic', LIST, 'probiotic')!.back, ''); silent('Prebiotic', LIST)
  assert.deepEqual(see(one('Low GI', 'Ingredients: Rice. Glycemic index 52', 'low GI')), ['Glycemic index 52', false]); silent('Low GI', LIST)
  assert.equal(one('Munzo Lite', table('Protein 3 g'), 'lite')!.look, true); silent('Light soy sauce', table('Protein 3 g'))
})
test('eggless, gluten free and vegan: only a clash is shown, never an all clear', () => {
  assert.deepEqual(see(one('Eggless cake', 'Ingredients: Maida, Egg powder.', 'eggless')), ['Egg powder', true])
  assert.deepEqual(see(one('Gluten Free', 'Ingredients: Rice, Barley malt.', 'gluten')), ['Barley malt', true]); assert.equal(one('Gluten free', 'Ingredients: Rice. May contain wheat and soy.', 'gluten')!.back, 'May contain wheat and soy')
  assert.deepEqual(see(one('Vegan', 'Ingredients: Oats, Milk solids.', 'vegan')), ['Milk solids', true])
  silent('Eggless cake', 'Ingredients: Maida, Veg mayonnaise.'); silent('Gluten free', 'Ingredients: Gluten free oats.'); silent('Vegan', 'Ingredients: Coconut milk, Vegan cheese.')
})
test('foods in a name', () => {
  assert.deepEqual(see(one('Ragi Cookies', 'Ingredients: Maida, Sugar, Ragi flour (8%).', 'millet')), ['Ragi flour (8%)', true]); assert.equal(one('Oats', 'Ingredients: Rolled Oats (74%), Salt.', 'oats')!.look, false)
  assert.equal(one('Fruit Drink', 'Ingredients: Water, Sugar, Mixed fruit pulp (12%).', 'fruit')!.note, 'First on the ingredients list: Water'); silent('Ragi Cookies', 'Ingredients: Maida, Ragi flour.')
  assert.deepEqual(see(one('Made with real apples', 'Ingredients: Water, Apple juice.', 'real')), ['Apple juice', false]); assert.deepEqual(see(one('Real cheese', 'Ingredients: Corn, Flavour (Cheese).', 'real')), ['Flavour (Cheese)', true]); assert.deepEqual(see(one('With real fruit', 'Ingredients: Sugar, Citric acid.', 'real')), ['', true])
  silent('The real taste', LIST); silent('Real vegetables', LIST)
  assert.deepEqual(see(one('100% Oats', 'Ingredients: Oats (62%), Water, Salt.', '100%')), ['Oats (62%)', true]); silent('100% satisfaction', LIST); silent('100% Oats', 'Ingredients: Oats.')
  // already side by side in pairs()
  const b = 'Ingredients: Water, Sugar, Mango pulp (11%).'; assert.equal(pairs('Real mango drink', b).length, 1); silent('Real mango drink', b)
})
test('ORS and electrolytes', () => {
  assert.deepEqual(see(one('Zippy ORSX', 'Ready to serve fruit beverage.\nThis is not an ORS formula.', 'ors')), ['This is not an ORS formula', true])
  assert.equal(one('ORS', 'Ready to serve fruit beverage. Ingredients: Water.', 'ors')!.back, 'Ready to serve fruit beverage'); assert.equal(one('Electrolyte drink', 'Not a WHO recommended ORS formula', 'ors')!.look, true)
  silent('OUTDOORS COLORS', 'Fruit drink'); silent('Electrolyte drink', 'Fruit drink'); silent('ORS', 'Oral Rehydration Salts IP. WHO formula.')
})
test('claims about the body: shown, never judged', () => {
  for (const [front, about, quiet] of [
    ['Grow Taller, Faster', 'height', 'Store in a tall jar'], ['Helps weight loss', 'weight', 'Net weight 100 g'], ['Burns fat', 'weight', 'Reduced fat milk'], ['Boosts immunity', 'immunity', 'Community kitchen'], ['For memory and focus', 'brain', 'Juice concentration 10%'],
    ['Instant energy', 'energy', 'Energy 400 kcal'], ['Strong bones', 'bones', 'Fish may have bones'], ['Good for your heart', 'heart', 'Twirlo Little Hearts'], ['Aids digestion', 'digestion', 'Digestive biscuits'], ['Diabetic friendly', 'blood sugar', 'Total sugar 9 g'],
    ['Glowing skin', 'skin and hair', 'Potatoes with skin'], ['Detox tea', 'detox', 'Clean and dry'], ['Better sleep', 'sleep and stress', 'Distressed look'], ['Builds muscle', 'muscle', 'Mussels in oil'], ['Clinically proven', 'proof', 'Proven taste'],
    ['Doctor recommended', 'doctor', 'Recommended serving'], ["India's No. 1 oats", 'number one', 'Batch No. 1'], ['Superfood', 'superfood', 'Super tasty food'], ['Prevents common cold', 'illness', 'Treats best served cold'], ['Healthy snack', 'health', 'Ministry of health'],
  ]) { const c = one(front, LIST, about)!; assert.ok(c, front); assert.equal(c.back, '', front); assert.equal(c.look, true); assert.match(c.note, /cannot check this from a pack/); silent(quiet, LIST) }
  assert.deepEqual(see(one('Weight loss', LIST + 'Works as part of a balanced diet and exercise.', 'weight')), ['Works as part of a balanced diet and exercise', true])
  assert.equal(one('Weight loss', LIST + 'As part of a balanced diet.', 'weight')!.note, 'The pack prints a condition for this')
  assert.equal(one('Strong bones', table('Calcium 300 mg'), 'bones')!.back, 'Calcium 300 mg in 100 g'); assert.equal(run('Taller! Grow taller', LIST).length, 1)
  // the star line is already in pairs()
  silent('Grow taller*', LIST + '* Compared with cornflakes.')
})
test('every line is short, neutral and quotes the pack', () => {
  const all = [...samples().packs.flatMap((p) => run(p.says ?? '', p.text)), ...run('Low fat, high protein, sugar free, 100% natural, pure, organic, fortified, real fruit, no preservatives, no MSG, grow taller, No. 1', 'Ingredients: Maida, Sugar, Flavour enhancer (635), Artificial colour (102). ' + table('Total fat 9 g\nProtein 7 g\nTotal sugars 9 g'))]
  assert.ok(all.length > 9)
  for (const c of all) { assert.ok(c.note.length <= 90 && c.front.length <= 90 && c.back.length <= 90, JSON.stringify(c)); assert.doesNotMatch(c.note, /—|\.$|\b(?:fake|false|lie|misleading|illegal|violates?|healthy|unhealthy|safe|bad)\b/i); assert.ok(c.back || c.note.includes(NOT_FOUND) || c.note.startsWith('We cannot check')) }
})
test('"no maida" is shown beside a wheat claim too', () => { assert.ok(claims('Butter Cookies\nNo Maida\nMade with whole wheat', 'Ingredients: Refined wheat flour (Maida) 60%, Sugar, Salt', {}).some((c) => c.front === 'No Maida' && c.look)) })
// Each of these is checked against FSSAI's own text, see whats-inside-claim-rules.md
test('natural, fresh, home-made, ORS, blood and blood pressure on the front', () => {
  const T = 'Ingredients: Sugar, Maltodextrin, Milk solids, Salt. Contains milk.', one = (f: string, n = {}) => claims(f, T, n, 'g')[0]
  assert.match(one('100% Natural').note, /“natural” is for one food with nothing added/); assert.ok(one('100% Natural').look); assert.equal(one('Natural flavours'), undefined)
  assert.equal(claims('Natural', 'Ingredients: Almonds.', {}, 'g')[0].look, false)
  assert.match(one('Freshly packed').note, /FSSAI/); assert.match(one('Home-made taste').note, /FSSAI/)
  assert.match(one('ORS Plus').note, /FSSAI does not allow “ORS” on a food label/); assert.equal(claims('ORS', 'Oral Rehydration Salts I.P. Sodium chloride', {}, 'g').length, 0, 'the medicine itself')
  assert.equal(one('Purifies the Blood').about, 'blood'); assert.match(one('Helps reduce risk of high BP', { sodium: 300 }).back, /Sodium 300 mg/)
})
