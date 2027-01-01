// What the front claims, beside what the back prints. It quotes both sides and never says who is right.
// Every number is FSSAI's own. Sources, dates and what we left out: whats-inside-claim-rules.md
import { HEAD, check, checkAll, firstIngredient, flatLabel, readAdditives, readNutrition, type Nutrition } from './engine.ts'
import { listOf, pairs, serving, sugarNames } from './claims.ts'

export type Claim = {
  about: string                 // 'sugar', 'protein', 'ors', 'natural', 'picture' ...
  front: string                 // exactly what the front prints, or 'A picture of mango'
  back: string                  // exactly what the back prints: words or a printed number. '' when not found
  note: string                  // one short plain sentence, no judgement, no full stop at the end
  look: boolean                 // true: the two sides differ, worth a look. false: they fit
}
type Found = Omit<Claim, 'about' | 'front'>

export const NOT_FOUND = 'We did not find this in the part we read'
const UNKNOWN = 'We cannot check this from a pack. Look for a * or a note about proof'
const flat = (t: string) => t.replace(/\s+/g, ' ').trim()
const short = (t: string, n = 90) => (t.length > n ? t.slice(0, n - 2).replace(/\s\S*$/, '') + ' …' : t)
/** One piece of a printed list, with the bracket that belongs to it: "Preservative (INS 211)". */
function bit(text: string, what: string): string | null {
  const m = text.match(new RegExp(`(?:[^,;:()[\\].]|\\.(?=\\d))*(?:${what})(?:[^,;:()[\\].]|\\.(?=\\d))*(?:[([](?:[^()[\\]]|[([][^()[\\]]*[)\\]])*[)\\]])?`, 'i'))
  return m && short(m[0].replace(/^(?:\W|and\b)+/i, '').trim())
}

// ---------- 1. claims with a number ----------
/** Limits are [in 100 g, in 100 ml]. "source" and "high" may also be met in 100 kcal or in one serving: [100 g, 100 ml, 100 kcal, serving].
 *  Where FSSAI counts in % of the RDA, `rda` is [the lower, the higher] of women and men. The rules do not say whose to use, so between the two we stay silent. */
type Row = { about: string; re: string; prints: string; unit: 'g' | 'mg' | 'kcal'; free?: number[]; low?: number[]; source?: number[]; high?: number[]; rda?: [number, number] }
const MINERAL = { unit: 'mg' as const, source: [15, 7.5, 5, 15], high: [30, 15, 10, 30] }
const NUMBERS: Row[] = [
  { about: 'trans fat', re: 'trans[- ]?fat(?:ty acid)?s?', prints: 'Trans fat', unit: 'g', free: [0.2, 0.2] },
  { about: 'saturated fat', re: 'saturated fats?', prints: 'Saturated fat', unit: 'g', free: [0.1, 0.1], low: [1.5, 0.75] },
  { about: 'fat', re: 'fats?', prints: 'Fat', unit: 'g', free: [0.5, 0.5], low: [3, 1.5] },
  { about: 'sugar', re: 'sugars?', prints: 'Total sugars', unit: 'g', free: [0.5, 0.5], low: [5, 2.5] },
  { about: 'cholesterol', re: 'cholesterol', prints: 'Cholesterol', unit: 'mg', free: [5, 5], low: [20, 10] },
  // "low sodium salt" is the name of a salt, with a rule of its own
  { about: 'sodium', re: '(?:sodium|salt)(?! salt)', prints: 'Sodium', unit: 'mg', free: [5, 5], low: [120, 120] },
  { about: 'calorie', re: 'calories?', prints: 'Energy', unit: 'kcal', free: [NaN, 4], low: [40, 20] },
  { about: 'fibre', re: '(?:dietary )?fib(?:re|er)', prints: 'Fibre', unit: 'g', source: [3, 1.5, 1.5], high: [6, 3, 3] },
  { about: 'protein', re: 'proteins?', prints: 'Protein', unit: 'g', source: [10, 5, 5, 10], high: [20, 10, 10, 20], rda: [46, 54] },
  { about: 'calcium', re: 'calcium', prints: 'Calcium', ...MINERAL, rda: [1000, 1000] },
  { about: 'iron', re: 'iron', prints: 'Iron', ...MINERAL, rda: [19, 29] },
  { about: 'vitamin C', re: 'vitamin c', prints: 'Vitamin C', ...MINERAL, rda: [65, 80] },
]
const KEYS: Record<string, keyof Nutrition> = { 'saturated fat': 'satfat', fat: 'fat', sugar: 'sugar', sodium: 'sodium', calorie: 'kcal', fibre: 'fibre', protein: 'protein' }
const N = `\\b(?:${NUMBERS.map((r) => r.re).join('|')})\\b`, LIST = `(${N}(?:(?: ?[,&+/]| and| or) ?(?:in )?${N})*)`
/** "Total sugars 0 g Added sugars" is a table read across its rows, not "0 g added sugars". */
const ZERO = '(?<!\\b(?:fats?|sugars?|cholesterol|sodium|proteins?|fib(?:re|er)|energy|carbohydrates?)\\b(?: ?\\([^)]*\\))?[^a-z]{0,12}(?:k?cal|m?g)?[^a-z]{0,8})(?<![\\w.,])'
const SAYS: [is: 'free' | 'low' | 'high' | 'source', re: RegExp][] = [
  ['free', new RegExp(`(?:\\b(?:no|zero|without|free (?:from|of))|(?<![\\w.,])[0O](?:\\.0)? ?%|${ZERO}[0O](?:\\.0)? ?(?:k?cal|m?g)?) ?${LIST}(?!.{0,14}\\badded)`, 'gi')],
  // "97% fat free" is about something else, and "free gift inside" too
  ['free', new RegExp(`(?<!\\d ?%? ?)(${N})[- ]?free\\b(?! (?:gift|inside|offer|delivery|with|\\d))|\\b100 ?% (${N})[- ]?free\\b|\\b(sugar)less\\b`, 'gi')],
  // low fat paneer, cheese and ice cream are names with a standard of their own
  ['low', new RegExp(`(?<!very )\\blow(?:[- ]in)?[- ]?${LIST}(?! (?:paneer|chh?ana|cheese|ice ?cream))`, 'gi')],
  ['high', new RegExp(`\\b(?:high|rich)(?:[- ](?:in|source of))?[- ]?${LIST}|(${N})[- ]?rich\\b`, 'gi')],
  ['source', new RegExp(`\\b(?:source of|provides|contains) ?${LIST}`, 'gi')],
]
const CHILD = /\b(?:kids?|child(?:ren)?|junior|toddlers?|infants?|bab(?:y|ies)|mothers?|pregnan\w+|lactating)\b/i
/** The app does not keep these numbers, so the row is read under the name of one with the same unit. The rest of the table is read as always. */
function value(about: string, text: string, nut: Nutrition): number | undefined {
  if (KEYS[about]) return nut[KEYS[about]]
  const row = NUMBERS.find((r) => r.about === about)!, as = row.unit === 'g' ? 'saturated fat' : 'sodium'
  return readNutrition(text.replace(new RegExp(as, 'gi'), '-').replace(new RegExp(`\\b${row.re}\\b`, 'gi'), as))[row.unit === 'g' ? 'satfat' : 'sodium']
}
const tidyNum = (n: number) => +n.toFixed(2)
/** With only a serving in the table, readNutrition works out the number for 100, and the line says so. */
const shown = (prints: string, v: number, unit: string, per: string, text: string) => `${prints} ${tidyNum(v)} ${unit} in 100 ${per}${/per serv/i.test(text) && !/100 ?(?:g|gm|ml)\b/i.test(text) ? ', worked out from a serving' : ''}`

