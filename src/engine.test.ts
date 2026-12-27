import test from 'node:test'
import assert from 'node:assert/strict'
import { addsUp, withTable, check, checkAll, unclear, readDate, readNutrition, readAdditives, daysLeft, saltShare, firstIngredient, tidy, search, flatLabel, dietCheck, clash, foundWords, byDay, dayName, logFrom, stamp, trim, type Did } from './engine.ts'

const salted = 'Ingredients: Potatoes (62%), Edible Vegetable Oil (Palmolein), Iodised Salt, Antioxidant (INS 319). May contain traces of nuts.'
const masala = 'Potatoes, Seasoning [Wheat Flour, Sugar]. Contains wheat. May contain traces of peanuts.'
const kind = (t: string, a: string) => check(t, a)?.kind ?? null

test('a "may contain" line is never dropped', () => {
  assert.equal(kind(salted, 'Tree nuts'), 'may')
  assert.equal(kind(masala, 'Peanuts'), 'may')
  assert.equal(kind('Made in a facility that also handles milk and soy.', 'Milk'), 'may')
  assert.equal(kind('MAY CONTAIN TRACES OF\nMILK, EGG AND SESAME', 'Sesame'), 'may')
})
test('contains beats may contain, in any order', () => {
  assert.equal(kind(masala, 'Wheat'), 'contains')
  assert.equal(kind('May contain nuts, milk. Contains milk solids.', 'Milk'), 'contains')
  assert.equal(kind('May contain nuts contains wheat', 'Wheat'), 'contains')
})
test('other names count', () => {
  assert.equal(kind(salted, 'Palm oil'), 'contains')
  assert.equal(kind('Whey powder, cocoa', 'Milk'), 'contains')
  assert.equal(kind('Refined wheat flour (maida) 62%', 'Maida'), 'contains')
  assert.equal(kind('Groundnut oil', 'Peanuts'), 'contains')
  assert.equal(kind('Sarson, salt', 'Mustard'), 'contains')
})
test('look-alikes do not count', () => {
  assert.equal(kind('Coconut milk, peanut butter', 'Milk'), null)
  assert.equal(kind('Coconut, nutmeg, doughnut', 'Tree nuts'), null)
  assert.equal(kind('Eggplant, buckwheat', 'Egg'), null)
  assert.equal(kind('Buckwheat', 'Wheat'), null)
  assert.equal(kind('Coconut milk, milk powder', 'Milk'), 'contains')
})
test('free-from claims are not a warning, but a real one still is', () => {
  assert.equal(kind('Egg free. Sugar, flour.', 'Egg'), null)
  assert.equal(kind('Gluten free oats. Contains wheat.', 'Wheat'), 'contains')
})
test('unclear print is unsure, never clear', () => {
  assert.equal(kind(salted, 'Peanuts'), 'may') // "nuts" can include peanuts
  assert.equal(kind('may contain rnilk', 'Milk'), 'unsure')
  assert.equal(kind('contains peanuls', 'Peanuts'), 'unsure')
})
test('typed words work', () => {
  assert.equal(kind('Sugar, jaggery, gum', 'jaggery'), 'contains')
  assert.equal(kind('a+b (c)', 'c)'), 'contains')
})
test('the most serious find comes first', () => {
  assert.deepEqual(checkAll(masala, ['Peanuts', 'Wheat']).map((f) => f.kind), ['contains', 'may'])
})
test('dates are day first and never invented', () => {
  assert.equal(readDate('MFD 15/09/26 USE BY 14/03/27')?.iso, '2027-03-14')
  assert.equal(readDate('Best before: 02 Nov 2026')?.iso, '2026-11-02')
  assert.equal(readDate('EXP FEB 2028')?.iso, '2028-02-29')
  assert.equal(readDate('Expiry 08/2027')?.iso, '2027-08-31')
  assert.equal(readDate('USE BY 31/02/27'), null)
  assert.equal(readDate('MFD 15/09/26'), null)
  assert.equal(readDate('Best before 4 months from manufacture'), null)
})
test('days, salt and nutrition', () => {
  assert.equal(daysLeft('2027-03-14', '2026-11-15'), 119)
  assert.equal(daysLeft('2026-11-02', '2026-11-15'), -13)
  assert.equal(saltShare(680 * 0.52), 18)
  const n = readNutrition('Energy 540 kcal Protein 6.5 g Carbohydrate 52.0 g Total sugars 2.4 g Added sugars 0.8 g Total fat 34.0 g Saturated fat 15.0 g Sodium 680 mg')
  assert.deepEqual(n, { kcal: 540, sugar: 2.4, added: 0.8, fat: 34, satfat: 15, carbs: 52, protein: 6.5, sodium: 680 })
  assert.deepEqual(readNutrition('nothing here'), {})
})
test('additives and first ingredient', () => {
  assert.equal(readAdditives(salted)[0].name, 'TBHQ')
  assert.deepEqual(readAdditives('INS 999'), [{ code: '999', name: undefined, job: undefined }])
  assert.equal(firstIngredient(salted), 'Potatoes (62%)')
})
test('a misread number is left blank, not guessed', () => {
  // real output from a photo: 0.8 g read as "08g", 15.0 g as "1508"
  const n = readNutrition('Energy 540 kcal\nTotal sugars 2.4 g\nAdded sugars 08g\nTotal fat 34.0 g\nSaturated fat 1508 f\nSodium 680 mg')
  assert.deepEqual(n, { kcal: 540, sugar: 2.4, fat: 34, sodium: 680 })
  assert.equal(readNutrition('Total sugars 2.4 g Added sugars 8 g').added, undefined)
  assert.equal(readNutrition('Protein 658 g').protein, undefined)
})
test('tidy removes shine but never a warning', () => {
  const real = "A & ITT\n— CL — Ny\nA —— \\ -—\nam SALTED POTATO CHIPS NET 52g\ny INGREDIENTS: Potatoes (62%), lodised\nSalt, Antioxidant (INS 319).\nMay contain traces of nuts.\nUSE BY 14/03/27\n- '3 “1\noF od i\n— 4 i f"
  assert.equal(tidy(real), 'SALTED POTATO CHIPS NET 52g\nINGREDIENTS: Potatoes (62%), lodised\nSalt, Antioxidant (INS 319).\nMay contain traces of nuts.\nUSE BY 14/03/27')
  assert.ok(tidy('.. egg, soy ..\n— ~ milk').includes('egg, soy'))
  assert.ok(tidy('— ~ milk').includes('milk'))
  assert.equal(check(tidy(real), 'Tree nuts')?.kind, 'may')
})
test('words that lost their space still count', () => {
  assert.equal(kind('Cashewnuts, sugar', 'Tree nuts'), 'contains')
  assert.equal(kind('Wheatflour, salt', 'Wheat'), 'contains')
  assert.equal(kind('Wholewheat, salt', 'Wheat'), 'contains')
  assert.equal(kind('Cocoa, Milkfat', 'Milk'), 'contains')
  assert.equal(kind('Peanutoil', 'Peanuts'), 'contains')
  assert.equal(kind('Butternut squash, eggplant, coconutoil', 'Milk'), null)
  assert.equal(kind('Butternut squash, coconutoil', 'Tree nuts'), null)
})
test('a semicolon does not break or stretch a may-contain list', () => {
  assert.equal(kind('Sugar. May contain Milk, Soy; Nuts', 'Tree nuts'), 'may')
  assert.equal(kind('May contain nuts; wheat flour and salt', 'Wheat'), 'contains') // never made weaker
  assert.equal(kind('MAY CONTAIN NUTS\nINGREDIENTS: Wheat flour', 'Wheat'), 'contains')
})
test('search finds other names and part words', () => {
  assert.equal(search(salted, 'palm')?.word, 'palmolein')
  assert.equal(search(salted, 'nut')?.kind, 'may')
  assert.equal(search(masala, 'gluten')?.word, 'wheat')
  assert.equal(search(salted, 'potato')?.word, 'potatoes')
  assert.equal(search(salted, 'jowar'), null)
})

