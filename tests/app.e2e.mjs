// Uses the built app the way a person does, in the Edge or Chrome that is already on this computer.
// Run with: npm run test:app
import { after, before, describe, it as test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { samples } from '../src/sample.ts'

let server, browser, url
before(async () => {
  server = await preview({ preview: { port: 5220, strictPort: false }, logLevel: 'error' })
  url = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : 'chrome', args: ['--use-fake-device-for-media-stream'] })
})
after(async () => { await browser?.close(); await server?.close() })

/** A new phone each time, so tests never share a kitchen. Anything the page's own rules block counts as an error. */
async function phone(more = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', ...more }), p = await c.newPage(), errors = []
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && /Content Security|Refused/.test(m.text())) errors.push(m.text()) })
  p.on('request', (r) => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.origin !== new URL(url).origin) errors.push('left the phone: ' + u.host) })
  await p.goto(url); if (!more.guide) { await p.getByRole('button', { name: 'Skip' }).click(); await p.waitForTimeout(250) /* saved before a test reloads */ } await p.getByRole('heading', { name: 'What are you holding?' }).waitFor()
  // the old screen has left when only one is there
  const still = () => p.waitForFunction(() => document.querySelectorAll('.view').length === 1)
  return { p, errors, still, tab: async (n) => { await still(); if (n === 'People') { await p.locator('nav.tabs').getByText('Settings').click(); await p.waitForTimeout(60); await still(); await p.getByRole('button', { name: /People at home/ }).click() } else await p.locator('nav.tabs').getByText(n).click(); await p.waitForTimeout(60); await still() }, close: async () => { assert.deepEqual(errors, []); await c.close() } }
}
const kitchen = async (x, k = samples()) => {
  await x.tab('Settings'); await x.p.locator('input[accept*=json]').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(k)) })
  await x.p.getByText('Copy brought back').last().waitFor(); await x.tab('Home'); await x.p.getByRole('heading', { name: 'Use these first' }).waitFor()
}
const one = (more = {}, people = []) => ({ packs: [{ id: 'a', name: 'Milk bar', text: 'Ingredients: Sugar, Milk Solids. Contains milk and soy.', nut: {}, mark: 'veg', source: 'photo', added: '2026-12-25', checked: true, ...more }], people, eaten: [] })
const back = async (x) => { await x.still(); await x.p.getByRole('button', { name: 'Back', exact: true }).click(); await x.still() }
const open = async (x, name) => { await x.still(); await x.p.locator('.shelf button', { hasText: name }).click(); await x.still() }
const picture = async (x, name, blur = 0) => ({ name: 'p.png', mimeType: 'image/png', buffer: Buffer.from(await x.p.evaluate(async ([name, blur]) => { const i = await createImageBitmap(await (await fetch(name)).blob()), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.fillStyle = '#9a8a72'; g.fillRect(0, 0, c.width, c.height); g.filter = blur ? `blur(${blur}px)` : 'none'; g.drawImage(i, 0, 0); return c.toDataURL('image/png').split(',')[1] }, [name, blur]), 'base64') })
/** Adds photos the way a person does: each one can be cropped, then all are read together. */
const snap = async (x, file, crop = false) => {
  await x.p.locator('.scan input[type=file]').setInputFiles(file); await x.p.locator('.keep').waitFor()
  if (crop) { await x.p.waitForTimeout(200); const h = await x.p.locator('.keep [data-c="00"]').boundingBox(); await x.p.mouse.move(h.x + 24, h.y + 24); await x.p.mouse.down(); await x.p.mouse.move(h.x + 60, h.y + 60, { steps: 4 }); await x.p.mouse.up() }
  await x.p.getByRole('button', { name: crop ? 'Keep only this part' : 'Use this photo' }).click(); await x.p.locator('.sides3').waitFor()
}
const readNow = (x) => x.p.getByRole('button', { name: /^Read th/ }).click()
const saved = (x) => x.p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('whats-inside-app'); r.onsuccess = () => { const t = r.result.transaction(['packs', 'rest']), a = t.objectStore('packs').getAll(), b = t.objectStore('rest').get('state'), c = t.objectStore('rest').get('damaged'); t.oncomplete = () => { r.result.close(); ok({ packs: a.result, rest: b.result, old: c.result }) } } }))