function number(is: 'free' | 'low' | 'high' | 'source', r: Row, text: string, nut: Nutrition, per: 'g' | 'ml', front: string): Found | null {
  const lim = r[is], i = per === 'ml' ? 1 : 0, v = value(r.about, text, nut), name = is === 'free' ? `${r.about} free` : is === 'source' ? `source of ${r.about}` : `${is} ${r.about}`
  if (!lim || Number.isNaN(lim[i])) return null
  const mark = (what: string) => `FSSAI’s mark for “${name}” is ${what}`
  if (is === 'free' || is === 'low') {
    const max = r.about === 'trans fat' && (nut.fat ?? 0) >= 80 ? 1 : lim[i], sat = nut.satfat, cap = [1.5, 0.75][i]
    if (v !== undefined && v > max) return { back: shown(r.prints, v, r.unit, per, text), note: mark(`up to ${max} ${r.unit} in 100 ${per}`), look: true }
    if (r.about === 'cholesterol' && sat !== undefined && sat > cap) return { back: shown('Saturated fat', sat, 'g', per, text), note: `FSSAI’s mark for this also has saturated fat, up to ${cap} g in 100 ${per}`, look: true }
    if (v === undefined || (r.about === 'trans fat' && v === max)) return null
    // both also ask that saturated fat gives at most 10% of the calories. Not met or not known: say nothing
    if ((r.about === 'cholesterol' || name === 'low saturated fat') && (sat === undefined || !nut.kcal || (sat * 9) / nut.kcal > 0.1)) return null
    return { back: shown(r.prints, v, r.unit, per, text), note: mark(`${r.about === 'trans fat' ? 'under' : 'up to'} ${max} ${r.unit} in 100 ${per}`), look: false }
  }
  if (v === undefined || (r.rda && CHILD.test(front))) return null
  const need = (k: number, rda = 100) => tidyNum((lim[k] * rda) / 100), size = serving(text, 1e6, per)?.size
  const met = (rda?: number) => v >= need(i, rda) || (!!nut.kcal && (v * 100) / nut.kcal >= need(2, rda)) || (!!size && !!lim[3] && (v * size) / 100 >= need(3, rda))
  const fits = met(r.rda?.[1])
  // without the calories we cannot rule out the second way to meet it
  if (!fits && (met(r.rda?.[0]) || !nut.kcal)) return null
  return { back: shown(r.prints, v, r.unit, per, text), note: mark(`${need(i, r.rda?.[1])} ${r.unit} in 100 ${per}, or ${need(2, r.rda?.[1])} ${r.unit} in 100 kcal`), look: !fits }
}