const biscuit = 'Ingredients: Refined Wheat Flour (Maida) (62%), Butter (4%), Milk Solids, Egg Powder. Contains wheat, milk and egg.'
test('a non-veg mark is a warning for veg only and vegan, and nothing for others', () => {
  assert.equal(dietCheck({ text: biscuit, mark: 'nonveg' }, 'veg')?.kind, 'no')
  assert.equal(dietCheck({ text: biscuit, mark: 'nonveg' }, 'veg')?.word, 'egg')
  assert.equal(dietCheck({ text: salted, mark: 'nonveg' }, 'veg')?.kind, 'no')
  assert.equal(dietCheck({ text: '', mark: 'nonveg' }, 'vegan')?.kind, 'no')
  assert.equal(dietCheck({ text: biscuit, mark: 'nonveg' }, 'all'), null)
  assert.equal(dietCheck({ text: biscuit, mark: 'nonveg' }), null) // people saved before this existed
})
test('veg and egg gets a calm note only when egg is the only animal item printed', () => {
  const k = (text: string) => dietCheck({ text, mark: 'nonveg' }, 'vegegg')?.kind
  assert.equal(k(biscuit), 'check')
  assert.equal(k('Sugar, flour'), 'no')
  assert.equal(k('Egg, chicken'), 'no')
  assert.equal(k('Egg, gelatin'), 'no')
  assert.equal(k('Egg. May contain fish.'), 'no')
  assert.equal(k('Sugar. May contain egg.'), 'no')
})
test('no mark is never a pass', () => {
  for (const e of ['veg', 'vegegg', 'vegan'] as const) {
    assert.equal(dietCheck({ text: salted }, e)?.kind, 'unmarked')
    assert.equal(dietCheck({ text: salted, noMark: 'notfound' }, e)?.kind, 'unmarked')
  }
  assert.equal(dietCheck({ text: 'Chicken, salt' }, 'veg')?.kind, 'no')
  assert.equal(dietCheck({ text: 'Toned milk', noMark: 'notneeded' }, 'veg')?.kind, 'ok')
})
test('vegan also reads the ingredients, and a green mark is not enough', () => {
  for (const w of ['milk', 'ghee', 'butter', 'curd', 'whey powder', 'casein', 'paneer', 'honey', 'egg', 'meat', 'fish', 'gelatin']) assert.equal(dietCheck({ text: `Sugar, ${w}, salt`, mark: 'veg' }, 'vegan')?.kind, 'no', w)
  assert.equal(dietCheck({ text: salted, mark: 'veg' }, 'vegan')?.kind, 'check')
  assert.equal(dietCheck({ text: 'Sugar. May contain milk.', mark: 'veg' }, 'vegan')?.tone, 'warn')
  assert.equal(dietCheck({ text: 'Peanut butter, cocoa butter, coconut milk', mark: 'veg' }, 'vegan')?.kind, 'check')
})
test('a printed word that contradicts a green mark says look again', () => {
  for (const w of ['egg', 'chicken', 'fish', 'gelatine']) {
    assert.equal(dietCheck({ text: `Sugar, ${w}`, mark: 'veg' }, 'veg')?.kind, 'again', w)
    assert.equal(clash({ text: `Sugar, ${w}`, mark: 'veg' })?.word, w)
  }
  assert.equal(dietCheck({ text: 'Milk, honey, ghee', mark: 'veg' }, 'veg')?.kind, 'ok') // veg in India
  for (const t of ['Sugar. May contain egg.', 'Button mushroom, soya meat, veg mayonnaise', 'Egg free. Sugar']) assert.equal(clash({ text: t, mark: 'veg' }), undefined, t)
})
test('the clear label is flat and drops nothing', () => {
  const s = flatLabel(salted)
  assert.deepEqual(s.items.map((x) => x.name), ['Potatoes', 'Edible Vegetable Oil (Palmolein)', 'Iodised Salt', 'Antioxidant'])
  assert.deepEqual(s.items[0].notes, ['62%'])
  assert.deepEqual(s.items[1].notes, ['Palmolein is palm oil'])
  assert.match(s.items[3].notes[0], /INS 319 is TBHQ/)
  assert.deepEqual(s.warnings, ['May contain traces of nuts'])
  const m = flatLabel('Ingredients: Potatoes, Seasoning (12%) [Spices (Chilli, Onion), Wheat Flour, Flavour Enhancers (INS 627, INS 631)]. Contains wheat. May contain traces of peanuts.')
  assert.deepEqual(m.items.map((x) => x.name), ['Potatoes', 'Seasoning', 'Spices', 'Chilli', 'Onion', 'Wheat Flour', 'Flavour Enhancers'])
  assert.deepEqual(m.warnings, ['Contains wheat', 'May contain traces of peanuts'])
  assert.deepEqual(flatLabel('Ingredients: Salt, Oil (Palm, Sugar. Contains milk.').items, []) // a lost bracket: do not guess
  assert.deepEqual(flatLabel('Salt. Made in a facility that also handles milk.').warnings, ['Made in a facility that also handles milk'])
  assert.deepEqual(flatLabel('Facility that also handles milk').warnings, ['Facility that also handles milk'])
  assert.deepEqual(flatLabel('hello'), { items: [], warnings: [] })
})

