import type { Eats, Event, Mark, Nutrition } from './engine.ts'

/** A small round picture, and where it was on the photo, in parts of its width and height. */
export type Close = { src: string; x: number; y: number }
export type Pack = {
  id: string; name: string; grams?: number; unit?: 'g' | 'ml'; text: string; img?: string
  useBy?: string; dateBy?: 'print' | 'you'; nut: Nutrition; /** how we know the last day, when it was not simply printed beside its label */ dateHow?: 'sum' | 'order'; /** only a month is printed */ useByMonth?: boolean; madeOn?: string; madeMonth?: boolean; /** printed price, and what they really paid */ mrp?: number; paid?: number; unitPrice?: string; batch?: string; licence?: string; /** barcode number */ code?: string; care?: string; /** the web words are from another size of this pack */ near?: string; openedOn?: string; openDays?: number
  source: 'photo' | 'typed' | 'web' | 'sample'; added: string; food?: string; /** false until someone compares the words with the pack */ checked?: boolean; /** some of the print could not be read */ partly?: boolean
  /** seen on the pack, never guessed */ mark?: Mark; /** the piece of the photo where we saw it */ markPic?: string; /** what the free public list says for this barcode. null: it is not on the list */ web?: { name: string; text: string; nut: Nutrition; grams?: number; img?: string; updated?: string } | null; noMark?: 'notfound' | 'notneeded'; back?: string; loose?: string[]
  /** words read on the front */ front?: string; /** someone said both sides are one pack */ same?: boolean; /** what the front of a sample prints */ says?: string; /** close-ups for the lens: the star, and the note it leads to */ zoom?: { star?: Close; note?: Close }
}
/** What came with the sample kitchen. A pack photographed again, or a person someone changed, is theirs now and stays. */
export const isSample = (x: { id: string; source?: string; avoids?: string[] }) => x.avoids ? { 'p-asha': 'Milk', 'p-kabir': 'Peanuts,Tree nuts' }[x.id] === x.avoids.join() : x.id.startsWith('s-') && x.source === 'sample'
/** Kinds of food. The first word that fits the name wins, so "butter biscuits" are biscuits. */
const KIND: [string, RegExp][] = [['Biscuits', /biscuit|cookie|cracker|rusk/i], ['Noodles', /noodle|pasta|vermicelli/i], ['Spreads', /spread|peanut butter|\bjam\b/i], ['Chocolate', /chocolate|cocoa/i], ['Chips', /chips|crisps|namkeen|bhujia/i], ['Bread', /bread|\bpav\b|\bbuns?\b/i], ['Milk', /\bmilk\b/i]]
export const KINDS = ['Chips', 'Noodles', 'Biscuits', 'Bread', 'Chocolate', 'Spreads', 'Milk', 'Other']
export const kindOf = (p: { name: string; food?: string }) => p.food ?? KIND.find(([, re]) => re.test(p.name))?.[0] ?? 'Other'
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
