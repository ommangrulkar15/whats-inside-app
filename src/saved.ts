import type { Eaten, Log, Pack, Person } from './data.ts'
import { GROUPS, logFrom, trim } from './engine.ts'

export type Kitchen = { packs: Pack[]; people: Person[]; eaten: Eaten[]; log: Log[]; started: boolean; kept?: Record<string, string>; buy?: Record<string, 'yes' | 'no'>; lookup?: boolean; ai?: boolean; aiWords?: boolean; toured?: boolean }
const DID = new Set<string>([...GROUPS.scanned, ...GROUPS.eaten, ...GROUPS.removed, 'back'])
const obj = (x: any) => x && typeof x === 'object' && !Array.isArray(x), str = (x: any, ...k: string[]) => obj(x) && k.every((y) => typeof x[y] === 'string'), all = (l: any, ok: (x: any) => boolean) => Array.isArray(l) && l.every(ok)
const nums = (n: any) => obj(n) && Object.values(n).every((v) => v === undefined || typeof v === 'number')
const pack = (p: any) => str(p, 'id', 'name', 'text', 'source', 'added') && nums(p.nut) && (['useBy', 'img', 'back', 'food', 'front', 'says', 'openedOn', 'madeOn', 'batch', 'licence', 'code', 'barcode', 'care', 'unitPrice', 'near'] as const).every((k) => p[k] === undefined || typeof p[k] === 'string') && nums({ a: p.mrp, b: p.paid }) && (p.web === undefined || p.web === null || (str(p.web, 'name', 'text') && nums(p.web.nut)))
const person = (p: any) => str(p, 'id', 'name') && all(p.avoids, (a) => typeof a === 'string')
const eaten = (e: any) => str(e, 'id', 'name', 'day', 'amount') && nums(e.nut)
const row = (l: any) => str(l, 'id', 'at', 'name') && DID.has(l.did) && (l.was === undefined || pack(l.was))
const buys = (b: any): Record<string, 'yes' | 'no'> | undefined => obj(b) ? Object.fromEntries(Object.entries(b).filter(([, v]) => v === 'yes' || v === 'no')) as Record<string, 'yes' | 'no'> : undefined
/** A kitchen from a file or the database, or null when any part of it is not what we wrote. An avoid list with a hole in it must never look complete. */
export function check(x: any): Omit<Kitchen, 'started' | 'kept'> | null {
  if (!obj(x) || !all(x.packs, pack) || !all(x.people, person) || !all(x.eaten, eaten) || (x.log !== undefined && !all(x.log, row))) return null
  return { buy: buys(x.buy), packs: x.packs, people: x.people, eaten: x.eaten, log: x.log ? trim(x.log) as Log[] : logFrom(x.packs, x.eaten) }
}
/** What the database holds. An empty one is a first visit, not damage. */
export function opened({ packs, rest }: { packs: unknown[]; rest: unknown }): Partial<Kitchen> | null {
  if (rest === undefined && !packs.length) return {}
  const r = rest as any, k = check({ ...r, packs }); if (!k) return null
  const at = new Map<string, number>((Array.isArray(r.order) ? r.order : []).map((id: string, i: number) => [id, i]))
  return { ...k, log: r.log, packs: k.packs.sort((a, b) => (at.get(a.id) ?? -1) - (at.get(b.id) ?? -1)), started: !!r.started, toured: r.toured ? true : undefined, lookup: r.lookup === false ? false : undefined, ai: typeof r.ai === 'boolean' ? r.ai : undefined, aiWords: r.aiWords === true ? true : undefined, kept: obj(r.kept) ? r.kept : undefined }
}
