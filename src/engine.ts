import { trusted } from './label.ts'
import { priceRow, details, isDetail } from './details.ts'
// Reads label text. Rule for every function here: report only what is printed, and when unsure say so.

export type FindKind = 'contains' | 'may' | 'unsure'
export type Find = { avoid: string; kind: FindKind; word: string; /** the word is clear, but the start of its warning is not */ cut?: true; /** it stands outside the ingredients and the warnings, perhaps in an address or a slogan */ away?: true }
export type Nutrition = Partial<Record<'kcal' | 'sugar' | 'added' | 'fat' | 'satfat' | 'carbs' | 'protein' | 'fibre' | 'sodium', number>>

/** Every way we know a thing can be printed. Add words here; never guess in the UI. */
export const AVOID: Record<string, string[]> = {
  Milk: ['दूध', 'दुध', 'dairy', 'पनीर', 'घी', 'तूप', 'दही', 'मक्खन', 'लोणी', 'खोया', 'मावा', 'milk', 'milk solids', 'butter', 'buttermilk', 'cheese', 'paneer', 'ghee', 'curd', 'dahi', 'yogurt', 'yoghurt', 'cream', 'whey', 'casein', 'caseinate', 'sodium caseinate', 'lactose', 'khoya', 'mawa'],
  Peanuts: ['मूंगफली', 'मूँगफली', 'शेंगदाणे', 'शेंगदाणा', 'peanut', 'peanuts', 'groundnut', 'groundnuts', 'moongphali', 'arachis'],
  'Tree nuts': ['नट्स', 'बादाम', 'बदाम', 'काजू', 'अखरोट', 'अक्रोड', 'पिस्ता', 'nut', 'nuts', 'tree nut', 'tree nuts', 'treenut', 'treenuts', 'almond', 'almonds', 'badam', 'cashew', 'cashews', 'kaju', 'walnut', 'walnuts', 'akhrot', 'pistachio', 'pistachios', 'pista', 'hazelnut', 'hazelnuts', 'pecan', 'macadamia'],
  Wheat: ['गेहूं', 'गेहूँ', 'गहू', 'गव्हाचे', 'आटा', 'मैदा', 'सूजी', 'रवा', 'wheat', 'atta', 'maida', 'suji', 'sooji', 'rava', 'semolina', 'gluten', 'dalia', 'couscous', 'seitan'],
  // FSSAI Labelling and Display Regulations 2020, 5(14)(i): "wheat, rye, barley, oats, spelt". Wheat words are added below
  Gluten: ['जौ', 'जई', 'gluten', 'barley', 'rye', 'oat', 'oats', 'malt', 'spelt'],
  Soy: ['सोया', 'सोयाबीन', 'soy', 'soya', 'soybean', 'soybeans', 'soyabean', 'soyabeans', 'tofu'],
  Egg: ['अंडा', 'अंडे', 'अंडी', 'egg', 'eggs', 'albumen', 'albumin', 'mayonnaise', 'lysozyme'],
  Fish: ['मछली', 'मासे', 'fish', 'anchovy', 'anchovies', 'tuna', 'salmon', 'sardine', 'sardines'],
  Shellfish: ['झींगा', 'कोळंबी', 'crustacean', 'crustaceans', 'shellfish', 'prawn', 'prawns', 'shrimp', 'crab', 'lobster', 'mollusc', 'molluscs'],
  Sesame: ['तिल', 'तीळ', 'sesame', 'til', 'gingelly', 'tahini'],
  Mustard: ['सरसों', 'मोहरी', 'mustard', 'sarson', 'rai'],
  // FSSAI has it declared from 10 mg/kg. Common on dried fruit
  Sulphites: ['सल्फाइट', 'sulphite', 'sulphites', 'sulfite', 'sulfites', 'metabisulphite', 'metabisulfite', 'bisulphite', 'bisulfite', 'sulphur dioxide', 'sulfur dioxide'],
  'Onion and garlic': ['प्याज', 'कांदा', 'लहसुन', 'लसूण', 'onion', 'onions', 'garlic'],
  'Palm oil': ['पाम', 'पामोलीन', 'palm', 'palmolein', 'palm oil', 'palm kernel'],
  Maida: ['मैदा', 'maida', 'refined wheat flour'],
  Meat: ['मांस', 'चिकन', 'मटन', 'meat', 'chicken', 'mutton', 'lamb', 'beef', 'pork', 'bacon', 'ham', 'lard', 'tallow', 'animal fat', 'gelatin', 'gelatine'],
  Honey: ['शहद', 'मध', 'honey'],
}
export const ALLERGENS = ['Milk', 'Peanuts', 'Tree nuts', 'Wheat', 'Gluten', 'Soy', 'Egg', 'Fish', 'Shellfish', 'Sesame', 'Mustard', 'Sulphites']
export const CHOICES = ['Onion and garlic', 'Palm oil', 'Maida']

