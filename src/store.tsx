import { createContext, useContext, useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react'
import { addDays, daysLeft, eatRow, logFrom, newRow, stamp, todayIso, trim, type Did } from './engine.ts'
import { isSample, type Eaten, type Log, type Pack, type Person } from './data.ts'
import { dropOld, putAside, read, write } from './db.ts'
import { opened } from './saved.ts'

export type State = { packs: Pack[]; people: Person[]; eaten: Eaten[]; /** what happened, newest first */ log: Log[]; theme: 'light' | 'dark'; size: 1 | 1.15 | 1.3; started: boolean; /** has seen, or skipped, the guide */ toured?: boolean; /** packs past their date that are still here, and the day someone said so */ kept?: Record<string, string>; /** would they buy it again: their own answer, by name of the pack */ buy?: Record<string, 'yes' | 'no'>; /** false: never look a barcode up by itself */ lookup?: boolean; /** true: said yes to sending a front photo. false: switched off. Nothing: asked before the first photo */ ai?: boolean; /** also said yes to sending the words of the back. An older yes was for the photo alone */ aiWords?: boolean; undo?: { label: string; state: State } }
export type Action =
  | { t: 'pack'; pack: Pack } | { t: 'gone'; id: string; label: string; why: Did } | { t: 'back'; id: string } | { t: 'person'; person: Person } | { t: 'unperson'; id: string }
  | { t: 'eat'; entry: Eaten } | { t: 'uneat'; id: string } | { t: 'set'; patch: Partial<State> } | { t: 'feel'; id: string; feel?: 'fine' | 'bad' } | { t: 'buy'; name: string; v?: 'yes' | 'no' } | { t: 'sample'; add?: Pick<State, 'packs' | 'people' | 'eaten' | 'log'> } | { t: 'open'; state: State } | { t: 'undo' } | { t: 'wipe' }

/** Colours and text size are kept apart, so the first screen can use them before the rest has loaded. */
const LOOK = 'whats-inside-look'
export const empty: State = { packs: [], people: [], eaten: [], log: [], theme: 'light', size: 1, started: false }
const put = <T extends { id: string }>(l: T[], x: T) => (l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [x, ...l])
const drop = <T extends { id: string }>(l: T[], id: string) => l.filter((x) => x.id !== id)
const event = (did: Did, p: Pack, was?: Pack): Log => ({ ...newRow(p, stamp()), id: `${did}-${p.id}-${Date.now()}`, did, was })

const plain = (name: string) => name.toLowerCase().trim()
/** What someone said about buying this again. A new pack with the same name brings it back. */
export const said = (s: State, name: string) => s.buy?.[plain(name)]
function reduce(s: State, a: Action): State {
  const base = { ...s, undo: undefined }
  switch (a.t) {
    case 'pack': return { ...base, packs: put(s.packs, a.pack), log: s.packs.some((p) => p.id === a.pack.id) ? s.log : trim([newRow(a.pack, stamp()), ...s.log]), started: true }
    case 'gone': { const was = s.packs.find((p) => p.id === a.id); if (!was) return s; return { ...base, packs: drop(s.packs, a.id), log: trim([event(a.why, was, was), ...s.log]), undo: { label: a.label, state: base } } }
    case 'back': { const was = s.log.find((l) => l.pack === a.id && l.was)?.was; if (!was || s.packs.some((p) => p.id === a.id)) return s; return { ...base, packs: [was, ...s.packs], log: trim([event('back', was), ...s.log.map((l) => (l.pack === a.id ? { ...l, was: undefined } : l))]) } }
    case 'person': return { ...base, people: s.people.some((p) => p.id === a.person.id) ? put(s.people, a.person) : [...s.people, a.person] }
    case 'unperson': return { ...base, people: drop(s.people, a.id), undo: { label: `${s.people.find((p) => p.id === a.id)?.name} removed`, state: base } }
    case 'eat': return { ...base, eaten: put(s.eaten, a.entry), log: trim([eatRow(a.entry, stamp()), ...s.log]) }
    case 'uneat': return { ...base, eaten: drop(s.eaten, a.id), log: s.log.filter((l) => l.eat !== a.id), undo: { label: 'Removed from that day', state: base } }
    case 'set': return { ...s, ...a.patch }
    case 'feel': return { ...base, eaten: s.eaten.map((e) => (e.id === a.id ? { ...e, feel: a.feel } : e)) }
    case 'buy': { const { [plain(a.name)]: _, ...buy } = s.buy ?? {}; return { ...base, buy: a.v ? { ...buy, [plain(a.name)]: a.v } : buy } }
    // the sample kitchen goes in beside what is here, and comes out again without touching it
    case 'sample': {
      const packs = s.packs.filter((p) => !isSample(p)), people = s.people.filter((p) => !isSample(p)), ours = (id?: string) => !!id?.startsWith('s-') && !packs.some((p) => p.id === id), eaten = s.eaten.filter((e) => !ours(e.pack)), log = s.log.filter((l) => !ours(l.pack))
      if (!a.add) return { ...base, packs, people, eaten, log, undo: { label: 'Sample kitchen cleared', state: base } }
      const more = <T extends { id: string }>(l: T[], x: T[]) => [...l, ...x.filter((i) => !l.some((j) => j.id === i.id))]
      return { ...base, packs: more(packs, a.add.packs), people: more(people, a.add.people), eaten: more(eaten, a.add.eaten), log: trim(more(log, a.add.log)), started: true }
    }
    case 'open': return { ...a.state, theme: s.theme, size: s.size }
    case 'undo': return s.undo ? s.undo.state : s
    case 'wipe': return { ...empty, theme: s.theme, size: s.size }
  }
}
/** Saved data that could not be opened. It is kept as it was, never written over with an empty kitchen. */
let held: string | null = null, hold = false, tabs: BroadcastChannel | undefined
export const damaged = () => held
/** The browser will not open or save anything, for example in a private window. */
export const blocked = () => hold && !held
/** Called once the old data is in a file: from here on new things are saved again. */
export const release = () => { hold = false }
export const forget = () => { held = null; hold = false; void dropOld().catch(() => {}) }
const looks = (): Partial<State> => { try { const l = JSON.parse(localStorage.getItem(LOOK) ?? '{}'); return { theme: l.theme === 'dark' ? 'dark' : 'light', size: [1, 1.15, 1.3].includes(l.size) ? l.size : 1 } } catch { return {} } }
/** Opens the kitchen before the first screen is drawn. */
export async function load(): Promise<State> {
  const look = { ...empty, ...looks() }
  try {
    const raw = await read(), s = opened(raw)
    held = raw.old ?? null
    if (s) return { ...look, ...s }
    held = [raw.old, JSON.stringify({ packs: raw.packs, ...(raw.rest as object) })].filter(Boolean).join('\n')
    // if it cannot be put aside, leave it alone and save nothing over it
    await putAside(held).catch(() => { hold = true })
  } catch { hold = true }
  return look
}
const Ctx = createContext<{ s: State; d: Dispatch<Action>; full: boolean }>(null!)
export const useStore = () => useContext(Ctx)
const look = (s: State) => { document.documentElement.dataset.theme = s.theme; document.documentElement.style.setProperty('--k', String(s.size)); try { localStorage.setItem(LOOK, JSON.stringify({ theme: s.theme, size: s.size })) } catch { /* only the colours are forgotten */ } }
export function Store({ first, children }: { first: State; children: ReactNode }) {
  const [s, d] = useReducer(reduce, first), [full, setFull] = useState(hold), [again, setAgain] = useState(0), saved = useRef(first), line = useRef(Promise.resolve())
  useEffect(() => look(s), [s.theme, s.size])
  // one save at a time, always the newest kitchen
  const now = useRef(s); now.current = s
  useEffect(() => {
    if (s === saved.current) return
    if (hold) return setFull(true)
    line.current = line.current.then(async () => {
      const x = now.current, was = saved.current
      if (x === was || same(x, was)) return
      const { undo: _, theme: _t, size: _s, packs, ...rest } = x
      try { await write(was.packs, { packs, rest }); saved.current = x; setFull(false); tabs?.postMessage(1); if (x.started || x.people.length) void navigator.storage?.persist?.() } catch { setFull(true); if (again < 3) setTimeout(() => setAgain(again + 1), 3000) }
    })
  }, [s, again])
  // the app open twice: the other one saved something, so take it over instead of writing the old kitchen back
  useEffect(() => {
    const c = tabs = new BroadcastChannel('whats-inside-app')
    c.onmessage = async () => { const x = opened(await read()); if (!x) return; const state = { ...now.current, undo: undefined, ...x }; saved.current = state; d({ t: 'open', state }) }
    return () => c.close()
  }, [])
  return <Ctx.Provider value={{ s, d, full }}>{children}</Ctx.Provider>
}
const same = (a: State, b: State) => (['packs', 'people', 'eaten', 'log', 'started', 'kept', 'buy', 'lookup', 'ai', 'aiWords', 'toured'] as const).every((k) => a[k] === b[k])

/** The day a pack should be used by: its printed date, or sooner once opened. */
export function endDay(p: Pack): string | undefined {
  const open = p.openedOn && p.openDays ? addDays(p.openedOn, p.openDays) : undefined
  return open && p.useBy ? (open < p.useBy ? open : p.useBy) : open ?? p.useBy
}
export const left = (p: Pack) => { const e = endDay(p); return e === undefined ? undefined : daysLeft(e) }
export const byDate = (a: Pack, b: Pack) => (left(a) ?? 9e9) - (left(b) ?? 9e9)
/** A printed day in words. When only a month was printed, only the month is shown. */
export const printedDay = (iso: string, month?: boolean) => month ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
export const day = (iso: string, long = false) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: long ? 'long' : 'short', ...(long ? { weekday: 'long' } : {}), ...(iso.slice(0, 4) !== todayIso().slice(0, 4) ? { year: 'numeric' } : {}) } as Intl.DateTimeFormatOptions)
