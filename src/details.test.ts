import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMonths, barcodeSays, details, goodCode, lasts } from './details.ts'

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