test('found words come from their own packs, and never include a word someone avoids', () => {
  const packs = [{ id: 'a', text: 'Oil (Palmolein), Refined Wheat Flour (Maida)' }, { id: 'b', text: 'Edible Oil (Palmolein)' }, { id: 'c', text: 'Maida', source: 'typed' }]
  assert.deepEqual(foundWords(packs, []).map((w) => [w.word, w.on.map((o) => o.id)]), [['Palmolein', ['a', 'b']], ['Maida', ['a']]])
  assert.deepEqual(foundWords(packs, ['Wheat']).map((w) => w.word), ['Palmolein'])
  assert.deepEqual(foundWords([], []), [])
})

test('history: newest first, by day, limited, and honest about old data', () => {
  const row = (id: string, at: string, did: Did = 'scanned') => ({ id, at, did, name: id })
  const log = [row('a', '2026-12-31'), row('b', '2027-01-02T09:00', 'ate'), row('c', '2027-01-01T08:00', 'threw'), row('d', '2027-01-02T19:40', 'finished')]
  assert.deepEqual(byDay(log, 'all', '2027-01-02').map(([d, l]) => [d, l.map((x) => x.id)]), [['Today', ['d', 'b']], ['Yesterday', ['c']], [dayName('2026-12-31', '2027-01-02'), ['a']]])
  assert.match(dayName('2026-12-31', '2027-01-02'), /Thursday.*31 December.*2026/)
  assert.deepEqual(byDay(log, 'removed', '2027-01-02').flatMap(([, l]) => l.map((x) => x.id)), ['d', 'c'])
  assert.equal(stamp(new Date(2027, 0, 2, 9, 5)), '2027-01-02T09:05')
  const many = trim(Array.from({ length: 250 }, (_, i) => ({ ...row(`r${i}`, `2026-01-01T00:00`, 'threw'), was: { img: 'data:x', text: 'Salt' } })))
  assert.equal(many.length, 200)
  assert.equal(many[0].id, 'r0')
  assert.deepEqual([many[19].was.img, many[20].was.img, many[20].was.text], ['data:x', undefined, 'Salt'])
  const old = logFrom([{ id: 'p', name: 'Chips', img: 'data:y', source: 'photo', added: '2026-12-20' }], [{ id: 'q', name: 'Chips', img: 'data:y', day: '2026-12-21', amount: 'half the pack', who: 'Asha' }])
  assert.deepEqual(old.map((l) => [l.did, l.at, l.pack, l.img]), [['ate', '2026-12-21', 'p', undefined], ['scanned', '2026-12-20', 'p', undefined]])
})
test('numbers are read when the unit is printed beside the name', () => {
  assert.deepEqual(readNutrition('Energy (kcal) 540 Protein (g) 6.5 Carbohydrate (g) 52 Total sugars (g) 2.4 Added sugars (g) 0.8 Total fat (g) 34 Saturated fat (g) 15 Sodium (mg) 680'), { kcal: 540, sugar: 2.4, added: 0.8, fat: 34, satfat: 15, carbs: 52, protein: 6.5, sodium: 680 })
  assert.deepEqual(readNutrition('Protein (g) 08 Total fat (g) Added sugars (g) 2! Sodium (mg) 90'), { sodium: 90 }) // a lost point, a lost number, and a smudge
})

