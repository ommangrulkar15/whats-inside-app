import { animate, motion, useMotionValue, useReducedMotion, type HTMLMotionProps } from 'motion/react'
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Check, Eye, Minus, X } from 'lucide-react'
import { ALLERGENS, checkAll, clash, dietCheck, noWarning, unclear, type Diet, type Find, type Mark } from './engine.ts'
import { asFlavour } from './claims.ts'
import { SAYS, type Level } from './level.ts'
import { day, endDay, left, printedDay } from './store.tsx'
import type { Pack, Person } from './data.ts'

export type View = 'home' | 'people' | 'guest' | 'word' | 'print' | 'scan' | 'result' | 'food' | 'compare' | 'settings' | 'search' | 'person' | 'history'
export type Nav = { go: (v: View, p?: Record<string, string>) => void; back: () => void; sheet: (title: string, body: ReactNode) => void; close: () => void; say: (t: string) => void; /** shows what each button does, on the real screen */ guide: () => void }
export const NavCtx = createContext<Nav>(null!)
export const useNav = () => useContext(NavCtx)
/** One timing for the whole app: things arrive gently and leave quickly, so the old never stands in the way of the new. */
export const ARRIVE = { duration: 0.26, ease: [0.23, 1, 0.32, 1] } as const, LEAVE = { duration: 0.13, ease: [0.4, 0, 1, 1] } as const
/** Where a pack was tapped. The next screen starts from there. */
export const lift: { box?: DOMRect; at: number } = { at: 0 }
export const lifted = () => performance.now() - lift.at < 900 && !matchMedia('(prefers-reduced-motion: reduce)').matches
export const uid = () => Math.random().toString(36).slice(2, 10)
export const buzz = (ms: number | number[] = 10) => { navigator.vibrate?.(ms) }

export const Btn = ({ kind = 'main', className = '', ...p }: HTMLMotionProps<'button'> & { kind?: 'main' | 'edge' | 'quiet' | 'lime' | 'bad' }) =>
  <motion.button type="button" whileTap={{ scale: 0.97 }} className={`btn ${kind} ${className}`} {...p} />
export const Round = ({ label, ...p }: HTMLMotionProps<'button'> & { label: string }) => <motion.button type="button" whileTap={{ scale: 0.92 }} className="round" aria-label={label} {...p} />

export function Img({ p, className = '' }: { p: { img?: string; name: string }; className?: string }) {
  const [bad, setBad] = useState<string>()
  return p.img && bad !== p.img ? <img loading="lazy" decoding="async" onError={() => setBad(p.img)} className={`pk ${className}`} src={p.img} alt="" draggable={false} data-own={!p.img.startsWith('img/') || undefined} /> : <span className={`pk blank ${className}`} aria-hidden>{p.name.slice(0, 1).toUpperCase()}</span>
}
export function Switch({ on, set, label, note }: { on: boolean; set: (v: boolean) => void; label: string; note?: string }) {
  return <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => { buzz(); set(!on) }}><span><b>{label}</b>{note && <small>{note}</small>}</span><i><motion.u layout transition={{ type: 'spring', stiffness: 600, damping: 36 }} /></i></button>
}
export function Seg<T extends string | number>({ of, on, set, label }: { of: [T, string][]; on: T; set: (v: T) => void; label: string }) {
  const id = useId()
  return <div className="seg" role="group" aria-label={label}>{of.map(([v, t]) => <button type="button" key={v} aria-pressed={v === on} onClick={() => { buzz(); set(v) }}>{v === on && <motion.i layoutId={id} transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}<span>{t}</span></button>)}</div>
}
/** Springs back a little too far when it is chosen, so the finger feels it. */
export const Chip = ({ on, set, children }: { on: boolean; set: () => void; children: ReactNode }) => <motion.button type="button" whileTap={{ scale: 0.92 }} transition={{ type: 'spring', stiffness: 600, damping: 14 }} aria-pressed={on} className="chip" onClick={() => { buzz(); set() }}>{children}</motion.button>

