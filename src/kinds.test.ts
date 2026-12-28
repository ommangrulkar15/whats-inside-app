import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KINDS, kindOf } from './data.ts'

test('packs go to the right tab by their words', () => {
  for (const [name, kind] of [['Butter biscuits', 'Biscuits'], ['Masala oats', 'Breakfast'], ['Masala chips', 'Chips'], ['Garam masala', 'Masala'], ['Peanut butter', 'Spreads'], ['Peanut chikki', 'Sweets'], ['Salted peanuts', 'Nuts'], ['Milk chocolate', 'Chocolate'], ['Badam milk mix', 'Nuts'], ['Greek yogurt', 'Milk'], ['Tomato ketchup', 'Sauces'], ['Mango drink', 'Drinks'], ['Aloo bhujia', 'Namkeen'], ['Zing', 'Other']]) { assert.equal(kindOf({ name }), kind, name); assert.ok(KINDS.includes(kind)) }
})
test('a choice comes first, then the front and the ingredients help a name that says nothing', () => {
  assert.equal(kindOf({ name: 'Masala chips', food: 'Other' }), 'Other'); assert.equal(kindOf({ name: 'Zing', front: 'Zing\nInstant noodles' }), 'Noodles'); assert.equal(kindOf({ name: 'Silky milk', text: 'Sugar, Cocoa Butter, Milk Solids' }), 'Chocolate')
})
