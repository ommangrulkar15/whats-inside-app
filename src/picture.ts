// The front shows a food. Is it in the ingredients, only a flavour, or not found? The photo is sent only after a clear yes.
import { listOf } from './claims.ts'
import { HEAD, check } from './engine.ts'
import { KINDS, kindOf, type Pack } from './data.ts'
import { blocks } from './label.ts'
import type { Claim } from './promises.ts'

/** Our Cloudflare helper. vite.config.ts allows the page to talk to this address. */
export const HELPER = 'https://whats-inside-ai.whats-inside-ai.workers.dev'
/** A pack, and what the picture check needs to know. `frontPic`: `img` is a photo of the front, because it can also be the back. `foods`: what the AI saw. */
export type PicPack = Pack & { frontPic?: true; foods?: string[]; /** lines the AI put side by side, each one checked against what we read */ lines?: Claim[] }
export type Both = { front: string; back: string }
export type Seen = { foods: string[]; kind: string; lines: Both[] }
/** The only photo that may be sent, or undefined: then there is no button. `ai` false is the switch in Settings. */
export const toSend = (p: PicPack, ai?: boolean) => ai !== false && p.text.search(HEAD) >= 0 && (p.frontPic || p.img?.startsWith('img/f-')) ? p.img : undefined
/** The pack with the answer on it. The kind only fills a gap: a kind someone chose, or one the name gives, stays. */
export const withSeen = (p: PicPack, { foods, kind, lines = [] }: Omit<Seen, 'lines'> & { lines?: Both[] }): PicPack => ({ ...p, foods, lines: together(lines, p.front ?? '', p.text), ...(!p.food && kindOf(p) === 'Other' && kind !== 'Other' && { food: kind }) })
const WAIT = 22_000, SIDE = 768

/** What goes along with the photo: the words of the back, without the maker, the addresses and the dates. */
export const backWords = (text: string) => blocks(text).filter((b) => b.kind !== 'maker' && b.kind !== 'dates').map((b) => b.text).join('\n').slice(0, 3000)

const flat = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}%]/gu, ''), stems = (t: string) => new Set((t.toLowerCase().match(/\p{L}{4,}/gu) ?? []).map((w) => w.replace(/(?:ings?|ed|e?s)$/, '')))
/** The AI only points at two lines. A pair counts when both are really printed, share a word, and the front is not a "no": our own rules answer those.
 *  shortcut: measured on 10 packs only, where it kept 10 pairs and no wrong one. Measure again on about 50. */
export function together(lines: Both[], front: string, back: string): Claim[] {
  const F = flat(front), B = flat(back)
  return lines.filter((x) => flat(x.front).length > 3 && flat(x.back).length > 3 && F.includes(flat(x.front)) && B.includes(flat(x.back)) && !/^\W*(?:no|zero|0|without)\b|\bfree\b/i.test(x.front) && [...stems(x.back)].some((w) => stems(x.front).has(w)))
    .map((x) => ({ about: 'lines', front: x.front, back: x.back, note: 'AI put these two lines side by side', look: /flavou?r|\d ?%/i.test(x.back) }))
}

/** The answer comes from outside, so only short plain names get through. */
const tidy = (foods: unknown): string[] => [...new Set((Array.isArray(foods) ? foods : []).filter((f) => typeof f === 'string').map((f: string) => f.toLowerCase().trim()))].filter((f) => f.length <= 24 && /^[a-z]+(?: [a-z]+)*$/.test(f)).slice(0, 6)

/** Drawn again on a canvas, so the place and time a camera saves in a photo are gone. At this size a JPEG stays far under 600 KB. */
async function small(photo: string): Promise<Blob> {
  const i = new Image()
  await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = photo })
  const k = Math.min(1, SIDE / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height)
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', 0.85))
}