test('a misread allergy word is never silent', () => {
  for (const [t, a] of [['Contains mllk.', 'Milk'], ['Contains mi1k.', 'Milk'], ['M1lk Solids', 'Milk'], ['Contains mil k.', 'Milk'], ['Contains mlk.', 'Milk'], ['May contain pean ut.', 'Peanuts'], ['Contains egq.', 'Egg'], ['Contains wheal.', 'Wheat'], ['Contains s0y.', 'Soy'], ['may contain nuls', 'Tree nuts'], ['may contain nuls', 'Peanuts'], ['Contains almnds', 'Tree nuts']]) assert.equal(check(t, a)?.kind, 'unsure', t + ' ' + a)
})
test('clean words raise no false alarm', () => {
  const t = 'Ingredients: Corn Meal, Dahl, Rice, Sugar, Iodised Salt, Cocoa Solids, Spices, Water, Lime, Potato, Tomato, Chilli, Citric Acid, Malt, Mint, Lemon, Basil, Oats, Barley, Vinegar, Yeast, Butterscotch, Coconut Milk.'
  assert.deepEqual(checkAll(t, ['Milk', 'Peanuts', 'Tree nuts', 'Wheat', 'Soy', 'Egg', 'Fish', 'Shellfish', 'Sesame', 'Mustard', 'Meat']), [])
})
test('Hindi and Marathi words are found', () => {
  assert.equal(check('सामग्री: दूध, चीनी', 'Milk')?.kind, 'contains')
  assert.equal(check('इसमें मूंगफली हो सकती है।', 'Peanuts')?.kind, 'may')
  assert.equal(check('यात शेंगदाणे असू शकतात', 'Peanuts')?.kind, 'may')
  assert.equal(check('अंडा रहित', 'Egg'), null)
  assert.equal(check('मधुमेह', 'Honey'), null)
})
test('a word we cannot read in a warning sentence is named', () => {
  assert.deepEqual(unclear('Contains xqzlk and milk.'), ['xqzlk'])
  assert.deepEqual(unclear('Contains wheat, milk and egg. May contain traces of nuts. Contains permitted natural colour and added flavours.'), [])
  assert.deepEqual(unclear('Ingredients: Sugar, Zorb.'), [])
  assert.deepEqual(unclear('Contains mllk.'), [])
})
test('a bracket that ends on the next line keeps the list whole', () => {
  const t = tidy('INGREDIENTS: Milk Solids (70%), Sugar, Colour (INS\n160a).\n~ |\nContains milk.')
  assert.equal(flatLabel(t).items.length, 3); assert.doesNotMatch(t, /~/)
})
test('shine is not taken for sesame, and a cut-off heading still counts', () => {
  assert.equal(check('Ta lil rd\nLIL', 'Sesame'), null)
  assert.equal(check('Contains tll.', 'Sesame')?.kind, 'unsure')
  assert.equal(flatLabel('EDIENTS: Refined wheat flour (Maida), Palm oil, Salt. Contains Wheat').items.length, 3)
})
test('label words after the warning are not taken for a food we could not read', () => {
  assert.deepEqual(unclear('Contains Milk Netritional Information (Approximate values) per serve, % RDA'), [])
  assert.deepEqual(unclear('Contains Wheat and Mxlkq.'), ['mxlkq'])
})
test('a warning that stops in the middle of a word asks the people it may be about', () => {
  // a real pack, with its last letter in a fold
  const t = 'Note: Contains Wheat & Nu\nMilk, Oats and Soy.'
  assert.equal(kind(t, 'Tree nuts'), 'unsure'); assert.equal(kind(t, 'Fish'), null); assert.equal(kind(t, 'Wheat'), 'contains')
  assert.equal(kind('May contain milk, pean', 'Peanuts'), 'unsure'); assert.equal(kind('Contains milk and soy', 'Peanuts'), null); assert.equal(kind('Contains wheat, milk and soya\nNutrition', 'Fish'), null)
})
test('an allergy someone types themselves is found under every name we know for it', () => {
  for (const [t, a] of [['Contains peanuts.', 'peanut'], ['groundnut oil', 'peanut'], ['Contains cashew.', 'Cashews'], ['with kaju', 'cashew'], ['Contains egg.', 'Eggs'], ['Contains prawn.', 'Prawns'], ['Contains almond.', 'Nuts'], ['Contains peanut.', 'nuts'], ['Contains wheat.', 'Gluten'], ['Barley malt', 'gluten'], ['butter, whey', 'milk'], ['Contains tree nuts.', 'cashew'], ['tuna', 'seafood'], ['Contains strawberry.', 'Strawberries'], ['jaggery', 'Jaggery']]) assert.equal(kind(t, a), 'contains', `${a} in ${t}`)
  assert.equal(kind('May contain almond.', 'Nuts'), 'may'); assert.equal(kind('Contains almond.', 'cashew'), null); assert.equal(kind('Sugar, salt', 'peanut'), null); assert.equal(kind('Sugar', '  '), null); assert.equal(kind('non-dairy, sugar', 'milk'), null)
})
test('the worse a warning is read, the less it may look clean', () => assert.equal(unclear('Contains zolmn, graep, brelt, kwone, dlosh, frunt, trabe.').length, 6))
test('the size and the end of a warning are not thrown away as scraps', () => {
  assert.equal(tidy('Net 70 g\nlil\nContains wheat and\nnu\nxz'), 'Net 70 g\nContains wheat and\nnu'); assert.equal(kind(tidy('Contains wheat and\nnu\nxz'), 'Peanuts'), 'unsure')
})
test('cocoa butter over two lines, and milk in the name of the maker, are not milk', () => {
  assert.equal(kind("Ngredlents: Cocoa solids, sugar, cocoa\nbutter, emulsifiers (322, 476).\nManufactured by:\nDistrict Co-operative\nMilk Producers' Union Ltd.\nCo-operative Milk\nMarketing Federation Ltd.", 'Milk'), null)
  assert.equal(kind('Milk solids, sugar. Mfd by Hill Dairy Pvt Ltd', 'Milk'), 'contains'); assert.ok(flatLabel('ngredlents: Cocoa solids, sugar, cocoa\nbutter, emulsifiers (322, 476).').items.length > 2)
})
test('"a better texture" is not a misread butter, but "buttcr" is', () => { assert.equal(kind('For a better texture. Cocoa solids', 'Milk'), null); assert.equal(kind('sugar, buttcr, salt', 'Milk'), 'unsure') })
test('an additive number is only given its own name', () => {
  const n = (t: string) => readAdditives(t).map((a) => `${a.code} ${a.name ?? '?'}`)
  assert.deepEqual(n('Improvers (INS 1101, INS 1100)'), ['1101 Protease', '1100 Amylase']); assert.deepEqual(n('INS 1109'), ['1109 ?']); assert.deepEqual(n('Colour (INS 150d), INS 160a'), ['150d Caramel colour', '160a Carotene or paprika colour'])
  assert.deepEqual(n('Emulsifiers (INS 322(i), 471 & 476)'), ['322 Lecithin', '471 Mono and diglycerides', '476 PGPR']); assert.deepEqual(n('cocoa butter, emulsifiers (322, 476), sugar'), ['322 Lecithin', '476 PGPR']); assert.deepEqual(n('stabilizer 339 (ii)'), ['339 Sodium phosphate'])
  assert.deepEqual(n('Energy 521 kcal, serve 150 g, colours 100 g, Emulsifier 250 mg, 388 001'), [])
})
test('the numbers check each other, and a second look only counts when it helps', () => {
  const good = 'Energy 529 kcal\nTotal fat 28.7 g\nCarbohydrate 60.6 g\nProtein 7.9 g', bad = good.replace('28.7', '8.7')
  assert.equal(addsUp(readNutrition(good)), true); assert.equal(addsUp(readNutrition(bad)), false); assert.equal(addsUp(readNutrition('Energy 529 kcal, Protein 7.9 g')), undefined)
  assert.equal(readNutrition(withTable(bad, good)).fat, 28.7); assert.equal(withTable(good, bad), good + '\n' + bad); assert.equal(readNutrition(withTable(good, bad)).fat, 28.7)
  assert.equal(readNutrition(withTable('Energy 529 kcal\nProtein 7.9 g', 'Total fat 28.7 g')).fat, 28.7); assert.equal(withTable(bad, 'Store in a cool place 25'), bad)
  assert.equal(readNutrition('TotalFat(g) 14.5 0.4 1%').fat, 14.5)
})
test('tidying keeps a price that stands under its name', () => { assert.match(tidy('Batch no.\nM.R.P.\n:100.00\n(Incl.of all Taxes)'), /M\.R\.P\. :100\.00/) })