// ---------- 2. claims the printed words can answer ----------
type Back = { /** the back without its own "no ..." lines */ text: string; /** the ingredients alone, '' when we did not read any */ list: string; /** how many foods the list names. 1 only when nothing hints at a second */ items: number; nut: Nutrition; per: 'g' | 'ml'; pairs: ReturnType<typeof pairs> }
const PLAIN = 'added|artificial|synthetic|any|chemicals?|permitted|harmful|extra|refined|preservatives?|colou?rs?|colou?ring|flavou?rs?|flavou?rings?|sweeteners?|msg|maida|palm oil|palm|gluten|sugars?|salt|trans fats?|cholesterol|soya?|caffeine|onions?|garlic|and|or|nor|no|zero'
const NO = '(?:\\b(?:no|zero|without|free (?:from|of))|(?<![\\w.])0 ?%)'
const none = (x: string) => new RegExp(`${NO}(?:\\W{0,3}\\b(?:${PLAIN}))*?\\W{0,3}\\b(?:${x})\\b|\\b(?:${x})[- ]free\\b`, 'i')
/** Every such line, whole, so it can be taken out of the back. */
const NONE_ALL = new RegExp(`${NO}(?:\\W{0,3}\\b(?:${PLAIN})\\b)+|\\b(?:${PLAIN})[- ]free\\b`, 'gi')
/** An additive as it is printed, with the job it is printed for: "Flavour enhancer (INS 621)". */
const byCode = (t: string, codes = /./) => {
  const a = readAdditives(t).find((x) => codes.test(x.code)); if (!a) return null
  const m = flat(t).match(new RegExp(`[a-z][^,;:()[\\].]*[([][^()[\\]]*\\b${a.code}\\b(?:[^()[\\]]|\\([^()]*\\))*[)\\]]`, 'i'))
  return m ? short(m[0]) : bit(t, `\\b${a.code}`) ?? `INS ${a.code}`
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const named = (t: string, avoid: string) => { const f = check(t, avoid); return f?.kind === 'contains' ? bit(t, esc(f.word)) ?? f.word : null }
/** The eight synthetic colours FSSAI permits. Caramel (150) and annatto (160b) are not among them. */
const SYNTHETIC = /^(?:102|110|122|124|127|132|133|143)$/
/** One line for each "no ..." claim. `hit` returns the printed words that name it. */
const NONE: [about: string, x: string, hit: (t: string, artificial: boolean) => string | null][] = [
  ['preservative', 'preservatives?', (t) => bit(t, '(?<!natural )\\bpreservatives?\\b|sodium benzoate|potassium sorbate|sorbic acid|propionate|metabisul(?:ph|f)ite') ?? byCode(t, /^(?:20[0-3]|21[0-3]|22[0-8]|23[45]|249|25[0-2]|28[0-3])$/)],
  ['colour', 'colou?rs?|colou?ring', (t, a) => bit(t, a ? '\\b(?:artificial|synthetic)[^,;.]{0,20} colou?rs?\\b' : '\\bcolou?rs?\\b(?! retention)') ?? byCode(t, a ? SYNTHETIC : /^1(?:[0-5]\d|6[0-3]|7[12])[a-f]?$/)],
  ['flavour', 'flavou?rs?|flavou?rings?', (t, a) => bit(t, a ? 'artificial[^,;.()]{0,25} flavou?r\\w*' : '\\bflavou?r(?:s|ings?)?\\b(?! enhancer| modifier)') ?? (a ? bit(t, 'flavou?r\\w* ?[([][^)\\]]*artificial') : null)],
  ['MSG', 'msg|monosodium glutamate', (t) => bit(t, '\\bmsg\\b|monosodium glutamate') ?? byCode(t, /^621$/)],
  ['sweetener', '(?<=artificial )sweeteners?', (t) => bit(t, 'sucralose|aspartame|acesulfame|saccharin|neotame') ?? byCode(t, /^9(?:50|51|52|54|55|61|62)$/)],
  ['maida', 'maida|refined flour|refined wheat flour', (t) => named(t, 'Maida')],
  ['palm oil', 'palm(?: oil)?', (t) => named(t, 'Palm oil')],
  ['hydrogenated fat', 'hydrogenated (?:fats?|oils?)|vanaspati|dalda', (t) => bit(t, '(?<!non[- ])hydrogenated|vanaspati')],
  ['onion and garlic', 'onions?|garlic', (t) => named(t, 'Onion and garlic')],
  ['added salt', '(?<=added )salt|salt added', (t) => bit(t, '\\bsalt\\b|sodium chloride')],
  ['refined sugar', '(?<=refined )sugars?', (t) => bit(t, '(?<!(?:brown|cane|raw|coconut|palm|jaggery|unrefined) )\\bsugar\\b(?! ?cane)')],
  ['caffeine', 'caffeine', (t) => bit(t, '\\bcaffeine\\b')],
]
/** The parts of a list that speak of a flavour, with their brackets. */
const FLAVOUR = /[^,;.()[\]]*\bflavou?r\w*\b[^,;.()[\]]*(?:[([][^)\]]*[)\]])?/gi
const FRUITS = 'mango|strawberry|orange|pineapple|banana|lemon|lime|apple|grape|guava|litchi|lychee|pomegranate|papaya|pear|peach|plum|cherry|berry|blueberry|raspberry|cranberry|kiwi|jamun|kokum|amla|watermelon|melon|apricot|fig|date|raisin|coconut|passion fruit|fruit'.split('|')
/** Foods in a name that `pairs()` does not look for. Only a printed percentage makes a line. */
const FOODS: [about: string, re: string][] = [['millet', 'millets?|ragi|nachni|jowar|sorghum|bajra|foxtail|kodo'], ['oats', 'oats?'], ['multigrain', 'multi ?-?grains?'], ['quinoa', 'quinoa'], ['cheese', 'cheese'], ['paneer', 'paneer'], ['tomato', 'tomato(?:es)?'], ['apple', 'apples?'], ['guava', 'guavas?'], ['litchi', 'lit?chi|lychees?'], ['pomegranate', 'pomegranates?'], ['peanut', 'peanuts?|groundnuts?'], ['fruit', 'fruits?|juices?']]
/** The word itself has no number, so the list is shown when it names something that word usually leaves out. */
const added = (b: Back): Found | null => { const back = byCode(b.list); return back ? { back, note: 'The ingredients list names additives too', look: true } : null }
/** A thing the pack should name, like the cultures of a probiotic. */
const names = (text: string, what: string, look = ''): Found => { const back = bit(text, what); return back ? { back, note: 'Printed on the back', look: false } : { back: '', note: look + NOT_FOUND, look: true } }
/** One line for each word claim: how the front says it, and what the back answers. null means: nothing useful to show. */
const WORDS: [about: string, front: RegExp, back: (b: Back, m: RegExpMatchArray) => Found | null][] = [
  ['natural', /\b(?:100 ?% |all )?natural\b(?![- ,&/]{0,3}(?:and )?(?:flavou?r|col|identical|nature|artificial|synthetic|\(|mineral|spring|water|source|sugars?|sweet|vitamin|fib|extract|vanilla))/i, (b) => {
    const back = bit(b.list, 'artificial|synthetic|nature[- ]identical') ?? byCode(b.list, SYNTHETIC)
    return back ? { back, note: 'The ingredients list prints this', look: true } : b.items === 1 ? { back: firstIngredient(b.text) ?? '', note: 'The ingredients list names one food', look: false }
      // Advertising and Claims Regulations 2018, Schedule V, 1(c): "Composite foods shall not themselves be described ... as natural"
      : b.items > 1 ? { back: short(b.list.replace(HEAD, '').split(/\.(?= |$)/)[0]), note: `FSSAI’s “natural” is for one food with nothing added. This list names ${b.items}`, look: true } : null
  }],
  // "made with pure ghee" is about the ghee, "pure veg" is about the mark
  ['pure', /(?<!(?:with|in|from|of) (?:100 ?% )?)\b(?:100 ?% )?pure\b(?! (?:veg|non))/i, (b) => b.items > 1 ? { back: short(b.list.replace(HEAD, '').split(/\.(?= |$)/)[0]), note: `FSSAI’s “pure” is for one ingredient. This list names ${b.items}`, look: true } : b.items === 1 ? { back: firstIngredient(b.text) ?? '', note: 'The ingredients list names one food', look: false } : null],
  ['fresh', /\b(?:(?:farm|garden|100 ?%|always|oven|naturally)[- ]fresh|freshly (?:packed|made|baked|picked|squeezed|pressed)|fresh (?:from|juice|fruits?|tomato(?:es)?|milk|taste))\b/i, (b) => added(b) ?? (b.items > 1 ? { back: '', note: 'FSSAI keeps “fresh” for food that is only washed, peeled, cut or chilled', look: true } : null)],
  ['homemade', /\bhome[- ]?(?:made|cooked|style)\b|\bghar (?:jaisa|ka)\b/i, (b) => added(b) ?? { back: '', note: 'FSSAI says such words may not give a wrong impression. A pack cannot show who made it', look: true }],
  ['chemical free', none('chemicals?'), added],
  ['traditional', /\b(?:traditional(?:ly)?|authentic|genuine)\b/i, () => ({ back: '', note: 'We cannot check this word from a pack', look: true })],
  ['organic', /\borganic\b(?! acids?)/i, (b) => names(b.text, 'jaivik bharat|india organic|\\bnpop\\b|\\bpgs\\b', 'Look for the Jaivik Bharat mark. ')],
  ['fortified', /\b(?:fortified|enriched)\b/i, (b) => names(b.text.match(/\bfortified with [^.;]+/i)?.[0] ?? b.list, 'fortified with|\\bvitamins?\\b|\\bminerals?\\b|ferr(?:ic|ous)|ergocalciferol|cholecalciferol|retinyl', 'Look for the +F mark. ')],
  ['probiotic', /\bpro-?biotics?\b/i, (b) => names(b.text, 'lactobacill\\w*|bifido\\w*|bacillus|streptococcus|\\bcultures?\\b|\\bcfu\\b')],
  ['low GI', /\blow (?:gi|glyca?emic index)\b/i, (b) => { const m = b.text.match(/\b(?:gi|glyca?emic index)\b[^.\d]{0,15}(\d{2,3})\b/i); return m ? { back: flat(m[0]), note: 'FSSAI’s mark for “low GI” is below 55', look: +m[1] >= 55 } : null }],
  // FSSAI reads "lite" as "low", but the word alone does not say low in what
  ['lite', /\blite\b/i, (b) => (b.nut.kcal === undefined ? null : { back: shown('Energy', b.nut.kcal, 'kcal', b.per, b.text), note: 'FSSAI reads “lite” as “low”. Look for what is low', look: true })],
  ['eggless', /\begg ?-?less\b|\bno eggs?\b|\begg[- ]free\b/i, (b) => clash(b.text.replace(/\b(?:egg-?less|veg) mayonnaise/gi, ' '), ['Egg'])],
  // oats can be free of gluten, so oats alone are no reason to ask
  ['gluten', none('gluten'), (b) => clash(b.text.replace(/\boats?\b/gi, ' '), ['gluten'], true)],
  ['vegan', /\bvegan\b|\bplant[- ]based\b/i, (b) => clash(b.text.replace(/\b(?:vegan|plant[- ]based|dairy[- ]free) \w+/gi, ' '), ['Milk', 'Egg', 'Honey', 'Meat', 'Fish', 'Shellfish'])],
  ['real', new RegExp(`\\breal (?:fruits?|juice|vegetables?|milk|cheese|butter|ghee|honey|cream|chicken|tomato(?:es)?|potato(?:es)?|${FRUITS.join('|')})(?:e?s)?\\b`, 'i'), (b, m) => {
    const food = m[0].slice(5).toLowerCase().replace(/ies$/, 'y').replace(/(?<=o)es$|(?<!s)s$/, ''), plain = b.list.replace(FLAVOUR, ' ')
    const look = food === 'fruit' || food === 'juice' ? FRUITS : [food], hit = look.map((f) => named(plain, f)).find(Boolean)
    if (hit) return { back: hit, note: 'The ingredients list names it', look: false }
    // too many vegetables to know them all
    if (!b.items || food === 'vegetable' || look.some((f) => check(plain, f))) return null
    const only = b.list.match(FLAVOUR)?.find((x) => look.some((f) => named(x, f)))
    return { back: only ? short(only.replace(/^\W+/, '')) : '', note: only ? 'We found it only as a flavour' : NOT_FOUND, look: true }
  }],
  // the list counts water and everything else, so 100% on the front and 62% on the back can both be true
  ['100%', /\b100 ?% ?(?:pure |natural |real |fresh |organic )?(?!no\b|of\b|pure|natural|real|fresh|organic|veg|sugar|satisf|recycl|rda)([a-z]{3,}(?: (?:wheat|water|juice|grains?))?)/i, (b, m) => {
    const back = bit(b.list, `\\b${esc(m[1])}\\b`), pc = back?.match(/(\d+(?:\.\d+)?) ?%/)
    return pc && +pc[1] < 100 ? { back: back!, note: 'This amount counts everything in the pack, water too', look: true } : null
  }],
]
/** Someone may avoid these, so a claim that fits is never shown: it could be read as an allergy answer. */
function clash(text: string, avoids: string[], may = false): Found | null {
  const f = checkAll(text, avoids)[0]
  if (f?.kind === 'contains') return { back: bit(text, esc(f.word)) ?? f.word, note: 'The pack also prints this', look: true }
  const warn = may && f?.kind === 'may' && text.match(/\bmay (?:also )?contain[^.;]{2,}/i)
  return warn ? { back: short(flat(warn[0])), note: 'The pack also prints this warning', look: true } : null
}

// ---------- 3. claims about the body, which no pack can prove ----------
/** The claim is shown with its printed condition, or with the printed number it leans on. One line for each group. */
const BODY: [about: string, re: RegExp, number?: string][] = [
  ['height', /\b(?:grow\w*\b[^.]{0,20}\b(?:tall(?:er)?|height|faster)|taller|(?:height|faster) (?:growth|gain)|(?:gain|increase)s?(?: in| your)? height|\dx (?:\w+ )?growth|(?:signs? of|supports?|helps?|better) growth)\b/i],
  ['weight', /\bweight[- ](?:loss|management|control|watch\w*|gain(?:er)?)\b|\b(?:lose|reduce|reduces|shed|manage|manages|control|controls) (?:\w+ )?(?:weight|belly fat|body fat|inches)\b|\b(?:slimming|slimmer|stay slim|get slim|slim down)\b|\b(?:fat|calorie)[- ]burn\w*|\bburns? (?:\w+ )?(?:fat|calories)\b|\bbelly fat\b|\bmetabolism\b/i, 'calorie'],
  ['immunity', /\bimmun(?:ity|e)\b/i],
  ['brain', /\bbrains?\b|\bmemory\b|\bcognitive\b|\b(?:mental|improves?|better|sharper) (?:focus|concentration|alertness|minds?)\b|\bstronger,? sharper\b/i],
  ['energy', /\b(?:instant|all[- ]day|long[- ]lasting|lasting|sustained|boosts?|gives(?: you)?|more|extra|full of) energy\b|\benergy (?:boost\w*|all day|that lasts)\b|\bstamina\b|\bfights? (?:fatigue|tiredness)\b/i, 'calorie'],
  ['blood', /\b(?:purif\w*|cleans\w*|detox\w*) (?:the |your )?blood\b|\bblood purif\w+/i],
  // Schedule III, 2: a claim about blood pressure needs sodium up to 120 mg in 100 g
  ['blood pressure', /\b(?:high |low(?:er)?s? |risk of )?(?:bp|blood pressure)\b|\bhypertension\b/i, 'sodium'],
  ['bones', /\b(?:strong(?:er)?|healthy|healthier) (?:bones?|teeth|joints?)\b|\bbone (?:health|strength|density)\b|\bbones? (?:and|&) (?:teeth|joints?|muscles?)\b|\bjoint (?:health|care|support)\b/i, 'calcium'],
  ['heart', /\bheart[- ](?:health\w*|friendly|care|smart)\b|\b(?:healthy|good for|love|care for|great for) (?:the |your |a )?(?:healthy )?heart\b|\b(?:lowers?|reduces?|controls?|manages?) (?:\w+ )?cholesterol\b/i, 'saturated fat'],
  ['digestion', /\bdigestion\b|\beas(?:y|ily|ier) (?:to )?digest\w*|\bdigestive (?:health|care|support|comfort|system)\b|\bgut[- ](?:health\w*|friendly|care)\b|\bconstipation\b/i, 'fibre'],
  ['blood sugar', /\bdiabet\w+|\bblood (?:sugar|glucose)\b|\bsugar (?:control|management)\b|\binsulin\b/i, 'sugar'],
  ['skin and hair', /\b(?:glowing|healthy|radiant|clear|youthful|better|beautiful) (?:skin|hair)\b|\b(?:skin|hair) (?:health|care|glow|growth|(?:and|&) (?:hair|skin|nails))\b|\banti[- ]?age?ing\b/i],
  ['detox', /\bdetox\w*|\bbody cleans\w+|\btoxins?\b/i],
  ['sleep and stress', /\b(?:better|deep|restful|sound|good) sleep\b|\bsleep (?:support|better|well|aid)\b|\bstress[- ](?:relief|buster|free)\b|\b(?:reduces?|relieves?|fights?|manages?) (?:stress|anxiety)\b/i],
  ['muscle', /\bmuscles?\b|\bmass gainer\b|\blean mass\b/i, 'protein'],
  ['proof', /\b(?:clinically|scientifically|medically|lab(?:oratory)?)[- ](?:proven|tested|validated|backed|approved)\b|\b(?:proven|backed) by (?:science|research|studies)\b/i],
  ['doctor', /\b(?:doctors?|dentists?|pa?ediatricians?|nutritionists?|dieti[ct]ians?|experts?|physicians?)(?:['’]s?)?[- ](?:recommend\w*|approved|trusted|choice)\b|\b(?:recommended|approved|trusted) by (?:\w+ ){0,2}(?:doctors|dentists|pa?ediatricians|nutritionists|dieti[ct]ians|experts|physicians)\b/i],
  // "Plot No. 1" and "Batch No. 12" are not a claim
  ['number one', /(?<!\b(?:batch|lic|licen[cs]e|plot|lot|shed|unit|survey|gat|house|flat|block|code|phone|sr) ?)(?:\bno\.? ?|\bnumber |# ?)(?:1|one)\b(?![\d/.-])|\b(?:india|world)['’]?s (?:favou?rite|largest|best|most (?:loved|trusted)|no\.? ?1)\b/i],
  ['superfood', /\bsuper[- ]?(?:foods?|grains?|fruits?)\b/i],
  ['illness', /\b(?:cures?|prevents?|treats?|fights?|heals?|reduces?(?: the)? risk of)\b[^.]{0,25}\b(?:diseases?|cancer|infections?|common cold|cough|fever|flu|virus(?:es)?|asthma|arthritis|ana?emia|illness|stroke)\b/i],
  ['health', /\bhealthy (?:snack\w*|choices?|options?|drinks?|foods?|bites?|treats?|(?:and|&) tasty)\b|\b(?:tasty|light) (?:and|&) healthy\b|\bhealth (?:drink|food)\b|\bguilt[- ]free\b/i],
]
const CONDITION = /[^.;\n*]*\b(?:part of (?:a|an|your) (?:\w+,? (?:and )?)?(?:healthy|balanced|varied)|balanced diet|(?:regular|with|and) exercise|healthy lifestyle|based on (?:a |an )?(?:\w+ ){0,2}(?:study|studies|research|trials?)|clinical (?:study|studies|trials?)|not (?:for|intended for) medic\w+|not intended to (?:diagnose|treat|cure)|results? may vary|individual results)\b[^.;\n]*/i

// ---------- all together ----------
/** Photo reading loses spaces: "NOADDEDSUGAR", "HIGHPROTEIN". Only a word made of nothing but claim words is taken apart. */
const GLUED = 'no|zero|high|low|rich|added|artificial|preservatives?|colou?rs?|flavou?rs?|maida|sugars?|fat|protein|fib(?:re|er)|sodium|cholesterol|trans|gluten|free|natural|palm|oil|pure|real|fruit|juice'
const apart = (t: string) => t.replace(/[a-z]{6,}/gi, (w) => (new RegExp(`^(?:${GLUED})+$`, 'i').test(w) ? w.match(new RegExp(GLUED, 'gi'))!.join(' ') : w))
const NOT_ORS = /[^.;\n*^†‡#]*\bnot\b[^.;\n]{0,40}\b(?:ors|o\.r\.s|oral rehydration)\b[^.;\n]*/i
const DRINK = /\b(?:(?:ready[- ]to[- ]serve|rts|non[- ]carbonated|carbonated|fruit|water|juice|based|electrolyte|flavou?red|sports?)[ -]){1,5}(?:beverages?|drinks?)\b/i

/** What the front promises and what the back prints. An empty list means we found nothing to line up, which proves nothing. */
export function claims(front: string, text: string, nut: Nutrition, unit?: 'g' | 'ml'): Claim[] {
  // a wide photo shows the back panel too, and its words are not claims
  const said = front.split(/\bingredients?\s*[:(-]|\bnutrition(?:al)? (?:info|facts|value)|\bper 100 ?(?:g|ml)\b|\btypical values\b/i)[0], f = apart(flat(said)), out: Claim[] = []
  if (!f || !text.trim()) return out
  const clean = flat(text.replace(NONE_ALL, ' ')), head = HEAD.test(clean) ? listOf(clean) : ''
  // colours and flavours are often printed below the list: "Contains added flavours"
  const list = head.replace(HEAD, '').trim().length > 5 ? [head, ...(clean.match(/\bcontains (?:added|permitted|artificial|natural|nature)[^.]{0,120}/gi) ?? [])].join('. ') : ''
  // pairs() stops with an error on a # after a word ("\\#" is not allowed in its pattern), so it never sees one
  const b: Back = { text: clean, list, items: list ? count(clean, head) : 0, nut, per: unit ?? (/100 ?ml\b/i.test(text) && !/100 ?g/i.test(text) ? 'ml' : 'g'), pairs: pairs(front.replace(/#/g, ' '), text) }
  const lines = said.split('\n').map(flat)
  const add = (about: string, words: string, x: Found | null) => { if (x && !out.some((c) => c.about === about)) out.push({ about, front: short(lines.find((l) => l.length <= 60 && l.includes(words)) ?? words), ...x }) }
  const has = (kinds: string[], re: RegExp) => b.pairs.some((p) => kinds.includes(p.kind) && re.test(p.front))

  for (const [is, re] of SAYS) for (const m of f.matchAll(re)) for (const [w] of (m[1] ?? m[2] ?? m[3]).matchAll(new RegExp(N, 'gi'))) {
    const r = NUMBERS.find((x) => new RegExp(`^(?:${x.re})$`, 'i').test(w))!
    if (is === 'free' && /salt/i.test(w)) continue
    const x = number(is, r, text, nut, b.per, f), sweet = is === 'free' && r.about === 'sugar' && nut.sugar === undefined ? sugars(b) : []
    add(r.about, m[0].trim(), x ?? (sweet.length ? { back: short(sweet.join(', ')), note: kinds(sweet.length), look: true } : null))
  }

  const plus = f.match(new RegExp(`${ZERO}0 ?(?:g|%) added sugars?\\b`, 'i')) ?? f.match(/\b(?:no|zero|without)(?: any)? added (?:\w+ ){0,2}?sugars?\b|\bno (?:added )?(?:salt|colou?rs?|preservatives?|flavou?rs?)(?: ?[,&/]| or| and) (?:added )?sugars?(?: added)?\b|\bno sugars? added\b|\bunsweetened\b/i)
  if (plus) {
    const s = sugars(b), n = nut.added
    add('added sugar', plus[0], n !== undefined && n > 0.5 ? { back: shown('Added sugars', n, 'g', b.per, text), note: s.length ? kinds(s.length) : 'The pack prints this number for added sugar', look: true }
      : s.length ? { back: short(s.join(', ')), note: kinds(s.length), look: true }
      : n !== undefined ? { back: shown('Added sugars', n, 'g', b.per, text), note: 'The printed number fits', look: false }
      : list ? { back: '', note: NOT_FOUND, look: false } : null)
  }

  for (const [about, x, hit] of NONE) {
    const m = list && f.match(none(x)); if (!m) continue
    const back = hit(list, /artificial|synthetic/i.test(m[0]))
    // other savoury enhancers are not MSG, so the two sides still fit
    const near = about === 'MSG' && !back ? byCode(list, /^6(?:27|31|35)$/) : null
    add(about, m[0], back ? { back, note: 'The ingredients list names this', look: true } : near ? { back: near, note: 'This is not MSG. It also makes savoury taste stronger', look: false } : { back: '', note: NOT_FOUND, look: false })
  }
  for (const [about, re, back] of WORDS) { const m = f.match(re); if (m && !(about === 'real' && has(['flavour', 'amount'], new RegExp(m[0].slice(5), 'i')))) add(about, m[0].trim(), back(b, m)) }

  for (const [about, re] of FOODS) {
    const m = f.match(new RegExp(`\\b(?:${re})\\b`, 'i')), first = firstIngredient(clean)
    // a fruit that pairs() already lines up is the same story as "juice"
    if (!m || !list || out.some((c) => c.about === 'real' || c.about === '100%') || (about === 'fruit' && b.pairs.some((p) => p.kind === 'amount' || p.kind === 'flavour'))) continue
    const back = bit(list, `\\b(?:${re})\\b[^,;()[\\]%]{0,30}[([]? ?\\d+(?:\\.\\d+)? ?%[)\\]]?`)
    if (back && first && !out.some((c) => c.back === back)) { const lead = new RegExp(`\\b(?:${re})\\b`, 'i').test(first); add(about, m[0], { back, note: lead ? 'It is first on the ingredients list' : short(`First on the ingredients list: ${first}`), look: !lead }) }
  }

  const ors = f.match(/\bORS[A-Z]{0,2}\b/), salts = ors ?? f.match(/\belectrolytes?\b|\brehydrat\w+/i), not = text.match(NOT_ORS)
  if (salts && !b.pairs.some((p) => p.kind === 'brand')) {
    const back = not ? flat(not[0]) : ors ? text.match(DRINK)?.[0] : undefined
    // FSSAI, Direction under section 16(5), 8 April 2022: the term "ORS" on a food label "is not allowed". A medicine with its I.P. formula is no food
    if (!back && ors && !/oral rehydration salts?|\bI\.? ?P\b/i.test(`${f} ${text}`)) add('ors', ors[0], { back: '', note: 'FSSAI does not allow “ORS” on a food label. Ask a doctor or pharmacist about ORS', look: true })
    if (back) add('ors', salts[0], { back: short(flat(back)), note: 'Ask a doctor or pharmacist about ORS', look: true })
  }

  const cond = text.match(CONDITION)
  for (const [about, re, key] of BODY) {
    const m = f.match(re); if (!m || has(['star', 'lost'], re)) continue
    const v = key ? value(key, text, nut) : undefined, r = NUMBERS.find((x) => x.about === key)
    add(about, m[0], cond ? { back: short(flat(cond[0])), note: 'The pack prints a condition for this', look: true }
      : v !== undefined ? { back: shown(r!.prints, v, r!.unit, b.per, text), note: 'We cannot check this from a pack. This is the printed number', look: true }
      : { back: '', note: UNKNOWN, look: true })
  }
  return out
}
const count = (t: string, head: string) => { const n = flatLabel(t).items.filter((x) => !x.notes.some((y) => y.startsWith('Part of'))).length; return n === 1 && /[,;&]/.test(head) ? 0 : n }
const kinds = (n: number) => `The ingredients list names ${n === 1 ? 'one kind' : `${n} kinds`} of sugar`
/** Names for added sugar. A flavour, an enzyme or a sugar alcohol only borrows the word, and juice made back with water is still juice. */
function sugars(b: Back): string[] {
  if (!b.list) return []
  const t = b.list.replace(FLAVOUR, ' ').replace(/\bglucose oxidase\b|\bsugar (?:alcohols?|substitutes?)\b|\bnaturally occurring sugars?\b/gi, ' ')
  const water = /\bwater\b|reconstitut/i.test(t), paste = t.match(/\b(?:dates?|raisins?|figs?|prunes?|dried fruit) paste\b/i)
  return [...sugarNames(t).filter((x) => !(water && /concentrate/i.test(x))), ...(paste ? [paste[0]] : [])]
}
