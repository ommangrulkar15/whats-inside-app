import { test } from 'node:test'
import assert from 'node:assert/strict'
import { doubtful, levels, type Read } from './level.ts'
import { details } from './details.ts'
import { readNutrition } from './engine.ts'

const TEXT = 'Ingredients: Wheat flour, Sugar, Milk solids, Salt.\nContains wheat and milk.\nNutrition information per 100 g\nEnergy (kcal) 384\nTotal Sugars (g) 20.5\nSodium (mg) 700\nMRP Rs. 45.00\nUSE BY: 30/11/27\nBATCH NO: KIF3431'
const pack = (weak: string[] = [], text = TEXT, more: Partial<Read> = {}): Read => ({ source: 'photo', text, nut: readNutrition(text), weak, ...details(text), useBy: details(text).useBy?.iso, ...more })

test('print the camera read well is "clear", also each number', () => {
  const l = levels(pack()); assert.deepEqual([l.allergy, l.useBy, l.mrp, l.batch, l.nut.kcal, l.nut.sugar], ['clear', 'clear', 'clear', 'clear', 'clear', 'clear'])
})
test('one unsure digit makes that result "check", and leaves the others alone', () => {
  const l = levels(pack(['30/11/27', '20.5'])); assert.deepEqual([l.useBy, l.nut.sugar], ['check', 'check']); assert.deepEqual([l.mrp, l.nut.kcal, l.allergy], ['clear', 'clear', 'clear'])
})
test('an allergy word that was only read badly is still shown, as "check"', () => {
  assert.equal(levels(pack(['milk', 'wheat'])).allergy, 'check'); assert.equal(levels(pack([], 'Ingredients: Sugar\nMarketed by: Almond House')).allergy, 'check', 'a word outside the list')
})
test('what we did not find is "none", never "clear"', () => {
  const l = levels(pack([], 'Ingredients: Sugar, Salt.')); assert.deepEqual([l.allergy, l.useBy, l.mrp, l.table], ['none', 'none', 'none', 'none'])
})
test('a worked-out or guessed day is never "clear", and numbers that do not add up are "check"', () => {
  assert.equal(levels(pack([], TEXT, { dateHow: 'order' })).useBy, 'check')
  const bad = 'Nutrition information per 100 g\nEnergy (kcal) 384\nProtein (g) 8\nCarbohydrate (g) 10\nTotal Fat (g) 1'; assert.equal(levels(pack([], bad)).table, 'check')
})
test('a word someone compared or typed is theirs, so no level is shown', () => {
  assert.equal(levels(pack(['milk', 'wheat'], TEXT, { checked: true })).allergy, 'clear'); assert.equal(levels(pack(['45.00'], TEXT, { source: 'typed' })).mrp, 'clear')
})
test('a word counts as doubtful only when no look at the photo read all of it well', () => {
  assert.deepEqual(doubtful([[['Milk,', 60], ['salt', 99]], [['milk', 97]]]), []); assert.deepEqual(doubtful([[['8.2', 99], ['8.2', 55]]]), ['8.2']); assert.deepEqual(doubtful([[['(g)', 40], ['g', 99]]]), [], 'a faint unit does not spoil the whole table')
})