export function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null), y = useMotionValue(0), id = useId(), still = useReducedMotion()
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null
    ref.current?.focus()
    return () => was?.focus?.()
  }, [])
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
    if (e.key !== 'Tab' || !ref.current) return
    const f = [...ref.current.querySelectorAll<HTMLElement>('button,input,textarea,a[href]')].filter((x) => !x.hasAttribute('disabled'))
    const a = f[0], z = f.at(-1)
    if (e.shiftKey && (document.activeElement === a || document.activeElement === ref.current)) { e.preventDefault(); z?.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a?.focus() }
  }
  return <motion.div className="dim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
    <motion.div ref={ref} className="sheet" role="dialog" aria-modal aria-labelledby={id} tabIndex={-1} onKeyDown={key} style={{ y }}
      initial={{ y: still ? 0 : '100%' }} animate={{ y: 0 }} exit={{ y: still ? 0 : '100%', transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}>
      <motion.div className="grab" onPan={(_, i) => y.set(Math.max(0, i.offset.y))} onPanEnd={(_, i) => (i.offset.y > 90 || i.velocity.y > 500 ? onClose() : animate(y, 0, { type: 'spring', stiffness: 400, damping: 36 }))} aria-hidden><i /></motion.div>
      <header><h2 id={id}>{title}</h2><Round label="Close" onClick={onClose}><X /></Round></header>
      <div className="body">{children}</div>
    </motion.div>
  </motion.div>
}

/** Lime glass only when the words are printed on the pack. */
export function Lens({ above, word, below, printed = true }: { above: string; word: string; below: string; printed?: boolean }) {
  const still = useReducedMotion()
  return <motion.div className={`lens ${printed ? '' : 'plain'}`} initial={still ? { opacity: 0 } : { scale: 0.12, x: -90, y: 70, opacity: 0 }} animate={{ scale: 1, x: 0, y: 0, opacity: 1 }} transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 22, delay: 0.18 }}>
    <i /><div><span>{above}</span><strong data-long={word.length > 6 || undefined} data-xl={word.length > 11 || undefined}>{word}</strong><span>{below}</span></div>
  </motion.div>
}

export type Tone = 'bad' | 'warn' | 'plain'
/** `flag` means something needs a look: a printed word, or the mark against what they eat. */
export type Row = { person: Person; finds: Find[]; tone: Tone; text: string; diet: Diet | null; flag: boolean }
export type Verdict = { title: string; tone: Tone; rows: Row[]; lens: { above: string; word: string; below: string; printed: boolean } }
const list = (a: string[]) => (a.length < 2 ? a[0] ?? '' : a.slice(0, -1).join(', ') + ' and ' + a.at(-1))
const low = (s: string) => s.toLowerCase()

/** Why we are not sure: the word itself is unclear, or the start of its warning is hidden in a fold. */
const doubt = (f: Find) => f.away ? `Look again: “${f.word}” is printed, but not in the ingredients we read` : f.cut ? `Look again: “${f.word}” stands in a warning that is cut off` : `Look again: “${f.word}” may mean ${low(f.avoid)}`
const EATING = { all: '', vegegg: 'eats veg and egg', veg: 'eats veg only', vegan: 'eats vegan' }

