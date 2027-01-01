import test from 'node:test'
import assert from 'node:assert/strict'
import { noWarning, around, addsUp, withTable, check, checkAll, unclear, readDate, readNutrition, readAdditives, daysLeft, saltShare, firstIngredient, tidy, search, flatLabel, dietCheck, clash, foundWords, byDay, dayName, logFrom, stamp, trim, type Did } from './engine.ts'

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
  assert.deepEqual(flatLabel('Ingredients: Salt, Oil (Palm, Sugar. Contains milk.').items.map((x) => x.name), ['Salt', 'Oil Palm', 'Sugar']) // one lost bracket: every name is still a printed one
  assert.deepEqual(flatLabel('Ingredients: Salt (a (b (c (d, Sugar. Contains milk.').items, []) // too broken: do not guess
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
test('photos around a bottle: a cut-off line does not change what the whole line says', () => {
  const whole = 'Ingredients: Almonds (35%), Raisins, Salt.\nContains almonds. May contain traces of peanuts, sesame and milk.', cut = 'ces of peanuts, sesame and milk.\nEnergy 570 kcal'
  const kind = (t: string, a: string) => checkAll(t, [a])[0]?.kind
  assert.equal(kind(`${whole}\n${cut}`, 'Milk'), 'contains'); assert.equal(kind(around([cut, whole]), 'Milk'), 'may'); assert.equal(kind(around([whole, cut]), 'Milk'), 'may'); assert.match(around([whole, cut]), /570 kcal/)
  assert.equal(kind(around([whole, 'ain trasces of peanuts, sesame and milk.']), 'Milk'), 'may', 'also with misread letters')
  assert.equal(kind(around([whole, 'ame and milk.']), 'Milk'), 'may', 'a very short piece')
  // nothing new is ever dropped
  assert.equal(kind(around([whole, 'CONTAINS\nsesame and milk.']), 'Milk'), 'contains')
  assert.equal(kind(around([whole, 'Milk solids, raisins, sugar and salt']), 'Milk'), 'contains')
  assert.equal(kind(around([whole, 'Allergens\nContains milk.']), 'Milk'), 'contains'); assert.equal(kind(around([whole, 'ces of peanuts, sesame and milk, soy']), 'Soy'), 'contains'); assert.equal(around(['Net 500 g']), 'Net 500 g'); assert.equal(around([]), '')
})
test('a table without units counts only when its numbers add up', () => {
  const t = 'NUTRITION FACTS\nPer serving size 100gm\nEnergy (Kcal) 340 1.7\nProtein 2.1\nCarbohydrate 82.4\nTotal Sugars 56.9\nAdded Sugars 0\nDietary Fibre 4.38\nTotal Fat 0.5\nSaturated Fat 0'
  assert.deepEqual(readNutrition(t), { kcal: 340, protein: 2.1, carbs: 82.4, sugar: 56.9, added: 0, fibre: 4.38, fat: 0.5, satfat: 0 }); assert.deepEqual(readNutrition(t.replace('0.5', '14')), { kcal: 340 })
})
test('sulphites are found by name and by number, and sulphate is something else', () => {
  const k = (t: string) => check(t, 'Sulphites')?.kind
  assert.equal(k('People with grape allergy or sulfite sensitivity should avoid consumption.'), 'contains'); assert.equal(k('Preservative (INS 223)'), 'contains'); assert.equal(k('Dried apricots, Preservatives (202, 220)'), 'contains'); assert.equal(k('May contain traces of sulphites'), 'may')
  assert.equal(k('Firming agent (Calcium sulphate INS 516), Ferrous sulfate'), undefined); assert.equal(k('Energy 223 kcal'), undefined)
  assert.equal(check('Keep the jar closed to maintain the crunch and freshness of nuts.', 'Tree nuts'), null); assert.equal(check('Keep the freshness of nuts.', 'Peanuts'), null); assert.equal(check('Freshness of nuts. Contains nuts', 'Tree nuts')?.kind, 'contains')
})
test('one misread bracket does not lose the whole list, and a number stays with its own name', () => {
  const l = (t: string) => flatLabel(t).items.map((x) => x.name)
  assert.deepEqual(l('INGREDIENTS: Multigrain Flour Mix (64.8%) (Wheat Flour (Atta) (55.8%), Rice Flour (3%)}, Sugar, Cocoa Solids (5.3%), Colours (INS 150a, INS 150d).\nALLERGEN DECLARATION: CONTAINS WHEAT').slice(-3), ['Sugar', 'Cocoa Solids', 'Colours']); assert.ok(l('Ingredients: Sugar, Raising agent (500(), Yeast, Salt. Contains Wheat').includes('Yeast'))
  assert.deepEqual(readNutrition('377 kcal 5%\nEnergy 11g\nProtein\nCarbohydrate 79g'), { carbs: 79 }); assert.equal(readNutrition('Energy (kcal) 64, 0.2%; Protein (g) 6.8; Carbohydrate (g) 9.3;').protein, 6.8)
})
test('numbers are always for 100 g, however the pack prints them', () => {
  const jam = readNutrition('Serving size 15 g\nPer serve\nEnergy (kcal) 45.74 2.29% 304.92\nProtein (g) 0.08 0.50\nCarbohydrate (g) 11.43 76.23\nSugar (g) 10.37 69.13\nAdded Sugar (g) 10.00 20.00% 66.66\nSodium (mg) 24.77 1.24% 165.12')
  assert.equal(jam.kcal, 304.92); assert.equal(jam.sugar, 69.13); assert.equal(jam.sodium, 165.12)
  const chaat = readNutrition('NUTRITIONAL INFORMATION\nPer serve (5g)\nEnergy 16.90kcal 0.84%\nProtein 0.25g\nTotal Fat 0.17g\nCarbohydrate 3.59g'); assert.equal(chaat.kcal, 338); assert.equal(chaat.carbs, 71.8)
  // 100 first stays first, also for a drink whose serving is more than 100
  assert.equal(readNutrition('SERVING SIZE: 125ml\n100ml 125ml %RDA\nENERGY (kcal) 51.8 64.75 3.2%\nCARBOHYDRATE (g) 12.95 16.19\nTOTAL SUGARS (g) 12.9 16.13').kcal, 51.8)
  assert.equal(readNutrition('Per 100 g Per Serve (70 g)\nEnergy (kcal) 384 269\nCarbohydrate (g) 59.6 41.7\nTotal fat (g) 12.5 8.8\nProtein (g) 8.2 5.7').kcal, 384)
})
test('numbers that slipped one row go back only when they make the printed calories', () => {
  const t = 'NUTRITIONAL INFORMATION\n514 Kcal 8%\nENERGY 7.0 g\nPROTEIN 63.3 g\nCARBOHYDRATES 2.0 g\nTOTAL SUGARS 2.0 g 1%\nADDED SUGARS 4.0g\nTOTAL DIETARY FIBER 25.0 g 11 %\nTOTAL FAT 12.0 g 16 %\nSATURATED FAT 0.1 g\nCHOLESTEROL 1 mg\nSODIUM 868 mg 13 %', n = readNutrition(t)
  assert.deepEqual([n.kcal, n.protein, n.carbs, n.fat, n.satfat, n.fibre], [514, 7, 63.3, 25, 12, 4]); assert.notEqual(readNutrition(t.replace('25.0', '5.0')).protein, 7)
})
test('numbers in a running sentence', () => {
  const n = readNutrition('PER 100 g PRODUCT, PER SERVE, RDA/SERVE: ENERGY (kcaI)-285,57,3%;PROTEIN(g)-0.3,0.1; CARBOHYDRATE (g)- 70.5, 14.1, [TOTAL SUGARS (g)- 68.1, 13.6; TOTAL FAT (g)- 0.1, TRACE'); assert.deepEqual([n.kcal, n.protein, n.carbs, n.sugar, n.fat], [285, 0.3, 70.5, 68.1, 0.1]); assert.equal(readNutrition('Energy 100 kcal, Protein 3,4 g').protein, 3.4)
})
test('"treenuts" in one word is a warning about tree nuts', () => {
  for (const w of ['Treenuts', 'Tree nuts', 'Tree-nuts', 'TREENUT', 'tree  nuts', 'Tre nuts', 'Treenut']) assert.ok(['may', 'unsure'].includes(check(`Contains Peanuts, Milk. May contain ${w}`, 'Tree nuts')?.kind ?? ''), w)
  assert.equal(check('Made in the facility that\nprocesses Peanuts, Treenuts', 'Tree nuts')?.kind, 'may')
  assert.equal(check('May contain treenuts', 'nuts')?.kind, 'may'); assert.equal(check('May contain treenuts', 'cashew')?.kind, 'may')
})
test('a named nut is not a peanut, and makhana is not a nut', () => {
  for (const t of ['Processed in a facility that also processes Tree Nuts.', 'Contains Cashew Nuts.', 'May contain Tree-nuts', 'Contains Hazel nuts, Pine Nuts', 'Contains treenuts']) assert.equal(check(t, 'Peanuts'), null, t)
  // the bare word can be any nut
  assert.equal(check('Contains nuts', 'Peanuts')?.kind, 'may'); assert.equal(check('May contain Tree Nuts and other nuts', 'Peanuts')?.kind, 'may'); assert.equal(check('May contain Ground Nuts', 'Peanuts')?.kind, 'may')
  for (const t of ['Ingredients: Makhana (Fox Nuts) 70%, Olive Oil', 'Ingredients: Foxnuts, Salt', 'Ingredients: Fox nut, Lotus nuts']) { assert.equal(check(t, 'Tree nuts'), null, t); assert.equal(check(t, 'Peanuts'), null, t) }
  assert.equal(check('Ingredients: Makhana (Fox Nuts), Almonds', 'Tree nuts')?.kind, 'contains')
})
test('food in a recipe or a serving tip is never counted as an ingredient', () => {
  const k = (t: string, a = 'Milk') => check(t, a)?.kind
  assert.equal(k('Ingredients:CoffeeBeans.Add1.5gcoffeepowderto150mlhotwater/milk.Add sugar totaste.'), undefined)
  assert.equal(k('Ingredients: Tea. Add 2 tsp to 150 ml hot water or milk.'), undefined)
  assert.equal(k('crackle V tsp mustard, curry leaves & add to dal', 'Mustard'), undefined)
  assert.equal(k('Oats blends with milk/water'), undefined); assert.equal(k('Goes well with milk'), undefined)
  // a whole recipe, with its words cut at the edge of the photo and no list of ingredients beside it: never stated
  for (const t of ['TOMATO PASTA RECIPE\nHeat 1 tbsp of oil in a pan. Add 1 cup veg\ntsp mixed herbs, 2 tbsp. tomato sauce.\ned cheese. Cook till cheese melts. Ga\ncheese, coriander and mixed herbs and se\nNET WT.:', '4-5 minutes. Add tsp. chili powder,\nbsp grated cheese. Cook till cheese melts.']) assert.notEqual(k(t), 'contains', t)
  // and real ingredients stay
  assert.equal(k('Ingredients: Sugar, Milk Solids (12%), Salt. Cook for 5 minutes.'), 'contains'); assert.equal(k('Ingredients: Seasoning mix 12 g, milk solids'), 'contains'); assert.equal(k('Ingredients: Added flavour, 150 ml milk'), 'contains')
  assert.equal(k('Cook for 5 minutes\nContains milk.'), 'contains'); assert.equal(k('Cook for 5 minutes, stir.\nIngredients: Wheat, milk powder'), 'contains')
  assert.equal(k('Add 1 cup of milk.\nMay contain milk'), 'may')
})
test('the table: always the numbers for 100 g, and a serving is never passed off as them', () => {
  // 100 g stands first, whatever the line above says
  const oil = readNutrition('PER SERVE%\nNUTRITIONALINFORMATION PER 100g PER 14 g\nENERGY (kcal) 900 126.00 6.30\nPROTEIN (g) 0 0.00 0.00\nTOTAL FAT (g) 100 14.00 20.89\nSATURATED FAT (SFA)(g) (NMT) 12 1.68 7.63\nPOLYUNSATURATED FAT (g) 25 3.50')
  assert.deepEqual([oil.kcal, oil.fat, oil.satfat], [900, 100, 12])
  // two columns, and in one row the first number was not read: what is left may be the serving
  const two = (row: string) => readNutrition(`Serving Size : 35 g\nPer 100g Per Serving\nEnergy (kcal) 380 133 7%\nProtein (g) 11 3.85\nCarbohydrate (g) 80 28\nTotal Fat (g) 1.2 0.42 0.6%\n${row}`)
  assert.equal(two('Sodium (mg) 19 2%').sodium, undefined); assert.equal(two('Sodium (mg) 54 19 1%').sodium, 54); assert.equal(two('Sodium (mg) 0').sodium, 0); assert.equal(two('Sodium (mg) 19 %').sodium, undefined)
  // unless its share of the day proves it: 35 g of it hold 7 g, and that is 32% of 22 g
  assert.equal(two('Saturated Fat (g) 20 32%').satfat, undefined, 'more than all the fat'); assert.equal(two('Added Sugars (g) 20 14%').added, 20)
  // "1oog" is 100 g, so nothing may be worked out from the serving
  assert.equal(readNutrition('NUTRITIONAL INFORMATION\n1oog Per Serve 18.1.4\nServing size: 50g\nSaturated Fat (g) 6.2 14.1%').satfat, 6.2)
  // a sentence about a day is not the table
  assert.equal(readNutrition('Energy (kcall 900 122.85\nTotal Fat (g) 100 13.65\nSatuated Fat (g]. #NMT 31 4.23 19.23%\nbasis of 2000kcal energy, 67g total fat, 22g saturated fat, 2g trans fat, 50g').satfat, 31)
  assert.equal(readNutrition('Energy (kcal) 385\nTras, Fat (g) 0 0%\nAdkded Sugars (g) 3').fat, undefined); assert.equal(readNutrition('Energy (kcal) 385\nAdkded Sugars (g) 3').sugar, undefined)
})
test('the table: a lost point is found by the sum, or the number is left out', () => {
  const t = (r: string) => readNutrition(`ENERGY 502 Kcal\nPROTEIN 6.9 g\nCARBOHYDRATES 62.1 g\n${r}`)
  assert.equal(t('TOTAL SUGARS 79 g\nTOTAL FAT 24.5 g').sugar, undefined, 'more sugar than carbohydrate'); assert.equal(t('TOTAL SUGARS 7.9 g\nTOTAL FAT 24.5 g').sugar, 7.9)
  assert.equal(t('TOTAL FAT 245 g').fat, 24.5); assert.equal(t('TOTAL FAT 24.5 g').fat, 24.5)
  // one of the two is wrong, and nothing says which
  const n = readNutrition('Energy-449kcal, Protein-7.3g, Carbohydrate-79.3g, of which Total Sugars 5.5g, Added Sugars-23.6g, Total Fat-11.4g'); assert.deepEqual([n.sugar, n.added], [undefined, undefined])
  // two numbers run together count only when they fit the serving
  const s = (l: string) => readNutrition(`1 serve = 70 g\nPer 100 g Per serve\nEnergy (kcal) 384 269 13%\nProtein (g) 8.2 5.7 11%\nCarbohydrate (g) 59.6 41.7 16%\n${l}`).sodium
  assert.equal(s('Sodium (mg) 1000.0700.0 29%'), 1000); assert.equal(s('Sodium (mg) 100.0700.0 29%'), undefined)
})
test('the table: a g that was read as 9, 0 or s', () => {
  const n = readNutrition('ENERGY (kcal) 101\nPROTEIN (9) 2.8\nCARBOHYDRATE (0) 16.5\nTOTAL SUGARS (s) 16.5\nTOTAL FAT (9) 2.7'); assert.deepEqual([n.protein, n.carbs, n.sugar, n.fat], [2.8, 16.5, 16.5, 2.7])
  const m = readNutrition('Energy, kcal 344 8.6\nProtien, g 21.4 20.0\nTotal Sugars. g 1.5\nTotal Fat g 28.0 21.0\nSaturated Fat. g 18.2 41.4\nSodium, mg 20 0.5'); assert.deepEqual([m.kcal, m.protein, m.sugar, m.fat, m.satfat, m.sodium], [344, 21.4, 1.5, 28, 18.2, 20])
  const k = readNutrition('Energy 58.0 kcal 5.8\nProtein 3.1g 11.5\nCarbohydrate 4.69 7.1\nTotal Sugars 4.6g\nTotal Fat 3.0g\nAdded Sugars 0.09'); assert.equal(k.carbs, 4.6); assert.equal(k.added, 0)
  assert.equal(readNutrition('Energy 642 kcal\nProtein 25.10 g\nTotal Sugars 5.51 g\nTotal Fat 55.05 g\nCarbohydrates 11.59 g').carbs, 11.59)
  // where no other row has its g behind the number, 4.69 is 4.69
  assert.equal(readNutrition('Energy (kcal) 58\nCarbohydrate (g) 4.69').carbs, 4.69)
})
test('a list with an allergen in it, and no allergy line: the app says so', () => {
  assert.equal(noWarning('Ingredients: Refined Wheat Flour, Sugar, Salt\nStore in a cool place'), true)
  for (const t of ['Ingredients: Wheat Flour, Sugar\nContains wheat', 'Ingredients: Wheat Flour, Salt\nALLERGEN STATEMENT', 'Ingredients: Wheat Flour, Sugar. May contain milk', 'Ingredients: Sugar, Salt, Rice', 'Ingredients: Milk Solids', '']) assert.equal(noWarning(t), false, t)
  // these say "contains" and are no allergy line
  assert.equal(noWarning('Ingredients: Wheat Flour, Soya, Spices (Contains Onion, Garlic)\nCONTAINS PERMITTED COLOUR'), true)
})
test('the table: rows are never moved to make a food of 12 calories', () => {
  const n = readNutrition('150g/1 cup), salt and sugar as per taste\nServings Per Package : 5\nServing Size : 35 g\nPer 100g Per Serving\nEnergy (kcal) 380 133 7%\nProtein (g) 11 3.9\nCarbohydrate (g) 28\nTotal Sugars (g) 0\nAdded Sugars (g) 0 0%\nTotal Fat (g) 0.4 0.6%\nSaturated Fat (g) 0.2 0 0%\nTrans Fat (g) 0 0 0%\nSodium (mg) 19 %')
  assert.equal(n.kcal, 380); assert.equal(n.protein, 11); assert.equal(n.carbs, undefined, '28 is the serving'); assert.equal(n.fat, undefined); assert.equal(n.sodium, undefined)
})
