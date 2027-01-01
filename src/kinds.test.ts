import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KINDS, kindOf, twin } from './data.ts'

test('packs go to the right tab by their words', () => {
  for (const [name, kind] of [['Butter biscuits', 'Biscuits'], ['Masala oats', 'Breakfast'], ['Masala chips', 'Chips'], ['Garam masala', 'Masala'], ['Peanut butter', 'Spreads'], ['Peanut chikki', 'Sweets'], ['Salted peanuts', 'Nuts'], ['Milk chocolate', 'Chocolate'], ['Badam milk mix', 'Nuts'], ['Greek yogurt', 'Milk'], ['Tomato ketchup', 'Sauces'], ['Mango drink', 'Drinks'], ['Aloo bhujia', 'Namkeen'], ['Zing', 'Other']]) { assert.equal(kindOf({ name }), kind, name); assert.ok(KINDS.includes(kind)) }
})
test('a choice comes first, then the front and the ingredients help a name that says nothing', () => {
  assert.equal(kindOf({ name: 'Masala chips', food: 'Other' }), 'Other'); assert.equal(kindOf({ name: 'Zing', front: 'Zing\nInstant noodles' }), 'Noodles'); assert.equal(kindOf({ name: 'Silky milk', text: 'Sugar, Cocoa Butter, Milk Solids' }), 'Chocolate')
})
test('a word inside another word never picks the tab', () => {
  assert.equal(kindOf({ name: 'Classic dahi' }), 'Milk'); assert.equal(kindOf({ name: 'Mango lassi' }), 'Drinks'); assert.equal(kindOf({ name: 'Classic salted' }), 'Other')
})
test('the same pack is known by its barcode, or by its name and weight', () => {
  const a = { id: 'a', name: 'Dark Chocolate', code: '8901234567890', grams: 150 }, old = [a, { id: 'b', name: 'Milk bar' }]
  assert.equal(twin({ id: 'n', name: 'Something', code: '8901234567890' }, old)?.id, 'a'); assert.equal(twin({ id: 'n', name: ' dark  chocolate', grams: 150 }, old)?.id, 'a')
  assert.equal(twin({ id: 'n', name: 'Dark chocolate', grams: 40 }, old), undefined, 'another size is another pack'); assert.equal(twin({ id: 'n', name: 'Dark chocolate', code: '8901234567883', grams: 150 }, old), undefined, 'another barcode too')
  assert.equal(twin(a, old), undefined, 'never itself'); assert.equal(twin({ id: 'n', name: '' }, old), undefined)
})
