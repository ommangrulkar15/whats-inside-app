// "The front sells, the back tells." Puts printed words side by side. It quotes, it never judges the maker.
import { HEAD, check, type Nutrition } from './engine.ts'

const flat = (t: string) => t.replace(/\s+/g, ' ').trim()
const short = (t: string, n = 170) => (t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + ' …' : t)
const word = (w: string) => new RegExp(`(?<![a-z])(?:${w})(?![a-z])`, 'i')

/** The ingredients list alone, so "Total sugars" in the numbers is never taken for an ingredient. */
export function listOf(text: string): string {
  const t = flat(text), i = t.search(HEAD)
  return (i < 0 ? t : t.slice(i)).split(/\b(?:nutrition(?:al)?|per 100|serving size|allergen|may (?:also )?contain|contains(?= (?:wheat|milk|soy|nuts|gluten|egg|peanuts?|added|permitted))|net (?:wt|weight|qty|quantity)|best before|use by|fssai|mfd|mrp)\b/i)[0]
}

// ---------- how much ----------
/** What the pack calls one serving, and how many of those it holds. */
export function serving(text: string, grams?: number, unit: 'g' | 'ml' = 'g'): { size: number; holds: number } | null {
  const m = flat(text).match(/\b(?:serving size|serve size|(?:one|1|per) serv(?:ing|e))\b[^0-9%]{0,12}(\d{1,3}(?:\.\d+)?) ?(g|ml)\b/i), size = m ? +m[1] : 0
  if (!m || !grams || m[2].toLowerCase() !== unit || size <= 0 || grams / size < 1.2) return null
  const n = grams / size
  return { size, holds: n < 5 ? Math.round(n * 10) / 10 : Math.round(n) }
}
/** ICMR-NIN's Dietary Guidelines for Indians 2024, for adults: added sugar p. 94, salt p. 74, a 5 g spoon p. 111. */
export const DAY = { sugar: 25, salt: 5, spoon: 5 }
export function spoons(grams: number): string {
  const n = Math.round((grams / DAY.spoon) * 2) / 2
  return n === 0 ? 'less than half a teaspoon' : n === 0.5 ? 'about half a teaspoon' : `about ${n} teaspoon${n === 1 ? '' : 's'}`
}
export const canDay = (n: Nutrition) => n.added !== undefined || n.sodium !== undefined

const SUGARS = ['high fructose corn syrup', 'fruit juice concentrate', 'glucose[- ]fructose syrup', 'invert(?:ed)? sugar(?: syrup)?', 'invert syrup', 'liquid glucose', 'glucose syrup', 'corn syrup', 'golden syrup', 'rice syrup', 'date syrup', 'malt syrup', 'brown sugar', 'cane sugar', '(?:sugar)?cane juice', 'dextrose', 'fructose', 'sucrose', 'glucose', 'jaggery', 'gur', 'khand', 'molasses', 'honey', 'sugar']
/** Every name for sugar in the ingredients list, as printed. shortcut: a word list of our own, a food expert should check it before launch. */
export function sugarNames(text: string): string[] {
  let t = listOf(text).replace(/\b(?:no|without|free from)(?: added)? sugars?\b|\bsugar[- ]free\b/gi, ' ')
  const out: { at: number; w: string }[] = []
  for (const s of SUGARS) t = t.replace(new RegExp(word(s).source, 'gi'), (m, at: number) => { if (!out.some((o) => o.w.toLowerCase() === m.toLowerCase())) out.push({ at, w: m }); return '~'.repeat(m.length) })
  return out.sort((a, b) => a.at - b.at).map((o) => o.w)
}

