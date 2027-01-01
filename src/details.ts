// Everything a pack prints about itself apart from its food: when it was packed, how long it lasts, what it costs, who made it.
import { BARCODE, type Barcode } from './barcode.ts'
import { addDays, todayIso } from './engine.ts'
/** A printed day. `month`: only a month was printed, so nobody should be shown a day we made up. */
export type Day = { iso: string; month?: true }
export type Details = { packed?: Day; useBy?: Day; /** how we know the last day: printed beside its label, worked out from "best before 6 months", or only the later of two dates */ how?: 'label' | 'sum' | 'order'; mrp?: number; unitPrice?: string; batch?: string; licence?: string; code?: string; care?: string; /** the pack says where its date is: "see lid" */ where?: string }

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const PACKED = 'pkd|pkgd?|packed(?: on)?|packaging|date of (?:packaging|packing|mfg|manufacture)|mfd|mfg|manufactured(?: on)?|dom|pkd on'
const LAST = 'use by|useby|u\\.? by|ubd?|best before|best by|bbe?|bbd|expiry|expires|exp|exd|ex|ed|consume before|consume by'
const pad = (n: number) => String(n).padStart(2, '0')
const real = (y: number, m: number, d: number) => { if (y < 100) y += 2000; const x = new Date(Date.UTC(y, m - 1, d)); return y > 2014 && y < 2045 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null }
const lastOf = (y: number, m: number) => new Date(Date.UTC(y < 100 ? 2000 + y : y, m, 0)).getUTCDate()
/** Dot printing makes 0 look like O and 1 like I, but only next to other digits. */
const mend = (t: string) => t.toLowerCase().replace(/×/g, 'x').replace(/(?<=[\d/.-])[o](?=[\d/. -]|$)|(?<![a-z])[o](?=\d)/gm, '0').replace(/(?<=\d)[il|](?=[\d/.-])|(?<=[/.-])[il|](?=\d)/g, '1')
type Hit = { at: number; end: number; from: string; to: string; month: boolean; line: number }
/** Every date in the text. `from` and `to` are the same, except for a month: its first and last day. */
function dates(t: string): Hit[] {
  const out: Hit[] = [], m = MON.join('|'), line = (i: number) => t.slice(0, i).split('\n').length
  const add = (x: RegExpMatchArray, from: string | null, to: string | null, month: boolean) => { if (from && to && !out.some((h) => x.index! < h.end && x.index! + x[0].length > h.at)) out.push({ at: x.index!, end: x.index! + x[0].length, from, to, month, line: line(x.index!) }) }
  const one = (x: RegExpMatchArray, y: string, mm: number, d: string) => { const v = real(+y, mm, +d); add(x, v, v, false) }
  for (const x of t.matchAll(new RegExp(`(?<![\\d/])(\\d{1,2}) ?[ ./-]? ?(${m})[a-z]* ?[ ./,-]? ?(20\\d{2}|\\d{2})(?!\\d)`, 'g'))) one(x, x[3], MON.indexOf(x[2]) + 1, x[1])
  for (const x of t.matchAll(/(?<![\d/.])(\d{1,2}) ?([/.-]) ?(\d{1,2}) ?\2 ?(20\d{2}|\d{2})(?![\d/])/g)) one(x, x[4], +x[3], x[1])
  for (const x of t.matchAll(/(?<![\d/])(20\d{2})[/.-](\d{1,2})[/.-](\d{1,2})(?!\d)/g)) one(x, x[1], +x[2], x[3])
  for (const x of t.matchAll(new RegExp(`(?<![a-z\\d])(${m})[a-z]*[ ./,'’-]{1,3}(20\\d{2}|\\d{2})(?![\\d/])`, 'g'))) { const mm = MON.indexOf(x[1]) + 1; add(x, real(+x[2], mm, 1), real(+x[2], mm, lastOf(+x[2], mm)), true) }
  for (const x of t.matchAll(/(?<![\d/.])(0?[1-9]|1[0-2]) ?[/.-] ?(20\d{2})(?![\d/])/g)) add(x, real(+x[2], +x[1], 1), real(+x[2], +x[1], lastOf(+x[2], +x[1])), true)
  // dot printers leave the signs out: "11 12 2026". Three loose numbers are only a date under a label for one, or beside a second one
  const twice = [...t.matchAll(/(?<![\d/.,-])\d{2} \d{2} 20\d{2}[^a-z\d\n]{1,6}\d{2} \d{2} 20\d{2}(?!\d)/g)].map((m) => [m.index!, m.index! + m[0].length])
  for (const x of t.matchAll(/(?<![\d/.,-])(\d{2}) (\d{2}) (20\d{2})(?!\d| ?%)/g)) if (LABEL.test(t.slice(Math.max(0, x.index! - 90), x.index!)) || twice.some(([a, b]) => x.index! >= a && x.index! < b)) one(x, x[3], +x[2], x[1])
  return out.sort((a, b) => a.at - b.at)
}
const LABEL = new RegExp(`(?<![a-z])(?:${PACKED}|${LAST})(?![a-z])`)
/** "Date of manufacture   Use by", and both dates after that: the first label belongs to the first date. */
const HEADS = new RegExp(`(?<![a-z])(?:(${PACKED})|(${LAST}))(?: date)?[^a-z\\d]{0,20}(?:(${PACKED})|(${LAST}))(?: date)?(?![a-z])(?![\\s\\S]*(?<![a-z])(?:${PACKED}|${LAST})(?![a-z]))[\\s\\S]{0,24}$`)
function inRow(t: string, all: Hit[]): { packed?: Hit; last: Hit; both: boolean } | null {
  for (const [i, a] of all.entries()) {
    const m = t.slice(Math.max(0, a.at - 110), a.at).match(HEADS); if (!m || !!m[1] === !!m[3]) continue
    const b = all[i + 1], near = b && b.line - a.line < 2 && !/[a-z\d]/.test(t.slice(a.end, b.at))
    if (!near) return { last: a, both: false }
    const [packed, last] = m[1] ? [a, b] : [b, a]; if (packed.from <= last.to) return { packed, last, both: true }
  }
  return null
}
/** The label a date belongs to: the nearest one before it, with nothing but small signs between. */
const labelOf = (t: string, h: Hit) => { const before = t.slice(Math.max(0, h.at - 40), h.at), m = [...before.matchAll(new RegExp(`(?<![a-z])(?:(${PACKED})|(${LAST}))(?: date)?(?![a-z])`, 'g'))].at(-1); return m && /^[^a-z\d]{0,14}(?:on|date|dt)?[^a-z\d]{0,8}$/.test(before.slice(m.index! + m[0].length)) ? (m[1] ? 'packed' : 'last') : null }
const N: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, eighteen: 18 }
/** "Best before six months from packaging": how long it lasts, in the pack's own words. */
export function lasts(text: string): { n: number; unit: 'day' | 'month' } | null {
  const m = mend(text).replace(/\s+/g, ' ').match(/(?:best before|use (?:by|within|before)|consume within|expiry|shelf life)\W{0,4}(?:is |of |within |upto |up to )?(\d{1,3}|[a-z]+)\W{0,3}(?:\([a-z ]+\) ?)?(day|week|month|year)s?\W{0,3}(?:from|of|after)\W{0,3}(?:the )?(?:date of )?(?:pack|pkd|mfg|mfd|manuf|prod)/)
  const n = m && (/^\d/.test(m[1]) ? +m[1] : N[m[1]]); return m && n ? { n: n * ({ day: 1, week: 7, month: 1, year: 12 } as Record<string, number>)[m[2]], unit: /day|week/.test(m[2]) ? 'day' : 'month' } : null
}
export const addMonths = (iso: string, n: number) => { const [y, m, d] = iso.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(Math.min(d, lastOf(t.getUTCFullYear(), t.getUTCMonth() + 1)))}` }
/** The last digit of a barcode is worked out from the others, so a misread number is caught. */
import { full } from './codes.ts'
export const goodCode = (x: string) => good(full(x))
const good = (c: string) => /^\d{8}$|^\d{12,13}$/.test(c) && [...c].reverse().slice(1).reduce((s, x, i) => s + +x * (i % 2 ? 1 : 3), +c.at(-1)!) % 10 === 0

/** A label with columns can put the price on a line of its own. Only a number with paise is sure to be one. */
export const priceRow = (t: string) => t.replace(/(m\.? ?r\.? ?p\.?[^\w\n]{0,6})\n([^\w\n]{0,4}\d{1,5}\.\d{2}(?!\d|\.\d| ?(?:per|\/|k?g\b|ml\b|%)))/gi, '$1 $2')
export function details(text: string, today = todayIso()): Details {
  text = priceRow(text)
  const t = mend(text), flat = t.replace(/\s+/g, ' '), out: Details = {}, all = dates(t), day = (h: Hit, last: boolean): Day => ({ iso: last ? h.to : h.from, ...(h.month && { month: true as const }) })
  let packed = all.find((h) => labelOf(t, h) === 'packed'), last = all.find((h) => labelOf(t, h) === 'last' && (!packed || h.to >= packed.from)); if (last) out.how = 'label'
  const row = inRow(t, all); if (row) { packed = row.packed ?? (packed === row.last ? undefined : packed); last = row.last; out.how = row.both ? 'label' : 'order' }
  // nothing is packed in the future: the values stand one row away from their labels
  if (packed && packed.from > today && !last && !all.some((h) => labelOf(t, h) === 'last')) { last = packed; packed = all.find((h) => h !== last && h.to <= today); out.how = 'order' }
  // "MFD. - USE BY: see below", and further down "AUG/26 - JUL/27": two dates with no label of their own, in one line or one under the other
  if (!packed || !last) {
    const free = all.filter((h) => h !== packed && h !== last && !labelOf(t, h)), pair = free.flatMap((a, i) => free.slice(i + 1, i + 2).map((b) => [a, b])).find(([a, b]) => b.line - a.line < 2 && a.from < b.to)
    if (pair && !packed && !last) { [packed, last] = pair; out.how = new RegExp(`(${PACKED})[^\\n]{0,30}(${LAST})`).test(t) ? 'label' : 'order' }
    else if (packed && !last) { const p = packed, x = free.find((h) => h.to > p.from && h.line - p.line < 3 && h.line >= p.line); if (x) { last = x; out.how = 'order' } }
  }
  if (packed) out.packed = day(packed, false)
  if (last) out.useBy = day(last, true)
  const long = lasts(text); if (!last && packed && long) { out.useBy = { iso: long.unit === 'day' ? addDays(packed.from, long.n) : addMonths(packed.from, long.n), ...(packed.month && { month: true as const }) }; out.how = 'sum' }
  // the price: on the same line as "MRP" or a rupee sign, and never a price for each gram
  const price = [...t.matchAll(/(?:m\.? ?r\.? ?p\.?|₹|\brs\.?|\binr)(?: ?\([^)\n]{0,40}\))?[^\da-z\n]{0,10}(?:₹|rs\.?|z|r)?[^\da-z\n]{0,4}(\d{1,5}(?:\.\d{1,2})?)(?![\d.]*\d| ?(?:per|\/ ?[a-z]|g\b|ml\b|%))/g)].map((m) => +m[1]).find((n) => n >= 1 && n < 20000); if (price) out.mrp = price
  const unit = flat.match(/(?:usp|unit sale price|rs\.?|₹)[^\da-z]{0,8}(?:₹|rs\.?|z)?[^\da-z]{0,3}(\d{1,4}(?:\.\d{1,3})?) ?(?:\/|per) ?(g|gm|kg|ml|l|n|unit|piece)\b/); if (unit) out.unitPrice = `₹${unit[1]} per ${unit[2]}`
  // a batch number beside its label, or the long number stamped next to a time. Any other number is left alone
  const said = text.replace(/((?:\bB\.? ?N\.?|\bbatch(?: ?(?:no|code|number))?|\blot(?: ?(?:no|number))?)[^A-Za-z0-9\n]{1,6})([a-z]) (?=\2[A-Z0-9]{4,})/gi, '$1').match(/(?:\bB\.? ?N\.?|\bbatch(?: ?(?:no|code|number))?|\blot(?: ?(?:no|number))?)[^A-Za-z0-9\n]{1,6}([A-Z0-9][A-Z0-9 -]{2,16})(?=\n|$)/im)?.[1].replace(/\s+/g, '').toUpperCase(), stamped = text.match(/(?:^|\n)\s*(\d{6,11}[A-Z]?)\s+\d{2}:\d{2}/)?.[1]
  if (said && /\d/.test(said) && !dates(said.toLowerCase()).length) out.batch = said; else if (stamped) out.batch = stamped
  const lic = t.replace(/(?<=\d) (?=\d)/g, '').match(/(?<!\d)([12]\d{13})(?!\d)/); if (lic) out.licence = lic[1]
  const code = [...flat.matchAll(/(?<!\d)(\d[ ]?\d{6} ?\d{6})(?!\d)/g)].map((m) => m[1].replace(/ /g, '')).find(goodCode); if (code) out.code = code
  const care = text.match(/\b1[89]00[ -]?\d{3}[ -]?\d{3,4}\b/)?.[0] ?? text.match(/[\w.-]+@[\w-]+\.[\w.]{2,}/)?.[0]; if (care) out.care = care
  const there = flat.match(SEE); if (there && !out.useBy) out.where = text.replace(/\s+/g, ' ').match(new RegExp(there[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'))?.[0] ?? there[1]
  return out
}
/** "Use by: see lid", "expiry date: see under the seal". "See below" is no help, so it does not count. */
const SEE = new RegExp(`(?<![a-z])(?:${LAST}|${PACKED}|batch no)\\b[^\\d\\n]{0,45}?\\b((?:please )?(?:see|refer|printed|stamped|mentioned)(?: (?:on|at|to|under|in|the|of|side|top|bottom|back|front|inner|outer))* (?:lid|cap|seal|flap|bottom|neck|crimp|base|top|side|back|front|carton|pack|pouch|bottle|jar|cup|tub|tin)s?(?: of (?:the )?(?:pack|pouch|bottle|jar|cup|carton|tin|tub))?)\\b`)

/** Lines a clean-up must keep although they hold hardly any words: dates, prices, batch and licence numbers. */
export const isDetail = (l: string) => { const t = mend(l); return SEE.test(t) || dates(t).length > 0 || /(?:₹|\brs\.?|\bm\.? ?r\.? ?p|\busp)\D{0,12}\d/.test(t) || /\b(?:pkd|mfd|mfg|exp|b\.? ?n|batch|lot|lic)\b/.test(t) || /^\W*\d{6,14}[a-z]?\b/.test(t) }
/** Where companies usually print the date, by kind of pack. Usually, not always. */
export const WHERE: Record<string, [string, string]> = {
  Chips: ['The back', 'at the sealed top and bottom edges'], Biscuits: ['Along the seam on the back', 'at both sealed ends'], Noodles: ['The back', 'at the crimped ends'], Chocolate: ['A plain box on the back or side', 'under the end flap'],
  Bread: ['The neck of the bag', 'at the closing clip or tag'], Milk: ['Near the sealed edge', 'at the top or the neck'], Spreads: ['The edge of the lid', 'under the jar'], Other: ['A plain box on the back', 'at the sealed edges, lid or bottom'],
}
/** What became of the barcode, in plain words. No code can mean "none there" or "not readable", so it only says that we could not read one. The only place that decides it.
 *  `more`: allergy words the free list has and our reading does not. */
export function barcodeSays(p: { code?: string; web?: unknown; source: string; barcode?: Barcode }, more: string[] = []): { title: string; note: string; look?: true; list?: true } | undefined {
  if (!p.code) return p.source === 'sample' ? undefined : p.source === 'photo' ? { title: 'We could not read a barcode in your photos', note: 'You can type its number' } : { title: 'No barcode yet', note: 'You can type its number' }
  const title = p.source === 'photo' ? 'Barcode read' : 'Barcode saved'
  if (p.web) return more.length ? { title: `The public list also names ${more.join(', ')}`, note: `${title}. We did not read this on your pack. Please check it`, look: true, list: true } : { title, note: 'It is on the free public list. See what it says', list: true }
  if (!goodCode(p.code)) return { title: 'Check the barcode number', note: 'One digit looks wrong', look: true }
  return { title, note: p.web === null ? 'It is not on the free public list yet' : p.barcode === 'offline' || p.barcode === 'off' ? BARCODE[p.barcode] : 'We have not looked it up' }
}
