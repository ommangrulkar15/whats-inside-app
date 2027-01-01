// How sure we are of each result. The same rules run a second time, without the words the camera read badly.
// A result that is still the same was read clearly. Anything else is for the person to check.
import { details, weight } from './details.ts'
import { addsUp, ALLERGENS, checkAll, flatLabel, HEAD, readNutrition, type Nutrition } from './engine.ts'

export type Level = 'clear' | 'check' | 'none'
export type Read = { source: string; text: string; nut: Nutrition; weak?: string[]; partly?: boolean; checked?: boolean; useBy?: string; dateHow?: string; dateBy?: string; mrp?: number; batch?: string; grams?: number }
export const SAYS: Record<Level, string> = { clear: 'Read clearly', check: 'Please check', none: 'Not found' }

const key = (t: string) => t.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, '')
/** A word with one letter this unsure is not "read clearly". See the README for how it was measured. */
export const SURE = 80
/** A lone "g" says nothing: a table holds ten of them, and one is always faint. Every look at the photos gives its words and how sure their weakest letter is. */
export function doubtful(looks: [word: string, sure: number][][]): string[] {
  const seen = new Map<string, { most: number; well: number }>()
  for (const look of looks) {
    const here = new Map<string, [number, number]>()
    for (const [w, sure] of look) { const k = key(w); if (!/\d|\p{L}{3}/u.test(k)) continue; const n = here.get(k) ?? [0, 0]; here.set(k, [n[0] + 1, n[1] + +(sure >= SURE)]) }
    for (const [k, [all, well]] of here) { const o = seen.get(k) ?? { most: 0, well: 0 }; seen.set(k, { most: Math.max(o.most, all), well: Math.max(o.well, well) }) }
  }
  return [...seen].filter(([, o]) => o.well < o.most).map(([k]) => k)
}
export function levels(p: Read) {
  const ours = p.source === 'photo' && !p.checked, weak = new Set(ours ? p.weak : []), text = weak.size ? p.text.replace(/\S+/g, (w) => (weak.has(key(w)) ? '' : w)) : p.text
  const d = weak.size ? details(text) : undefined, nut = weak.size ? readNutrition(text) : p.nut, sum = addsUp(p.nut)
  const same = (v: unknown, again: unknown, odd = false): Level => (v === undefined ? 'none' : ours && (odd || (d !== undefined && v !== again)) ? 'check' : 'clear')
  const finds = checkAll(p.text, ALLERGENS), still = new Map(checkAll(text, ALLERGENS).map((f) => [f.avoid, f.kind]))
  const each = Object.fromEntries(Object.keys(p.nut).map((k) => [k, same(p.nut[k as keyof Nutrition], nut[k as keyof Nutrition], sum === false)])) as Partial<Record<keyof Nutrition, Level>>, all = Object.values(each)
  const doubt = new Set(finds.filter((f) => f.kind === 'unsure' || still.get(f.avoid) !== f.kind).map((f) => f.avoid))
  return {
    /** the groups somebody should look at */ doubt, list: (!HEAD.test(p.text) && !flatLabel(p.text).items.length ? 'none' : ours && p.partly ? 'check' : 'clear') as Level,
    allergy: (!finds.length ? 'none' : doubt.size ? 'check' : 'clear') as Level,
    table: (!all.length ? 'none' : all.includes('check') ? 'check' : 'clear') as Level, nut: each,
    useBy: p.dateBy === 'you' ? 'clear' as Level : same(p.useBy, d?.useBy?.iso, p.dateHow === 'order'), mrp: same(p.mrp, d?.mrp), batch: same(p.batch, d?.batch), grams: same(p.grams, d && weight(text)?.grams),
  }
}
/** Only for what the camera read and nobody compared yet. Packs from before we kept this get no label: we do not know. */
export const levelsOf = (p: Read) => (p.source === 'photo' && p.checked === false && p.weak ? levels(p) : undefined)
