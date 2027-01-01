// A label has parts: the ingredients, the warnings, the table, cooking steps, dates, the maker. Each line is given to one of them.
export type Kind = 'ingredients' | 'allergy' | 'table' | 'cooking' | 'dates' | 'maker' | 'other'
export type Block = { kind: Kind; text: string }

/** Names of the rows in a nutrition table, at the start of a line. */
export const ROW = /^[^a-z\d]{0,4}(?:energy|protein|total (?:fat|sugars?|calories|carbohydrates?)|carbohydrates?|added sugars?|sugars|saturated|satfat|trans ?fat|mono ?unsaturated|poly ?unsaturated|cholesterol|sodium|dietary fib(?:re|er)|calcium|iron|moisture|potassium)\b(?! (?:&|,))/i
// The order counts: the first that fits wins. "Mfd. by" is the maker, "Mfd. 01/26" is a date
const HEADS: [Kind, RegExp][] = [
  // "the finest ingredients and cocoa" is a sentence, not a heading
  ['ingredients', /^[^a-z\d]{0,6}(?:\w+ ){0,3}?(?:ingredients?|[a-z]{0,6}d[il1]ents)\b\s*(?:[:;(-]|$|[a-z])(?<!ingredients? (?:a|i|o|t|w))/i],
  ['allergy', /\ballerg|\bmay (?:also )?contain|\btraces? of\b|\bcontains?\b(?! (?:no|approx|\d|serv))/i],
  ['cooking', /\b(?:cooking|preparation|brewing) ?(?:instructions?|method|directions?|steps?)?\b(?=\W*$|[^a-z]*:)|\b(?:cooking|preparation|usage) (?:instructions?|methods?|directions?)\b|^[^a-z]{0,4}(?:directions?|how to (?:use|cook|prepare|make|enjoy)|recipe|method)\b/i],
  // the steps themselves: a spoon, or how long it is on the fire
  ['cooking', /\b(?:tbsp|tsp|tablespoons?|teaspoons?|saut\S{0,2}|simmer|garnish)\b|\b(?:cook|boil|stir|heat|fry|bake|microwave)\b(?: \w+){0,3} (?:for|till|until|on|in)\b|\btill tender\b/i],
  ['table', /\bnutrition(?:al)?\b.{0,3}(?:info|facts?|values?)|^[^a-z]{0,4}nutrition\b|\bper 100 ?(?:g|ml)\b/i], ['table', ROW],
  ['maker', /\b(?:marketed|manufactured?|mfg|mfd|mkt|packed|distributed|imported)\b\.?(?: ?(?:&|and) ?\w+)? ?by\b|\b(?:pvt|ltd|llp)\b|\bcustomer care|\bconsumer (?:care|services?)|\blic\.? ?no|\bregistered (?:office|trade)|\bwww\.|@|\btoll free/i],
  ['dates', /\b(?:mfd|mfg|pkd|packed on|use by|best before|expiry|exp|m\.? ?r\.? ?p|batch no|lot no|date of (?:mfg|manufacture|pack))\b/i],
  ['other', /\bstor(?:e|ed|age)\b|^[^a-z]{0,4}keep\b|\bknow your\b|\bgood to know\b|\bnet (?:quantity|weight|wt|qty)\b|\bfor sale\b/i],
]
/** "C Soy & Nut.", "Cantains Wheat and Nut.": the first word is misread, but a short line of allergens is a warning. */
const RISK = /\b(?:milk|soya?|soybeans?|(?:tree)?nuts?|peanuts?|groundnuts?|wheat|gluten|oats|barley|eggs?|fish|sesame|mustard|almonds?|cashews?)\b/gi
const warns = (l: string) => /\bc[aoe0]?n?t[ao]?[il1]ns?\b/i.test(l) && RISK.test(l) || ((l.match(RISK)?.length ?? 0) > 1 && l.trim().split(/\s+/).length < 9 && !/,\s*$/.test(l) && /&|\band\b/i.test(l))
/** Words that only an ingredients list uses. On a photo of two columns such a line can stand between the lines of an address. */
const FOODY = /\b(?:flour|maida|(?:vegetable|palm|edible|sunflower|refined) (?:oil|fat)s?|fats?,|sugar,|salt,|powder|solids|starch|syrup|emulsifiers?|stabili[sz]ers?|acidity|raising agents?|humectant|lecithin|flavou?r(?:s|ing|ings)?|preservatives?|antioxidants?|extract|spices|condiments|ins ?\d{3})\b/i
/** Lines without a heading stay with the line above. Only a list that goes on beside a table or a tip returns to the ingredients. */
export function blocks(text: string): Block[] {
  let now: Kind = 'other', list = false
  return text.split('\n').map((l) => {
    RISK.lastIndex = 0; const first = warns(l) ? 'allergy' : HEADS.find(([, re]) => re.test(l))?.[0]
    // "Boil water. Ingredients: milk solids" on one line: the list counts
    const head = first === 'cooking' && /\bingredients?\s*:\s*[a-z]/i.test(l) ? 'ingredients' : first
    if (list && now !== 'cooking' && FOODY.test(l) && head !== 'allergy' && head !== 'cooking' && !ROW.test(l)) now = 'ingredients'
    // one long line can hold the list and the maker. Without a heading we cannot cut it, so it stays undoubted
    else if (head) now = head === 'maker' && !list && FOODY.test(l) ? 'other' : head
    else if (list && (now === 'table' || now === 'other') && /[a-z]{3,}[^a-z\d]{0,4},/i.test(l)) now = 'ingredients'
    if (now === 'ingredients') list = true
    return { kind: now, text: l }
  })
}
/** The lines a food must stand in to be an ingredient or a warning. undefined when nothing tells the parts apart: then no line may be doubted. */
export function trusted(text: string): string | undefined {
  const b = blocks(text), list = b.some((x) => x.kind === 'ingredients'); if (!list && !b.some((x) => x.kind === 'maker' || x.kind === 'cooking')) return
  // without a list only the maker's name and address, and a recipe, are doubted: "Mother Dairy Fruit and Vegetable" is a company
  return b.filter((x) => (list ? x.kind === 'ingredients' || x.kind === 'allergy' : x.kind !== 'maker' && x.kind !== 'cooking')).map((x) => x.text).join('\n')
}