// ---------- front and back ----------
/** Foods a front likes to name: every way they are printed, and the list in Avoid they belong to. */
const FOODS: { is: string; re: RegExp; avoid?: string }[] = ([['badam', 'badam|almonds?', 'Tree nuts'], ['kesar', 'kesar|saffron'], ['pista', 'pista|pistachios?', 'Tree nuts'], ['cashew', 'kaju|cashews?', 'Tree nuts'], ['walnut', 'akhrot|walnuts?', 'Tree nuts'], ['hazelnut', 'hazelnuts?', 'Tree nuts'], ['elaichi', 'elaichi|cardamom'], ['coconut', 'coconuts?|nariyal'], ['mango', 'mango(?:es)?'], ['strawberry', 'strawberr(?:y|ies)'], ['orange', 'oranges?'], ['pineapple', 'pineapples?'], ['banana', 'bananas?'], ['lemon', 'lemons?|nimbu'], ['honey', 'honey', 'Honey'], ['butter', '(?<!(?:peanut|cocoa|shea) )butter', 'Milk'], ['ghee', 'ghee', 'Milk']] as [string, string, string?][]).map(([is, re, avoid]) => ({ is, re: word(re), avoid }))
const FLAVOUR = /[^,;.()[\]]*\bflavou?r(?:s|ed|ing)?\b[^,;.()[\]]*(?:[([][^)\]]*[)\]])?/gi
// starts at its own line, sign or full stop, so nothing printed beside it is quoted with it
const NOTE = /[^.;\n*^†‡#]*\b(?:(?:only|just|merely)\s+(?:a|an|the)\s+(?:brand|trade|fancy)\s?(?:name|mark)|(?:brand|trade|fancy)\s?(?:name|mark)\s+only|not\s+represent\s+(?:its|the)\s+true\s+nature|not\s+an?\s+(?:ors|o\.r\.s))\b[^.;]*\.?/i
const MAIDA = /(?:refined wheat flour(?: ?\(maida\))?|\bmaida\b)(?: ?[([]? ?\d+(?:\.\d+)? ?%[)\]]?)?/i
const ATTA = /(?:whole ?wheat flour(?: ?\(atta\))?|\batta\b)(?: ?[([]? ?\d+(?:\.\d+)? ?%[)\]]?)?/i
const SIGN = /[*^†‡#]/

/** Is this food named only as a flavour? Then the pack does not print that it contains it. */
export const asFlavour = (text: string, avoid: string) => check(text, avoid)?.kind === 'contains' && check(text.replace(FLAVOUR, ' '), avoid)?.kind !== 'contains'
/** A food that the list gives as a flavour and nowhere else. */
function onlyFlavour(list: string, f: (typeof FOODS)[number]): string | null {
  const parts = list.match(FLAVOUR) ?? []
  const hit = parts.find((x) => f.re.test(x))
  return hit && !f.re.test(list.replace(FLAVOUR, ' ')) ? hit.replace(/^\W+/, '').trim() : null
}
/** "Butter (4%)": the percentage printed right beside a food. */
function amount(list: string, f: (typeof FOODS)[number]): string | null {
  const m = list.replace(FLAVOUR, ' ').match(new RegExp(`${f.re.source}[^,;.()[\\]%]{0,24}[([]? ?\\d+(?:\\.\\d+)? ?%[)\\]]?`, 'i'))
  return m ? m[0].trim() : null
}
const noteOf = (text: string) => { const m = text.match(NOTE); return m ? flat(m[0]) : null }

/** A printed line on the back that makes the front worth a look, or null. */
export function reason(back: string): string | null {
  const note = noteOf(back), list = listOf(back)
  if (note) return short(note, 90)
  for (const f of FOODS) { const x = onlyFlavour(list, f); if (x) return short(x, 90) }
  const m = list.match(MAIDA)
  if (m && ATTA.test(list)) return m[0]
  for (const f of FOODS) { const x = amount(list, f); if (x) return x }
  return null
}

export type Pair = { kind: 'star' | 'brand' | 'flour' | 'flavour' | 'amount' | 'lost'; front: string; back: string; note: string; sign?: string; /** the Avoid list this food is on */ avoid?: string }
/** The small note that begins with this sign. A sign after a word is only another claim. */
function leads(sign: string, text: string, whole = false): string | null {
  const m = flat(text).match(new RegExp(`(?<![\\p{L}\\p{N}%)])[${sign === '^' ? '\\^' : sign}] ?(?=[A-Za-z])[^${SIGN.source.slice(1, -1).replace('^', '\\^')}]+?(?:\\.(?= |$)|$)`, 'u'))
  if (!m) return null
  // the sentence that answers the claim can be the second one: "… aids bowel function. Foods high in fibre help you feel fuller …"
  const more = whole ? flat(text).slice(flat(text).indexOf(m[0]) + m[0].length).match(new RegExp(`^ (?!(?:${OTHER})\\b)[A-Z][^${SIGN.source.slice(1, -1).replace('^', '\\^')}.]{8,170}\\.`, 'i'))?.[0] ?? '' : ''
  return short((m[0].slice(1) + more).trim(), more ? 260 : undefined)
}
/** Words that start another part of the label, so the note is over. */
const OTHER = 'ingredients?|nutrition|allergen|contains|may|store|keep|mfd|mfg|pkd|mrp|net|batch|lic|fssai|customer|for|marketed|manufactured|packed|best|use|directions?|cooking|per|energy|serving|www|email|call'
export type Star = { claim: string; sign: string; /** what the sign leads to, when it is on the photo too */ note: string | null; /** false when the camera may have misread a star */ sure: boolean }
/** What a star in a table of numbers leads to: "average values", "daily amounts". It says nothing about the claim on the front. */
const TABLE = /^(?:approx|average|typical|values?|per serve|rda|gda|%|guideline|recommended|based on|calculated|percent|can be adjusted)/i, NUMBERS = /nutrition|information|per 100|amount|serv|energy|fat|sugar|protein|sodium|rda|gda|kcal|\d ?%$/i
/** Small signs printed after a word, like "Masala*". */
export function stars(text: string): Star[] {
  const out: Star[] = []
  for (const l of text.split('\n').map(flat)) for (const m of l.matchAll(/((?:[\w&'.-]+,? ){0,3}(?:[A-Za-z]{3,}|\d ?%))([*^†‡])(?![\w*])/g)) {
    const sign = m[2], note = leads(sign, text)
    if (NUMBERS.test(m[1]) || (note && TABLE.test(note.trim()))) continue
    if (!out.some((s) => s.sign === sign)) out.push({ claim: m[1], sign, note, sure: true })
  }
  return out
}

/** Front and back side by side. An empty list means we found nothing to line up, which proves nothing. */
export function pairs(front: string, back: string): Pair[] {
  const lines = front.split('\n').map(flat).filter(Boolean), list = listOf(back), out: Pair[] = [], say = (re: RegExp) => { const l = lines.find((x) => re.test(x)); return l && short(l, 60) }
  // the note begins with the same sign as the claim; a sign after a word on the back is only another claim
  // up to four words that end in the sign: stray letters around them are usually the picture
  const marked = lines.flatMap((l) => [...l.matchAll(/(?:[\w&'.,%-]+ ){0,3}[\w&'.,%-]*[A-Za-z%]([*^†‡#])(?![\w*])/g)].map((m) => ({ sign: m[1], says: short(m[0], 60) }))), note = noteOf(back)
  for (const sign of new Set(marked.map((x) => x.sign))) {
    const says = [...new Set(marked.filter((x) => x.sign === sign).map((x) => x.says))], at = leads(sign, back, true), front = says.join(' and ')
    out.push(at ? { kind: 'star', sign, front, back: at, note: says.length > 1 ? `More than one claim has a ${sign}. Look which one this is for` : `The ${sign} leads here` } : { kind: 'lost', sign, front, back: '', note: `There is a ${sign} on the front. We have not found its note.` })
  }
  if (note && !out.some((p) => p.kind === 'star' && NOTE.test(p.back))) { const name = note.match(/[A-Z][A-Za-z]{3,}/)?.[0], says = name && say(word(name)); if (says) out.push({ kind: 'brand', front: says, back: short(note), note: /\bors\b/i.test(note) ? 'Ask a doctor or pharmacist about ORS' : 'Printed on the back' }) }
  const wheat = say(/\b(?:atta|whole ?wheat|wheat|multi ?grain|brown bread)\b/i), m = list.match(MAIDA), a = list.match(ATTA)
  if (wheat && m) out.push({ kind: 'flour', front: wheat, back: a ? (a.index! < m.index! ? `${a[0]}, ${m[0]}` : `${m[0]}, ${a[0]}`) : m[0], note: !a ? 'Maida is on the list' : m.index! < a.index! ? 'Maida is listed before atta' : 'Both flours are listed' })
  for (const f of FOODS) {
    const says = say(f.re); if (!says) continue
    const fl = onlyFlavour(list, f), pc = amount(list, f)
    if (fl) out.push({ kind: 'flavour', front: says, back: short(fl), note: `We did not find ${f.is} listed as a food in the part we read`, avoid: f.avoid })
    else if (pc) out.push({ kind: 'amount', front: says, back: pc, note: 'Printed on the pack', avoid: f.avoid })
  }
  return out
}
/** Do both sides look like one pack? They should share a word, such as the brand. */
export const samePack = (front: string, back: string) => {
  const of = (t: string) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []), b = of(back)
  return [...of(front)].some((w) => b.has(w))
}
