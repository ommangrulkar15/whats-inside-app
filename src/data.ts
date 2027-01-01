import type { Barcode } from './barcode.ts'
import type { Eats, Event, Mark, Nutrition } from './engine.ts'

/** A small round picture, and where it was on the photo, in parts of its width and height. */
export type Close = { src: string; x: number; y: number }
export type Pack = {
  id: string; name: string; grams?: number; unit?: 'g' | 'ml'; text: string; img?: string
  useBy?: string; dateBy?: 'print' | 'you'; nut: Nutrition; /** how we know the last day, when it was not simply printed beside its label */ dateHow?: 'sum' | 'order'; /** only a month is printed */ useByMonth?: boolean; madeOn?: string; madeMonth?: boolean; /** printed price, and what they really paid */ mrp?: number; paid?: number; unitPrice?: string; batch?: string; licence?: string; /** barcode number */ code?: string; /** what happened to the barcode. Missing on packs saved before we kept it */ barcode?: Barcode; care?: string; /** the web words are from another size of this pack */ near?: string; openedOn?: string; openDays?: number
  source: 'photo' | 'typed' | 'web' | 'sample'; added: string; food?: string; /** false until someone compares the words with the pack */ checked?: boolean; /** some of the print could not be read */ partly?: boolean; /** words and numbers the camera read badly. Missing on packs saved before we kept them */ weak?: string[]
  /** seen on the pack, never guessed */ mark?: Mark; /** the piece of the photo where we saw it */ markPic?: string; /** what the free public list says for this barcode. null: it is not on the list */ web?: { name: string; text: string; nut: Nutrition; grams?: number; img?: string; updated?: string } | null; noMark?: 'notfound' | 'notneeded'; back?: string; loose?: string[]
  /** words read on the front */ front?: string; /** someone said both sides are one pack */ same?: boolean; /** what the front of a sample prints */ says?: string; /** close-ups for the lens: the star, and the note it leads to */ zoom?: { star?: Close; note?: Close }
}
/** What came with the sample kitchen. A pack photographed again, or a person someone changed, is theirs now and stays. */
export const isSample = (x: { id: string; source?: string; avoids?: string[] }) => x.avoids ? { 'p-asha': 'Milk', 'p-kabir': 'Peanuts,Tree nuts' }[x.id] === x.avoids.join() : x.id.startsWith('s-') && x.source === 'sample'
/** Kinds of food. The first line that fits wins, so "butter biscuits" are biscuits and "masala oats" are breakfast. */
const KIND: [string, RegExp][] = [
  ['Baby', /\b(?:baby|infant|toddler|follow[- ]?up formula)\b/i],
  ['Biscuits', /biscuit|cookie|cracker|\brusks?\b|bourbon|marie|digestive|cream wafer/i],
  ['Noodles', /noodle|pasta|vermicelli|macaroni|sevai|spaghetti/i],
  ['Spreads', /spread|(?:peanut|almond) butter|\bjams?\b|marmalade|honey/i],
  ['Sweets', /chikki|ladd?[ou]o?\b|barfi|burfi|halwa|gulab|rasgulla|soan|peda\b|candy|candies|toffee|jelly|ice[- ]?cream|kulfi/i],
  ['Breakfast', /\boats?\b|muesli|granola|corn ?flakes|cereal|\bpoha\b|\bupma\b|\bidli\b|\bdosa\b/i],
  ['Chocolate', /chocolate|cocoa/i],
  ['Namkeen', /namkeen|bhujia|\bsev\b|chi[wv]da|chevda|murmura|mixture|\bmathri|\bmurukku|chakli|kachau?ri|samosa|puff(?:s\b|corn)|nachos|\bmakhana/i],
  ['Chips', /chips\b|crisps|wafers/i],
  ['Bread', /bread|\bpav\b|\bbuns?\b|\bpizza base|\broti\b|paratha|\bkulcha/i],
  ['Sauces', /sauce|ketchup|chutney|pickle|achaa?r|mayonnaise|\bdips?\b/i],
  ['Drinks', /\bdrinks?\b|juice|\btea\b|coffee|soda|cola\b|fizz|sharbat|squash|\bwater\b|\blassi\b|\bchaa?s\b|butter ?milk|milk ?shake|health drink|\bmalt\b/i],
  ['Masala', /masala|\bspices?\b|(?:chilli|turmeric|coriander|cumin|pepper) powder|haldi|jeera|garam/i],
  ['Nuts', /peanuts?|almonds?|cashews?|pista|walnuts?|raisins?|dry ?fruits?|\bnuts?\b|badam|kaju|\bdates\b/i],
  ['Milk', /\bmilk\b|curd|dahi\b|yogh?urt|cheese|paneer|\bghee\b|butter|cream\b/i],
  ['Staples', /\batta\b|maida|flour|\brice\b|\bdal\b|sugar|jaggery|\bgud\b|\boil\b|\bsalt\b|besan|sooji|suji|\brava\b/i],
]
export const KINDS = ['Chips', 'Namkeen', 'Noodles', 'Biscuits', 'Bread', 'Breakfast', 'Chocolate', 'Sweets', 'Nuts', 'Drinks', 'Milk', 'Spreads', 'Masala', 'Sauces', 'Staples', 'Baby', 'Other']
const LABEL: Record<string, string> = { Milk: 'Milk and curd', Nuts: 'Nuts and dry fruit', Staples: 'Atta, dal and oil', Baby: 'Baby food' }
export const kindName = (k: string) => LABEL[k] ?? k
/** What the person chose, then the name, then the front, then a clue in the ingredients. It only sorts packs, so a wrong guess hurts nobody. */
export function kindOf(p: { name: string; food?: string; front?: string; text?: string }): string {
  if (p.food) return p.food
  const by = (t = '') => KIND.find(([, re]) => re.test(t))?.[0], k = by(p.name) ?? by(p.front)
  // chocolate bars often have only a brand or "milk" in the name
  return (!k || k === 'Milk') && /cocoa butter/i.test(p.text ?? '') ? 'Chocolate' : k ?? 'Other'
}
/** Nobody typed a name and none was read: the kind of food says more than "My pack". */
export const nameless = (p: { front?: string; text?: string; food?: string }) => { const k = kindOf({ ...p, name: '' }); return k === 'Other' ? 'Pack without a name' : kindName(k) }
type Known = { id: string; name: string; code?: string; grams?: number }
const same = (n: string) => n.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** The same pack scanned before: one barcode, or one name and weight. Two different barcodes are two packs. */
export const twin = <T extends Known>(p: Known, packs: T[]): T | undefined => packs.find((x) => x.id !== p.id && (p.code && x.code ? p.code === x.code : same(p.name) !== '' && same(x.name) === same(p.name) && (!p.grams || !x.grams || p.grams === x.grams)))
export type Person = { id: string; name: string; avoids: string[]; eats?: Eats }
export type Eaten = { id: string; name: string; img?: string; day: string; amount: string; nut: Nutrition; feel?: 'fine' | 'bad'; who?: string; pack?: string }
/** One thing that happened. A removed pack stays on its row, so it can be put back. */
export type Log = Event & { was?: Pack }