// one at a time: two readers at once can fill the memory of a small computer
describe('the app', { concurrency: 1 }, () => {
test('it starts empty, and asks who eats here', async () => {
  const x = await phone(); await x.p.getByRole('heading', { name: 'Who eats at your home?' }).waitFor()
  const all = await x.p.locator('main').innerText(); assert.doesNotMatch(all, /demo|Asha|Kabir/i)
  await x.p.locator('.first').getByRole('button', { name: 'Add a person' }).click()
  await x.p.getByPlaceholder('Name').fill('Tara'); await x.p.getByRole('button', { name: 'Peanuts', exact: true }).click(); await x.p.getByRole('button', { name: 'Save' }).click()
  await x.p.getByText('For Tara').waitFor(); await x.p.reload(); await x.p.getByText('For Tara').waitFor()
  assert.deepEqual((await saved(x)).rest.people[0].avoids, ['Peanuts']); await x.close()
})
test('a photo is read, and with an allergy at home the words must be compared first', async () => {
  const x = await phone(); await kitchen(x, one({}, [{ id: 'k', name: 'Tara', avoids: ['Fish'] }])); await x.tab('Scan')
  await snap(x, await picture(x, 'img/b-salted.webp')); await readNow(x); await x.p.getByText('Tara: not checked yet').waitFor()
  await x.p.getByRole('button', { name: 'Show me the answer' }).click({ timeout: 60000 })
  await x.p.getByRole('heading', { name: 'Check our reading first' }).waitFor(); assert.equal(await x.p.getByRole('button', { name: 'I ate this' }).count(), 0)
  await x.p.locator('.action').getByRole('button', { name: 'Check the words' }).click()
  const box = x.p.getByRole('dialog'); assert.ok(await box.locator('.peek img').isVisible(), 'the photo is beside the words'); assert.match(await box.locator('textarea').inputValue(), /traces of nuts/i)
  await box.getByRole('button', { name: /the words match my pack/ }).evaluate((b) => b.click()); await x.p.getByRole('button', { name: 'I ate this' }).waitFor(); await x.close()
})
test('a pack nobody compared looks clean on no screen', async () => {
  const x = await phone(); await kitchen(x, one({ checked: false, name: 'Oat bar', text: 'Ingredients: Oats, Sugar.', useBy: '2031-01-01' }, [{ id: 'k', name: 'Tara', avoids: ['Peanuts'] }]))
  await x.p.getByRole('button', { name: /Checking for/ }).click(); await x.p.getByRole('dialog').getByRole('button', { name: /Tara/ }).click(); await x.p.waitForTimeout(400); assert.doesNotMatch(await x.p.locator('.shelf').innerText(), /Did not find|Nothing/)
  await x.tab('People'); await x.p.getByText('1 pack needs a look').waitFor()
  await x.tab('Home'); await x.p.getByRole('button', { name: 'A guest' }).click(); await x.p.getByRole('button', { name: 'Check for a guest' }).click(); await x.still(); await x.p.getByRole('button', { name: 'Peanuts', exact: true }).click(); await x.p.getByText('Check first').waitFor(); assert.equal(await x.p.getByText(/^Not printed on/).count(), 0); await back(x)
  await open(x, 'Oat bar'); await x.p.getByRole('button', { name: 'More' }).click(); await x.p.getByRole('button', { name: /Correct what we read/ }).click(); await x.p.getByRole('button', { name: 'Save changes' }).click()
  await x.p.getByRole('heading', { name: 'Check our reading first' }).waitFor(); await x.close()
})
test('something typed under "Something else" is saved without tapping Add', async () => {
  const x = await phone(); await kitchen(x, one({ text: 'Ingredients: Sugar. Contains cashew nuts.' })); await x.tab('People')
  await x.p.getByPlaceholder('Name').fill('Tara'); await x.p.getByPlaceholder('For example, jaggery').fill('Cashews'); await x.p.getByRole('button', { name: 'Save', exact: true }).click(); await x.still()
  await x.tab('Home'); await open(x, 'Milk bar'); await x.p.locator('.answer').getByText(/Tara avoids cashews/).waitFor(); await x.close()
})
test('the guide shows each button once to a new person, and again from Settings', async () => {
  const x = await phone({ guide: true }), title = x.p.locator('.gcard h2'), says = async (t) => { await x.p.waitForFunction((t) => document.querySelector('.gcard h2')?.textContent === t, t) }, next = () => x.p.getByRole('button', { name: 'Next', exact: true }).click()
  await says('Small print, made big'); await x.p.getByRole('button', { name: 'Show me the buttons' }).click()
  for (const t of ['Scan', 'No good light?', 'People', 'My food', 'Small print', 'Settings']) { await says(t); await x.p.waitForTimeout(500); if (!['No good light?', 'People'].includes(t)) { const r = await x.p.locator('.ringed').boundingBox(), b = await x.p.locator('nav.tabs button', { hasText: t }).boundingBox(); assert.ok(r.x <= b.x && r.x + r.width >= b.x + b.width && r.y <= b.y, `the ring is around ${t}`) } await next() }
  await says('Keep the pack in your hand'); await x.p.getByRole('button', { name: 'Look around first' }).click(); await title.waitFor({ state: 'detached' }); await x.p.waitForTimeout(300); await x.p.reload(); await x.p.getByRole('heading', { name: 'What are you holding?' }).waitFor(); assert.equal(await title.count(), 0)
  await kitchen(x); await x.tab('Settings'); await x.p.getByRole('button', { name: /Show me how it works/ }).click(); await says('Small print, made big'); await x.p.getByRole('button', { name: 'Show me the buttons' }).click(); await next(); await says('Ways to check'); await x.p.keyboard.press('Escape'); await title.waitFor({ state: 'detached' }); await x.close()
})
test('a practice pack says it is practice', async () => {
  const x = await phone(); await x.p.getByRole('button', { name: /No pack near you/ }).click(); await x.p.locator('.samples button', { hasText: 'Butter biscuits' }).click()
  await x.p.getByRole('button', { name: 'Show me the answer' }).click({ timeout: 60000 }); await x.p.getByText('Butter biscuits (practice)').first().waitFor()
  await x.p.locator('.answer').getByText(/Contains.*wheat/i).waitFor(); await x.close()
})
test('it opens, and reads a new pack, without internet', async () => {
  const x = await phone({ serviceWorkers: 'allow' })
  await x.p.evaluate(() => navigator.serviceWorker.ready); await x.p.reload(); await x.p.waitForFunction(() => navigator.serviceWorker.controller)
  const read = async (name) => { await x.tab('Scan'); await x.p.getByRole('button', { name: /No pack near you/ }).click(); await x.p.locator('.samples button', { hasText: name }).click(); await x.p.getByRole('button', { name: 'Show me the answer' }).click({ timeout: 60000 }); await x.p.getByText('only what the pack prints').waitFor(); await back(x); await x.still() }
  await read('Salted chips'); await x.p.waitForTimeout(1500)
  await x.p.context().setOffline(true); await x.p.goto(url); await x.p.getByText('Salted chips (practice)').first().waitFor(); await read('Butter biscuits'); await x.close()
})
test('an allergy is shown for the right person', async () => {
  const x = await phone(); await kitchen(x); await open(x, 'Toned milk'); await x.p.locator('.answer').getByText('Asha avoids milk').waitFor()
  assert.match(await x.p.locator('.answer').innerText(), /Kabir: nothing found in the words we read/); await x.close()
})
test('with nobody added, the allergens still come first', async () => {
  const x = await phone(); await kitchen(x, one()); await open(x, 'Milk bar'); await x.p.locator('.answer').getByText('Contains milk and soy').waitFor(); await x.close()
})
test('a date that has passed never hides an allergy warning', async () => {
  const x = await phone(); await kitchen(x, one({ text: 'Ingredients: Sugar. May contain nuts.', useBy: '2026-01-01' }, [{ id: 'k', name: 'Tara', avoids: ['Tree nuts'] }])); await open(x, 'Milk bar'); await x.p.getByRole('heading', { name: 'Warning for Tara, and it is past its date' }).waitFor(); await x.p.locator('.answer').getByText(/past its date$/).last().waitFor(); await x.close()
})
test('when picture and back fit, one line says so, marked as AI, and a tap shows the words', async () => {
  const x = await phone(); await kitchen(x, one({ name: 'Dark bar', text: 'Ingredients: Cocoa Solids, Sugar. May contain milk.', img: 'img/f-choco.webp', frontPic: true, foods: ['cocoa bean'], useBy: '2031-01-01' }, [{ id: 'k', name: 'Tara', avoids: ['Milk'] }])); await open(x, 'Dark bar')
  await x.p.getByRole('heading', { name: 'Warning for Tara' }).waitFor(); await x.p.locator('.answer .person').getByText(/May contain milk/).first().waitFor(); await x.p.locator('.answer').getByText('Use by 1 Jan 2031').waitFor()
  const line = x.p.getByRole('button', { name: /The picture fits the back.*AI saw cocoa bean.*can be wrong.*not an allergy check/ }); assert.equal(await x.p.locator('.qk-row').count(), 0); await line.click(); await x.p.locator('.qk-row').getByText('Cocoa Solids').waitFor()
  await x.p.locator('.answer').getByRole('button', { name: /See the words/ }).click(); await x.p.getByRole('dialog').getByText('We found “milk”.').waitFor(); await x.close()
})
test('"I ate this" chooses nobody, and warns the person who avoids it', async () => {
  const x = await phone(); await kitchen(x); await open(x, 'Badam milk mix'); await x.p.getByRole('button', { name: 'I ate this' }).click()
  const box = x.p.getByRole('dialog'), asha = box.getByRole('button', { name: 'Asha' }); assert.equal(await asha.getAttribute('aria-pressed'), 'false')
  await box.getByRole('button', { name: 'I ate this much' }).click(); await box.getByRole('alert').getByText('Choose who had it').waitFor(); await asha.click(); await box.getByRole('alert').getByText('Asha avoids milk').waitFor(); await x.close()
})
test('a photo with no words gives help, never an answer', async () => {
  const x = await phone(); await x.tab('Scan')
  const blank = Buffer.from(await x.p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#998877'; g.fillRect(0, 0, 600, 800); return c.toDataURL('image/png').split(',')[1] }), 'base64')
  await snap(x, { name: 'blank.png', mimeType: 'image/png', buffer: blank }); await readNow(x)
  await x.p.getByRole('alert').getByText(/could not read this photo|print is too small/).waitFor({ timeout: 60000 }); await x.close()
})
test('a blurry photo can wait on the shelf, and is read again in its place', async () => {
  const x = await phone(); await kitchen(x, one({}, [{ id: 'k', name: 'Tara', avoids: ['Tree nuts'] }])); await x.tab('Scan')
  await snap(x, await picture(x, 'img/b-salted.webp', 14)); await readNow(x); await x.p.getByRole('alert').getByText('Nothing is checked for Tara yet.').waitFor({ timeout: 60000 })
  await x.p.getByRole('button', { name: 'Save it as not read' }).click(); await x.p.locator('.shelf button', { hasText: /read yet/i }).click()
  assert.doesNotMatch(await x.p.locator('.answer').innerText(), /nothing found|did not find what/i)
  await x.p.getByRole('button', { name: 'Photograph it again' }).click(); await snap(x, await picture(x, 'img/b-salted.webp')); await readNow(x)
  await x.p.getByRole('button', { name: 'Show me the answer' }).click({ timeout: 60000 }); await x.p.locator('.answer').getByText(/May contain nuts/).waitFor()
  assert.deepEqual((await saved(x)).packs.map((p) => !!p.text.trim()), [true, true]); await x.close()
})
test('front and back go in together, one is cropped, and the pack tells its whole story', async () => {
  const x = await phone(); await x.tab('Scan'); await snap(x, await picture(x, 'img/b-noodles.webp'), true)
  await x.p.getByRole('button', { name: /^Front/ }).click(); const f = x.p.waitForEvent('filechooser'); await x.p.getByRole('dialog').getByRole('button', { name: /Upload a photo/ }).click(); await (await f).setFiles(await picture(x, 'img/f-noodles.webp')); await x.p.getByRole('button', { name: 'Use this photo' }).click()
  await x.p.getByRole('button', { name: 'Read these 2 photos' }).click(); const name = x.p.getByLabel('Name of this pack'); await name.waitFor({ timeout: 60000 }); assert.match(await name.inputValue(), /twirlo/i); await name.fill('Test noodles')
  await x.p.getByRole('button', { name: /Show me the answer/ }).click(); const card = x.p.locator('.aboutp'), about = () => x.p.getByRole('button', { name: /^About this pack/ }).click(); await about(); assert.match(await card.innerText(), /Use by\s+6 Jun 2027/); assert.match(await card.innerText(), /Packed on\s+6 Sept? 2026/); assert.match(await card.innerText(), /₹15/)
  await card.getByRole('button', { name: 'Edit' }).click(); await x.p.getByLabel('What you paid, ₹').fill('12'); await x.p.getByRole('button', { name: 'Save', exact: true }).click(); await about(); await card.getByText('₹3 less').waitFor(); const kept = (await saved(x)).packs[0]; assert.equal(kept.paid, 12); assert.equal(kept.frontPic, true, 'the picture check knows this is the front'); await x.close()
})
test('a barcode the list does not have: the photo is saved with it, and it is known next time', async () => {
  const x = await phone(); await x.p.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ status: 404, body: '' })); const ask = async () => { await x.p.getByRole('button', { name: /Use the barcode/ }).click(); await x.p.getByLabel('Number under the barcode').fill('8901234567890'); await x.p.getByRole('button', { name: 'Look it up' }).click() }
  await x.tab('Scan'); await ask(); await x.p.getByRole('dialog').getByRole('button', { name: 'Photograph the back' }).click(); await x.p.waitForTimeout(400); await snap(x, await picture(x, 'img/b-biscuits.webp')); await readNow(x)
  await x.p.getByLabel('Name of this pack').fill('Corner shop biscuits', { timeout: 60000 }); await x.p.getByRole('button', { name: /Show me the answer/ }).click(); await x.p.getByRole('button', { name: /^Barcode read.*not on the free public list yet/ }).waitFor(); await back(x)
  await x.tab('Scan'); await ask(); await x.p.getByRole('dialog').getByLabel('Name', { exact: true }).waitFor(); assert.equal(await x.p.getByRole('dialog').getByLabel('Name', { exact: true }).inputValue(), 'Corner shop biscuits'); assert.ok(x.errors.splice(0).every((e) => /openfoodfacts/.test(e))); await x.close()
})
test('a photo can say which side it shows, before and after it is added', async () => {
  const x = await phone(); await kitchen(x, one()); await x.tab('Scan'); const side = (n) => x.p.locator('.sides3 li', { hasText: n }), has = async (...want) => { for (const n of ['Front', 'Back', 'Date']) assert.equal(await side(n).locator('img').count(), want.includes(n) ? 1 : 0, `${n}, wanted ${want}`) }
  await x.p.locator('.scan input[type=file]').setInputFiles(await picture(x, 'img/f-chips.webp')); await x.p.locator('.which').getByRole('button', { name: 'Front' }).click(); await x.p.getByText('Front of the pack').waitFor(); await x.p.getByRole('button', { name: 'Use this photo' }).click(); await x.p.locator('.sides3').waitFor(); await has('Front')
  const src = await side('Front').locator('img').getAttribute('src'); await side('Front').getByRole('button', { name: /^Front/ }).click(); await x.p.getByRole('dialog').getByRole('button', { name: 'Back', exact: true }).click(); await x.p.getByText('This is the back now').waitFor(); await has('Back'); assert.equal(await side('Back').locator('img').getAttribute('src'), src)
  await x.p.getByRole('dialog').waitFor({ state: 'detached' })
  // the tile said Front, but this photo is the back: the one already there moves over
  const f = x.p.waitForEvent('filechooser'); await side('Front').getByRole('button', { name: /^Front/ }).click(); await x.p.getByRole('dialog').getByRole('button', { name: /Upload a photo/ }).click(); await (await f).setFiles(await picture(x, 'img/b-noodles.webp')); await x.p.locator('.which').getByRole('button', { name: 'Back' }).click(); await x.p.getByRole('button', { name: 'Use this photo' }).click(); await x.p.locator('.sides3').waitFor(); await has('Front', 'Back'); assert.equal(await side('Front').locator('img').getAttribute('src'), src); await x.close()
})
test('a bottle has more than two sides: all are read as one label', async () => {
  const x = await phone(); await kitchen(x, one()); await x.tab('Scan'); await snap(x, await picture(x, 'img/b-noodles.webp'))
  for (const n of ['img/b-salted.webp', 'img/f-chips.webp']) { const f = x.p.waitForEvent('filechooser'); await x.p.getByRole('button', { name: /^Another side/ }).click(); await x.p.getByRole('dialog').getByRole('button', { name: /Upload a photo/ }).click(); await (await f).setFiles(await picture(x, n)); await x.p.locator('.cropv').getByText('Another side of the pack').waitFor(); await x.p.getByRole('button', { name: 'Use this photo' }).click(); await x.p.getByRole('dialog').waitFor({ state: 'detached' }) }
  await x.p.getByRole('button', { name: 'Read these 3 photos' }).click(); await x.p.getByRole('button', { name: /Show me the answer/ }).click({ timeout: 90000 }); await x.p.locator('.answer').waitFor()
  // words of both labels, the mark from the third side, and a side with only a picture does not make it unreadable
  const p = (await saved(x)).packs.find((q) => q.name !== 'Milk bar'); assert.match(p.text, /noodle/i); assert.match(p.text, /potato/i); assert.equal(p.mark, 'veg'); assert.equal(p.partly, false); await x.close()
})
test('the mark on the front is seen by itself, and the barcode is a second pair of eyes', async () => {
  const x = await phone(); await kitchen(x, one({}, [{ id: 'k', name: 'Tara', avoids: ['Peanuts'], eats: 'veg' }])); let n = 0
  await x.p.route('https://world.openfoodfacts.org/**', (r) => (n++ ? r.fulfill({ json: { product: { product_name: 'Butter biscuits', ingredients_text: 'Flour, sugar, butter, peanuts', nutriments: {}, last_modified_t: 1700000000 } } }) : r.fulfill({ status: 404, body: '' })))
  await x.tab('Scan'); await x.p.getByRole('button', { name: /Use the barcode/ }).click(); await x.p.getByLabel('Number under the barcode').fill('8901234567890'); await x.p.getByRole('button', { name: 'Look it up' }).click(); await x.p.getByRole('dialog').getByRole('button', { name: 'Photograph the back' }).click(); await x.p.waitForTimeout(400)
  // a day later: somebody has added the pack, and our "not on the list" has run out
  await x.p.evaluate(() => { const k = JSON.parse(localStorage['whats-inside-codes']); for (const c in k) k[c].at -= 2 * 864e5; localStorage['whats-inside-codes'] = JSON.stringify(k) })
  await snap(x, await picture(x, 'img/b-noodles.webp')); await x.p.getByRole('button', { name: /^Front/ }).click(); const f = x.p.waitForEvent('filechooser'); await x.p.getByRole('dialog').getByRole('button', { name: /Upload a photo/ }).click(); await (await f).setFiles(await picture(x, 'img/f-chips.webp')); await x.p.getByRole('button', { name: 'Use this photo' }).click(); await readNow(x)
  await x.p.getByRole('button', { name: /Show me the answer/ }).click({ timeout: 60000 }); await x.p.locator('.answer').getByText('We saw it in your photo').waitFor(); await x.p.locator('.answer').getByText(/free public list names “peanuts”/).waitFor()
  await x.p.getByRole('button', { name: /public list also names .*peanuts/ }).click(); await x.p.getByText('What your pack prints always counts more').waitFor(); const k = await saved(x); assert.equal(k.packs.find((p) => p.name !== 'Milk bar').mark, 'veg'); assert.ok(x.errors.splice(0).every((e) => /openfoodfacts/.test(e))); await x.close()
})
test('damaged data is put aside, not lost and not shown as an empty avoid list', async () => {
  const x = await phone(); await kitchen(x, one({}, [{ id: 'k', name: 'Tara', avoids: ['Milk'] }]))
  await x.p.waitForTimeout(300); await x.p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('whats-inside-app'); r.onsuccess = () => { const t = r.result.transaction('rest', 'readwrite'); t.objectStore('rest').put({ people: [{ id: 'k', name: 'Tara' }] }, 'state'); t.oncomplete = () => { r.result.close(); ok() } } }))
  await x.p.reload(); await x.tab('Settings'); await x.p.getByRole('alert').getByText('We could not open what was saved here before').waitFor()
  assert.match((await saved(x)).old, /Tara.*|Milk bar/); await x.close()
})
test('a phone database that does not answer is asked again, and a refusal is said out loud', async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage()
  await p.addInitScript(() => { const f = IDBFactory.prototype.open; let n = 0; IDBFactory.prototype.open = function (...a) { if (location.search === '?never' || n++) return location.search === '?never' ? {} : f.apply(this, a); return {} } })
  await p.goto(url); await p.getByRole('heading', { name: 'What are you holding?' }).waitFor({ timeout: 15000 }); assert.equal(await p.getByText('We could not open what is saved').count(), 0)
  await p.goto(url + '?never'); await p.getByRole('alert').getByText('We could not open what is saved').waitFor({ timeout: 15000 }); await c.close()
})
test('two open windows never write an old kitchen over a new one', async () => {
  const x = await phone(), q = await x.p.context().newPage(); await q.goto(url); await q.getByRole('heading', { name: 'What are you holding?' }).waitFor()
  await kitchen(x, one({}, [{ id: 'k', name: 'Tara', avoids: ['Milk'] }])); await q.getByRole('button', { name: /Checking for Tara/ }).waitFor()
  await q.locator('nav.tabs').getByText('Settings').click(); await q.getByRole('button', { name: 'Dark' }).click()
  await q.getByRole('button', { name: /People at home/ }).click(); await q.waitForTimeout(400); await q.getByRole('button', { name: /Add a person/ }).click(); await q.waitForTimeout(400); await q.getByPlaceholder('Name').fill('Dev'); await q.getByRole('button', { name: 'Save', exact: true }).click(); await q.getByText('Dev').first().waitFor(); await q.waitForTimeout(400)
  assert.deepEqual((await saved(x)).rest.people.map((p) => p.name), ['Tara', 'Dev']); await x.close()
})
test('an old copy never takes away something a person avoids now', async () => {
  const x = await phone(); await kitchen(x, one({}, [{ id: 'k', name: 'Tara', avoids: ['Milk', 'Fish'] }])); await kitchen(x, one({}, [{ id: 'k', name: 'Tara', avoids: ['Milk'] }])); await x.p.waitForTimeout(300)
  assert.deepEqual((await saved(x)).rest.people[0].avoids, ['Milk', 'Fish']); await x.close()
})
test('history keeps one card for a pack, and remembers what the person thought of it', async () => {
  const x = await phone(); await kitchen(x); await x.p.getByRole('button', { name: 'History' }).click(); await x.still(); const card = x.p.locator('.lives > li', { hasText: 'Salted chips' })
  assert.equal(await card.count(), 1); await card.getByRole('button', { name: 'No', exact: true }).click(); await card.getByRole('button', { name: 'Not great' }).click(); await card.getByRole('button', { name: 'See the answer' }).click()
  await x.p.getByText('You said you would not buy this again.').waitFor(); await x.p.waitForTimeout(300); const k = await saved(x); assert.equal(k.rest.buy['salted chips'], 'no'); assert.equal(k.rest.eaten.find((e) => e.name === 'Salted chips').feel, 'bad')
  await back(x); await x.p.getByRole('button', { name: 'Gone', exact: true }).click(); await x.p.locator('.lives').getByText('Finished').first().waitFor(); await x.p.getByRole('button', { name: /Put it back/ }).first().click(); await x.p.getByRole('dialog').getByRole('button', { name: /Put it back/ }).click(); await x.p.getByText('Back on your shelf').waitFor(); await x.close()
})
test('the sample kitchen says it is made up, and clearing it leaves everything real', async () => {
  const x = await phone(); await kitchen(x, one({}, [{ id: 'k', name: 'Tara', avoids: ['Fish'] }])); await x.tab('Settings'); await x.p.getByRole('button', { name: /Add the sample kitchen/ }).click(); await x.p.getByText('These packs and people are made up.').waitFor(); await x.p.waitForTimeout(400)
  let k = await saved(x); assert.deepEqual([k.packs.length, k.rest.people.length], [11, 3])
  // a sample person someone made their own is not a sample any more
  await x.tab('People'); await x.p.getByRole('button', { name: /Asha/ }).click(); await x.still(); await x.p.getByRole('button', { name: 'Soy', exact: true }).click(); await x.p.getByRole('button', { name: 'Save', exact: true }).click(); await x.still(); await x.tab('Home')
  await x.p.getByRole('button', { name: 'Clear it' }).click(); await x.p.waitForTimeout(500); k = await saved(x); assert.deepEqual([k.packs.map((p) => p.name), k.rest.people.map((p) => p.name).sort(), k.rest.eaten.length], [['Milk bar'], ['Asha', 'Tara'], 0])
  assert.equal(await x.p.getByText('are made up').count(), 0); await x.p.getByRole('button', { name: 'Undo' }).click(); await x.p.waitForTimeout(400); assert.equal((await saved(x)).packs.length, 11); await x.close()
})
test('delete everything really does, after asking', async () => {
  const x = await phone(); await kitchen(x); await x.tab('Settings'); await x.p.getByRole('button', { name: /Delete everything/ }).click(); await x.p.getByRole('button', { name: 'Delete now' }).click()
  await x.p.getByRole('heading', { name: 'Who eats at your home?' }).waitFor(); await x.p.waitForTimeout(400); const k = await saved(x); assert.deepEqual([k.packs.length, k.rest.people.length, k.rest.log.length], [0, 0, 0]); await x.close()
})
test('the camera and an upload are side by side, and a computer uses its own camera', async () => {
  const x = await phone(); await x.tab('Scan'); const kind = async (name) => { const c = x.p.waitForEvent('filechooser'); await x.p.getByRole('button', { name }).click(); return (await c).element().getAttribute('capture') }
  assert.equal(await kind(/Photograph the back/), 'environment'); assert.equal(await kind('Upload a photo'), null); await x.close()
  const y = await phone({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 }, permissions: ['camera'] }); await y.tab('Scan'); await y.p.getByRole('button', { name: /Photograph the back/ }).click()
  await y.p.getByRole('status').getByText(/Move closer|Looks sharp|Hold still|Too/).waitFor(); await y.p.getByRole('button', { name: 'Take the photo' }).click(); await y.p.getByRole('button', { name: 'Use this photo' }).click(); await y.p.getByRole('button', { name: 'Read this photo' }).waitFor(); await y.close()
})
/** EAN-13 of a made-up product, drawn here. */
const ean = async (x) => Buffer.from(await x.p.evaluate(() => { const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], R = L.map((s) => s.replace(/./g, (c) => 1 - c)), G = R.map((s) => [...s].reverse().join('')), d = '8901234567890', bits = '101' + [...d.slice(1, 7)].map((n, i) => (['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][+d[0]][i] === 'L' ? L : G)[+n]).join('') + '01010' + [...d.slice(7)].map((n) => R[+n]).join('') + '101'; const c = document.createElement('canvas'); c.width = 800; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 400); g.fillStyle = '#000'; [...bits].forEach((b, i) => +b && g.fillRect(100 + i * 6, 60, 6, 280)); return c.toDataURL().split(',')[1] }), 'base64')
const FREE = 'https://world.openfoodfacts.org/**'
for (const [who, own] of [['cannot do it themselves', () => { delete window.BarcodeDetector }], ['say they can and then fail', () => { window.BarcodeDetector = class { static getSupportedFormats = async () => ['ean_13']; async detect() { throw new Error('Barcode detection service unavailable.') } } }]]) test('a barcode is read on phones that ' + who, async () => {
  const x = await phone(); await x.p.evaluate(own)
  const buffer = await ean(x)
  await x.p.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ status: 404, body: '' })); await x.p.getByRole('button', { name: 'Barcode', exact: true }).click()
  await x.p.getByRole('dialog').locator('input[type=file]').setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer }); await x.p.getByText('not on the free list yet').waitFor({ timeout: 15000 })
  assert.equal(await x.p.getByRole('dialog').getByLabel('Number under the barcode').inputValue(), '8901234567890'); assert.deepEqual(x.errors.splice(0), ['left the phone: world.openfoodfacts.org']); await x.close()
})
test('several photos at once: one that does not open never costs the others, and the barcode says what happened', async () => {
  const x = await phone(); await x.p.route(FREE, (r) => r.fulfill({ status: 404, body: '' })); await x.tab('Scan'); const back = await picture(x, 'img/b-noodles.webp')
  await x.p.locator('.scan input[type=file]').evaluate((i) => { i.multiple = true }); await x.p.locator('.scan input[type=file]').setInputFiles([back, { name: 'broken.heic', mimeType: 'image/heic', buffer: Buffer.from('not a photo') }, { name: 'b.png', mimeType: 'image/png', buffer: await ean(x) }])
  await x.p.getByRole('button', { name: 'Read these 3 photos' }).click(); await x.p.locator('.sofar').getByText('Barcode').waitFor(); await x.p.locator('.badphoto').getByText(/did not open/).waitFor({ timeout: 60000 })
  await x.p.locator('.codeline').getByText('Not on the free public list yet').waitFor(); assert.equal(await x.p.getByRole('button', { name: 'Show me the answer' }).count(), 0, 'a side nobody read is never called complete')
  await x.p.getByRole('button', { name: 'Show what we could read' }).click(); await x.p.locator('main[data-view=result]').waitFor(); await x.p.waitForTimeout(400); const p = (await saved(x)).packs[0]; assert.match(p.text, /noodle/i); assert.deepEqual([p.code, p.barcode, p.partly], ['8901234567890', 'unlisted', true]); assert.ok(x.errors.splice(0).every((e) => /openfoodfacts/.test(e))); await x.close()
})
test('a photo that lies on its side, or upside down, is read like one held straight', async () => {
  for (const turn of [1, 2, 3]) {
    const x = await phone(); await x.tab('Scan'); const p = await picture(x, 'img/b-salted.webp')
    p.buffer = Buffer.from(await x.p.evaluate(async ([b, turn]) => { const i = await createImageBitmap(new Blob([new Uint8Array(b)])), c = document.createElement('canvas'), side = turn % 2; c.width = side ? i.height : i.width; c.height = side ? i.width : i.height; const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate((turn * Math.PI) / 2); g.drawImage(i, -i.width / 2, -i.height / 2); return [...new Uint8Array(await (await new Promise((ok) => c.toBlob(ok))).arrayBuffer())] }, [[...p.buffer], turn]))
    await snap(x, p); await readNow(x); await x.p.getByRole('button', { name: 'Show me the answer' }).click({ timeout: 90000 }); await x.p.waitForTimeout(500)
    const t = (await saved(x)).packs[0].text; assert.match(t, /traces of nuts/i, `turned ${turn}`); assert.match(t, /potato/i, `turned ${turn}`); await x.close()
  }
})
test('front and back given the wrong way round are both read, also when the phone slept in between', async () => {
  const x = await phone(); await x.tab('Scan'); await x.p.locator('.scan input[type=file]').evaluate((i) => { i.multiple = true })
  await snap(x, await picture(x, 'img/f-noodles.webp')); await x.p.getByRole('button', { name: /^Front/ }).click(); const f = x.p.waitForEvent('filechooser'); await x.p.getByRole('dialog').getByRole('button', { name: /Upload a photo/ }).click(); await (await f).setFiles(await picture(x, 'img/b-noodles.webp')); await x.p.getByRole('button', { name: 'Use this photo' }).click()
  await x.p.getByRole('button', { name: 'Read these 2 photos' }).click(); await x.p.getByText(/^Reading line/).waitFor({ timeout: 30000 })
  await x.p.getByRole('button', { name: 'Cancel' }).click(); await x.p.waitForTimeout(600); await x.p.getByRole('button', { name: 'Read these 2 photos' }).click({ timeout: 2000 }); await x.p.getByText(/^Reading line/).waitFor({ timeout: 30000 }); await x.p.evaluate(() => { const now = Date.now; Date.now = () => now() + 600000 })
  await x.p.getByRole('button', { name: 'Show me the answer' }).waitFor({ timeout: 60000 }); assert.match(await x.p.getByLabel('Name of this pack').inputValue(), /twirlo/i); await x.p.locator('.codeline').getByText('We could not read a barcode in these photos').waitFor()
  await x.p.getByRole('button', { name: 'Show me the answer' }).click(); await x.p.locator('main[data-view=result]').waitFor(); await x.p.waitForTimeout(400); const p = (await saved(x)).packs[0]; assert.match(p.text, /wheat/i); assert.deepEqual([p.barcode, p.partly, p.frontPic], ['none', false, true]); assert.match(p.front, /twirlo/i); await x.close()
})
const HELPER = 'https://whats-inside-ai.whats-inside-ai.workers.dev/check'
/** A pretend helper. Every photo that leaves is written down. */
const helper = async (x, answer) => { const sent = []; await x.p.route(HELPER.replace('check', '**'), async (r) => { sent.push(r.request()); await answer(r, sent.length) }); return sent }
const ours = (x) => assert.ok(x.errors.splice(0).every((e) => e === 'left the phone: whats-inside-ai.whats-inside-ai.workers.dev'))
const check = (x) => x.p.locator('.qk').getByRole('button', { name: /^Check the front/ })
test('the front photo and the back words leave only after a yes, and nothing else', async () => {
  const x = await phone(); await kitchen(x); let go; const sent = await helper(x, async (r) => { await new Promise((ok) => { go = ok }); await r.fulfill({ json: { foods: ['almond', 'milk'], kind: 'Drinks' } }) })
  const sentAll = async (n) => { while (sent.length < n) await x.p.waitForTimeout(50) }
  await open(x, 'Badam milk mix'); await check(x).click(); const box = x.p.getByRole('dialog'); await box.getByText('This photo of the front, and the words we read on the back').waitFor(); await box.getByRole('button', { name: 'Not now' }).click(); await x.p.getByText('Nothing was sent').waitFor(); await box.waitFor({ state: 'detached' })
  await x.p.reload(); await open(x, 'Badam milk mix'); await check(x).click(); await box.getByRole('button', { name: 'Close' }).click(); await box.waitFor({ state: 'detached' }); assert.equal(sent.length, 0, 'no yes, no photo')
  await check(x).click(); await box.getByRole('button', { name: 'Send both' }).click(); await x.p.getByText('The AI is looking at both sides.').waitFor(); await box.waitFor({ state: 'detached' })
  await sentAll(1); await x.p.locator('.qk').getByRole('button', { name: 'Please wait' }).click({ force: true }); go()
  const row = x.p.locator('.qk-row', { hasText: 'A picture of almond' }); await row.getByText('Flavour (Badam)').waitFor(); await row.getByText('AI', { exact: true }).waitFor(); await x.p.locator('.qk').getByText('AI can be wrong. This is not an allergy check.').waitFor(); await x.p.getByRole('status').getByText('The front is checked.').waitFor({ state: 'attached' }); assert.equal(sent.length, 1); await x.p.getByRole('button', { name: 'Turn it to the front' }).waitFor()
  const [r] = sent, body = r.postDataBuffer().toString('latin1'); assert.equal(r.url(), HELPER); assert.deepEqual([...body.matchAll(/ name="(\w+)"/g)].map((m) => m[1]), ['photo', 'back'], 'the photo and the words of the back, and nothing else'); assert.match(body, /\xff\xd8\xff/); assert.match(body, /Flavour \(Badam\)/); assert.ok(body.length < 600 * 1024); assert.equal(r.headers().referer, undefined); assert.doesNotMatch(JSON.stringify(r.headers()) + body, /Asha|Kabir/)
  // the yes and the answer are kept, so the next pack is sent without asking, and this one is never sent twice
  await x.p.waitForTimeout(300); const k = await saved(x), p = k.packs.find((q) => q.id === 's-moo'); assert.equal(k.rest.ai, true); assert.deepEqual([p.foods, p.food], [['almond', 'milk'], 'Milk'])
  await x.p.reload(); await open(x, 'Badam milk mix'); await row.waitFor(); assert.equal(await check(x).count(), 0); assert.equal(sent.length, 1); await back(x)
  await open(x, 'Salted chips'); await check(x).click(); await x.p.getByText('The AI is looking at both sides.').waitFor(); assert.equal(await box.count(), 0); await sentAll(2); go(); await x.p.getByText(/We did not find almond/).waitFor(); ours(x); await x.close()
})
test('an older yes was for the photo alone, so the app asks again before any words leave', async () => {
  const x = await phone(); await kitchen(x); const sent = await helper(x, (r) => r.request().url().endsWith('/check') ? r.fulfill({ status: 404, json: { error: 'not found' } }) : r.fulfill({ json: { foods: ['almond'], kind: 'Drinks' } }))
  await x.p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('whats-inside-app'); r.onsuccess = () => { const t = r.result.transaction('rest', 'readwrite'), o = t.objectStore('rest'), g = o.get('state'); g.onsuccess = () => o.put({ ...g.result, ai: true }, 'state'); t.oncomplete = () => { r.result.close(); ok() } } })); await x.p.reload()
  await open(x, 'Badam milk mix'); await check(x).click(); const box = x.p.getByRole('dialog'); await box.getByText('See the words that go').click(); await box.getByText(/Flavour \(Badam\)/).waitFor(); assert.equal(sent.length, 0)
  if (process.env.SHOTS) await x.p.screenshot({ path: `${process.env.SHOTS}/ai-ask.png` })
  // a helper that only knows the old question still answers it
  await box.getByRole('button', { name: 'Send both' }).click(); await x.p.locator('.qk-row', { hasText: 'A picture of almond' }).waitFor(); assert.deepEqual(sent.map((r) => new URL(r.url()).pathname), ['/check', '/look']); ours(x); await x.close()
})
test('two lines the AI put together are shown with its name, and a made-up one never is', async () => {
  const x = await phone(); await kitchen(x, one({ name: 'Oat biscuits', text: 'Ingredients: Wheat flour (Atta) (65.5%), Sugar, Salt.\nContains wheat.', front: 'OAT BISCUITS\n100% ATTA', frontPic: true, img: 'img/f-bread.webp', same: true }))
  await helper(x, (r) => r.fulfill({ json: { foods: [], kind: 'Biscuits', pairs: [{ front: '100% ATTA', back: 'Wheat flour (Atta) (65.5%)' }, { front: 'OAT BISCUITS', back: 'Oats biscuits 90%' }] } }))
  await open(x, 'Oat biscuits'); await check(x).click(); await x.p.getByRole('dialog').getByRole('button', { name: 'Send both' }).click(); await x.p.getByText('The front is checked.').waitFor({ state: 'attached' }); await x.p.waitForTimeout(900)
  assert.equal(await x.p.locator('.qk').getByText(/Oats biscuits 90%/).count(), 0); await x.p.locator('.qk').getByText('Wheat flour (Atta) (65.5%)').first().waitFor()
  if (process.env.SHOTS) { await x.p.locator('.qk').scrollIntoViewIfNeeded(); await x.p.screenshot({ path: `${process.env.SHOTS}/ai-lines.png` }) } ours(x); await x.close()
})
test('the picture check fails quietly: used up, busy or no internet, and the rest goes on', async () => {
  const x = await phone(); await kitchen(x); const sent = await helper(x, (r, n) => n === 1 ? r.fulfill({ status: 503, json: { error: 'used up' } }) : n === 2 ? r.abort() : n === 3 ? r.fulfill({ status: 503, json: { error: 'busy' } }) : r.fulfill({ json: { foods: [] } }))
  await open(x, 'Salted chips'); await check(x).click(); await x.p.getByRole('dialog').getByRole('button', { name: 'Send both' }).click(); const again = x.p.getByRole('button', { name: 'Try the front again' }), says = (t) => x.p.locator('.qk').getByText(t).waitFor(), leave = async () => { await back(x); await open(x, 'Salted chips'); await check(x).click() }
  await says('No more AI checks today.'); assert.equal(await again.count(), 0, 'nothing to press after the last check'); await leave(); await says('No internet just now.'); await again.click(); await says('The AI is busy.'); await x.p.locator('.answer').getByText(/May contain nuts/i).first().waitFor(); await again.click(); await x.p.getByText('AI looked, and found nothing to compare.').waitFor(); assert.equal(sent.length, 4); ours(x); await x.close()
})
test('with the AI switched off there is no button, and nothing is ever sent', async () => {
  const x = await phone(); await kitchen(x); const sent = await helper(x, (r) => r.fulfill({ json: { foods: [] } })), sw = x.p.getByRole('switch', { name: /AI checks/ })
  await x.tab('Settings'); assert.equal(await sw.getAttribute('aria-checked'), 'true'); await sw.click(); await x.p.waitForTimeout(300); await x.p.reload(); await open(x, 'Badam milk mix'); await x.p.getByRole('button', { name: /^About this pack/ }).waitFor(); assert.equal(await check(x).count(), 0); assert.equal((await saved(x)).rest.ai, false); await back(x)
  await x.tab('Settings'); await sw.click(); await x.tab('Home'); await open(x, 'Badam milk mix'); await check(x).click(); await x.p.getByRole('dialog').getByRole('button', { name: 'Not now' }).waitFor(); assert.equal(sent.length, 0, 'on again means asked again'); await x.close()
})
test('a photo of the back is never offered, and the kind goes on a pack with none', async () => {
  const img = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const x = await phone(); await kitchen(x, one({ name: 'Quick bite', img })); await open(x, 'Quick bite'); await x.p.getByRole('button', { name: /^About this pack/ }).waitFor(); assert.equal(await check(x).count(), 0); await x.close()
  const y = await phone(); await kitchen(y, one({ name: 'Quick bite', img, frontPic: true })); await helper(y, (r) => r.fulfill({ json: { foods: ['peanut'], kind: 'Nuts' } })); await open(y, 'Quick bite'); await check(y).click(); await y.p.getByRole('dialog').getByRole('button', { name: 'Send both' }).click()
  await y.p.locator('.qk-row', { hasText: 'A picture of peanut' }).getByText(/We did not find peanut/).waitFor(); await y.p.waitForTimeout(300); assert.equal((await saved(y)).packs[0].food, 'Nuts'); ours(y); await y.close()
})
test('every screen works for screen readers, in light and dark, and fits small phones', async () => {
  const x = await phone(); await kitchen(x); const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8'), wrong = []
  const look = async (at) => { await x.p.waitForTimeout(450); await x.p.evaluate(axe); for (const v of await x.p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag22aa'] })).violations.map((v) => v.id + ' ' + v.nodes[0].target))) wrong.push(`${at}: ${v}`)
    for (const width of [320, 390]) { await x.p.setViewportSize({ width, height: 700 }); if (await x.p.evaluate(() => [...document.querySelectorAll('main, .view')].some((e) => e.scrollWidth > innerWidth + 1))) wrong.push(`${at} is wider than ${width}`) } }
  for (const theme of ['Light', 'Dark']) { await x.tab('Settings'); await x.p.getByRole('button', { name: theme, exact: true }).click(); await look('settings ' + theme); for (const t of ['Home', 'My food', 'Small print', 'People']) { await x.tab(t); await look(t + theme) } await x.tab('Home'); await x.p.getByRole('button', { name: 'History' }).click(); await x.still(); await look('history ' + theme); await back(x); await x.tab('Home'); await open(x, 'Masala chips'); await look('result ' + theme); await check(x).click(); await look('AI sheet ' + theme); await x.p.getByRole('dialog').getByRole('button', { name: 'Not now' }).click(); await x.p.waitForTimeout(300); await back(x); await x.tab('Scan'); await look('scan ' + theme); await back(x) }
  assert.deepEqual(wrong, []); await x.close()
})
})
test('the tips turn one by one, and a word on their own packs opens those packs', async () => {
  const x = await phone(); await kitchen(x, one({ text: 'Ingredients: Sugar, Palmolein.' })); const tips = x.p.getByRole('region', { name: 'Label tips' })
  await tips.getByText('Palmolein? It is a palm oil.').waitFor(); await tips.getByRole('button', { name: 'Next tip' }).click(); await tips.getByText('2 of 7').waitFor()
  for (let i = 0; i < 6; i++) await tips.getByRole('button', { name: 'Next tip' }).click()
  await tips.getByText('1 of 7').waitFor(); await tips.getByRole('button', { name: 'See the packs' }).click(); await x.p.getByRole('heading', { name: 'Palmolein' }).waitFor(); await x.close()
})
test('small print puts the front beside the back, and waits for words nobody compared', async () => {
  const x = await phone(), pack = { front: 'Oat Star*', text: 'Ingredients: Sugar, Maida. *Oat Star is only a brand name.' }
  await kitchen(x, one({ ...pack, name: 'Oat bar', checked: false }, [{ id: 'k', name: 'Tara', avoids: ['Peanuts'] }])); await x.tab('Small print'); await x.p.getByText('1 pack is not here yet').waitFor(); assert.equal(await x.p.getByText('The front says').count(), 0)
  await x.close(); const y = await phone(); await kitchen(y, one({ ...pack, name: 'Oat bar' })); await y.tab('Small print'); await y.p.locator('.printv .hit', { hasText: 'only a brand name' }).click(); await y.still(); await y.p.locator('main[data-view=result]').waitFor(); await y.p.locator('main').getByText('Oat bar').first().waitFor(); await y.close()
})
test('the search opens from the top of Home and finds a pack', async () => {
  const x = await phone(); await kitchen(x); await x.p.getByRole('button', { name: 'Find a pack' }).click(); await x.still(); await x.p.locator('.searchv input').fill('peanut'); await x.p.locator('.searchv').getByText('Peanut butter').first().waitFor(); await x.close()
})
test('packs stand in tabs by kind on Home, and a tab opens those packs', async () => {
  const x = await phone(); await kitchen(x); const row = x.p.locator('.home .kinds'); await row.getByRole('button', { name: /^Biscuits/ }).waitFor(); await row.getByRole('button', { name: /^Bread/ }).click(); await x.still(); await x.p.getByText('2 on your shelf').waitFor(); await x.p.getByText('Brown bread').first().waitFor(); await x.close()
})
test('every allergy word shows, also when nobody here avoids anything, and a warning opens the words', async () => {
  const text = 'Ingredients: Wheat flour, Sugar. Contains Wheat & Nut. May contain Milk and Soy.'
  const x = await phone(); await kitchen(x, one({ text }, [{ id: 'k', name: 'Tara', avoids: [] }])); await open(x, 'Milk bar'); await x.p.locator('.person.all', { hasText: /Contains tree nuts and wheat. May contain milk, peanuts and soy/ }).waitFor(); await x.close()
  const y = await phone(); await kitchen(y, one({ text: 'Ingredients: Sugar. Contains zorblat.' }, [{ id: 'k', name: 'Tara', avoids: ['Milk'] }])); await open(y, 'Milk bar'); await y.p.locator('.person', { hasText: 'We could not make out' }).or(y.p.locator('.person', { hasText: 'we could not make out' })).first().click()
  await y.p.getByRole('dialog', { name: 'Ingredients' }).getByText(/could not make out “zorblat”/).waitFor(); await y.close()
  const z = await phone(); await kitchen(z, one({ text: 'Ingredients: Sugar. Contains Wheat & Nut. in Milk, Oats and Soy.' }, [{ id: 'k', name: 'Tara', avoids: ['Milk'] }])); await open(z, 'Milk bar'); await z.p.getByText('Look at one word for Tara').waitFor(); await z.p.locator('.person', { hasText: 'stands in a warning that is cut off' }).waitFor(); await z.close()
})
test('a pack scanned twice is not saved twice, and a missing mark asks for a side photo', async () => {
  const x = await phone(), scan = async () => { await x.tab('Scan'); await snap(x, await picture(x, 'img/b-noodles.webp')); await x.p.getByRole('button', { name: 'Read this photo' }).click(); await x.p.getByRole('button', { name: 'Show me the answer' }).waitFor({ timeout: 60000 }) }
  await scan(); await x.p.getByRole('button', { name: /We did not see a veg or non-veg mark/ }).waitFor(); await x.p.getByLabel('Name of this pack').fill('Night noodles'); await x.p.getByRole('button', { name: 'Show me the answer' }).click(); await x.p.locator('main[data-view=result]').waitFor(); await back(x)
  await scan(); await x.p.getByLabel('Name of this pack').fill('night noodles'); await x.p.getByRole('button', { name: 'Show me the answer' }).click(); await x.p.getByRole('dialog', { name: 'Same pack as before?' }).getByRole('button', { name: 'Yes, update it' }).click(); await x.p.locator('main[data-view=result]').waitFor(); await x.p.waitForTimeout(400)
  assert.deepEqual((await saved(x)).packs.map((p) => p.name), ['Night noodles']); x.errors.splice(0); await x.close()
})
test('the date: the pack says where it is, an unsure one is asked about, and packs without one are counted', async () => {
  const k = one({ text: 'Ingredients: Milk. Batch no. & Use by. see lid' }); k.packs.push({ ...k.packs[0], id: 'b', name: 'Oat bar', text: 'Ingredients: Oats.', useBy: '2031-03-10', dateBy: 'print', dateHow: 'order' })
  const x = await phone(); await kitchen(x, k); await x.tab('My food'); await x.p.getByText('2 packs at home. None that we know of past the date. 1 has no date yet.').waitFor(); await x.tab('Home')
  await open(x, 'Milk bar'); await x.p.locator('.person.date', { hasText: 'The pack says: “see lid”' }).click(); await x.p.getByRole('dialog').getByText('Look there first.').waitFor(); await x.p.keyboard.press('Escape'); await back(x)
  await open(x, 'Oat bar'); await x.p.locator('.person.date', { hasText: 'Is this right?' }).click(); await x.p.getByText('Is the last day 10 Mar 2031?').waitFor(); await x.p.getByRole('button', { name: 'Yes, that is right' }).click(); await x.p.waitForTimeout(400); assert.equal(await x.p.getByText('Is this right?').count(), 0); await x.close()
})
test('a barcode is asked about once, in version 3 of the list, and never again from this phone', async () => {
  const x = await phone(), asked = []; await x.p.route('https://world.openfoodfacts.org/**', (r) => { asked.push(new URL(r.request().url()).pathname); return r.fulfill({ json: { status: 'success', product: { product_name: 'Corner biscuits', ingredients_text: 'Flour, sugar' } } }) })
  for (let i = 0; i < 2; i++) { await x.tab('Scan'); await x.p.getByRole('button', { name: /Use the barcode/ }).click(); await x.p.getByLabel('Number under the barcode').fill('8901234567890'); await x.p.getByRole('button', { name: 'Look it up' }).click(); await x.p.getByRole('dialog', { name: /Check what we read|What we read/ }).or(x.p.getByRole('dialog').getByLabel('Name', { exact: true })).first().waitFor(); await x.p.keyboard.press('Escape'); await x.p.waitForTimeout(400); await back(x) }
  assert.deepEqual(asked, ['/api/v3/product/8901234567890']); x.errors.splice(0); await x.close()
})
test('every result says how sure we are: read clearly, please check, or not found', async () => {
  const x = await phone(), out = process.env.SHOTS; await x.tab('Scan'); await snap(x, await picture(x, 'img/b-noodles.webp')); await readNow(x)
  const dl = x.p.locator('.litv dl'); await dl.waitFor({ timeout: 60000 }); assert.equal(await dl.locator('.sure').count(), await dl.locator('dt').count(), 'one label for each result')
  for (const t of await dl.locator('.sure').allInnerTexts()) assert.match(t, /^(Read clearly|Please check|Not found)$/)
  await x.p.waitForTimeout(900); if (out) await x.p.screenshot({ path: `${out}/level-read.png` })
  await x.p.getByRole('button', { name: /Show me the answer|Show what we could read/ }).click(); await x.p.locator('.answer .sure').first().waitFor(); await x.p.waitForTimeout(900); if (out) await x.p.screenshot({ path: `${out}/level-answer.png` })
  await x.p.getByRole('button', { name: 'Nutrition', exact: true }).click(); await x.p.waitForTimeout(700); if (out) await x.p.screenshot({ path: `${out}/level-numbers.png` })
  const k = (await saved(x)).packs.find((p) => p.source === 'photo'); assert.ok(Array.isArray(k.weak)); await x.close()
  // the same pack, with a few letters the camera was unsure of
  const y = await phone(); await kitchen(y, one({ ...k, id: 'a', name: 'Noodles', weak: ['wheat', 'maida', '428', '7.6', '06/06/27'], partly: false }, [{ id: 'k', name: 'Tara', avoids: ['Wheat'] }])); await open(y, 'Noodles'); await y.p.locator('.answer .sure').first().waitFor(); await y.p.waitForTimeout(900); if (out) await y.p.screenshot({ path: `${out}/level-answer2.png` })
  assert.ok((await y.p.locator('.answer .sure').allInnerTexts()).filter((t) => t === 'Please check').length > 1); await y.p.getByRole('button', { name: 'Nutrition', exact: true }).click(); await y.p.waitForTimeout(700); if (out) await y.p.screenshot({ path: `${out}/level-numbers2.png` })
  assert.equal(await y.p.getByRole('dialog').locator('.sure').filter({ hasText: 'Please check' }).count(), 3); await y.close()
})
