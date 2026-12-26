// Everything is kept in this browser's own database, on this phone. One row per pack, so a change never rewrites every photo.
type Row = { id: string }
export type Kept<P extends Row, R> = { packs: P[]; rest: R }
const NAME = 'whats-inside-app'
const ask = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
let db: Promise<IDBDatabase> | undefined
const open = () => (db ??= new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open(NAME, 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('packs', { keyPath: 'id' }); r.result.createObjectStore('rest') }
  r.onsuccess = () => { r.result.onclose = () => { db = undefined }; ok(r.result) }; r.onerror = () => { db = undefined; no(r.error) }
}))
/** One step that is saved as a whole or not at all. */
async function step(work: (packs: IDBObjectStore, rest: IDBObjectStore) => void) {
  const t = (await open()).transaction(['packs', 'rest'], 'readwrite'), done = new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error) })
  work(t.objectStore('packs'), t.objectStore('rest')); return done
}
/** Some browsers now and then never answer the first time, so ask again instead of waiting forever. */
export const read = () => soon().catch(() => { db = undefined; return soon() })
const soon = () => Promise.race([all(), new Promise<never>((_, no) => setTimeout(() => no(new Error('no answer')), 4000))])
/** What is saved, exactly as it is. Nothing is checked here. */
async function all(): Promise<{ packs: unknown[]; rest: unknown; old?: string }> {
  const t = (await open()).transaction(['packs', 'rest']), r = t.objectStore('rest')
  const [packs, rest, old] = await Promise.all([ask(t.objectStore('packs').getAll()), ask(r.get('state')), ask(r.get('damaged'))])
  return { packs, rest, old }
}
/** Only rows that changed since `was` are written. `order` keeps the shelf in the order people left it. */
export const write = <P extends Row, R extends object>(was: P[], now: Kept<P, R>) => step((packs, rest) => {
  const before = new Map(was.map((p) => [p.id, p])), ids = new Set(now.packs.map((p) => p.id))
  for (const p of now.packs) if (before.get(p.id) !== p) packs.put(p)
  for (const id of before.keys()) if (!ids.has(id)) packs.delete(id)
  rest.put({ ...now.rest, order: now.packs.map((p) => p.id) }, 'state')
})
/** Data that did not open is put aside as text, so a fresh start never writes over it. */
export const putAside = (old: string) => step((packs, rest) => { rest.put(old, 'damaged'); packs.clear(); rest.delete('state') })
export const dropOld = () => step((_, rest) => { rest.delete('damaged') })