/** Sends one small JPEG. Every failure is one of three words: 'used up', 'busy' or 'offline'. */
export async function send(helper: string, jpeg: Blob, back: string, signal?: AbortSignal): Promise<Seen> {
  const stop = new AbortController(), end = () => stop.abort(); let why = 'offline'
  const timer = setTimeout(() => { why = 'busy'; end() }, WAIT)
  signal?.addEventListener('abort', end); if (signal?.aborted) end()
  try {
    const ask = (path: string, more: RequestInit) => fetch(helper + path, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: stop.signal, ...more }), both = new FormData(); both.set('photo', jpeg); both.set('back', back)
    let r = await ask('/check', { body: both })
    // the helper on the internet may still be the older one, which only looks at the photo
    if (r.status === 404) r = await ask('/look', { body: jpeg, headers: { 'content-type': 'image/jpeg' } })
    const a = await r.json().catch((e) => { if (stop.signal.aborted) throw e; return null }) as { foods?: unknown; kind?: unknown; pairs?: unknown; error?: unknown } | null
    if (r.ok && Array.isArray(a?.foods)) return { foods: tidy(a.foods), kind: KINDS.find((k) => k === a.kind) ?? 'Other', lines: (Array.isArray(a.pairs) ? a.pairs : []).filter((x): x is Both => typeof x?.front === 'string' && typeof x?.back === 'string' && x.front.length <= 80 && x.back.length <= 160).slice(0, 4).map(({ front, back }) => ({ front, back })) }
    why = a?.error === 'used up' ? 'used up' : 'busy'
  } catch { /* why already says it */
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', end) }
  throw new Error(why)
}
/** Which foods does the picture show, and which lines belong together? Call this only after the person said yes to both. */
export async function askPicture(front: string, back: string, signal?: AbortSignal): Promise<Seen> {
  return send(HELPER, await small(front).catch(() => { throw new Error('busy') }), backWords(back), signal)
}

// ---------- the picture and the list ----------
/** The product itself, and words too wide to look up. A chips pack that shows chips suggests nothing. */
const PRODUCT = /(?:^| )(?:chips?|crisps?|fries|wafers?|nachos?|snacks?|namkeen|bhujia|sev|mixture|chikki|gajak|ladd?u|laddoo|barfi|halwa|papad|popcorn|biscuits?|cookies?|crackers?|rusks?|noodles?|pasta|macaroni|spaghetti|vermicelli|breads?|buns?|toasts?|rotis?|chapatis?|parathas?|naans?|pizzas?|burgers?|sandwich(?:es)?|samosas?|chocolates?|cand(?:y|ies)|toffees?|lollipops?|gums?|sweets?|juices?|drinks?|shakes?|milkshakes?|smoothies?|lassi|sodas?|cola|water|ice|curd|dahi|yogh?urts?|raita|ice ?creams?|kulfi|cakes?|cupcakes?|muffins?|pastr(?:y|ies)|donuts?|doughnuts?|brownies?|pies?|puddings?|desserts?|jams?|jell(?:y|ies)|sauces?|ketchup|chutneys?|pickles?|spreads?|syrups?|soups?|curr(?:y|ies)|salads?|dosas?|idlis?|upma|poha|biryani|cereals?|cornflakes|corn flakes|flakes|granola|muesli|bars?|masala|seasonings?|spices?|herbs?|fruits?|vegetables?|berr(?:y|ies)|nuts?|dry fruits?|food)$/
/** One food, every way it is printed in India. shortcut: a word list of our own, add to it when a test pack shows a gap. */
const SAME = `badam|almonds?
kesar(?! mango)|saffron|zafran
kaju|cashews?(?: ?nuts?)?
pista|pistachios?
elaichi|elachi|cardamoms?
akhrot|walnuts?
kishmish|raisins?|sultanas?
pea ?nuts?|ground ?nuts?|moong?phali
tomato(?:es)?|tamatar
potato(?:es)?|aloo
sweet ?corn|corn|maize|makka|makai
(?<!(?:kali|shimla) )mirchi?|(?:red|green|hot) peppers?|chill?i(?:e?s)?|chill?(?:y|ies)
(?<!(?:chill?i|bell|sweet|red|green|hot) )peppers?|pepper ?corns?|kali mirch
capsicums?|bell peppers?|shimla mirch
wheat|atta|maida|suji|sooji|rava|semolina
(?<!(?:coconut|soya?|almond|oat|rice|cashew) )milk|doodh|dairy|whey
oranges?|santra
mango(?:e?s)?|aam|alphonso
strawberr(?:y|ies)
honey|shahad
(?<!(?:peanut|cocoa|shea|nut|almond) )butter|makhan
cheeses?|cheddar|mozzarella|parmesan
cocoa|cacao|chocolates?
coconuts?|nariyal|copra
lemons?|limes?|nimbu
garlic|lahsun|lehsun
onions?|pyaa?z
coriander|cilantro|dhaniy?a
gingers?|adrak
turmeric|haldi
cumin|jeera
mint|pudina
chick ?peas?|chana|besan|gram flour|bengal gram
lentils?|dal|moong|masoor|urad
bananas?|kela`.split('\n')
/** "Wheatflour", "wholewheat": packs and photo reading often lose a space. */
const whole = (w: string) => `(?<![a-z])(?:whole|skimmed|toned|refined|roasted|dried|fresh)?(?:${w})(?:flour|powder|solids?|oil|starch|paste|pulp|juice)?(?![a-z])`
/** The words to look for. "Mango slices" and "red chilli" are looked up as the food alone. */
function wordsFor(food: string): string {
  const f = food.replace(/^(?:(?:red|green)(?! pepper)|fresh|ripe|raw|dried|sliced|roasted|whole) /, '').replace(/ (?:beans?|slices?|pieces?|lea(?:f|ves)|seeds?|pods?|ears?|sticks?)$/, '')
  // the last word is the food: "orange tomato" is a tomato
  const known = SAME.filter((w) => new RegExp(whole(w)).test(f)), last = known.find((w) => new RegExp(`${whole(w)}$`).test(f)) ?? known[0]
  if (last) return last
  const one = f.replace(/ies$/, 'y').replace(/(?<=[^s])s$/, '')
  return one.endsWith('y') ? `${one.slice(0, -1)}(?:y|ies)` : `${one}(?:e?s)?`
}
const EDGE = '[^\\s,;:.&()[\\]{}]', W = `(?<!${EDGE})(?!and\\b)(?:${EDGE}|\\.(?=\\d))+(?!${EDGE})`
// a bracket belongs to the flavour only right after it: "Flavour (Mango)" does, "Cheese Flavour Seasoning (Cheese Powder)" does not. "Mango flavoured milk" holds milk
const FLAVOUR = new RegExp(`(?:${W} ){0,4}(?:\\bflavou?red\\b|\\bflavou?r(?:s|ings?)?\\b(?:(?: ?(?:substances?|agents?|compounds?))? ?[([][^)\\]]*[)\\]]|(?: ${W}){0,3}))`, 'gi')

