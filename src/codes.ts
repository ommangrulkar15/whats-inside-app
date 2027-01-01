// Barcode numbers: the short UPC-E made whole, and what the free public list said, kept on this phone so the same pack is not asked about again.
import type { WebPack } from './read.ts'

const ok = (c: string) => [...c].reverse().reduce((s, x, i) => s + +x * (i % 2 ? 3 : 1), 0) % 10 === 0
/** UPC-E leaves out the zeros of a UPC-A. Its last digit belongs to the long number. Eight digits can also be an EAN-8, so without `short` only a number that fails as one is opened. */
export function full(code: string, short = false): string {
  if (!/^[01]\d{7}$/.test(code) || (!short && ok(code))) return code
  const [n, a, b, c, d, e, z] = code, body = z < '3' ? `${a}${b}${z}0000${c}${d}${e}` : z === '3' ? `${a}${b}${c}00000${d}${e}` : z === '4' ? `${a}${b}${c}${d}00000${e}` : `${a}${b}${c}${d}${e}0000${z}`, long = n + body + code[7]
  return ok(long) ? long : code
}

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Kept = Record<string, { at: number; web: WebPack | null }>
/** The list changes slowly, but a missing pack may be added tomorrow. */
const KEY = 'whats-inside-codes', DAY = 864e5, KEEP = { found: 30 * DAY, none: DAY }, MOST = 200
const read = (b: Box): Kept => { try { const k = JSON.parse(b.getItem(KEY) ?? '{}'); return k && typeof k === 'object' ? k : {} } catch { return {} } }
/** undefined: ask the list. null: it said "not here" less than a day ago. */
export const known = (code: string, now = Date.now(), b: Box = localStorage): WebPack | null | undefined => { const k = read(b)[code]; return k && now - k.at < (k.web ? KEEP.found : KEEP.none) ? k.web : undefined }
export function learn(code: string, web: WebPack | null, now = Date.now(), b: Box = localStorage) {
  const all = Object.entries({ ...read(b), [code]: { at: now, web } }).sort((x, y) => y[1].at - x[1].at).slice(0, MOST)
  try { b.setItem(KEY, JSON.stringify(Object.fromEntries(all))) } catch { /* no room: it is asked again next time */ }
}
export const unlearn = (b: Box = localStorage) => { try { b.removeItem(KEY) } catch { /* nothing was kept */ } }