/** Practice packs for someone with no pack near them. We drew them, so the brands do not exist. Their back is read by the same code as a photo. */
export type Practice = Pick<Pack, 'name' | 'food' | 'mark' | 'says' | 'zoom'> & { img: string; back: string }
export const PRACTICE: Practice[] = [
  { name: 'Salted chips', food: 'Chips', mark: 'veg', img: 'img/f-chips.webp', back: 'img/b-salted.webp' },
  { name: 'Badam milk mix', food: 'Milk', mark: 'veg', img: 'img/f-moo.webp', back: 'img/b-moo.webp', says: 'Moomeadow\nBadam Milk*\nMilk drink mix', zoom: { star: { src: 'img/c-moo-star.webp', x: 0.775, y: 0.36 }, note: { src: 'img/c-moo-note.webp', x: 0.3, y: 0.779 } } },
  { name: 'Butter biscuits', food: 'Biscuits', mark: 'nonveg', img: 'img/f-biscuits.webp', back: 'img/b-biscuits.webp', says: 'Butter biscuits' },
  { name: 'Masala chips', food: 'Chips', mark: 'veg', img: 'img/f-masala.webp', back: 'img/b-masala.webp' },
  { name: 'Masala noodles', food: 'Noodles', mark: 'veg', img: 'img/f-noodles.webp', back: 'img/b-noodles.webp' },
  { name: 'Milk chocolate', food: 'Chocolate', mark: 'veg', img: 'img/f-choco.webp', back: 'img/b-choco.webp' },
]