/** Each food in the picture beside the printed ingredients. An empty list means there was nothing to compare. */
/** L&D Regulations 5(2)(g): a pictured food needs its percentage, but not when it is a serving suggestion. */
const SERVED = /\bserving suggestions?\b|\bsuggested (?:serving|garnish\w*)|\bgarnishing suggest\w*/i
export function pictured(foods: string[], text: string, front = ''): Claim[] {
  const list = text.search(HEAD) < 0 ? '' : listOf(text).replace(HEAD, ''), flavours = list.match(FLAVOUR) ?? [], plain = list.replace(FLAVOUR, ', '), seen = new Set<string>(), out: Claim[] = []
  if (!/\p{L}{3}/u.test(list)) return out
  for (const food of tidy(foods)) {
    const words = wordsFor(food); if (PRODUCT.test(food) || seen.has(words)) continue
    seen.add(words)
    const shows = `A picture of ${food}`, is = new RegExp(whole(words), 'i')
    const found = [...plain.matchAll(new RegExp(`(?:${W} ){0,3}${whole(words)}(?: ${W}){0,2}(?: ?[([][^()[\\],]{1,24}[)\\]]){0,2}`, 'gi'))].map((m) => m[0].trim()), hit = found.find((p) => p.includes('%')) ?? found[0], only = flavours.find((p) => is.test(p))
    if (hit) { out.push({ about: 'picture', front: shows, back: hit, note: 'It is in the ingredients list', look: false }); continue }
    if (only) { out.push({ about: 'picture', front: shows, back: only.trim(), note: 'It is listed as a flavour', look: true }); continue }
    // probably printed, but misread or in Hindi: then "not found" would say more than we know
    const maybe = check(list, food); if (maybe && (maybe.kind === 'unsure' || /[^\x00-\x7f]/.test(maybe.word))) continue
    if (SERVED.test(`${front} ${text}`)) { out.push({ about: 'picture', front: shows, back: '', note: 'The pack calls its picture a serving suggestion', look: false }); continue }
    out.push({ about: 'picture', front: shows, back: '', note: `We did not find ${food} in the part of the list we read`, look: true })
  }
  return out
}
