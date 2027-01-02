import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMonths, barcodeSays, details, goodCode, lasts, stampLeft, weight } from './details.ts'

test('grey dot print on a chocolate box: packed, expiry, price, batch', () => {
  // as our reader gives it, letter mistakes included
  const d = details('Net Weight: 150g\nFor MRP (incl. of all taxes), Date of Packaging\n(Pkd.) & Expiry (Exp.), Batch No. (BN), see below.\nMRP180\nUSP1.20/g\nPkd.O9/DEC/26\nE×p.09/DEC/27\nBN. KIF343 1')
  assert.deepEqual(d, { how: 'label', packed: { iso: '2026-12-09' }, useBy: { iso: '2027-12-09' }, mrp: 180, unitPrice: '₹1.20 per g', batch: 'KIF3431' })
})
test('two months under "MFD. - USE BY" on a milk powder pouch', () => {
  const d = details('8901234567890\nMRP  (incl. of all taxes):\nLot No. - MFD. - USE BY:\nSee\nbelow\nRs.129 (Rs.0.65 per g)\n623304515B 01:06 B\nAUG/26-JUL/27\nLic.No.10012011000168\n1800 000 1947')
  assert.deepEqual(d.packed, { iso: '2026-08-01', month: true }); assert.deepEqual(d.useBy, { iso: '2027-07-31', month: true }); assert.equal(d.how, 'label')
  assert.deepEqual([d.mrp, d.unitPrice, d.batch, d.licence, d.code, d.care], [129, '₹0.65 per g', '623304515B', '10012011000168', '8901234567890', '1800 000 1947'])
})
test('the many ways a date is printed', () => {
  for (const [t, p, u] of [
    ['PKD: 12/11/26 USE BY: 10/05/27', '2026-11-12', '2027-05-10'], ['MFG DATE 05.10.2026\nEXP DATE 04.10.2027', '2026-10-05', '2027-10-04'], ['Mfd 03 NOV 26 Best Before 02 MAY 27', '2026-11-03', '2027-05-02'],
    ['PACKED ON 01-12-2026\nBEST BEFORE 6 MONTHS FROM PACKAGING', '2026-12-01', '2027-06-01'], ['Pkd: 14/12/26. Best before four months from date of packaging', '2026-12-14', '2027-04-14'], ['Best Before: 120 days from packaging. PKD 01/12/26', '2026-12-01', '2027-03-31'],
    ['USE BY 14/03/27\nMFD 14/09/26', '2026-09-14', '2027-03-14'], ['EXP 12/2027', undefined, '2027-12-31'], ['20/12/26\n24/12/26', '2026-12-20', '2026-12-24'],
  ] as const) { const d = details(t); assert.deepEqual([d.packed?.iso, d.useBy?.iso], [p, u], t) }
})
test('it never invents: one date alone, times, phone numbers and nutrition are not dates', () => {
  assert.equal(details('14/09/26').useBy, undefined); assert.deepEqual(details('Energy 521 3% Total Fat 33.1 5%\n6 AM-9PM 1800 258 3333').useBy, undefined)
  assert.equal(details('Rs.0.65 per g').mrp, undefined); assert.equal(details('12/14/26 exp 31/02/27').useBy, undefined); assert.equal(details('Pkd 09/12/27 Exp 09/12/26').useBy, undefined)
  assert.equal(details('20/12/26\n24/12/26').how, 'order')
})
test('small helpers', () => {
  assert.equal(addMonths('2026-08-31', 6), '2027-02-28'); assert.ok(goodCode('8901262070676')); assert.ok(!goodCode('8901262070675')); assert.deepEqual(lasts('BEST BEFORE SIX MONTHS FROM MANUFACTURE'), { n: 6, unit: 'month' }); assert.equal(lasts('use within 2 days once opened'), null)
})
test('a price never comes from the table of numbers, and a printer code is not a batch', () => {
  const d = details('MRP (incl. of all taxes):\n46.9 1.4 2%\nTotal Sugars (g) 43.0\n44474827/L10014398.001/00\nBN. k IF3431'); assert.equal(d.mrp, undefined); assert.equal(d.batch, 'KIF3431')
  assert.equal(details('M.R.P. Rs. 20/- (Incl. of all taxes)').mrp, 20); assert.equal(details('MRP ₹ 45.00\nUSP ₹0.45/g').mrp, 45); assert.equal(details('MRP ₹0.45/g').mrp, undefined)
})
test('a price on the line under its name', () => { assert.equal(details('Packed on.\n:Sept.2026\nM.R.P.\n:100.00\n(Incl.of all Taxes)').mrp, 100); assert.equal(details('MRP\n12.50 g').mrp, undefined); assert.equal(details('MRP:\n24\nBatch').mrp, undefined) })
test('the barcode line says what happened, and never hides a word the list adds', () => {
  const code = '8901234567890', says = (p: object, more?: string[]) => { const b = barcodeSays({ source: 'photo', ...p }, more)!; return `${b.title}. ${b.note}` }
  assert.match(says({}), /^We could not read a barcode in your photos/); assert.match(says({ code }), /^Barcode read.*not looked it up/); assert.match(says({ code, web: null }), /not on the free public list yet/); assert.match(says({ code, web: {} }), /^Barcode read. It is on the free public list/)
  assert.match(says({ code, web: {} }, ['peanuts']), /also names peanuts.*check/); assert.match(says({ code: '8901234567891' }), /One digit looks wrong/); assert.equal(barcodeSays({ source: 'sample' }), undefined)
  assert.match(says({ code, barcode: 'offline' }), /could not reach the free public list/); assert.match(says({ code, barcode: 'off' }), /switched off in Settings/)
})
test('weight: kilos and litres, its label on another line, and free extra', () => {
  const g = (t: string) => { const w = weight(t); return w && `${w.grams} ${w.unit}` }
  assert.equal(g('NET WEIGHT: 250 g'), '250 g'); assert.equal(g('NET WEIGH.5 kg'), '5000 g'); assert.equal(g('Net Qty.:\n21:43 L3\n1 kg'), '1000 g'); assert.equal(g('ANTITY: 190g'), '190 g'); assert.equal(g('Nett Weight: 1.5 kg'), '1500 g'); assert.equal(g('Net Volume: 2.25 L'), '2250 ml')
  assert.equal(g('NET QUANTITY\n(250 ml +150 ml Free)'), '400 ml'); assert.equal(g('1 litre (910 g)\nNET CONTENTS:'), '910 g')
  // the values stand a few rows lower than their names
  assert.equal(g('NET WT.:\nMRP:\n(incl. of all taxes)\nUNIT SALE PRICE : 175g\nBATCH NO.:'), '175 g')
  // never a serving, and never the 100 g of a table
  assert.equal(g('Serving size: 30 g\nPer 100 g'), undefined); assert.equal(g('NET WEIGHT :\nServing size 30 g\nEnergy per 100 g 400 kcal'), undefined); assert.equal(g('Protein 12 g'), undefined)
})
test('price: proven by the price for each gram, and never a piece of a date', () => {
  const p = (t: string) => details(t, '2027-01-01').mrp
  assert.equal(p('Net Weight: 200 g\nMRP 23-04-\n140.00/-:USP0.70/g'), 140); assert.equal(p('MRP:\nNet wt: 50 g\nRs. 450 Rs. 9.00 per g'), 450); assert.equal(p('(Inclusive of all taxes) 575.00'), 575)
  assert.equal(p('MRP (incl. of all taxes)\nNet Wt: 80 g\n4000(USP Rs.0.50/g)'), 40); assert.equal(p('Net Weight: 500g\nMRP\n135-00/0.27 Per9'), 135); assert.equal(p('NET WT.:\nMRP:\nUNIT SALE PRICE : 175g\n20.00\n0.11 Perg'), 20)
  assert.equal(p('MRP\n(Incl of all taxes)\nNET\nQUANTITY\n54.00\nUSP0.540/g\nNet.wt:100g'), 54); assert.equal(p('MRP (incl. of all taxes): USP\nNet Volume 60 ml\n735(0.58/ml)'), 35, 'the rupee sign came in as a 7'); assert.equal(p('MRP (incl. of all taxes): USP\n735(0.58/ml)'), undefined, 'nothing proves it')
  // a crossed-out price beside the new one: the price for each gram tells which one counts
  assert.equal(p('MRP\n(incl. of 310.00 260.00\nall taxes):\nUnit Sale\nPrice:\n0.26 Per g\nNet Qty.:\n1 kg'), 260)
  // two prices, one of them crossed out, or one for each state: the app does not choose
  assert.equal(p('Price:\n(incl. of 310.00 260.00'), undefined); assert.equal(p('MRP:\nNet Quantity: 100g\nKAR75.0/0.76\nGOA36.00/0.86'), undefined)
  assert.equal(p('USP: Rs 0.48/9'), undefined)
})
test('batch: the stamped code near the dates, and never a guess', () => {
  const b = (t: string) => details(t, '2027-01-01').batch
  assert.equal(b('BATCH NO.:\nMFG:\n20.00\n0.11 Per g\nH31KL2\n05/03/2026\n04/09/2027'), 'H31KL2'); assert.equal(b('Lot No.\n31F07BK2 12:36 25-05-2023 24-05-2024'), '31F07BK2'); assert.equal(b('BATCH NO.\nT127D045 01:20\nUSE BY DATE 23-04-25'), 'T127D045')
  assert.equal(b('L.NO. Lot\nRT4418KLM210:49\n26/MAY/2025\n26/MAY/2026'), 'RT4418KLM2'); assert.equal(b('Lot No.-MFD.-USE BY\nSEP/25-SEP/27-47190265'), '47190265'); assert.equal(b('Date of Manufacture Use By Batch No.\nRs.60.00 14 11 2026 13 02 2027 40718'), '40718')
  assert.equal(b('BEST BEFORE END:\n04-2025\nB.NO41H63'), '41H63')
  assert.equal(b('Lot No.-MFD.-USE BY: see side\nper g:61720384QA-25/12/25-25/10/26'), '61720384QA')
  assert.equal(details('Lic. No. 1\n0012063000064').code, undefined, 'a licence number with its first digit cut off')
  assert.equal(b('Batch No.:\n20 g\n05/03/2026'), undefined); assert.equal(b('Batch No.:\n01NOV26\n03JUL26'), undefined); assert.equal(b('Batch No. see seal\nIngredients: salt'), undefined); assert.equal(b('Batch No.\nAB12C\nXY34Z\n05/03/2026'), undefined)
})
test('dot print: signs read as 1 or as a colon, and dates with nothing between', () => {
  const d = (t: string) => { const x = details(t, '2027-01-01'); return [x.packed?.iso, x.useBy?.iso] }
  assert.deepEqual(d('PKD & UBD\n26/MAY12025\n26/MAY12026'), ['2025-05-26', '2026-05-26']); assert.deepEqual(d('Date Of Packing\nDate Of Expiry\n08/06:2026\n08/07/12026'), ['2026-06-08', '2026-07-08'])
  assert.deepEqual(d('MFD / USE BY\n22/10/2024\nPQZ51873\n20052025'), ['2024-10-22', '2025-05-20']); assert.deepEqual(d('PKD USE BY\nFEB25 JAN26'), ['2025-02-01', '2026-01-31']); assert.deepEqual(d('PKD\nEXPIRY DATE\n03JUL26\nC1NOV26'), ['2026-07-03', '2026-11-01'])
  assert.deepEqual(d('BEST BEFORE END:\n04-2025'), [undefined, '2025-04-30'])
  // the labels are one row away from their values: packed is always the earlier day
  assert.deepEqual(d('Batch No.:\n19/02/24\nDate of Pkg :\n18/02/26\nUse By :'), ['2024-02-19', '2026-02-18']); assert.deepEqual(d('DATE OF PACKING:\nCONTAINS 4 SERVINGS 24-03-25\nUSE BY DATE 23-04-25'), ['2025-03-24', '2025-04-23'])
  // no food is good for nine years: one of them was misread
  assert.deepEqual(d('Date Of Packing\nDate Of Expiry\n08/06/2026\n08/07/2035'), ['2026-06-08', undefined])
  assert.deepEqual(d('Call 20052025 for help'), [undefined, undefined]); assert.deepEqual(d('ratio 04 12025'), [undefined, undefined])
})
test('a closer look never loses the stamp of the wider one', () => {
  const wide = 'NET QUANTITY: 50g\nLot No.-MFD.-USE BY: see below\nSEP/25-SEP/27-47190265\nRs. 450 Rs. 9.00 per g\nIngredients: Coffee Beans', close = 'NET QUANTITY: 50g\nLot No.-MFD.-USE BY: see below\nIngredients: Coffee Beans'
  const d = details([close, ...stampLeft(close, wide)].join('\n'), '2027-01-01'); assert.deepEqual([d.packed?.iso, d.useBy?.iso, d.mrp, d.batch], ['2025-09-01', '2027-09-30', 450, '47190265'])
  assert.deepEqual(stampLeft(wide, close), []); assert.deepEqual(stampLeft(wide, wide), [])
})
test('a stamp cut at its edge does not beat the whole one, and after one label the later day counts', () => {
  const d = (t: string) => { const x = details(t, '2027-01-01'); return [x.packed?.iso, x.useBy?.iso] }
  assert.deepEqual(d('NET WEIGHT\nUSE BY\nMAY 2024 14 MAY 20\nDATE OF\nUSE BY\n15MAY 2024 14 MAY 2025'), ['2024-05-15', '2025-05-14'])
  assert.deepEqual(d('USE BY\nMAY 2024'), [undefined, '2024-05-31'])
})