/** Words that look like a match but are a different food. */
const NOT: Record<string, RegExp> = {
  // the maker's own name is not an ingredient: "Milk Producers' Union", "Milk Marketing Federation"
  Milk: /\bmilk (?:producers?\b|marketing|union|federation|board|processing|specialit)|\b(?:dairy|milk) (?:pvt|ltd|private|limited|industries|farms?)\b|\bnon[- ]dairy\b|\b(coconut|almond|soya?|oat|rice|cashew) (milk|cream|yogh?urt|curd)\b|\b(peanut|cocoa|shea|almond|cashew|nut) butter\b|\bcream of tartar\b|\bcream crackers?\b/g,
  // storage advice, not an ingredient
  Peanuts: /\bfreshness of (?:the )?nuts?\b/g,
  // makhana is the seed of a water lily, sold as "fox nuts" or "lotus nuts"
  'Tree nuts': /\b(?:fox|lotus) ?nuts?\b|\bground nuts?\b|\bcoco nuts?\b|\bfreshness of (?:the )?nuts?\b/g,
  // one letter apart, and something else
  Sulphites: /\b\w*sul(?:ph|f)ates?\b/g,
  Meat: /\b(?:soya?|plant[- ]based|vegan|veg|mock|coconut) (?:meat|chicken|mutton|ham)\b|\b(?:meat|chicken|mutton) (?:curry )?masala\b|\bbutton\b/g,
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const clean = (t: string) => t.toLowerCase().replace(/[‐-–—]/g, '-').replace(/\s+/g, ' ')

const MAY = /may (?:also )?contain|might contain|traces? of|(?:same|shared) (?:facility|factory|equipment|line)|(?:facility|factory|plant|line|equipment) (?:that|which|where|also)|also (?:handles?|process(?:es)?|packs?)/g

/** The same pack is checked many times on one screen, so an answer is remembered by its exact words. */
const remember = <R>(work: (text: string, of: string) => R) => { const known = new Map<string, R>(); return (text: string, of = '') => { const k = of + '\n' + text; if (!known.has(k)) { if (known.size > 800) known.clear(); known.set(k, work(text, of)) } return known.get(k)! } }
// Packs and photo reading often lose a space: "Wheatflour", "Cashewnuts", "wholewheat".
const PRE = '(?:whole|skimmed|skim|toned|refined|roasted|salted|dried|fried|fresh|pure)?'
const POST = '(?:flour|fat|powder|solids?|oil|nuts?|starch|protein|paste|seeds?|meal|shake|cheese)?'
const HINDI = /[\u0900-\u097f]/
const RES = new Map<string, RegExp>()
const wordRe = (w: string) => { let r = RES.get(w); if (!r) RES.set(w, (r = makeRe(w))); r.lastIndex = 0; return r }
const makeRe = (w: string) => HINDI.test(w) ? new RegExp(`(?<![\\p{L}\\p{M}])${w}(?![\\p{L}\\p{M}])`, 'gu') : new RegExp(`(?<![a-z])${PRE}${esc(w)}${w === 'butter' ? '' : POST}(?![a-z])`, 'g')
const ALL_KNOWN = [...new Set(Object.values(AVOID).flat())], KNOWN = () => ALL_KNOWN, IS_KNOWN = new Set(ALL_KNOWN)

/** A nut with a name of its own. Only the bare word "nuts" can also mean peanuts. */
const NAMED_NUT = /\b(?:tree|cashew|almond|wal|hazel|pine|brazil|macadamia|pecan|pista|pistachio|fox|lotus|coco|betel|areca|kola|tiger)[ -]*nuts?\b/g

/** Cooking steps and eating advice name food that is not in the pack: "Pour 312 ml of milk", "Serve with milk", "foods like fruits and milk".
 *  Only the word at the end of such a phrase is left out, because a misread label can put an ingredient right behind it. */
const DO = '(?:pour|add|stir|boil|heat|mix|serve|cook|simmer|soak|whisk|blends?|goes|enjoy|prepare|take|drink|have|consume|eat|dissolve)'
const SIDE = '(?:it|this|well|hot|cold|chilled|along|best|in|into|to|with|the|a|an|some|touch|pinch|dash|splash|about|approx\\.?|of|warm|boiling|boiled|lukewarm|fresh|your|favourite|low|fat|toned|or|and|water (?:or|and)|water ?/|\\d+(?:\\.\\d+)?|ml|l|litres?|cups?|glass(?:es)?|tbsp|tsp|tablespoons?|teaspoons?|spoons?|bowls?)'
const ADVICE = new RegExp(`\\b${DO}(?: ${SIDE})* $|\\b${DO}\\b(?:(?!contain|ingredient|allerg)[^.]){0,60} \\d[\\d./]* ?(?:ml|l|litres?|cups?|glass(?:es)?|tbsp|tsp|tablespoons?|teaspoons?|spoons?|bowls?)(?: (?:of|hot|cold|warm|boiled|boiling|lukewarm|fresh|toned))* $|\\bfoods? (?:like|such as)\\b(?:(?!contain|ingredient|allerg)[^.:]){0,60}$`)
// nobody lists an ingredient by the spoon, so the amount itself may be unread: "½ tsp mustard" comes in as "V tsp mustard"
const SPOON = /\b(?:tsp|tbsp|tablespoons?|teaspoons?)\.?(?: (?:of|grated|chopped|crushed|roasted))* $/
/** The same with its spaces lost: "add1.5gcoffeepowderto150mlhotwater/milk". */
const GLUED = /(?:pour|add|stir|dissolve|mix)(?!ed|ing|ture|itive)(?:(?!contain|ingredient|allerg)(?:[^.]|\.(?=\d))){0,60}?\d(?:ml|l|cups?|glass|tbsp|tsp)(?:of|or|hot|cold|warm|boiling|boiled|fresh|toned|water|\/)*$/
const advice = (t: string, i: number) => { const b = t.slice(Math.max(0, i - 130), i); return ADVICE.test(b) || SPOON.test(b) || GLUED.test(b.replace(/\s/g, '')) }
/** "Contains Wheat & Nut. in Milk, Oats and Soy.": the start of the second warning is in a fold. Every word in it must be a food, or it is a sentence of its own. */
const cutRanges = (t: string) => [/\bcontains?\b:?[^.:]{2,80}?[. ] ?(?:in|ain|tain|ntain|ontain)s? ([a-z ,&]{3,90})(?=\.|$|[^a-z ,&])/g, /\bcontains?\b:?[^.:]{2,80}\. ([a-z ,&]{3,90})(?=\.|$|[^a-z ,&])/g].flatMap((re) => [...t.matchAll(re)])
  .filter((m) => { const l = m[1].split(/,|&|\band\b|\bor\b/).map((x) => x.trim()).filter(Boolean); return l.length > 1 && l.every((x) => IS_KNOWN.has(x) || GRAIN.includes(x)) }).map((m): [number, number] => [m.index! + m[0].length - m[1].length, m.index! + m[0].length])

/** The stretches of text that are "may contain" sentences. */
function mayRanges(t: string): [number, number][] {
  const out: [number, number][] = []
  for (const m of t.matchAll(MAY)) {
    const from = m.index!
    const rest = t.slice(from)
    // ends at a full stop, or where a plain statement begins
    const body = rest.slice(m[0].length), stop = body.search(/\.(?=\s|$)|\bcontains\b|\bingredients?\b|\bnutrition/)
    let end = stop < 0 ? body.length : stop
    // "milk, soy; nuts" is still one list. Anything else after ";" is not, so it keeps its stronger "contains"
    const parts = body.slice(0, end).split(';')
    let len = parts[0].length
    for (const p of parts.slice(1)) { if (!p.split(/,|&|\band\b|\bor\b/).every((x) => !x.trim() || KNOWN().includes(x.trim()))) break; len += p.length + 1 }
    end = len
    out.push([from, from + m[0].length + end])
  }
  return out
}

function oneAway(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const s = a.length > b.length ? [i + 1, i] : a.length < b.length ? [i, i + 1] : [i + 1, i + 1]
  return a.slice(s[0]) === b.slice(s[1])
}

/** Letters a camera mixes up share one shape: "mllk" and "m1lk" look like "milk", "wheal" like "wheat", "egq" like "egg". */
const shape = (w: string) => w.replace(/rn/g, 'm').replace(/[il1!|jt]/g, 'l').replace(/0/g, 'o').replace(/[gq9]/g, 'g').replace(/[ce]/g, 'c').replace(/[bh8]/g, 'b').replace(/5/g, 's').replace(/[uvy]/g, 'u')
/** Real words that only share a shape with something to avoid. */
const REAL = new Set(['better', 'bitter', 'batter', 'meal', 'dahl', 'luna', 'ill', 'lit', 'till', 'rat', 'me at'])
/** On some packs the nutrition table stands beside the ingredients, and a photo joins both in one line. Its names and numbers are no food. */
const CELL = /\(?\b(?:per serv(?:e|ing)|servings? per pack(?:age)?|serving size|energy|protein|total carbohydrates?|carbohydrates?|(?:total |added |of which )?sugars|(?:total|saturated|trans|mono ?unsaturated|poly ?unsaturated) fat(?:ty acids)?|cholesterol|dietary fib(?:re|er)|sodium)\b ?(?:\((?:k?cal|kj|m?c?g)\)|(?:k?cal|kj|m?c?g)\b)?(?: ?[:-]? ?<? ?\d+(?:\.\d+)?(?! ?%\)) ?(?:k?cal|kj|m?c?g|%)?)?/gi
const noTable = (t: string) => t.replace(CELL, (m) => (/\d|\((?:k?cal|kj|m?c?g)\)|per (?:serv|pack)|serving size|unsaturated|cholesterol/i.test(m) ? ' '.repeat(m.length) : m))
/** The words of the warning sentences: "Contains …" and "May contain …". */
/** We look at 90 letters. The last word of those may be cut by us, not by the pack. */
const whole = (x: string) => (x.length < 90 ? x : x.replace(/\s?\S*$/, ''))
function warningWords(t: string): string[] {
  return [...noTable(t).matchAll(/(?:\bcontains?|traces? of)\b:?([^.;:\n]{2,90})/g)].flatMap((m) => whole(m[1]).split(/\b(?:nutrition|ingredients?|net|mfd|mfg|best|use|store|batch|mrp)\b/)[0].match(/[a-z0-9]{3,}/g) ?? [])
}
/** Words in a warning that stop short: "Contains Wheat & Nu". The rest is in a fold, or off the photo. */
const SMALL = new Set('a an as al be by co do eg en et id in is it me no of on or pro so to us we'.split(' '))
const cutWords = (t: string) => [...t.matchAll(/(?:\bcontains?|traces? of)\b:?([^.;:\n]{2,90})/g)].flatMap((m) => whole(m[1]).match(/(?<=(?:^|,|&|\band|\bor)\s*)[a-z]{2,}/g) ?? []).filter((x) => !SMALL.has(x) && !COMMON.has(x))
const warnSet = remember((t) => new Set(warningWords(t))), tokens = remember((t) => [...new Set(t.match(/[a-z0-9|!]+/g) ?? [])]), shapeOf = remember(shape)
/** A word that is probably a misread name of this food, or null. */
function misread(t: string, words: string[]): string | null {
  const latin = words.filter((w) => !HINDI.test(w) && !w.includes(' ')), warn = warnSet(t), toks = tokens(t)
  const cut = cutWords(t).find((x) => !IS_KNOWN.has(x) && latin.some((w) => w.length > x.length && w.startsWith(x))); if (cut) return cut
  for (const tok of toks) {
    if (tok.length < 3 || IS_KNOWN.has(tok) || REAL.has(tok) || !/[a-z]/.test(tok)) continue
    // three letters are too few to trust outside a warning sentence: shine reads as "lil" all the time
    if (latin.some((w) => w.length > (warn.has(tok) || /\d/.test(tok) ? 2 : 3) && shapeOf(w) === shapeOf(tok))) return tok
    // inside a warning sentence every word should be a food, so one wrong letter is enough to ask
    if (latin.some((w) => w.length >= (warn.has(tok) ? 4 : 6) && oneAway(tok, w)) && !COMMON.has(tok)) return tok
  }
  // "pean ut", "mil k": the gap is only in the reading
  for (const m of t.matchAll(/(?<![a-z])(?=([a-z]+) ([a-z]+)(?![a-z]))/g)) { const w = m[1] + m[2]; if (w.length >= 4 && !REAL.has(`${m[1]} ${m[2]}`) && !IS_KNOWN.has(m[1]) && !IS_KNOWN.has(m[2]) && latin.includes(w)) return `${m[1]} ${m[2]}` }
  return null
}
/** Words that belong in a warning sentence without naming an allergen. */
const COMMON = new Set('guideline guidelines amount amounts average adult adults kcal cholesterol unsaturated monounsaturated polyunsaturated saturated trans carbohydrate carbohydrates dietary fibre fiber information and the with from for serve serves serving servings approx approximate approximately value values nutrition nutritional information typical daily rda allowance energy per pack amount recommended may contain contains containing traces trace products product derivatives solids solid added permitted natural nature identical artificial synthetic food colour colours color colors flavour flavours flavor flavoring flavouring substances substance class preservative preservatives antioxidant antioxidants emulsifier emulsifiers acidity regulator stabiliser stabilisers thickener raising agent agents caffeine sulphite sulphites sulfite sulfites celery lupin sweetener sweeteners caloric sugar salt vitamin vitamins mineral minerals iron cereal cereals barley oats oat rye fruit fruits juice other others also buffalo cow sheep goat flour powder protein lecithin ins source high low fat oil edible vegetable masala spices condiments cocoa coconut rice corn maize total per cent only not less than more this pack package allergen allergens information equivalent addition substitute advice bran fibre starch malt extract lactose free egg'.split(' '))
/** An allergen stands in the list, and no allergy line was read. On our test photos that line was mostly on another side, and once too faint to read. */
export const noWarning = (text: string): boolean => flatLabel(text).items.length > 1 && !/allerg|may (?:also )?contain|traces? of/i.test(text)
  && ![...text.matchAll(/\bcontains?\b:?([^.\n]{0,60})/gi)].some((m) => ALLERGENS.some((a) => check(m[1], a))) && checkAll(text, ALLERGENS).some((f) => f.kind === 'contains')
/** Words in the warning sentences that we could not make sense of. They may be a food, so the app says so. */
export const unclear: (text: string) => string[] = remember((text) => {
  const t = clean(text), known = new Set(KNOWN().flatMap((w) => w.split(' ')))
  const w = [...new Set(warningWords(t))].filter((x) => /^[a-z0-9]+$/.test(x) && /[a-z]/.test(x) && !/^\d+(g|mg|ml|kcal)?$/.test(x) && !known.has(x) && !COMMON.has(x) && ![...COMMON].some((c) => c.length > 8 && oneAway(x, c)) && ![...known].some((k) => k.length > 2 && wordRe(k).test(x))
    // probably a food we know: check() already asks the people who avoid it
    && !Object.values(AVOID).some((l) => misread(`contains ${x}.`, l)))
  return w.slice(0, 6)
})

/** Groups that hold several foods, and the words that could mean any of them. Someone who types "cashew" does not avoid almonds. */
const ANY: Record<string, string[]> = { 'Tree nuts': ['nut', 'nuts', 'tree nut', 'tree nuts', 'treenut', 'treenuts', 'नट्स'], Fish: ['fish', 'मछली', 'मासे'], Shellfish: ['shellfish', 'crustacean', 'crustaceans', 'mollusc', 'molluscs'], Meat: ['meat', 'मांस'], 'Onion and garlic': [] }
const SAME = [['almond', 'badam', 'बादाम', 'बदाम'], ['cashew', 'kaju', 'काजू'], ['walnut', 'akhrot', 'अखरोट', 'अक्रोड'], ['pistachio', 'pista', 'पिस्ता'], ['prawn', 'shrimp', 'झींगा', 'कोळंबी'], ['anchovy', 'anchovies'], ['chicken', 'चिकन'], ['mutton', 'lamb', 'मटन'], ['gelatin', 'gelatine'], ['onion', 'प्याज', 'कांदा'], ['garlic', 'लहसुन', 'लसूण']]
const MEAN: Record<string, string[]> = { nut: ['Tree nuts', 'Peanuts'], nuts: ['Tree nuts', 'Peanuts'], seafood: ['Fish', 'Shellfish'], 'dry fruits': ['Tree nuts'], 'dry fruit': ['Tree nuts'] }
const GRAIN = ['barley', 'rye', 'malt', 'oats']
/** One and many: "egg" and "eggs", "berry" and "berries". */
const forms = (w: string) => { const o = w.replace(/ies$/, 'y').replace(/(?<=[^s])s$/, ''); return [...new Set([w, o, o + 's', ...(o.endsWith('y') ? [o.slice(0, -1) + 'ies'] : [])])] }
/** What a pack prints about one thing to avoid: one of our groups, or anything a person typed. */
export const check: (text: string, avoid: string) => Find | null = remember((text, avoid) => {
  const all = anywhere(text, avoid); if (!all || all.kind === 'unsure') return all
  // the list and the warnings decide. A word from any other part of the label is never dropped, and never stated: the app asks
  const own = listed(text); if (own === undefined) return all
  const f = anywhere(own, avoid); return f && f.kind !== 'unsure' ? f : { ...all, kind: 'unsure', away: true }
})
const listed = remember(trusted)
const anywhere: (text: string, avoid: string) => Find | null = remember((text, avoid) => {
  if (avoid === 'Gluten') return look(text, avoid, avoid, [...AVOID.Gluten, ...AVOID.Wheat])
  if (AVOID[avoid]) return look(text, avoid, avoid, AVOID[avoid])
  const q = avoid.toLowerCase().trim(); if (!q) return null
  const own = forms(q), alike = [...own, ...SAME.filter((l) => l.some((w) => own.includes(w))).flat().flatMap(forms)]
  const groups = MEAN[q] ?? Object.keys(AVOID).filter((k) => own.includes(k.toLowerCase()) || AVOID[k].some((w) => own.includes(w)))
  const words = (g: string) => !ANY[g] || MEAN[q] || own.some((w) => w === g.toLowerCase() || ANY[g].includes(w)) ? AVOID[g] : [...alike, ...ANY[g]]
  const all = [look(text, avoid, '', q === 'gluten' ? [...alike, ...GRAIN] : alike), ...groups.map((g) => look(text, avoid, g, words(g)))]
  return all.filter((f) => !!f).sort((a, b) => RANK[b.kind] - RANK[a.kind])[0] ?? null
})
/** "No egg", "free from milk, egg and nuts". A list only goes on as long as every word in it is a food we know: after "free from preservatives," the next word may be an ingredient. */
function absent(t: string, i: number): boolean {
  const m = t.slice(Math.max(0, i - 120), i).match(/(?:free from|free of|does not contain|contains no|\bno|without)(?: added)? ((?:[a-z ]+(?:,|&|\band|\bor) ?)*)$/); if (!m) return false
  return m[1].split(/,|&|\band\b|\bor\b/).map((x) => x.trim()).filter(Boolean).every((x) => IS_KNOWN.has(x))
}
/** The most serious kind wins. */
function look(text: string, avoid: string, group: string, words: string[]): Find | null {
  let t = clean(text)
  const not = NOT[group]
  if (not) t = t.replace(not, (m) => '~'.repeat(m.length))
  const ranges = mayRanges(t), torn = cutRanges(t)
  let may: Find | null = null, cut: Find | null = null
  for (const w of [...words].sort((a, b) => b.length - a.length)) {
    // looking for the letters first is far quicker than the full pattern
    if (!t.includes(w)) continue
    for (const m of t.matchAll(wordRe(w))) {
      const i = m.index!
      // "egg free", "free from egg", "no egg": the pack says it is not there
      if (/^[ -]free\b/.test(t.slice(i + m[0].length)) || absent(t, i)) continue
      if (/^\s*(रहित|मुक्त|नहीं)/.test(t.slice(i + m[0].length))) continue
      if (advice(t, i)) continue
      const line = HINDI.test(w) ? t.slice(t.lastIndexOf('।', i) + 1).split(/[।.]/)[0] : ''
      if (/सकत[ािीे]|शकत[ोाीे]/.test(line) || ranges.some(([a, b]) => i >= a && i < b)) may ??= { avoid, kind: 'may', word: w }
      else if (torn.some(([a, b]) => i >= a && i < b)) cut ??= { avoid, kind: 'unsure', word: w, cut: true }
      else return { avoid, kind: 'contains', word: w }
    }
  }
  // a pack may print only the number: "Preservative (223)"
  const so2 = group === 'Sulphites' && readAdditives(text).find((a) => /^22[0-8]$/.test(a.code)); if (so2) return { avoid, kind: 'contains', word: `ins ${so2.code}` }
  if (may) return may
  if (cut) return cut
  // "nuts" alone can include peanuts
  if (group === 'Peanuts' && [...t.replace(NAMED_NUT, (m) => '~'.repeat(m.length)).matchAll(/(?<![a-z])nuts?(?![a-z])/g)].some((m) => !absent(t, m.index!) && !/^[ -]free\b/.test(t.slice(m.index! + m[0].length)) && !advice(t, m.index!))) return { avoid, kind: 'may', word: 'nuts' }
  // a photo can misread a letter or split a word: never stay silent about it
  const odd = misread(t, group === 'Peanuts' ? [...words, 'nuts'] : words)
  if (odd) return { avoid, kind: 'unsure', word: odd }
  return null
}

/** Looks for whatever someone types: a food group, any name we know for it, or part of a word. */
export function search(text: string, query: string): Find | null {
  const q = query.toLowerCase().trim()
  if (!q) return null
  const groups = Object.keys(AVOID).filter((k) => k.toLowerCase().includes(q) || AVOID[k].some((w) => w === q || (q.length > 2 && w.startsWith(q))))
  const hit = checkAll(text, groups)[0]
  if (hit) return hit
  const t = clean(text), i = t.search(new RegExp(`(?<![a-z])${esc(q)}`))
  if (i < 0) return null
  const word = t.slice(i).match(/^[a-z0-9-]+(?: [a-z]+)?/)?.[0] ?? q
  return { avoid: query, kind: mayRanges(t).some(([a, b]) => i >= a && i < b) ? 'may' : 'contains', word: q.includes(' ') ? q : word.split(' ')[0] }
}

const RANK: Record<FindKind, number> = { contains: 3, may: 2, unsure: 1 }
/** Wheat is also a gluten cereal. One grain is named once: by its own name, or as gluten when the pack prints only that. */
const once = (text: string, l: Find[]) => {
  const w = l.find((f) => f.avoid === 'Wheat'), g = l.find((f) => f.avoid === 'Gluten'); if (!w || !g) return l
  const own = w.word === 'gluten' ? look(text, 'Wheat', 'Wheat', AVOID.Wheat.filter((x) => x !== 'gluten')) : w
  if (!own || RANK[own.kind] < RANK[w.kind]) return RANK[g.kind] > RANK[w.kind] ? l : l.filter((f) => f !== w)
  return l.filter((f) => f !== g || RANK[g.kind] > RANK[own.kind]).map((f) => (f === w ? own : f))
}
export const checkAll = (text: string, avoids: string[]) =>
  once(text, avoids.map((a) => check(text, a)).filter((f): f is Find => !!f)).sort((a, b) => RANK[b.kind] - RANK[a.kind])

// ---------- numbers ----------
const num = (t: string, label: string, unit: string): number | undefined => {
  // "3,4" is a misread point, but "285,57" is two numbers in a list
  const n = '(\\d+(?:\\.\\d+|,\\d(?!\\d))?)', named = t.match(new RegExp(`(?:${label}) ?[([] ?(${unit}) ?[)\\]][ :|-]{0,8}<?\\s*${n}(?=[*,;:]*(?: |$)|,\\d)`))
  // "Protein (g) 6.5" is as common as "Protein 6.5 g"
  const m = named ? [named[0], named[2], named[1]] : t.match(new RegExp(`(?:${label})(?:(?!energy|protein|carbo|sugar|\\bfat|sodium|chol|fib|satur|trans)[^0-9<]){0,24}<?\\s*${n}\\s*(${unit})\\b`))
  if (!m) return
  if (/^0\d/.test(m[1])) return // "08 g" is a lost decimal point, not 8
  const v = parseFloat(m[1].replace(',', '.'))
  return m[2] === 'mg' && unit !== 'mg' ? v / 1000 : v
}
const NAMED = /energy|calorie|protein|carbohyd|sugar|\bfat|total ?fa|satur|sodium|fib(?:re|er)|cholest/i
/** What an average adult may have in a day, as Indian packs print it under the table. */
const DAY: [RegExp, number][] = [[/energy|calor/i, 2000], [/satur/i, 22], [/added/i, 50], [/total ?fat/i, 67], [/sodium/i, 2000]]
/** The rows as they were printed: a unit that was read as another sign, and sentences about "2000 kcal, 67 g total fat" taken out. */
function rowsOf(text: string): string {
  const lines = text.split('\n'), behind = lines.filter((l) => NAMED.test(l) && /\d ?g\b/i.test(l)).length > 2
  return lines.map((l) => {
    l = l.replace(/\b[1il][o0]{2} ?(g|ml)\b/gi, '100$1').replace(/\bprotien\b/gi, 'protein')
    if (/\bbas(?:ed|is)\b|\badult|\brequire/i.test(l)) l = l.replace(/\b\d+(?:\.\d+)? ?m?g (?:of )?(?:total|saturated|trans|added|sodium|salt)[a-z ]*/gi, ' ')
    if (!NAMED.test(l)) return l
    l = l.replace(/\bsatu?r?a?[a-z]{1,4}ed (?=fat)/gi, 'saturated ').replace(/\(?#? ?\bnmt\b ?\)?|\((?:sfa|mufa|pufa)\)/gi, ' ').replace(/[([{] ?([90sq]|m?g|k?cal|kcall) ?[)\]}]\.?/gi, (_, u: string) => (/^[90sq]$/i.test(u) ? '(g)' : `(${u.toLowerCase().replace('ll', 'l')})`)).replace(/\((k?cal)l?(?= ?\d)/gi, '($1) ')
    // "Total Fat g 28.0"
    l = l.replace(/(?<=[a-z])[.,]? (m?g|kcal)\.? (?=\d)/gi, ' ($1) ')
    return behind ? l.replace(/^(\W*(?!energy|sodium)[a-z][a-z ]*?[:-]? ?\d+\.\d)(?:9| 9)(?= |$)(?! ?m?g\b)/i, '$1g') : l
  }).join('\n')
}
/** The numbers of a table for 100 g or 100 ml. Packs print them in different ways, and each way is only used with a proof of its own. */
export function readNutrition(text: string): Nutrition {
  text = rowsOf(text)
  let t = clean(text), lines = text.split('\n'); const size = t.match(/\b(?:per serv(?:e|ing)|serv(?:e|ing) size|1 serv(?:e|ing))[^0-9%]{0,12}(\d{1,3}(?:\.\d)?) ?(?:g|gm|ml)\b/) ?? t.match(/\bper (\d{1,3}(?:\.\d)?) ?(?:g|gm|ml) serv(?:e|ing)\b/), S = size && +size[1] !== 100 ? +size[1] : 0
  // two columns: the same step from the first number to the second in every row
  const two = lines.filter((l) => { const i = l.search(NAMED); return i >= 0 && i < 14 && i < l.search(/\d/) }).map((l) => [...l.replace(/\([^)]*\)/g, ' ').replace(/\d[\d.,]* ?%/g, ' ').matchAll(/\d+(?:\.\d+)?/g)].map((m) => +m[0])).filter((x) => x.length > 1 && x[0] >= 1 && x[1] >= 1).map((x) => x[1] / x[0])
  const step = [...two].sort((a, b) => a - b)[two.length >> 1], steady = two.length > 2 && Math.abs(step - 1) > 0.08 && two.filter((x) => Math.abs(x / step - 1) < 0.06).length >= two.length * 0.7
    // two rows are enough when the printed size of a serving says the same
    || two.length === 2 && S > 0 && two.every((x) => Math.abs((x * 100) / S - 1) < 0.08)
  // the serving comes first, proven by its printed size, or by the words above the table when no size is printed
  const first = !(step < 0.33) && /(?:per serv(?:e|ing)|per \d{1,3}(?:\.\d)? ?(?:g|gm|ml) serv(?:e|ing))\b.{0,60}\bper 100/.test(t) && !/per 100.{0,60}\bper (?:serv|\d{1,3}(?:\.\d)? ?(?:g|gm|ml) serv)/.test(t)
  // "1000.0700.0" is two numbers, when the second is the serving of the first
  const part = S ? S / 100 : steady ? step : 0
  lines = lines.map((l) => l.replace(/(\d+\.\d)(\d+\.\d)(?!\d)/, (_, a, b) => (part && Math.abs(+b / +a / part - 1) < 0.08 ? `${a} ${b}` : ' ')))
  const fits = S > 0 && Math.abs((step * S) / 100 - 1) < 0.08, later = (steady && (S ? fits : first)) || (two.length > 1 && first && fits)
  if (later) return plain(lines.map((l) => (NAMED.test(l) ? l.replace(/\d[\d.,]* ?%/g, ' ').replace(/(^[^\d(]*(?:\([^)]*\))?[^\d]*)\d+(?:\.\d+)?/, '$1') : l)).join('\n'))
  // in a table of two columns a row with one number may have lost the first. It stays only when its share of a day proves it
  if (steady && step < 1) lines = lines.map((l) => {
    if (!NAMED.test(l) || !/^\W*[a-z]/i.test(l)) return l
    const bare = l.replace(/\([^)]*\)/g, ' '), pct = bare.match(/(\d[\d.]*) ?%/), all = [...bare.replace(/\d[\d.,]* ?%/g, ' ').matchAll(/\d+(?:\.\d+)?/g)].map((m) => +m[0]); if (all.length !== 1 || !all[0]) return l
    const day = DAY.find(([re]) => re.test(l))?.[1]; if (pct && day && Math.abs((all[0] * step * 100) / day - +pct[1]) <= Math.max(pct[1].includes('.') ? 0.12 : 0.6, +pct[1] * 0.08)) return l
    return l.replace(/\d[\d.]*(?! ?%)/, ' ')
  })
  // a share of a day is never an amount
  text = lines.map((l) => (NAMED.test(l) ? l.replace(/\d[\d.]* ?%/g, ' ') : l)).join('\n'); t = clean(text)
  const n = plain(text)
  // only the serving is printed: worked out for 100
  if (S && !steady && /per serv(?:e|ing) ?[(:]? ?\d/.test(t) && !/100 ?(?:g|gm|ml)\b/.test(t)) { for (const k in n) { const q = k as keyof Nutrition; n[q] = Math.round((n[q]! * 10000) / S) / 100 } return n }
  if (addsUp(n)) return n
  // on a tilted photo the numbers can slip to the next row. Moved back, they must make the printed calories
  for (const by of [1, -1]) {
    const cut = lines.map((l) => { const i = l.replace(/\([^)]*\)/g, (m) => '~'.repeat(m.length)).search(/\d/), name = NAMED.test(l); return name ? (i < 0 ? [l, ''] : [l.slice(0, i), l.slice(i)]) : /^\W*\d/.test(l) ? ['', l] : [l, ''] })
    const m = plain(cut.map(([a], i) => (NAMED.test(a) ? `${a} ${cut[i - by]?.[1] ?? ''}` : '')).join('\n')); if (m.kcal! > 50 && addsUp(m)) { if (m.sodium === undefined && n.sodium !== undefined) m.sodium = n.sodium; return m }
  }
  return n
}
function plain(text: string): Nutrition {
  const t = clean(text).replace(/\bkca[il1|]{1,2}(?![a-z])/g, 'kcal').replace(/\(? ?\bnot? more than ?\)?/g, '')
  const n: Nutrition = {
    // "Total calories 383": the name is the unit
    kcal: num(t, 'energy(?: value)?|calories', 'kcal') ?? (/per 100/.test(t) ? num(t.replace(/(total calories|calories) ?:? ?(\d{1,3}(?:\.\d+)?)(?= |$)(?! ?(?:kcal|%|diet))/, '$1 $2 kcal'), 'calories', 'kcal') : undefined),
    sugar: num(t, 'total sugars?|of which sugars?|(?<!\\bad[a-z ]{1,6} )sugars?', 'g'),
    added: num(t, 'added sugars?', 'g'),
    fat: num(t, 'total ?fat?(?![a-z])|(?<![a-z],? )\\bfat', 'g'),
    satfat: num(t, 'saturated(?: fa[tl]?(?:ty acids)?)?|saturates', 'g'),
    carbs: num(t, 'carbohydrates?', 'g'),
    protein: num(t, 'protein', 'g'),
    fibre: num(t, 'fib(?:re|er)', 'g'),
  }
  // some tables print no unit at all: "Protein 2.1". Then the numbers only count when together they make the printed calories
  if (n.kcal !== undefined && n.fat === undefined && n.carbs === undefined && /nutrition/.test(t)) {
    const bare = (label: string) => { const m = t.match(new RegExp(`(?:${label}) ?[:|-]? ?(\\d{1,2}(?:\\.\\d{1,2})?)(?= |$)(?! ?%)`)); return m ? parseFloat(m[1]) : undefined }
    const b: Nutrition = { kcal: n.kcal, protein: bare('protein'), carbs: bare('carbohydrates?'), fat: bare('total ?fat'), sugar: bare('total sugars?'), added: bare('added sugars?'), satfat: bare('saturated fat'), fibre: bare('fib(?:re|er)') }
    if (addsUp(b)) Object.assign(n, b)
  }
  const mg = num(t, 'sodium', 'mg')
  const g = mg === undefined ? num(t, 'sodium', 'g') : undefined
  n.sodium = mg ?? (g === undefined ? undefined : g * 1000)
  // a part cannot be larger than its whole, and 100 g cannot hold more than 100 g: then we misread, so leave it blank
  // a lost point: 245 g of fat. It is put back only when the sum with it makes the printed calories, and without it does not
  if (!addsUp(n)) { const k = (['fat', 'carbs', 'protein'] as const).filter((q) => n[q]! >= 10 && addsUp({ ...n, [q]: n[q]! / 10 })); if (k.length === 1) n[k[0]] = Math.round(n[k[0]]! * 10) / 100 }
  // which of the two was misread is not known, so neither is shown, unless the sum proves the whole
  const proof = addsUp(n)
  if (n.sugar !== undefined && n.added! > n.sugar) { delete n.added; delete n.sugar }
  if (n.fat !== undefined && n.satfat! > n.fat) { delete n.satfat; if (!proof) delete n.fat }
  if (n.carbs !== undefined && n.sugar! > n.carbs + 0.5) { delete n.sugar; if (!proof) delete n.carbs }
  for (const k in n) { const v = n[k as keyof Nutrition]; if (v === undefined || (k === 'kcal' ? v > 950 : k === 'sodium' ? v > 40000 : v > 100)) delete n[k as keyof Nutrition] }
  return n
}
/** Do fat, carbohydrate and protein make the printed calories? undefined when one of them was not read.
 *  On our real packs the sum is within 2%. The room is for fibre, sweeteners and rounding. */
export function addsUp(n: Nutrition): boolean | undefined {
  if (n.kcal === undefined || n.fat === undefined || n.carbs === undefined || n.protein === undefined) return
  return Math.abs(9 * n.fat + 4 * n.carbs + 4 * n.protein + 2 * (n.fibre ?? 0) - n.kcal) <= Math.max(25, n.kcal * 0.12) || Math.abs(9 * n.fat + 4 * n.carbs + 4 * n.protein - n.kcal) <= Math.max(25, n.kcal * 0.12)
}
const TABLE = /energy|protein|carbo|sugar|\bfat|total ?fa|satur|sodium|fib(?:re|er)/i
/** Two readings of the same table, in the order that gives numbers that add up. The first number found for each name is the one used. */
export function withTable(text: string, again: string): string {
  const rows = again.split('\n').filter((l) => TABLE.test(l) && /\d/.test(l)).join('\n'); if (!rows) return text
  const after = `${text}\n${rows}`, before = `${rows}\n${text}`, size = (t: string) => Object.keys(readNutrition(t)).length
  if (addsUp(readNutrition(after))) return after
  if (addsUp(readNutrition(before))) return before
  return size(after) > size(text) ? after : text
}
const letters = (s: string) => clean(s).replace(/[^a-z0-9]/g, '')
/** Is this a piece of what we have, give or take some misread letters? Its small parts must stand there in the same order, close together. */
function piece(x: string, have: string): boolean {
  if (x.length < 5) return false
  if (have.includes(x)) return true
  if (x.length < 14) return false
  const parts = x.match(/.{4}/g)!
  for (let from = have.indexOf(parts[0]), k = 0; k < 3; k++, from = have.indexOf(parts[k])) {
    // the first part may be the misread one, so the search also starts from the second and the third
    if (from < 0) continue
    let at = from, hit = 0; for (const p of parts.slice(k)) { const q = have.indexOf(p, at); if (q >= 0 && q - at < 14) { hit++; at = q + 4 } }
    if (hit >= Math.max(3, parts.length * 0.6)) return true
  }
  return false
}
/** Several photos around one label, as one text. The photo with the fullest list leads. At the edge of a round pack a line is
 *  cut off, and "...sesame and milk" without its "may contain" says something else, so a piece of a line we already have is left out.
 *  A piece that names a food we do not have yet always stays. */
export function around(sides: string[]): string {
  const full = sides.map((t) => [t, flatLabel(t).items.length] as const).sort((a, b) => b[1] - a[1]).map(([t]) => t); let all = full[0] ?? ''
  for (const t of full.slice(1)) {
    const have = letters(all), known = new Set(checkAll(all, ALLERGENS).map((f) => f.avoid))
    // the letters at both ends of a cut line are often misread
    all += '\n' + t.split('\n').filter((l, i, rows) => {
      const x = letters(l), again = piece(x.slice(3, -3), have) || (x.length > 5 && have.includes(x))
      // under a heading of its own, "Contains", the same words say more than they did before
      return !again || /(?:contains?|allerg\w*|advice|information)\W*$/i.test(rows[i - 1] ?? '') || checkAll(l, ALLERGENS).some((f) => !known.has(f.avoid))
    }).join('\n')
  }
  return all
}
/** Drops lines that are only shine and creases. A line with a warning or a known food word always stays. */
export function tidy(text: string): string {
  const known = new RegExp(`(?<![a-z])(${[...new Set(Object.values(AVOID).flat())].map(esc).join('|')})(?![a-z])`)
  return priceRow(text).split('\n').map((l) => l.replace(/[|_~»«•“”<>\\]+/g, ' ').replace(/\s+/g, ' ').trim()).filter((l, i, all) => {
    const t = clean(l)
    // "Colour (INS" / "160a).": the end of a bracket the line above left open
    if (i && /\([^)]*$/.test(all[i - 1]) && /^[\w ,.-]{1,12}\)/.test(l)) return true
    if (isDetail(l)) return true
    // the size, and whatever comes right after a warning: it may be its last word
    if (/\bnet\b.{0,12}\d/.test(t) || (i && /contain|traces/i.test(all[i - 1]) && /[a-z]{2}/.test(t))) return true
    if (known.test(t) || new RegExp(MAY.source).test(t) || /\d{1,2}[./-]\d{1,2}[./-]\d{2}/.test(t)) return true
    const words = t.match(/[a-z]{3,}/g) ?? [], solid = (t.match(/[a-z0-9]/g) ?? []).length / Math.max(1, t.replace(/ /g, '').length)
    return solid > 0.7 && words.some((w) => w.length > 3 && /[aeiouy]/.test(w))
  }).map((l, i, all) => (i && /contain/i.test(all[i - 1]) && /^(?:in|ain) /.test(l) ? l : l.replace(/^([a-z]{1,2}|[^\w(*^†‡#]+) (?=[A-Z])/, '')).replace(/[\s/—–-]+$/, '')).join('\n')
}
/** Salt is sodium x 2.5. WHO suggests under 5 g of salt a day. */
export const salt = (sodiumMg: number) => (sodiumMg * 2.5) / 1000
export const saltShare = (sodiumMg: number) => Math.round((salt(sodiumMg) / 5) * 100)

// ---------- dates ----------
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const iso = (y: number, m: number, d: number): string | null => {
  const yy = y < 100 ? 2000 + y : y
  const last = new Date(Date.UTC(yy, m, 0)).getUTCDate()
  if (m < 1 || m > 12 || d < 1 || d > last || yy < 2015 || yy > 2060) return null
  return `${yy}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}
/** Indian packs print day first. A month and year alone means the last day of that month. */
export function readDate(text: string): { iso: string } | null { const d = details(text); return d.useBy && d.how !== 'order' ? { iso: d.useBy.iso } : null }
export const todayIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
export const daysLeft = (day: string, today = todayIso()) => Math.round((Date.parse(day + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5)

// ---------- history ----------
export type Did = 'scanned' | 'web' | 'typed' | 'sample' | 'ate' | 'finished' | 'threw' | 'deleted' | 'gone' | 'back'
/** `at` is local time, "2026-12-24T19:40". Rows made from older data know only the day. */
export type Event = { id: string; did: Did; at: string; name: string; img?: string; pack?: string; eat?: string; who?: string; amount?: string }
export const stamp = (d = new Date()) => `${todayIso(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
export const GROUPS = { all: null, scanned: ['scanned', 'web', 'typed', 'sample'], eaten: ['ate', 'finished'], removed: ['finished', 'threw', 'deleted', 'gone'] } satisfies Record<string, Did[] | null>
const own = (img?: string) => img?.startsWith('data:')
/** Photos are big, so a row never keeps a copy of one. The screen finds it on the pack. */
const link = (img?: string) => (own(img) ? undefined : img)
type P = { id: string; name: string; img?: string; source: string; added: string }
type E = { id: string; name: string; img?: string; day: string; amount: string; who?: string; pack?: string }
export const newRow = (p: P, at: string): Event => ({ id: `n-${p.id}`, did: p.source === 'photo' ? 'scanned' : (p.source as Did), at, name: p.name, img: link(p.img), pack: p.id })
export const eatRow = (e: E, at: string): Event => ({ id: `e-${e.id}`, did: 'ate', at, name: e.name, img: link(e.img), pack: e.pack, eat: e.id, who: e.who, amount: e.amount })
/** Newest first, the last 200 rows. Only the 20 newest removed packs keep their own photo, so storage does not fill up. */
export function trim<T extends Event & { was?: { img?: string } }>(log: T[], max = 200, photos = 20): T[] {
  let n = 0
  return [...log].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, max).map((l) => (own(l.was?.img) && ++n > photos ? { ...l, was: { ...l.was, img: undefined } } : l))
}
/** History for data saved before there was a history: only what those packs and notes already say. */
export const logFrom = (packs: P[], eaten: E[]): Event[] => trim([...eaten.map((e) => eatRow({ ...e, pack: e.pack ?? packs.find((p) => p.name === e.name && p.img === e.img)?.id }, e.day)), ...packs.map((p) => newRow(p, p.added))])
export const dayName = (day: string, today = todayIso()) => day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : new Date(day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', ...(day.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}) })
export function byDay<T extends Event>(log: T[], show: keyof typeof GROUPS = 'all', today = todayIso()): [string, T[]][] {
  const of: Did[] | null = GROUPS[show], out = new Map<string, T[]>()
  for (const l of trim(log, Infinity)) if (!of || of.includes(l.did)) { const k = l.at.slice(0, 10); out.set(k, [...(out.get(k) ?? []), l]) }
  return [...out].map(([d, l]) => [dayName(d, today), l])
}

// ---------- additives ----------
export const INS: Record<string, [name: string, job: string]> = {
  '100': ['Turmeric colour', 'Gives a yellow colour'], '102': ['Tartrazine', 'Gives a yellow colour'], '110': ['Sunset yellow', 'Gives an orange colour'],
  '150': ['Caramel colour', 'Gives a brown colour'], '160': ['Carotene or paprika colour', 'Gives an orange colour'], '202': ['Potassium sorbate', 'Slows mould'],
  '211': ['Sodium benzoate', 'Slows mould and yeast'], '223': ['Sodium metabisulphite', 'Keeps colour and slows spoiling. A sulphite'], '260': ['Acetic acid', 'Adds sourness, like vinegar'],
  '282': ['Calcium propionate', 'Slows mould in bread'], '296': ['Malic acid', 'Adds sourness'], '300': ['Vitamin C', 'Slows browning'], '319': ['TBHQ', 'Slows oil from going stale'],
  '320': ['BHA', 'Slows oil from going stale'], '321': ['BHT', 'Slows oil from going stale'], '322': ['Lecithin', 'Helps oil and water mix. Often from soy'], '330': ['Citric acid', 'Adds sourness'],
  '331': ['Sodium citrate', 'Controls sourness'], '412': ['Guar gum', 'Thickens'], '415': ['Xanthan gum', 'Thickens'], '440': ['Pectin', 'Sets jam'], '471': ['Mono and diglycerides', 'Helps oil and water mix'],
  '500': ['Baking soda', 'Makes dough rise'], '503': ['Ammonium carbonate', 'Makes biscuits rise'], '551': ['Silica', 'Stops powder from clumping'], '621': ['MSG', 'Makes savoury taste stronger'],
  '627': ['Disodium guanylate', 'Makes savoury taste stronger'], '631': ['Disodium inosinate', 'Makes savoury taste stronger'], '635': ['Disodium ribonucleotides', 'Makes savoury taste stronger'],
  // names from the international numbering system (Codex CXG 36)
  '120': ['Carmine', 'Gives a red colour. Made from insects'], '122': ['Carmoisine', 'Gives a red colour'], '124': ['Ponceau 4R', 'Gives a red colour'], '127': ['Erythrosine', 'Gives a pink colour'], '129': ['Allura red', 'Gives a red colour'], '132': ['Indigotine', 'Gives a blue colour'], '133': ['Brilliant blue', 'Gives a blue colour'], '141': ['Copper chlorophyll', 'Gives a green colour'], '162': ['Beet red', 'Gives a red colour'], '163': ['Anthocyanin', 'Gives a purple colour, from fruit'], '170': ['Calcium carbonate', 'Chalk. Stops powder from clumping'], '171': ['Titanium dioxide', 'Gives a white colour'],
  '200': ['Sorbic acid', 'Slows mould'], '220': ['Sulphur dioxide', 'Keeps colour and slows spoiling. A sulphite'], '234': ['Nisin', 'Slows bacteria'], '250': ['Sodium nitrite', 'Keeps meat pink and slows bacteria'], '262': ['Sodium acetate', 'Controls sourness and slows spoiling'], '270': ['Lactic acid', 'Adds sourness'], '281': ['Sodium propionate', 'Slows mould in bread'], '307': ['Vitamin E', 'Slows oil from going stale'],
  '332': ['Potassium citrate', 'Controls sourness'], '333': ['Calcium citrate', 'Controls sourness'], '334': ['Tartaric acid', 'Adds sourness'], '338': ['Phosphoric acid', 'Adds sourness'], '339': ['Sodium phosphate', 'Keeps milk powder smooth'], '340': ['Potassium phosphate', 'Controls sourness and texture'], '341': ['Calcium phosphate', 'Makes dough rise, stops clumping'],
  '401': ['Sodium alginate', 'Thickens. From seaweed'], '406': ['Agar', 'Sets jelly. From seaweed'], '407': ['Carrageenan', 'Thickens. From seaweed'], '410': ['Locust bean gum', 'Thickens'], '414': ['Gum arabic', 'Thickens'], '420': ['Sorbitol', 'Sweetens and keeps food moist'], '422': ['Glycerol', 'Keeps food moist'], '428': ['Gelatine', 'Sets jelly. Made from animals'],
  '450': ['Diphosphate', 'Makes dough rise, holds water'], '451': ['Triphosphate', 'Holds water, keeps texture'], '452': ['Polyphosphate', 'Holds water, keeps texture'], '460': ['Cellulose', 'Adds bulk, stops clumping'], '466': ['Cellulose gum', 'Thickens'], '476': ['PGPR', 'Makes melted chocolate flow'], '481': ['Sodium stearoyl lactylate', 'Keeps bread soft'], '491': ['Sorbitan monostearate', 'Helps oil and water mix'],
  '501': ['Potassium carbonate', 'Controls sourness, firms noodles'], '504': ['Magnesium carbonate', 'Stops powder from clumping'], '508': ['Potassium chloride', 'Salty taste, sets gels'], '509': ['Calcium chloride', 'Keeps food firm'], '516': ['Calcium sulphate', 'Sets tofu, helps flour'], '575': ['Glucono delta-lactone', 'Adds slow sourness'], '900': ['Dimethylpolysiloxane', 'Stops oil from foaming'], '901': ['Beeswax', 'Makes sweets shine'], '903': ['Carnauba wax', 'Makes sweets shine'], '920': ['L-cysteine', 'Softens dough'],
  '950': ['Acesulfame K', 'A sweetener without sugar'], '951': ['Aspartame', 'A sweetener without sugar'], '955': ['Sucralose', 'A sweetener without sugar'], '960': ['Steviol glycosides', 'A sweetener from stevia leaves'], '965': ['Maltitol', 'Sweetens, with fewer calories than sugar'], '967': ['Xylitol', 'Sweetens, with fewer calories than sugar'],
  '1100': ['Amylase', 'An enzyme that helps dough'], '1101': ['Protease', 'An enzyme that softens dough'], '1102': ['Glucose oxidase', 'An enzyme that helps dough'], '1104': ['Lipase', 'An enzyme that helps dough and taste'], '1422': ['Modified starch', 'Thickens'], '1442': ['Modified starch', 'Thickens'], '1520': ['Propylene glycol', 'Keeps food moist'],
}
/** One number, or a list of them: "INS 330", "INS 322(i), 471 & 476". A number with a unit behind it is an amount. */
const CODE = '\\d{3,4}[a-f]?(?: ?\\([ivx]+\\))?(?![\\d.%]| ?(?:g|mg|kg|ml|kcal)\\b)'
const CODES = new RegExp(`(?:\\b(?:ins|e)[ .-]{0,3}|\\b(?:emulsifi?ers?|stabili[sz]ers?|(?:acidity )?regulators?|raising agents?|leavening agents?|colou?rs?|preservatives?|antioxidants?|thickeners?|enhancers?|humectants?|anti ?-?caking agents?|sweeteners?|improvers?|flour treatment agents?|gelling agents?)[^a-z0-9]{1,3})((?:${CODE})(?:[ ,&/+)(\\]\\[-]{1,4}(?:and )?(?:ins |e ?)?(?:${CODE}))*)`, 'g')
export function readAdditives(text: string): { code: string; name?: string; job?: string }[] {
  const out = new Map<string, { code: string; name?: string; job?: string }>()
  for (const m of clean(text).matchAll(CODES)) for (const [, n, part] of m[1].matchAll(/(\d{3,4})([a-f]?)/g)) {
    // "150d" is a kind of 150. But 1101 has nothing to do with 110, so a number we do not know stays unknown
    const code = n + part, i = INS[code] ?? INS[n]
    out.set(code, { code, name: i?.[0], job: i?.[1] })
  }
  return [...out.values()]
}
/** The first printed ingredient: the largest by weight. */
export function firstIngredient(text: string): string | null {
  const m = text.replace(/\s+/g, ' ').match(/ingredients?\s*[:-]?\s*([^,.;[]{3,48})/i)
  return m ? m[1].trim() : null
}

// ---------- the printed list, made flat ----------
const MEANS: [RegExp, string][] = [
  [/palmolein/i, 'Palmolein is palm oil'], [/maida|refined wheat flour/i, 'Maida is white wheat flour, with the bran removed'], [/\batta\b|whole wheat flour/i, 'Atta is whole wheat flour'],
  [/iodi[sz]ed/i, 'Salt with iodine added'], [/rice bran/i, 'Oil from the outer layer of rice'], [/milk solids/i, 'Milk with the water taken out'], [/whey|casein/i, 'A part of milk'], [/ghee/i, 'Butter with the water taken out'],
  [/cocoa butter/i, 'The fat of the cocoa bean. Not dairy butter'], [/cocoa (?:solids|mass|powder)/i, 'Ground cocoa beans'], [/lecithin/i, 'Helps oil and water mix'], [/invert (?:sugar|syrup)/i, 'Sugar in liquid form'],
  [/maltodextrin/i, 'A powder made from starch'], [/ground ?nut/i, 'Groundnut is peanut'], [/tastemaker/i, 'The spice mix in the small sachet'], [/\byeast\b/i, 'Makes dough rise'], [/toned milk/i, 'Milk with some of the fat taken out'],
]
export type Item = { name: string; notes: string[] }
const levels = (s: string) => (s.match(/[([]/g) ?? []).length - (s.match(/[)\]]/g) ?? []).length
/** Cuts at commas that are not inside brackets. */
function cut(s: string): string[] {
  const out = ['']; let d = 0
  for (const c of s) { if ('(['.includes(c)) d++; else if (')]'.includes(c)) d--; if (!d && (c === ',' || c === ';')) out.push(''); else out[out.length - 1] += c }
  return out.map((x) => x.trim()).filter(Boolean)
}
function walk(s: string, within?: string): Item[] {
  return cut(s).flatMap((x) => {
    const groups: string[] = []; let base = '', d = 0
    for (const c of x) { if (')]'.includes(c) && !--d) continue; if (d) groups[groups.length - 1] += c; else if (!'(['.includes(c)) base += c; if ('(['.includes(c) && !d++) groups.push('') }
    const share = groups.filter((g) => /^[\d.]+ ?%$/.test(g.trim())), codes = groups.filter((g) => /^(?:(?:ins|e)?[ .-]{0,2}\d{3,4}[a-z]?(?: ?\([ivx]+\))?[\s,&]*(?:and )?)+$/i.test(g.trim())), subs = groups.filter((g) => !codes.includes(g) && cut(g).length > 1)
    const kept = groups.filter((g) => !share.includes(g) && !codes.includes(g) && !subs.includes(g)), name = [base.replace(/\s+/g, ' ').trim(), ...kept.map((g) => `(${g})`)].join(' ').trim()
    const adds = readAdditives(`${base} ${codes.join(' ')}`).map((a) => (a.name ? `INS ${a.code} is ${a.name}. ${a.job}` : `INS ${a.code}. We do not know this one yet`))
    return [{ name, notes: [...share, ...MEANS.filter(([re]) => re.test(name)).map((m) => m[1]), ...adds, ...(within ? [`Part of the ${within.toLowerCase()}`] : [])] }, ...subs.flatMap((g) => walk(g, base.trim()))]
  })
}
/** One line for each printed ingredient, and the printed warnings. Empty when the print cannot be split without guessing. */
/** "Ingredients", also when the edge of the photo cut its first letters off. */
export const HEAD = /(?:\bingredients?|\b[a-z]{0,6}d[il1]ents)\b\s*[:-]?\s*/i
/** A photo often misreads one bracket: "(500()" or "(Atta, Rice}". A bracket without its partner is taken out, so the rest can still be split.
 *  More than three of them, and the list is too broken to split without guessing. */
function mendBrackets(s: string): string {
  const t = [...s.replace(/\{/g, '(').replace(/\}/g, ')')], open: number[] = [], lone: number[] = []
  t.forEach((c, i) => { if ('(['.includes(c)) open.push(i); else if (')]'.includes(c) && open.pop() === undefined) lone.push(i) })
  const out = [...open, ...lone]; if (out.length > 3) return s
  for (const i of out) t[i] = ' '
  return t.join('')
}
export function flatLabel(text: string): { items: Item[]; warnings: string[] } {
  const t = text.replace(/\s+/g, ' ').trim(), low = clean(t), head = t.match(HEAD)
  let items: Item[] = []
  if (head) {
    const from = t.slice(head.index! + head[0].length)
    // where the list surely ends, whatever happened to its brackets
    const stop = from.search(/\b(?:allergen|may (?:also )?contain|contains (?:wheat|milk|soy|nut|gluten|added|permitted|onion|class)|nutrition(?:al)? info|numbers in brackets)/i), rest = mendBrackets(stop > 0 ? from.slice(0, stop) : from), end = [...rest.matchAll(/\.(?=\s|$)|\b(?:may (?:also )?contain|contains|allergen|nutrition|net (?:wt|weight|qty)|use by|best before|mfd)\b/gi)].find((m) => !levels(rest.slice(0, m.index!)))
    const list = noTable(rest.slice(0, end?.index ?? rest.length)).replace(/\s+/g, ' ')
    if (!levels(list)) items = walk(list)
  }
  const found: [number, number][] = [...mayRanges(low).map(([a, b]): [number, number] => [/^m(ay|ight)/.test(low.slice(a)) ? a : /^.*\. |/.exec(low.slice(0, a))![0].length, b])]
  for (const m of low.matchAll(/(?<!not )\bcontains(?! no\b)[^.]{2,90}/g)) if (!found.some(([a, b]) => m.index! >= a && m.index! < b)) found.push([m.index!, m.index! + m[0].split(/ (?:may|might) (?:also )?contain| ingredients?\b| nutrition/)[0].length])
  const warnings = found.filter(([a, b], i) => !found.some(([c, e], j) => i !== j && a >= c && b <= e && (b - a < e - c || j < i))).sort((a, b) => a[0] - b[0]).map(([a, b]) => t.slice(a, b).replace(/[\s,;)\]]+$/, ''))
  return { items, warnings }
}

// ---------- veg and non-veg ----------
export type Mark = 'veg' | 'nonveg'
export type Eats = 'all' | 'vegegg' | 'veg' | 'vegan'
export const EATS: [Eats, string][] = [['all', 'Everything'], ['vegegg', 'Veg and egg'], ['veg', 'Veg only'], ['vegan', 'Vegan']]
/** `mark` is only what someone saw on the front. It is never worked out from the ingredients. */
export type Marked = { text: string; mark?: Mark; noMark?: 'notfound' | 'notneeded' }
export type Diet = { kind: 'no' | 'again' | 'check' | 'unmarked' | 'ok'; tone: 'bad' | 'warn' | 'plain'; text: string; word?: string }
const FLESH = ['Meat', 'Fish', 'Shellfish']
const prints = (text: string, groups: string[]) => checkAll(text.replace(/\b(?:egg-?less|veg) mayonnaise\b/gi, ' '), groups)
const sure = (text: string, groups: string[]) => prints(text, groups).find((f) => f.kind === 'contains')
/** A green mark beside a printed egg, meat, fish or gelatin word: one of the two was misread. */
export const clash = (p: Marked) => (p.mark === 'veg' ? sure(p.text, [...FLESH, 'Egg']) : undefined)
export function dietCheck(p: Marked, eats?: Eats): Diet | null {
  if (eats !== 'vegegg' && eats !== 'veg' && eats !== 'vegan') return null
  const vegan = eats === 'vegan', egg = sure(p.text, ['Egg']), bad = sure(p.text, FLESH) ?? (eats === 'vegegg' ? undefined : egg) ?? (vegan ? sure(p.text, ['Milk', 'Honey']) : undefined), odd = clash(p)
  if (p.mark === 'nonveg') {
    if (eats === 'vegegg' && egg && !prints(p.text, FLESH).length) return { kind: 'check', tone: 'plain', text: 'The mark is non-veg. Egg is the only animal item we found printed, so please check' }
    return { kind: 'no', tone: 'bad', word: bad?.word, text: `The mark is non-veg${bad ? `, and “${bad.word}” is printed` : ''}` }
  }
  if (odd && !vegan) return { kind: 'again', tone: 'warn', word: odd.word, text: `Look again. The mark is veg, but “${odd.word}” is printed` }
  if (bad) return { kind: 'no', tone: 'bad', word: bad.word, text: `“${bad.word}” is printed` }
  const near = vegan ? prints(p.text, ['Milk', 'Honey', 'Egg', ...FLESH])[0] : undefined
  if (near) return { kind: 'check', tone: 'warn', word: near.kind === 'may' ? near.word : undefined, text: near.kind === 'may' ? `May contain “${near.word}”` : `Look again. “${near.word}” may mean ${near.avoid.toLowerCase()}` }
  if (p.mark !== 'veg' && p.noMark !== 'notneeded') return { kind: 'unmarked', tone: 'plain', text: p.noMark === 'notfound' ? 'No veg mark found' : 'Veg mark not checked' }
  if (vegan) return { kind: 'check', tone: 'plain', text: 'A veg mark alone is not enough for vegan, so read the ingredients too' }
  return { kind: 'ok', tone: 'plain', text: p.mark === 'veg' ? 'The mark is veg' : 'This food needs no mark' }
}

/** Strange words from small print, in plain words. Never a judgement. `is` lists what the word can mean for someone who avoids it: for them it is a warning, so it is never shown as a curious word. */
export type Word = { word: string; re: RegExp; says: string; more: string; is?: string[] }
const WORDS: Word[] = [
  { word: 'Palmolein', re: /palmolein/i, says: 'It is a palm oil.', more: 'The runny part of palm oil, often used for frying.', is: ['Palm oil'] },
  { word: 'Maida', re: /\bmaida\b/i, says: 'It is refined wheat flour.', more: 'Most of the bran and germ are taken out.', is: ['Maida', 'Wheat'] },
  { word: 'Atta', re: /\batta\b/i, says: 'It is whole wheat flour.', more: 'The bran stays in.', is: ['Wheat'] },
  { word: 'SNF', re: /\bSNF\b/, says: 'Solids that are not fat.', more: 'In milk, that is mostly milk sugar, protein and minerals.', is: ['Milk'] },
  { word: 'Invert syrup', re: /invert (?:sugar )?syrup/i, says: 'It is a sugar syrup.', more: 'Sugar, split into glucose and fructose.' },
  { word: 'Soy lecithin', re: /soya? lecithin/i, says: 'It helps fat and water mix.', more: 'It comes from soy.', is: ['Soy'] },
  { word: 'Rice bran', re: /rice bran/i, says: 'Here it is an oil.', more: 'It comes from the brown layer around a grain of rice.' },
  { word: 'Antioxidant', re: /antioxidant/i, says: 'It slows oil going stale.', more: 'The number beside it says which one was used.' },
  { word: 'Flavour enhancer', re: /flavou?r enhancers?/i, says: 'It makes a savoury taste stronger.', more: 'The number beside it says which one was used.' },
]
export type Found = Word & { on: { id: string; printed: string }[] }
/** Words that are printed on these packs, most common first. */
export const foundWords = (packs: { id: string; text: string; source?: string }[], avoids: string[]): Found[] =>
  WORDS.filter((w) => !w.is?.some((x) => avoids.includes(x))).map((w) => ({ ...w, on: packs.flatMap((p) => { const m = p.source === 'typed' || p.source === 'web' ? null : p.text.match(w.re); return m ? [{ id: p.id, printed: m[0] }] : [] }) })).filter((w) => w.on.length).sort((a, b) => b.on.length - a.on.length)