/** How sure we are of one result: never by colour alone. */
export const Sure = ({ l }: { l?: Level }) => l ? <u className="sure" data-l={l}>{l === 'clear' ? <Check aria-hidden /> : l === 'check' ? <Eye aria-hidden /> : <Minus aria-hidden />}{SAYS[l]}</u> : null
/** The printed mark. Always put its words beside it. */
export const MarkIcon = ({ mark, sign = '?' }: { mark?: Mark; sign?: string }) => <svg className="mk" viewBox="0 0 24 24" aria-hidden>{mark ? <rect x="1.25" y="1.25" width="21.5" height="21.5" rx="2" fill="#fff" stroke={mark === 'veg' ? '#0a7a2f' : '#7a3b12'} strokeWidth="2.5" /> : <rect x="1.25" y="1.25" width="21.5" height="21.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />}
  {mark === 'veg' ? <circle cx="12" cy="12" r="5.6" fill="#0a7a2f" /> : mark === 'nonveg' ? <path d="M12 5.8 18.4 17.2H5.6Z" fill="#7a3b12" /> : <text x="12" y="16.8" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor">{sign}</text>}</svg>
/** What we may say about the mark. It is a fact about the pack, never an all-clear. */
export function markSays(p: Pack): { title: string; note: string; odd?: boolean } {
  const odd = clash(p), where = p.source === 'sample' || p.img?.startsWith('img/') ? 'Printed on the front of the pack' : p.markPic ? 'We saw it in your photo. Tap if it is wrong' : 'You saw it on the pack'
  if (odd) return { odd: true, title: 'Look again at the mark', note: `The mark is veg, but “${odd.word}” is printed in the ingredients` }
  if (p.mark === 'veg') return { title: 'Veg', note: where }
  if (p.mark === 'nonveg') return { title: checkAll(p.text, ['Egg'])[0]?.kind === 'contains' ? 'Non-veg, has egg' : 'Non-veg', note: where }
  if (p.noMark === 'notneeded') return { title: 'No mark needed', note: 'Plain milk does not have to print one' }
  if (p.noMark === 'notfound') return { title: 'No veg mark found', note: 'You looked at the front. We will not guess' }
  return { title: 'Veg mark not checked', note: p.source === 'photo' ? 'We did not find it in your photos. Tap to add it' : 'Look at the front of the pack, then tap here' }
}

/** The allergy words of a pack in one line, for nobody in particular. */
export const allergyLine = (text: string) => {
  const f = checkAll(text, ALLERGENS), only = f.filter((x) => asFlavour(text, x.avoid)), of = (k: Find['kind'], say: string) => { const w = [...new Set(f.filter((x) => x.kind === k && !only.includes(x)).map((x) => low(x.avoid)))]; return w.length ? `${say} ${list(w)}` : '' }
  return [of('contains', 'Contains'), of('may', 'May contain'), only.length ? `“${list([...new Set(only.map((x) => x.word))])}” is printed as a flavour` : '', of('unsure', 'Look again, it may say')].filter(Boolean).join('. ')
}
/** Someone here avoids something, the camera read these words, and nobody has compared them with the pack yet. */
export const mustCompare = (p: Pack, people: Person[]) => p.checked === false && p.text.trim().length > 0 && people.some((x) => x.avoids.length > 0)
/** The word from the printed "Contains …" line where there is one, or else from the ingredients. */
const stated = (text: string, f: Find) => { const line = [...text.matchAll(/(?<!may )(?<!may also )\bcontains?\b:?([^.\n]*)/gi)].map((m) => checkAll(m[0], [f.avoid])[0]).find((x) => x?.kind === 'contains'); return line ? { above: 'Contains', word: line.word } : { above: 'In the ingredients', word: f.word } }
/** One place decides what a result says. It never says a pack is safe. */
export function judge(p: Pack, people: Person[]): Verdict {
  const v = verdict(p, people), you = (t: string) => t.replace(/\bwhat Me avoids\b/, 'what you avoid').replace(/\bMe avoids\b/g, 'You avoid').replace(/\bMe eats\b/g, 'You eat').replace(/\bfor Me\b/g, 'for you').replace(/^Me: /, 'You: ')
  return people.some((x) => x.name === 'Me') ? { ...v, title: you(v.title), rows: v.rows.map((r) => ({ ...r, text: you(r.text) })) } : v
}
function verdict(p: Pack, people: Person[]): Verdict {
  const web = p.source === 'web', typed = p.source === 'typed', where = web ? 'in the web listing' : typed ? 'typed by you' : 'printed on the pack', real = !web && !typed, has = p.text.trim().length > 0
  // a word in the warning sentence that we cannot make sense of could be the one that matters
  const blur = unclear(p.text)[0], part = !!p.partly && p.checked === false, lost = part ? '. We could not read all of it. Please check the pack' : blur ? `. We could not make out “${blur}” in the warning. Please check the pack` : p.source === 'photo' && p.checked === false && noWarning(p.text) ? '. We did not see an allergy line in your photos. Please look for one on the pack' : ''
  const allergy = (person: Person): Omit<Row, 'diet' | 'flag'> => {
    const finds = checkAll(p.text, person.avoids), top = finds[0]
    // the free list names something the photo did not show: never stay silent about that
    const other = !top && has && p.web ? checkAll(p.web.text, person.avoids)[0] : undefined
    if (other) return { person, finds, tone: 'warn', text: `${person.name} avoids ${low(other.avoid)}. We did not read it on your pack, but the free public list ${other.kind === 'may' ? 'says it may contain' : 'names'} “${other.word}” for this barcode. Check the pack` }
    if (!has) return { person, finds, tone: 'warn', text: `${person.name}: no ingredients to check yet` }
    if (!person.avoids.length) return { person, finds, tone: 'plain', text: `${person.name} avoids nothing yet` }
    if (!top && lost) return { person, finds, tone: 'warn', text: `${person.name}${lost.replace('. We', ': we')}` }
    if (!top && p.checked === false) return { person, finds, tone: 'warn', text: `${person.name}: nothing found, but check the words first` }
    if (!top) return { person, finds, tone: web ? 'warn' : 'plain', text: web ? `${person.name}: not in the listing. Check the pack` : `${person.name}: nothing found in the words we read` }
    const un = top.kind === 'unsure' ? undefined : finds.find((f) => f.kind === 'unsure'), odd = un ? `. ${doubt(un)}` : lost
    const by = (k: Find['kind']) => finds.filter((f) => f.kind === k).map((f) => low(f.avoid))
    const may = finds.some((f) => f.kind === 'may') ? `May contain ${list([...new Set(finds.filter((f) => f.kind === 'may').map((f) => f.word))])}` : ''
    if (top.kind === 'contains') return { person, finds, tone: 'bad', text: `${person.name} avoids ${list(by('contains'))}. ${finds.filter((f) => f.kind === 'contains').every((f) => asFlavour(p.text, f.avoid)) ? `“${top.word}” is printed as a flavour` : ''}${may ? may + ' too' : ''}`.replace(/\.? ?$/, '') + odd }
    if (top.kind === 'may') return { person, finds, tone: 'warn', text: `${may}. ${person.name} avoids ${list(by('may'))}${odd}` }
    return { person, finds, tone: 'warn', text: top.cut ? `${person.name} avoids ${low(top.avoid)}. ${doubt(top)}${odd}` : `${doubt(top)}${odd}` }
  }
  const rows = people.map((person): Row => {
    const r = allergy(person), diet = dietCheck(p, person.eats)
    const seen = r.finds.length > 0 || r.text.includes('the free public list') || ((!!lost || p.checked === false) && has && person.avoids.length > 0)
    if (!diet) return { ...r, diet, flag: seen }
    const eats = EATING[person.eats!], own = `${person.name} ${eats}. ${diet.text}`, more = diet.kind === 'ok' ? '' : diet.kind === 'no' ? `. ${eats[0].toUpperCase() + eats.slice(1)}. ${diet.text}` : `. ${diet.text}`
    return { ...r, diet, flag: seen || diet.tone !== 'plain', tone: r.tone === 'bad' || diet.tone === 'bad' ? 'bad' : r.tone === 'warn' || diet.tone === 'warn' ? 'warn' : 'plain', text: !seen && has && (diet.tone !== 'plain' || !person.avoids.length) ? own : r.text + more }
  })
  // allergies first, then what they choose to eat, then the rest
  const rank = (r: Row) => (r.finds.length ? (r.finds[0].kind === 'contains' ? 0 : 1) : { bad: 2, warn: 3, plain: 4 }[r.tone])
  rows.sort((a, b) => rank(a) - rank(b))
  const kind = (k: Diet['kind']) => rows.filter((r) => r.diet?.kind === k).map((r) => r.person.name), no = kind('no'), word = rows.find((r) => r.diet?.kind === 'no' && r.diet.word)?.diet!.word ?? rows.find((r) => r.diet?.tone === 'warn' && r.diet.word)?.diet!.word
  const all = rows.flatMap((r) => r.finds.map((f) => ({ f, who: r.person.name })))
  const bad = all.filter((x) => x.f.kind === 'contains'), may = all.filter((x) => x.f.kind === 'may'), un = all.filter((x) => x.f.kind === 'unsure')
  const who = (x: typeof all) => list([...new Set(x.map((y) => y.who))]), n = left(p), e = endDay(p), late = n !== undefined && n < 0
  const also = (x: typeof all) => { const l = no.filter((y) => !x.some((z) => z.who === y)); return l.length ? `. Not for ${list(l)}` : '' }
  const dated = () => e ? { above: p.openedOn && e !== p.useBy ? 'Opened, use by' : 'Use by', word: e === p.useBy ? (p.useByMonth ? printedDay(e, true) : day(e)) : day(e), below: p.dateBy === 'you' || typed ? 'typed by you' : p.dateHow === 'order' ? 'is this right?' : p.dateHow === 'sum' ? 'worked out' : where, printed: real && p.dateBy !== 'you' && !p.dateHow && e === p.useBy } : { above: 'Use by', word: '?', below: 'not read yet', printed: false }
  if (bad[0]) return { rows, tone: 'bad', title: `Not for ${list([...new Set([...bad.map((x) => x.who), ...no])])}${late ? ', and it is past its date' : ''}`, lens: { ...stated(p.text, bad[0].f), below: where, printed: real } }
  if (may[0]) return { rows, tone: no.length ? 'bad' : 'warn', title: `Warning for ${who(may)}${late ? ', and it is past its date' : ''}${also(may)}`, lens: { above: 'May contain', word: may[0].f.word, below: where, printed: real } }
  if (un[0]) return { rows, tone: no.length ? 'bad' : 'warn', title: `Look at one word for ${who(un)}${also(un)}`, lens: un[0].f.away ? { above: 'Printed elsewhere', word: un[0].f.word, below: 'check the pack', printed: false } : un[0].f.cut ? { above: 'Cut-off warning', word: un[0].f.word, below: 'check the pack', printed: false } : { above: 'Is this word', word: un[0].f.word, below: 'what it says?', printed: false } }
  const seen = word && { above: rows.some((r) => r.diet?.word === word && r.diet.kind === 'check') ? 'May contain' : 'In the ingredients', word, below: where, printed: real }
  if (no.length) return { rows, tone: 'bad', title: `Not for ${list(no)}${late ? ', and it is past its date' : ''}`, lens: seen || dated() }
  if (part && people.some((x) => x.avoids.length)) return { rows, tone: 'warn', title: late ? 'Past its date' : 'We could not read all of it', lens: { above: 'Some print', word: '?', below: 'was not clear', printed: false } }
  if (blur && people.some((x) => x.avoids.length)) return { rows, tone: 'warn', title: late ? 'Past its date' : 'Look at one word in the warning', lens: { above: 'Is this word', word: blur, below: 'what it says?', printed: false } }
  // nobody added yet: the allergens still come first, or a clean-looking answer could be read as an all clear
  const loud = people.some((x) => x.avoids.length) ? undefined : checkAll(p.text, ALLERGENS)[0]
  if (loud) return { rows, tone: 'warn', title: late ? 'Past its date' : 'Allergy words on this pack', lens: { above: loud.kind === 'contains' ? 'In the ingredients' : loud.kind === 'may' ? 'May contain' : 'Is this word', word: loud.word, below: loud.kind === 'unsure' ? 'what it says?' : where, printed: real && loud.kind !== 'unsure' } }
  if (late) return { rows, tone: 'warn', title: 'Past its date', lens: dated() }
  if (!has) return { rows, tone: 'warn', title: 'We need the ingredients', lens: { above: 'We have', word: '0', below: 'ingredients so far', printed: false } }
  const line = p.text.match(/may (?:also )?contain(?: traces of)? ([a-z ]{3,20})/i), again = kind('again'), look = kind('check')
  if (again.length) return { rows, tone: 'warn', title: `Look again for ${list(again)}`, lens: seen || dated() }
  const compare = mustCompare(p, people), careful = people.filter((x) => x.avoids.length).map((x) => x.name)
  const title = compare ? 'Check our reading first' : web ? 'Check the pack before eating' : look.length ? `Check one thing for ${list(look)}` : kind('unmarked').length ? 'Veg mark not checked' : careful.length ? `We did not find what ${careful.length > 2 ? 'people here avoid' : `${list(careful)} ${careful.length > 1 ? 'avoid' : 'avoids'}`}` : line ? 'This pack prints a warning' : 'Here is what is printed'
  if (line && !people.length) return { rows, tone: 'warn', title, lens: { above: 'May contain', word: line[1].trim(), below: where, printed: real } }
  return { rows, tone: web || compare || rows.some((r) => r.tone === 'warn') ? 'warn' : 'plain', title, lens: seen || dated() }
}
