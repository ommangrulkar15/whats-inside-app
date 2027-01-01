import { useEffect, useLayoutEffect, useMemo, useRef, useState, useDeferredValue } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Compass, ThumbsDown, ThumbsUp, ChevronLeft as ArrowLeft, Camera, Pencil, Scale, ScanBarcode, ChevronRight, CircleAlert, Ellipsis, History, Undo2, Minus, Package, Image as Pic, Keyboard, Plus, Search as Mag, TriangleAlert, Users, X, Download, Upload, Trash2, ShieldCheck, Sparkles, ScanLine, ListChecks, ChartColumn, CalendarClock, SpellCheck } from 'lucide-react'
import { addsUp, ALLERGENS, CHOICES, EATS, HEAD, checkAll, firstIngredient, flatLabel, unclear, foundWords, search, readNutrition, salt, saltShare, tidy, todayIso, addDays, byDay, dayName, logFrom, trim, GROUPS } from './engine.ts'
import { KINDS, isSample, kindName, kindOf, nameless, twin, type Log, type Close, type Pack, type Person, type Practice } from './data.ts'
import { Choose, phone } from './camera.tsx'
import { stars } from './claims.ts'
import { unlearn } from './codes.ts'
import { details, weight } from './details.ts'
import { doubtful, levels, levelsOf } from './level.ts'
import { AboutLines, DateHunt, filled } from './about.tsx'
import { Crop } from './crop.tsx'
import { check } from './saved.ts'
import { Install, Update } from './install.tsx'
import { NONE, Reading as ReadingNow, add as add1, type Seen as SeenAll } from './reading.tsx'
import { Num, Pack3D, useLean } from './alive.tsx'
import { FrontBack, InYourDay } from './front.tsx'
import type { PicPack } from './picture.ts'
import { byDate, day, endDay, left, useStore, said, printedDay, blocked, damaged, forget, release } from './store.tsx'
import { Btn, Chip, Switch, Img, Lens, MarkIcon, Round, Seg, allergyLine, judge, markSays, mustCompare, buzz, lift, lifted, uid, useNav, type Tone, Sure } from './ui.tsx'
import { SUM, Correct, DateSheet, EatSheet, IngredientsSheet, Line, MarkSheet, MoreSheet, NutritionSheet, PracticeSheet } from './sheets.tsx'
import { askList, findCode, lookUp, seeMark, searchName, type Bad, type Near, listBox, readBarcode, readPhotos, thumb, type Reading, type Spot } from './read.ts'
import { BARCODE, type BarcodeNow } from './barcode.ts'

export const spring = { type: 'spring', stiffness: 300, damping: 26 } as const
export const when = (p: Pack) => { const n = left(p); if (!p.text.trim()) return 'Not read yet'; return n === undefined ? 'No date yet' : n < 0 ? `${-n} days past` : n === 0 ? 'Today' : n === 1 ? '1 day left' : `${n} days left` }
const short = (p: Pack, people: Person[]) => { const v = judge(p, people), r = v.rows.find((x) => x.flag); return r?.text ?? firstIngredient(p.text)?.replace(/^/, 'First: ') ?? 'Open to see more' }

const bits = (a: string[]) => [...new Set(a.map((x) => x.toLowerCase()))].slice(0, 3).join(', ')
/** Said only when nothing was found. It is about our reading, never an all-clear. */
const none = (x: Person) => `Did not find what ${x.name === 'Me' ? 'you' : 'they'} avoid`
/** The one label fact that matters most for these people. */
export const fact = (p: Pack, people: Person[]): [string, Tone] => {
  const rows = judge(p, people).rows, all = rows.flatMap((r) => r.finds), of = (k: string) => all.filter((f) => f.kind === k), diet = rows.map((r) => r.diet).find((x) => x && x.tone !== 'plain')
  const has = [...of('contains').map((f) => f.avoid), ...(diet?.kind === 'no' && diet.word ? [diet.word] : [])]
  if (has.length) return [`Contains ${bits(has)}`, 'bad']
  if (of('may').length) return [`May contain ${bits(of('may').map((f) => f.word))}`, 'warn']
  if (of('unsure').length) return [`Look again at “${of('unsure')[0].word}”`, 'warn']
  if (diet) return [diet.text, diet.tone]
  if (!p.text.trim()) return ['No ingredients yet', 'warn']
  if (rows.some((r) => r.tone === 'warn')) return ['Please check the pack', 'warn']
  if (rows.some((r) => r.diet?.kind === 'unmarked')) return [p.noMark ? 'No veg mark found' : 'Veg mark not checked', 'plain']
  // for one person, a food they do not avoid would only look like a warning
  if (people.length === 1 && people[0].avoids.length) return [none(people[0]), 'plain']
  const any = checkAll(p.text, ALLERGENS), yes = any.filter((f) => f.kind === 'contains')
  return [yes.length ? `Contains ${bits(yes.map((f) => f.avoid))}` : any.length ? `May contain ${bits(any.map((f) => f.word))}` : `First: ${firstIngredient(p.text) ?? 'not read'}`, 'plain']
}
/** A pack on the shelf: soft colour for its kind of food, weight, one fact, days left. */
function Card({ p, people, tag, onClick }: { p: Pack; people: Person[]; tag?: string; onClick: () => void }) {
  const [say, tone] = fact(p, people), n = left(p), chip = tag ?? (p.grams ? `${p.grams} ${p.unit ?? 'g'}` : '')
  return <motion.button type="button" layout className="card" data-kind={kindOf(p)} onClick={onClick} whileTap={{ scale: 0.97 }}><i><Img p={p} />{chip && <em>{chip}</em>}</i><b>{p.name}</b><small className={tone}>{say}</small><small className={n !== undefined && n < 0 ? 'warn' : ''}>{when(p)}</small></motion.button>
}

export const avoidsOf = (people: Person[]) => people.flatMap((p) => p.avoids)
/** A shelf the packs stand on. */
function Shelf({ packs, under, onPick }: { packs: Pack[]; under: (p: Pack) => [string, Tone | '']; onPick: (p: Pack) => void }) {
  const box = useRef<HTMLDivElement>(null), rotate = useLean(box)
  return <div className="shelf" ref={box}>{packs.map((p, k) => { const [t, tone] = under(p); return <motion.button type="button" layout key={p.id} whileTap={{ scale: 0.95 }} onClick={(e) => { lift.box = e.currentTarget.querySelector('i')!.getBoundingClientRect(); lift.at = performance.now(); buzz(); onPick(p) }}><i data-kind={kindOf(p)}><motion.span style={{ rotate, transformOrigin: '50% 100%' }}><motion.span initial={{ y: -36, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 17, delay: 0.1 + Math.min(k, 5) * 0.06 }}><Img p={p} /></motion.span></motion.span></i><b>{p.name}</b><small className={tone}>{t}</small></motion.button> })}</div>
}
/** One printed word, made big. */
export function WordView({ at }: { at: string }) {
  const { s } = useStore(), { go, back } = useNav(), words = foundWords(s.packs, avoidsOf(s.people)), [i, set] = useState(() => Math.max(0, words.findIndex((w) => w.word === at))), w = words[i % Math.max(1, words.length)]
  useEffect(() => { if (!w) back() }, [!w])
  if (!w) return null
  return <article className="wordv" style={{ '--n': w.word.length } as React.CSSProperties}><header className="top"><div className="bar"><Round label="Back" onClick={back}><ArrowLeft /></Round><b>Found in your small print</b></div>
      <AnimatePresence mode="wait" initial={false}><motion.div key={w.word} initial={{ rotateX: -70, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: 60, opacity: 0 }} transition={{ duration: 0.22 }} aria-live="polite"><h1>{w.word}</h1><h2>{w.says}</h2><p>{w.more}</p></motion.div></AnimatePresence></header>
    <div className="pad stack"><h2>Printed on {w.on.length === 1 ? 'one of your packs' : `${w.on.length} of your packs`}</h2>{w.on.map((o) => { const p = s.packs.find((x) => x.id === o.id)!; return <motion.button type="button" key={p.id} className="hit" whileTap={{ scale: 0.98 }} onClick={() => go('result', { id: p.id })}><Img p={p} /><span><b>{p.name}</b><mark>{o.printed}</mark></span><ChevronRight /></motion.button> })}
      {w.word === 'Palmolein' && <p className="note"><b>A word that hides it</b><br />Some packs print only “vegetable oil”. Then nobody can tell from the pack which oil it is.</p>}</div>
    {words.length > 1 && <footer className="action"><Btn onClick={() => set(i + 1)}>Next word</Btn></footer>}</article>
}

/** A quick look for a visitor. Nothing about them is saved. */
export function Guest() {
  const { s } = useStore(), { go, back } = useNav(), [av, set] = useState<string[]>([]), [own, setOwn] = useState(''), all = own.trim() ? [...av, own.trim()] : av
  const tog = (a: string) => set((v) => v.includes(a) ? v.filter((x) => x !== a) : [...v, a]), hit = (p: Pack) => checkAll(p.text, all), open = (p: Pack) => go('result', { id: p.id })
  const blank = s.packs.filter((p) => !p.text.trim()), read = s.packs.filter((p) => p.text.trim()), yes = read.filter((p) => hit(p).length), open1 = (p: Pack) => p.checked === false || p.source === 'web' || unclear(p.text).length > 0, ask = read.filter((p) => !hit(p).length && open1(p)), no = read.filter((p) => !hit(p).length && !open1(p))
  return <div className="guestv"><header className="top"><div className="bar"><Round label="Back" onClick={back}><ArrowLeft /></Round><b>A guest is visiting</b></div><h1>What do they avoid?</h1><div className="chips">{ALLERGENS.map((a) => <Chip key={a} on={av.includes(a)} set={() => tog(a)}>{a}</Chip>)}</div><label className="field"><span>Something else</span><input value={own} placeholder="For example, jaggery" onChange={(e) => setOwn(e.target.value)} /></label></header>
    {!all.length ? <p className="pad">Choose one or more. We look through the {s.packs.length} packs on your shelf.</p> : <>
      <h2 aria-live="polite">{yes.length ? `Printed on ${yes.length} ${yes.length === 1 ? 'pack' : 'packs'}` : ask.length ? 'We found it on no pack' : 'Not printed on any pack here'}</h2>{yes.length > 0 && <div className="tray"><Shelf packs={yes} under={(p) => { const f = hit(p)[0]; return [`${f.kind === 'contains' ? 'Contains' : f.kind === 'may' ? 'May contain' : 'Look at'} ${f.word.toLowerCase()}`, f.kind === 'contains' ? 'bad' : 'warn'] }} onPick={open} /></div>}
      {ask.length > 0 && <><h2>Look at the pack itself</h2><p className="pad fine">We found nothing, but nobody has checked these words with the pack.</p><Shelf packs={ask} under={() => ['Check first', 'warn']} onPick={open} /></>}
      {no.length > 0 && <><h2>Not printed on {yes.length + ask.length ? 'the other ' : ''}{no.length}</h2><Shelf packs={no} under={() => ['Not printed', '']} onPick={open} /></>}
      {blank.length > 0 && <p className="pad fine">No ingredients saved yet for {blank.map((p) => p.name).join(', ')}.</p>}
      <p className="note">Not printed does not mean not there. Read the pack together.</p></>}
    <div className="pad"><Btn onClick={back}>Done, forget this guest</Btn></div></div>
}

export function People() {
  const { s } = useStore(), { go, back } = useNav()
  return <div className="people"><header className="top account"><Round label="Back" onClick={back}><ArrowLeft /></Round><h1>{s.people.length ? s.people.length === 1 ? '1 person at home' : `${s.people.length} people at home` : 'People'}</h1><p>We check every pack for each of them.</p>{s.people.length > 0 && <span className="heads" aria-hidden>{s.people.slice(0, 5).map((p, k) => <em key={p.id} data-c={k % 5}>{p.name[0]}</em>)}</span>}</header><div className="pad stack">{!s.people.length && <div className="none"><Users /><h2>Nobody here yet</h2><p>Add yourself first. Then every pack is checked for what you avoid.</p></div>}
    {s.people.map((p, k) => { const n = s.packs.filter((x) => judge(x, [p]).rows[0].flag).length; return <motion.button type="button" key={p.id} className="line who" data-c={k % 5} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: Math.min(k, 6) * 0.05 }} whileTap={{ scale: 0.98 }} onClick={() => go('person', { id: p.id })}><em>{p.name[0]}</em><span><b>{p.name}</b><small>Eats {(EATS.find(([k]) => k === p.eats) ?? EATS[0])[1].toLowerCase()}{!p.avoids.length && ', avoids nothing yet'}</small>{p.avoids.length > 0 && <span className="tags"><span className="sr">Avoids </span>{p.avoids.slice(0, 5).map((a) => <mark key={a}>{a}</mark>)}{p.avoids.length > 5 && <mark>{p.avoids.length - 5} more</mark>}</span>}{s.packs.length > 0 && <small className={n ? 'warn' : ''}>{n === 1 ? '1 pack needs a look' : `${n || 'No'} packs need a look`}</small>}</span><ChevronRight className="go" /></motion.button> })}
    <Line icon={<Plus />} title="Add a person" note="And what they avoid" onClick={() => go('person')} />{s.packs.length > 0 && <Line icon={<Users />} title="A guest is visiting" note="Check your shelf for them. Nothing is saved" onClick={() => go('guest')} />}</div></div>
}

type Shot = { file?: Blob; url: string }
/** Below this the reader is guessing at some words, so the answer says that we could not read all of it.
 *  shortcut: set from 26 photos of 6 real packs, raise or lower it after about 50. */
const CLEAR = 75
/** We can only say what is not printed when we saw the ingredients list, and all of it, on every photo. */
const partly = (r: Reading, text: string) => r.bad.some((x) => x.why === 'open' || x.why === 'stop') || r.sure < CLEAR || r.dim.length > 0 || r.lost > 0 || !(HEAD.test(text) || flatLabel(text).items.length)
/** Everything we take from the words themselves. */
const printed = (text: string) => { const g = weight(text); return { text, ...filled(details(text)), nut: readNutrition(text), grams: g?.grams, unit: g?.unit ?? 'g' as const } }
const BAD = { dark: 'This photo is too dark to read. Find more light, and take it again.', shine: 'Shine covers the words. Tilt the pack, and take it again.', blur: 'This photo is too blurry to read. Hold still, and take it again.', far: 'The print is too small in this photo. Move closer, and take it again.' }
/** What to do about one photo, when the others were read. */
const AGAIN: Record<Bad['why'], string> = { dark: 'It is too dark. Find more light.', shine: 'Shine covers the words. Tilt the pack.', blur: 'It is blurry. Hold still.', far: 'The print is too small. Move closer.', print: 'Many words were unclear. Lay the pack flat, and move closer.', open: 'This file did not open. Choose another photo.', stop: 'The phone stopped in the middle of it. Try this photo again.', date: 'We found no date on it. Move close, until the date fills most of the photo.' }
type Lit = { /** photos that gave us little: where they are, and why */ bad: { slot: number; why: Bad['why'] }[]; /** the photo on the page */ slot: number; pack: Pack; urls: string[]; words: Spot[]; sure: boolean; dim: Reading['dim']; why: Reading['why'] }
const NAMES = ['Front', 'Back', 'Date', 'Other']
/** From 3 on: more sides, for bottles and jars whose label runs all the way round.
 *  shortcut: at most 8 photos, because each one takes a phone many seconds. Raise it when reading is faster. */
const MOST = 8, nameAt = (i: number) => (i < 3 ? NAMES[i] : 'Another side'), free = (l: unknown[]) => { let i = 3; while (l[i]) i++; return i }
/** People start with any side, so every photo can say which one it is. */
const Side = ({ on, set }: { on: number; set: (i: number) => void }) => <div className="which"><b>Which side is this?</b><Seg label="Which side is this?" on={Math.min(on, 3)} set={set} of={NAMES.map((n, i) => [i, n])} /></div>
/** The second name is from before, and may still be on a shelf. */
const LATER = 'Photo not read yet', unread = (n: string) => n === LATER || n === 'Pack to read later'
export function Scan({ ask, over, code: from0 }: { ask?: string; over?: string; code?: string }) {
  const { s, d } = useStore(), again = s.packs.find((p) => p.id === over), { go, back, sheet, close, say } = useNav(), [mark, setMark] = useState(false), [shots, set] = useState<(Shot | undefined)[]>([]), [busy, setBusy] = useState<number | null>(null), [err, setErr] = useState(''), input = useRef<HTMLInputElement>(null), slot = useRef(1), [draft, setDraft] = useState<Pack | null>(null), [lit, setLit] = useState<Lit | null>(null), stop = useRef<AbortController>(null), [seen, setSeen] = useState<SeenAll>(NONE), [cropping, setCrop] = useState<{ i: number; f: Blob } | null>(null), code = useRef(from0), [names, setNames] = useState<string[]>([]), [bar, setBar] = useState<{ st: BarcodeNow; code?: string }>(), see = (e: Parameters<typeof add1>[1]) => setSeen((x) => add1(x, e))
  const open = (cam: boolean) => { const x = input.current; if (!x) return void setTimeout(open, 50, cam); x.value = ''; x.multiple = !cam; if (cam) x.setAttribute('capture', 'environment'); else x.removeAttribute('capture'); x.click() }
  const pick = (i: number) => { slot.current = i; sheet(`${nameAt(i)} of the pack`, <>{shots[i] && <Side on={i} set={(k) => { if (k === Math.min(i, 3)) return; const j = k < 3 ? k : free(shots), y = [...shots]; [y[i], y[j]] = [y[j], y[i]]; set(y); close(); say(k < 3 ? `This is the ${NAMES[k].toLowerCase()} now` : 'Kept as another side') }} />}<Choose take={() => { close(); open(true) }} files={() => { close(); open(false) }} done={(f) => { close(); add(f) }} /></>) }
  // every photo can be cropped first. Nothing is read until the person has added all the sides they want
  const add = (f?: Blob) => { if (f) { setErr(''); setCrop({ i: slot.current, f }) } }
  /** Several at once: the first goes where they tapped, the others wait as more sides. Every one is read in full, so none needs a name. */
  const many = (l: File[]) => {
    if (l.length < 2) return add(l[0])
    setErr(''); const y = shots.map((x) => (x?.url.startsWith('img/') ? undefined : x)); let left = l.length
    for (const f of l) { if (y.filter(Boolean).length >= MOST) break; y[left === l.length && !y[slot.current] ? slot.current : free(y)] = { file: f, url: URL.createObjectURL(f) }; left-- }
    set(y); buzz(); if (left) say(`${MOST} photos is the most. ${left} left out`)
  }
  const keep = (f: Blob) => { const y = shots.map((x) => (x?.url.startsWith('img/') ? undefined : x)); const i = cropping!.i, old = y[i]; y[i] = { file: f, url: URL.createObjectURL(f) }; /* the photo that was wrongly there moves over instead of being lost */ if (old && i !== slot.current) y[slot.current] = old; set(y); setCrop(null); buzz() }
  const leave = (i: number) => set(shots.map((x, k) => (k === i ? undefined : x)))
  const finish = (p: Pack, urls?: string[]) => { setBusy(null); setDraft(p); sheet(p.source === 'typed' ? 'Type what is printed' : 'Check what we read', <Correct p={p} photos={urls} first={(id) => go('result', { id, fresh: '1' })} />) }
  const read = async (from: (Shot | undefined)[], ours?: Practice) => {
    // without a back we still read what there is, and ask for the back after. The front is last: it can wait, the allergies cannot
    const full = [1, ...from.keys()].filter((k, i, l) => from[k] && l.indexOf(k) === i && (k === 1 || k > 2)), order = [...full, ...(full.length ? [2, 0] : [0, 2]).filter((k) => from[k] && !(ours && !k))], files = order.flatMap((k) => from[k]!.file ?? []), ctl = (stop.current = new AbortController()), now = () => stop.current === ctl && !ctl.signal.aborted
    const src = (k: number) => from[k]!.file ?? from[k]!.url
    setBusy(0); setErr(''); setSeen(NONE); setNames(order.map((k) => (k > 2 ? `side ${k}` : NAMES[k].toLowerCase()))); setBar(undefined)
    try {
      // the barcode is a second pair of eyes. It is looked for while the words are read, and never replaces what the pack prints
      const coded = ours ? undefined : findCode(files, code.current, s.lookup !== false, (st, c) => now() && setBar({ st, code: c }))
      const r = await readPhotos(order.map((k, i) => (i && k === 0 ? { src: src(k), front: true as const } : i && k === 2 ? { src: src(k), date: true as const } : src(k))), setBusy, ctl.signal, see), text = tidy(r.text), bad = order.length > 1 ? r.bad.map((x) => ({ slot: order[x.i], why: x.why })) : []
      if (text.replace(/[^a-z]/gi, '').length < 15) { setBusy(null); const y = r.bad.find((x) => x.i === r.at)?.why; return setErr(y === 'open' || y === 'stop' ? AGAIN[y] : r.why ? BAD[r.why] : 'We could not read this photo. Lay the pack flat, use more light, and move closer to the print.') }
      const seen0 = ours ? undefined : await seeMark(files).catch(() => undefined), front = r.frontAt === undefined ? undefined : from[order[r.frontAt]]
      const side = front?.file && r.front && { name: r.front.name, front: tidy(r.front.text) || undefined, img: await thumb(front.file, 768), zoom: { star: r.front.star, note: r.zoom.note } }
      // it never holds up the answer for long. A number printed under the lines counts too, when the lines themselves were not read
      const slow = new Promise<undefined>((ok) => setTimeout(ok, 5000, undefined)), printedCode = ours ? undefined : details(text).code
      let c = coded && await Promise.race([coded, slow]); if (coded && !c) c = { barcode: 'offline', code: printedCode ?? code.current }
      if (c?.barcode === 'none' && printedCode) c = await Promise.race([askList(printedCode, s.lookup !== false), slow]) ?? { code: printedCode, barcode: 'offline' }
      if (!now()) return
      const num = c?.code, web = c?.web
      const page = await thumb(r.page), pack: PicPack = { id: again?.id ?? uid(), name: ours ? `${ours.name} (practice)` : (again && !unread(again.name) ? again.name : side?.name || r.name || web?.name || ''), food: ours?.food ?? again?.food, mark: ours?.mark ?? again?.mark, back: ours?.back ?? (side ? page : undefined), says: ours?.says, ...(!side && { zoom: ours?.zoom ?? r.zoom }), img: ours?.img ?? page, source: ours ? 'sample' : 'photo', added: todayIso(), checked: false, ...printed(text), partly: partly(r, text), ...(!ours && { weak: doubtful(r.looks) }), ...(side && { front: side.front, img: side.img, zoom: side.zoom }) }
      if (num) pack.code = num
      if (c) pack.barcode = c.barcode
      if (side) pack.frontPic = true
      if (web !== undefined) pack.web = web
      if (!pack.grams && web?.grams) pack.grams = web.grams
      if (seen0 && !pack.mark) Object.assign(pack, seen0)
      setBusy(null); setDraft(pack); setLit({ pack, urls: [r.page], words: r.words, sure: !pack.partly, dim: r.dim, why: r.why, bad, slot: order[r.at] })
    } catch (e) { setBusy(null); if ((e as Error).name === 'AbortError') return; console.error(e); setErr(/fetch|network|load failed|\.gz \d/i.test(String((e as Error).message)) ? 'Reading did not start. Check your connection the first time, or type the words instead.' : 'The phone stopped in the middle of reading. Your photos are still here: tap Read once more, or type the words instead.') }
  }
  /** The person marks the ingredients on their photo, and we read only that part, larger. */
  const closer = async (part: Blob) => {
    const p = lit!.pack; setBusy(0); setSeen(NONE); setNames([])
    try {
      const r = await readPhotos([part], setBusy, (stop.current = new AbortController()).signal, see), near = tidy(r.text)
      if (near.replace(/[^a-z]/gi, '').length < 15) return say('We could not read that part either. Take it again, closer')
      const now = printed(`${near}\n${p.text}`), pack: Pack = { ...p, ...now, nut: { ...p.nut, ...readNutrition(near) }, partly: partly(r, now.text) || (!!p.partly && !/contain|aller/i.test(near)) }
      setDraft(pack); setLit({ pack, urls: [r.page], words: r.words, sure: !pack.partly, dim: r.dim, why: r.why, slot: lit!.slot, bad: lit!.bad.filter((x) => x.slot !== lit!.slot) })
    } catch (e) { if ((e as Error).name !== 'AbortError') say('Reading did not start. You can type the words instead') } finally { setBusy(null) }
  }
  /** Keep the photo and the place on the shelf, and say plainly that nobody was checked. */
  const later = async () => { const x = shots[1]!, pack: Pack = { id: again?.id ?? uid(), name: again?.name ?? LATER, text: '', nut: {}, img: await thumb(x.file ?? x.url), source: 'photo', added: todayIso(), checked: false }; d({ t: 'pack', pack }); say('Saved as not read'); go('home') }
  /** A pack that is at home already can be brought up to date, so it does not stand on the shelf twice. */
  const store = (p: Pack) => {
    const put = (pack: Pack) => { d({ t: 'pack', pack }); close(); go('result', { id: pack.id, fresh: '1' }) }, fresh = { ...p, name: p.name || nameless(p) }, old = again ? undefined : twin(fresh, s.packs)
    if (!old) return put(fresh)
    sheet('Same pack as before?', <><div className="wasp"><Img p={old} /><p><b>{old.name}</b><br />{[old.grams && `${old.grams} ${old.unit ?? 'g'}`, `added ${dayName(old.added.slice(0, 10)).toLowerCase()}`].filter(Boolean).join(', ')}</p></div><Btn onClick={() => put({ ...fresh, id: old.id, name: old.name, food: old.food ?? fresh.food, mark: fresh.mark ?? old.mark, markPic: fresh.mark ? fresh.markPic : old.markPic, paid: old.paid, useBy: fresh.useBy ?? old.useBy, useByMonth: fresh.useBy ? fresh.useByMonth : old.useByMonth, dateBy: fresh.useBy ? fresh.dateBy : old.dateBy, dateHow: fresh.useBy ? fresh.dateHow : old.dateHow })}>Yes, update it</Btn><Btn kind="edge" onClick={() => put(fresh)}>No, this is another one</Btn></>)
  }
  const type = () => finish({ id: again?.id ?? uid(), name: '', text: '', nut: {}, source: 'typed', added: todayIso() }), barcode = () => sheet('Find it by barcode', <Barcode done={finish} photo={(c) => { code.current = c; close(); say('Now photograph the back') }} />)
  const practise = (p: Practice) => { close(); const x = [{ url: p.img }, { url: p.back }]; set(x); void read(x, p) }, choose = () => sheet('Choose a pack to practise with', <PracticeSheet pick={practise} />)
  // what was asked for on Home starts by itself, once
  useEffect(() => {
    const t = setTimeout(() => { if (ask === 'type') type(); else if (ask === 'barcode') barcode(); else if (ask === 'sample') choose() }, 30)
    return () => { clearTimeout(t); stop.current?.abort() }
  }, [])
  // each step starts at its top, wherever the person had scrolled to
  const step = cropping ? 'crop' : busy !== null ? 'read' : lit ? (mark ? 'mark' : 'lit') : 'scan'
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0) }, [step])
  // the answer's own layout, empty: nothing jumps when the words arrive, and nobody looks checked before they are
  if (cropping) return <Crop file={cropping.f} title={`${nameAt(cropping.i)} of the pack`} side={<Side on={cropping.i} set={(i) => setCrop({ ...cropping, i: i < 3 ? i : cropping.i > 2 ? cropping.i : free(shots) })} />} note="Too much around it? Drag the corners until only the pack is left." back={() => setCrop(null)} done={keep} />
  if (busy !== null) return <ReadingNow first={(shots[1] ?? shots.find(Boolean))?.url} seen={seen} busy={busy} people={s.people} names={names} bar={bar} stop={() => stop.current?.abort()} />
  if (lit) {
    const p = lit.pack, found = checkAll(p.text, ALLERGENS), warns = allergyLine(p.text), list = flatLabel(p.text).items.length, lv = levels({ ...p, source: 'photo' }), headed = list > 0 || HEAD.test(p.text), nums = Object.keys(p.nut).length
    const star = stars(p.text)[0]
    // a photo of the front: keep it, and ask for the other side
    const flip = () => { set([shots[1] ?? shots[0], undefined, ...shots.slice(2)]); setLit(null); pick(1) }
    const hot = (t: string) => /^(may|contains?|traces)\b/i.test(t) || checkAll(t, ALLERGENS).length > 0
    if (mark) return <Marker src={lit.urls[0]} words={lit.words} done={(b) => { setMark(false); if (b) void closer(b) }} />
    return <section className="litv"><header className="bar"><Round label="Back" onClick={() => setLit(null)}><ArrowLeft /></Round><b>What we read</b></header>
      <div className="litpage"><img src={lit.urls[0]} alt="Your photo, with the warning words lit up" />{lit.words.filter((x) => hot(x.text.replace(/[^\w]/g, ''))).slice(0, 40).map((x, i) => <motion.i key={i} style={{ left: `${x.x * 100}%`, top: `${x.y * 100}%`, width: `${x.w * 100}%`, height: `${x.h * 100}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.15 + Math.min(i, 8) * 0.07, duration: 0.25 }} />)}{!lit.sure && lit.dim.map((b, i) => <s key={i} style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }} />)}</div>
      {!lit.sure && lit.dim.length > 0 && <p className="dimnote"><i aria-hidden />We could not read the striped {lit.dim.length === 1 ? 'part' : 'parts'}, and maybe more.{lit.why ? ` ${{ dark: 'It is dark there.', shine: 'Shine covers it.', blur: 'It is blurry.', far: 'The print is very small.' }[lit.why]}` : ''}</p>}
      <dl>{([['Allergy words', warns, lv.allergy], ['Ingredients', list ? `${list} found` : headed ? 'Found, as one text' : '', lv.list], ['Nutrition table', nums ? `${nums} ${nums === 1 ? 'number' : 'numbers'}` : '', lv.table], ['Price', p.mrp !== undefined ? `₹${p.mrp}` : '', lv.mrp], ['Use by', p.useBy ? printedDay(p.useBy, p.useByMonth) : '', lv.useBy], ['Net weight', p.grams ? `${p.grams} ${p.unit ?? 'g'}` : '', lv.grams], ['Batch number', p.batch ?? '', lv.batch]] as const).map(([a, b, l], k) => <motion.div key={a} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.35 + k * 0.07 }}><dt>{a}</dt><dd>{b}<Sure l={l} /></dd></motion.div>)}</dl>
      {p.barcode && <p className="codeline" data-tone={p.barcode === 'listed' ? 'ok' : undefined}><ScanBarcode /><span><b>Barcode{p.code ? ` ${p.code}` : ''}</b>{BARCODE[p.barcode]}</span></p>}
      {lit.bad.map((x) => <div className="badphoto" key={x.slot}>{shots[x.slot] && <img src={shots[x.slot]!.url} alt="" />}<p><b>{x.why === 'date' ? 'The date photo' : `The ${x.slot > 2 ? `photo “Side ${x.slot}”` : `${NAMES[x.slot].toLowerCase()} photo`} was not clear`}</b>{AGAIN[x.why]} We kept what we read on the others.</p><Btn kind="edge" onClick={() => { setLit(null); pick(x.slot) }}><Camera /> Take it again</Btn></div>)}
      {p.source === 'photo' && shots.filter(Boolean).length < MOST && (!p.mark || p.barcode === 'none') && <Line icon={<Plus />} title={`We did not see ${[!p.mark && 'a veg or non-veg mark', p.barcode === 'none' && 'a barcode'].filter(Boolean).join(' or ')}`} note="It is often on a side. Add a photo of it" onClick={() => { setLit(null); pick(free(shots)) }} />}
      <label className="field naming"><span>Name of this pack</span><input value={p.name} placeholder="For example, milk powder" onChange={(e) => setLit({ ...lit, pack: { ...p, name: e.target.value } })} /></label>
      {!p.useBy && headed && <div className="nodate"><p>{/\b(?:m\.?r\.?p|batch|lot no|pkd|mfd|mfg|use by|expiry|exp)\b/i.test(p.text) ? <><b>We could not read the date.</b> There is a place for it here, but the stamp is too faint, too small, or on another side.</> : <><b>We did not find a date.</b> Companies often print it somewhere else, in faint letters.</>}</p><Btn kind="edge" onClick={() => sheet('Find the date', <DateHunt p={p} save={(q) => { setLit({ ...lit, pack: q }); close(); say('Date added') }} />)}><Camera /> Help me find the date</Btn></div>}
      {addsUp(p.nut) === false && <p className="note warn"><b>The numbers do not add up.</b> {SUM}</p>}
      {star && <p className="note"><b>There is a {star.sign} after “{star.claim}”.</b> {star.note ? 'We found its note too.' : 'A star leads to a small note, often on the back. The note can change what these words mean.'}</p>}
      {star && !headed && <Btn onClick={flip}><Camera /> Now show us the back</Btn>}
      {(!lit.sure || !headed) && !(star && !headed) && <p className="note warn">{headed && lit.bad.some((x) => x.why === 'open' || x.why === 'stop') ? 'One photo was not read, so words may be missing here.' : headed ? 'We could not read all of this photo. Mark the ingredients and we read that part again, larger.' : 'We did not find an ingredients list. Mark it on the photo, or take it again, closer.'}</p>}
      {lit.sure && headed ? <><Btn onClick={() => store(p)}>Show me the answer</Btn><Btn kind="edge" onClick={() => finish(p, lit.urls)}>Check the words first</Btn></>
        : <><Btn kind={star && !headed ? 'edge' : 'main'} onClick={() => setMark(true)}><ScanLine /> Mark the ingredients</Btn><div className="two"><Btn kind="edge" onClick={() => { setLit(null); pick(1) }}>Take it again</Btn><Btn kind="edge" onClick={() => finish(p, lit.urls)}>Type or fix it</Btn></div>{(headed || found.length > 0) && <Btn kind="quiet" onClick={() => store(p)}>Show what we could read</Btn>}</>}</section>
  }
  return <section className="scan"><header className="bar"><Round label="Back" onClick={back}><ArrowLeft /></Round><b>Scan a pack</b></header><h1>{shots.some(Boolean) ? 'Anything else?' : 'Show us the back'}</h1><p>{shots.some(Boolean) ? 'Add the other sides now, or read what you have. For a bottle or a jar, turn it a little for each photo, so that the words overlap.' : 'Take it when you can read the words yourself. You can start with any side, and add the others after. An upload can take all sides at once.'}</p>
    <input ref={input} type="file" accept="image/*" hidden onChange={(e) => many([...e.target.files ?? []])} />
    {!shots.some(Boolean) && <motion.button type="button" className="shoot" whileTap={{ scale: 0.97 }} onClick={() => { if (phone()) { slot.current = 1; open(true) } else pick(1) }}><u /><img src={shots[1]?.url ?? 'img/f-back.webp'} alt="" data-own={!!shots[1] || undefined} /><span><Camera />{err ? 'Take it again' : 'Photograph the back'}</span></motion.button>}
    {err && <p className="note warn" role="alert">{err}{s.people.length > 0 && <><br /><b>Nothing is checked for {s.people.map((x) => x.name).join(' and ')} yet.</b></>}</p>}
    {err && shots[1] && <Btn kind="edge" onClick={() => void later()}>Save it as not read</Btn>}
    {shots.some(Boolean) ? <><ul className="sides3">{([[1, 'Back', 'Food and warnings'], [0, 'Front', 'Name and mark'], [2, 'Date', 'Date and price']] as const).map(([i, l, n]) => <li key={i} data-on={!!shots[i] || undefined}><button type="button" onClick={() => pick(i)}>{shots[i] ? <img src={shots[i]!.url} alt="" /> : <i><Plus /></i>}<b>{l}</b><small>{shots[i] ? 'Tap to change' : n}</small></button>{shots[i] && <button type="button" className="off" aria-label={`Remove the ${l.toLowerCase()} photo`} onClick={() => leave(i)}><X /></button>}</li>)}
        {shots.map((x, i) => i > 2 && x && <li key={i} data-on><button type="button" onClick={() => pick(i)}><img src={x.url} alt="" /><b>Side {i}</b><small>Tap to change</small></button><button type="button" className="off" aria-label={`Remove side ${i}`} onClick={() => leave(i)}><X /></button></li>)}
        {shots.filter(Boolean).length < MOST && <li><button type="button" onClick={() => pick(free(shots))}><i><Plus /></i><b>Another side</b><small>For bottles and jars</small></button></li>}</ul>
      <Btn kind="lime" className="readnow" onClick={() => void read(shots)}><ScanLine /> Read {shots.filter(Boolean).length === 1 ? 'this photo' : `these ${shots.filter(Boolean).length} photos`}</Btn></> : <Btn kind="edge" onClick={() => { slot.current = 1; open(false) }}><Pic /> Upload a photo</Btn>}
    <div className="stack on">{draft && <Line icon={<Keyboard />} title="Go back to what we read" note={draft.name || 'Not saved yet'} onClick={() => finish(draft, shots.slice(1).flatMap((x) => x?.url ?? []))} />}<Line icon={<ScanBarcode />} title="Use the barcode" note="Looks it up on the web" onClick={barcode} /><Line icon={<Keyboard />} title="Type or paste the words" note="Works without a photo" onClick={type} /><Line icon={<Sparkles />} title="No pack near you?" note="Practise with one of ours" onClick={choose} /></div></section>
}
/** Drag a box around the ingredients. Typing the words stays the way for people who cannot drag. */
function Marker({ src, words, done }: { src: string; words: Spot[]; done: (part?: Blob) => void }) {
  const from0 = listBox(words)
  const img = useRef<HTMLImageElement>(null), from = useRef<[number, number] | null>(null), [b, set] = useState(from0 ?? { x: 0.05, y: 0.2, w: 0.9, h: 0.4 })
  const at = (e: React.PointerEvent): [number, number] => { const r = img.current!.getBoundingClientRect(), c = (v: number) => Math.min(1, Math.max(0, v)); return [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)] }
  const cut = () => { const i = img.current!, c = document.createElement('canvas'), W = i.naturalWidth, H = i.naturalHeight; c.width = Math.round(b.w * W); c.height = Math.round(b.h * H); c.getContext('2d')!.drawImage(i, -b.x * W, -b.y * H); c.toBlob((x) => done(x ?? undefined), 'image/png') }
  return <section className="litv"><header className="bar"><Round label="Back" onClick={() => done()}><ArrowLeft /></Round><b>Mark the ingredients</b></header><p>Drag a box around the ingredients and the warning under them.</p>
    <div className="litpage marker" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = at(e) }} onPointerMove={(e) => { if (!from.current) return; const [x, y] = at(e), [u, v] = from.current; if (Math.abs(x - u) > 0.02 && Math.abs(y - v) > 0.02) set({ x: Math.min(x, u), y: Math.min(y, v), w: Math.abs(x - u), h: Math.abs(y - v) }) }} onPointerUp={() => { from.current = null }} onPointerCancel={() => { from.current = null }}>
      <img ref={img} src={src} alt="Your photo" draggable={false} /><u style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }} /></div>
    <Btn onClick={cut}>Read this part</Btn></section>
}
function Barcode({ done, photo }: { done: (p: Pack) => void; photo: (code: string) => void }) {
  const { s } = useStore(), [name, setName] = useState(''), [near, setNear] = useState<Near[] | null>(null), [v, set] = useState(''), [st, setSt] = useState<'' | 'busy' | 'none' | 'off'>(''), input = useRef<HTMLInputElement>(null)
  const find = async (code: string) => {
    // a pack this phone has read before. Its words may have changed since, so they are compared again
    const mine = s.packs.find((p) => p.code === code) ?? s.log.find((l) => l.was?.code === code)?.was
    if (mine?.text.trim()) { const { useBy: _, madeOn: _m, dateBy: _d, dateHow: _h, useByMonth: _u, madeMonth: _n, batch: _b, paid: _p, openedOn: _o, ...same } = mine; return done({ ...same, id: uid(), added: todayIso(), checked: false }) }
    setSt('busy')
    try { const w = await lookUp(code); if (!w) return setSt('none'); done({ id: uid(), name: w.name, text: w.text, img: w.img, grams: w.grams, nut: w.nut, code, barcode: 'listed', source: 'web', added: todayIso() }) } catch { setSt('off') }
  }
  const look = async () => { if (name.trim().length < 3) return; setNear(null); try { setNear(await searchName(name.trim())) } catch { setSt('off') } }
  /** Words from a sister pack: marked as such, and never its weight or its barcode. */
  const take = async (n: Near) => { try { const w = await lookUp(n.code); if (w) done({ id: uid(), name: w.name, text: w.text, img: w.img, nut: w.nut, code: v || undefined, near: n.size ?? 'another size', source: 'web', added: todayIso() }) } catch { setSt('off') } }
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); if (v.length >= 8) void find(v) }}><label className="field"><span>Number under the barcode</span><input inputMode="numeric" value={v} placeholder="8 to 13 digits" onChange={(e) => { setSt(''); set(e.target.value.replace(/\D/g, '').slice(0, 14)) }} /></label>
    <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const c = await readBarcode(f).catch(() => null); if (c) { set(c); void find(c) } else setSt('none') }} /><Btn kind="edge" onClick={() => input.current!.click()}><Pic /> Photograph the barcode</Btn>
    {st === 'none' && <><p className="note warn" role="alert"><b>This pack is not on the free list yet.</b> Many Indian packs are missing there. Photograph its back once, and this phone will know the barcode next time.</p><Btn onClick={() => photo(v)}><Camera /> Photograph the back</Btn>
      <div className="own"><label className="field"><span>Or search by its name</span><input value={name} placeholder="Brand and name" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void look() } }} /></label><Btn kind="edge" disabled={name.trim().length < 3} onClick={() => void look()}>Search</Btn></div>
      {near && (near.length ? <><h3>Is it one of these?</h3><p className="fine">Another size can have other ingredients. Compare the words with your pack.</p><div className="stack">{near.map((n) => <Line key={n.code} icon={<Package />} title={n.name} note={[n.brand, n.size].filter(Boolean).join(', ') || 'Size not listed'} onClick={() => void take(n)} />)}</div></> : <p className="note">Nothing with that name either. A photo of the back is the best way.</p>)}
      <p className="fine"><a href={`https://world.openfoodfacts.org/cgi/product.pl?type=search_or_add&action=display&code=${encodeURIComponent(v)}`} target="_blank" rel="noreferrer">Add this pack to the free list</a>, so others find it. It opens their website and needs an account there.</p></>}{st === 'off' && <p className="note warn" role="alert">We could not reach the list. Check your internet, or photograph the print.</p>}
    <Btn type="submit" kind={st === 'none' ? 'edge' : 'main'} disabled={v.length < 8 || st === 'busy'}>{st === 'busy' ? 'Looking it up…' : 'Look it up'}</Btn><p className="fine">Only the number, or the name you search, is sent to Open Food Facts, a free public list. It can add a warning but never clear one. A barcode holds no date and no price, so we ask for those after.</p></form>
}

export function Result({ id }: { id: string }) {
  const { s, d } = useStore(), { go, back, sheet, close, say } = useNav(), p = s.packs.find((x) => x.id === id)
  useEffect(() => { if (!p) back() }, [!p])
  // the stamp lands only when the words were compared just now
  const was = useRef(p?.checked), fresh = useRef(false); if (p?.checked && was.current === false) fresh.current = true; was.current = p?.checked
  const hero = useRef<HTMLDivElement>(null), [from] = useState(() => (lifted() ? lift.box : undefined))
  useLayoutEffect(() => {
    const el = hero.current, view = el?.closest<HTMLElement>('.view'); if (!from || !el || !view) return
    const v = view.getBoundingClientRect(), to = el.getBoundingClientRect(), x = from.x + from.width / 2, y = from.y + from.height / 2, k = from.width / to.width, o = { duration: 420, easing: 'cubic-bezier(.23, 1, .32, 1)' }
    // its colour floods out of the card it stood on
    view.animate([{ clipPath: `circle(${from.width / 2}px at ${x - v.x}px ${y - v.y}px)` }, { clipPath: `circle(${Math.hypot(v.width, innerHeight)}px at ${x - v.x}px ${y - v.y}px)` }], o)
    el.animate([{ translate: `${x - to.x - to.width / 2}px ${y - to.y - to.height / 2}px`, scale: String(k) }, { translate: '0px 0px', scale: '1' }], o)
  }, [])
  const loud = !!p && judge(p, s.people).tone === 'bad'
  useEffect(() => { if (loud) buzz([30, 60, 30]) }, [loud])
  if (!p) return null
  const v = judge(p, s.people), lv = levelsOf(p), n = left(p), k = p.grams ? p.grams / 100 : 1, kind = kindOf(p), other = s.packs.filter((x) => x.id !== id && !twin(p, [x]) && kindOf(p) !== 'Other' && kindOf(x) === kindOf(p)), past = n !== undefined && n < 0, bad = v.tone === 'bad', mark = markSays(p), first = v.rows.filter((r) => r.finds.length), rest = v.rows.filter((r) => !r.finds.length)
  // a warning is about the words on the pack, so it opens them. Only a calm row opens the person
  const words = (r: (typeof v.rows)[number]) => r.finds.length > 0 || (r.tone !== 'plain' && !!p.text.trim() && r.person.avoids.length > 0), someone = s.people.some((x) => x.avoids.length), every = allergyLine(p.text), more = checkAll(p.text, ALLERGENS).some((f) => !v.rows.some((r) => r.finds.some((x) => x.avoid === f.avoid)))
  const row = (r: (typeof v.rows)[number], i: number) => <motion.button type="button" key={r.person.id} className={`person ${r.tone}`} onClick={() => (words(r) ? sheet('Ingredients', <IngredientsSheet p={p} />) : go('person', { id: r.person.id }))} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.07 }}><em>{r.person.name[0]}{r.tone !== 'plain' && <i>{r.tone === 'bad' ? <CircleAlert /> : <TriangleAlert />}</i>}</em><span>{r.text}{words(r) && <small>See the words {r.finds.length > 0 && lv && <Sure l={r.finds.some((f) => lv.doubt.has(f.avoid)) ? 'check' : 'clear'} />}</small>}</span><ChevronRight className="go" /></motion.button>
  const e = endDay(p), hunt = () => sheet('Find the date', <DateHunt p={p} save={(q) => { d({ t: 'pack', pack: q }); close(); say('Date added') }} />)
  const there = e ? undefined : details(p.text).where
  const how = !e ? '' : e !== p.useBy ? ', because you opened it' : p.dateBy === 'you' ? ', typed by you' : p.dateHow === 'order' ? '. Is this right?' : p.dateHow === 'sum' ? ', worked out' : ''
  const date = <motion.button type="button" whileTap={{ scale: 0.98 }} className={`person date ${past ? 'warn' : ''}`} onClick={() => (!e && p.text.trim() ? hunt() : sheet('Dates', <DateSheet p={p} />))}>{past ? <TriangleAlert /> : <CalendarClock />}<span>{!e ? 'No date yet' : n === 0 ? 'Use it today' : <><Num v={Math.abs(n!)} /> {Math.abs(n!) === 1 ? 'day' : 'days'} {past ? 'past its date' : 'left'}</>}<small>{e ? `Use by ${printedDay(e, p.useByMonth && e === p.useBy)}${how}` : there ? `The pack says: “${there}”` : 'Tap here, and we help you find it'} {e && e === p.useBy && p.dateBy !== 'you' && <Sure l={lv?.useBy} />}</small></span><ChevronRight className="go" /></motion.button>
  return <article className="result"><div className="hero" data-kind={kindOf(p)} data-web={p.source === 'web' || undefined}><i className="burst" /><header className="bar"><Round label="Back" onClick={back}><ArrowLeft /></Round><i /><Round label="More" onClick={() => sheet(p.name, <MoreSheet p={p} leave={back} />)}><Ellipsis /></Round></header>
      <motion.div ref={hero} className="pkwrap" initial={from ? false : { y: 30, opacity: 0, rotate: -12 }} animate={{ y: 0, opacity: 1, rotate: -5 }} transition={spring}><Pack3D p={p} /></motion.div>{p.checked === true && p.source === 'photo' && <motion.span className="stamp" initial={fresh.current ? { scale: 1.7, opacity: 0, rotate: 4 } : false} animate={{ scale: 1, opacity: 1, rotate: -7 }} transition={{ type: 'spring', stiffness: 520, damping: 22, delay: 0.25 }}>You checked the words</motion.span>}<Lens {...v.lens} /></div>
    <motion.div className="answer" data-tone={v.tone} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.1 }}><header><div><h1>{v.title}</h1><p>{p.name}{p.grams ? `, ${p.grams} ${p.unit ?? 'g'}` : ''}</p>{p.source === 'web' && <em className="web">{p.near ? `From the web, for ${p.near === 'another size' ? 'another size' : `the ${p.near} pack`}` : 'From the web'}</em>}</div></header>
      {v.rows.length > 0 && v.tone === 'plain' && <p className="fine">Not printed does not mean not there.</p>}
      {first.map(row)}
      {p.text.trim() && (!someone || more) && <motion.button type="button" whileTap={{ scale: 0.98 }} className={`person all ${someone ? '' : 'warn'}`} onClick={() => sheet('Ingredients', <IngredientsSheet p={p} />)}><TriangleAlert /><span>{every || 'We did not read an allergy word. It may still be there, so check the pack'}<small>{someone ? 'Every allergy word we read, for anyone' : 'See the words'} <Sure l={lv?.allergy} /></small></span><ChevronRight className="go" /></motion.button>}
      {rest.map((r, i) => row(r, i + first.length))}
      {date}
      <motion.button type="button" whileTap={{ scale: 0.98 }} className={`person mark ${mark.odd ? 'warn' : ''}`} data-mark={p.mark} onClick={() => sheet('Veg or non-veg?', <MarkSheet p={p} />)}>{p.markPic && p.mark ? <img className="markpic" src={p.markPic} alt="" /> : <MarkIcon mark={p.mark} sign={p.noMark === 'notneeded' ? '–' : '?'} />}<span>{mark.title}<small>{mark.note}</small></span><ChevronRight /></motion.button>
      {!s.people.length && <Line icon={<Users />} title="Who should we check for?" note="Add people and what they avoid" onClick={() => go('person')} />}
      {p.checked === false && p.text.trim() && (bad || !mustCompare(p, s.people)) && <Line icon={<SpellCheck />} title="Check the words with your pack" note="The camera can miss a word, even an allergy word" onClick={() => sheet('Check what we read', <Correct p={p} compare />)} />}</motion.div>
    {said(s, p.name) && <p className="said">{said(s, p.name) === 'yes' ? <ThumbsUp /> : <ThumbsDown />}You said you would {said(s, p.name) === 'yes' ? '' : 'not '}buy this again.</p>}
    <FrontBack p={p} />
    <h2>Read the label</h2><div className="tools"><button type="button" onClick={() => sheet('Ingredients', <IngredientsSheet p={p} />)}><ListChecks />Ingredients</button><button type="button" onClick={() => sheet('Nutrition', <NutritionSheet p={p} />)}><ChartColumn />Nutrition</button><button type="button" onClick={() => sheet('Dates', <DateSheet p={p} />)}><CalendarClock />Dates</button></div>
    <div className="pad"><div className="group"><AboutLines p={p} /><InYourDay p={p} />
      {other.slice(0, 3).map((x) => <Line key={x.id} icon={<Scale />} title={`Compare with ${x.name}`} note="Sugar, salt and fat, side by side" onClick={() => go('compare', { a: p.id, b: x.id })} />)}
      {other.length > 0 && <Line icon={<Plus />} title={`Bought other ${kind.toLowerCase()}?`} note="Scan it and compare" onClick={() => go('scan')} />}</div></div>
    <p className="fine only-print">This is only what the pack prints. The app is not a doctor or a nutritionist. Always check the pack.</p>
    <footer className="action">{!p.text.trim() && p.source === 'photo' ? <Btn onClick={() => go('scan', { over: p.id })}><Camera /> Photograph it again</Btn> : mustCompare(p, s.people) && !bad ? <><Btn onClick={() => sheet('Check what we read', <Correct p={p} compare photos={p.back ? [p.back] : p.img ? [p.img] : undefined} />)}><SpellCheck /> Check the words</Btn><Btn kind="edge" onClick={() => go('scan')}>Scan another</Btn></> : past ? <Btn onClick={() => sheet('Past its date', <><p>{p.dateBy === 'you' ? 'You typed this date.' : 'This is the date we read.'} After a use-by date, food can be unsafe even if it looks and smells fine. “Best before” is about taste.</p><Btn onClick={() => sheet(p.name, <MoreSheet p={p} leave={back} />)}>Remove it from my kitchen</Btn><Btn kind="edge" onClick={() => sheet('Dates', <DateSheet p={p} />)}>The date is wrong</Btn></>)}>What now?</Btn>
      : <><Btn onClick={() => (other.length ? go('compare', { a: p.id, b: other[0].id }) : go('scan'))}>{other.length ? `Compare ${kind.toLowerCase()}` : 'Scan another'}</Btn><Btn kind="edge" onClick={() => sheet('How much did you have?', <EatSheet p={p} leave={back} />)}>I ate this</Btn></>}</footer></article>
}

export function Food({ tab: at }: { tab?: string }) {
  const { s, d } = useStore(), { go, sheet } = useNav(), [tab, set] = useState<'use' | 'eaten' | 'all'>(at === 'all' ? 'all' : 'use'), [who, setWho] = useState(''), names = [...new Set([...s.people.map((p) => p.name), ...s.eaten.flatMap((e) => e.who ?? [])])], solo = names.length < 2 || !!who, log = who ? s.eaten.filter((e) => e.who === who) : s.eaten, [wk, setWk] = useState(0), packs = [...s.packs].sort(byDate), t = todayIso()
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6 - wk * 7)), eaten = log.filter((e) => days.includes(e.day)), gap = (k: 'sugar' | 'satfat') => eaten.filter((e) => e.nut[k] === undefined).length, sum = (k: 'sodium' | 'sugar' | 'satfat' | 'kcal') => eaten.reduce((a, e) => a + (e.nut[k] ?? 0), 0), g = salt(sum('sodium')), pc = Math.min(1, g / 35)
  const feels = useMemo(() => Object.entries(s.eaten.filter((e) => e.feel).reduce<Record<string, [number, number]>>((m, e) => { const x = (m[e.name] ??= [0, 0]); x[1]++; if (e.feel === 'bad') x[0]++; return m }, {})).filter(([, [b]]) => b > 0), [s.eaten])
  return <div className="food"><header className="top"><div className="htop"><h1>My food</h1><button type="button" className="out past" onClick={() => go('history')}><History />History</button></div><nav className="ptabs three" aria-label="Views">{([['use', 'Use first'], ['eaten', 'Eaten'], ['all', 'All packs']] as const).map(([v, l]) => <button type="button" key={v} aria-pressed={tab === v} onClick={() => set(v)}>{tab === v && <motion.i layoutId="ftab" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}<span>{l}</span></button>)}</nav></header>
    {tab === 'use' && (packs.length ? <><p className="sum">{packs.length} {packs.length === 1 ? 'pack' : 'packs'} at home. {((late, none) => `${late || (none ? 'None that we know of' : 'None')} past the date.${none ? ` ${none} ${none === 1 ? 'has' : 'have'} no date yet.` : ''}`)(packs.filter((p) => (left(p) ?? 1) < 0).length, packs.filter((p) => left(p) === undefined).length)}</p><ul className="rows"><AnimatePresence initial={false}>{packs.map((p) => { const n = left(p); return <motion.li layout key={p.id} exit={{ opacity: 0, x: 120 }} transition={{ duration: 0.25 }}><button type="button" className="row" data-kind={kindOf(p)} onClick={() => go('result', { id: p.id })}><span><small className={n === undefined || n < 0 ? 'warn' : n < 8 ? 'ok' : ''}>{n === undefined ? 'No date yet' : n < 0 ? 'Past its date' : n < 8 ? 'Use this week' : 'Later'}</small><b>{p.name}</b><small>{n === undefined ? short(p, s.people) : `${when(p)}${p.openedOn ? ', opened' : ''}`}</small></span><Img p={p} /></button><Btn onClick={() => (n === undefined ? sheet('Dates', <DateSheet p={p} />) : n < 0 ? sheet(p.name, <MoreSheet p={p} />) : p.openedOn || !p.openDays ? sheet('How much did you have?', <EatSheet p={p} />) : sheet('Dates', <DateSheet p={p} />))}>{n === undefined ? 'Add date' : n < 0 ? 'What now?' : p.openedOn || !p.openDays ? 'I ate this' : 'I opened it'}</Btn></motion.li> })}</AnimatePresence></ul></> : <Empty title="Scan a pack to start" note="We will show what to use first, using the printed date." />)}
    {tab === 'eaten' && <div className="pad stack">{names.length > 1 && <div className="chips"><Chip on={!who} set={() => setWho('')}>Everyone</Chip>{names.map((n) => <Chip key={n} on={who === n} set={() => setWho(n)}>{n}</Chip>)}</div>}<div className="week">{days.map((x) => { const n = log.filter((e) => e.day === x).length; return <span key={x} style={{ '--n': days.indexOf(x) } as React.CSSProperties} data-on={n > 0 || undefined} data-today={x === t || undefined}><small>{new Date(x + 'T00:00').toLocaleDateString('en-IN', { weekday: 'narrow' })}</small><b>{n}</b></span> })}</div>
      {eaten.length > 0 && <><div className="ring"><svg viewBox="0 0 120 120" aria-hidden><circle cx="60" cy="60" r="50" /><motion.circle className="v" cx="60" cy="60" r="50" initial={{ pathLength: 0 }} animate={{ pathLength: solo ? pc : 0 }} transition={{ type: 'spring', stiffness: 60, damping: 18 }} /></svg><strong><Num v={g} dp={1} /> g</strong><p><b>Salt</b>{solo ? `About ${Math.round((g / 35) * 100)}% of 35 g, the WHO limit for a week. Scanned packs only.` : 'For everyone together. Choose one person to compare with the WHO limit.'}</p></div>
      <dl className="nums"><div><dt>Sugar{gap('sugar') > 0 && `, not printed on ${gap('sugar')}`}</dt><dd><Num v={sum('sugar')} dp={1} /> g</dd></div><div><dt>Saturated fat{gap('satfat') > 0 && `, not printed on ${gap('satfat')}`}</dt><dd><Num v={sum('satfat')} dp={1} /> g</dd></div></dl></>}
      {eaten.length ? <ul className="eaten"><AnimatePresence initial={false}>{[...eaten].sort((a, b) => b.day.localeCompare(a.day)).map((e) => <motion.li layout key={e.id} exit={{ opacity: 0, height: 0 }}><Img p={e} /><span><b>{e.name}</b><small>{e.who ? `${e.who}, ` : ''}{day(e.day)}, {e.amount}{e.nut.kcal ? `, ${Math.round(e.nut.kcal)} kcal` : ''}{e.feel === 'bad' ? '. Not great after' : ''}</small></span><Round label={`Remove ${e.name}`} onClick={() => d({ t: 'uneat', id: e.id })}><X /></Round></motion.li>)}</AnimatePresence></ul> : <p className="note">Nothing here for these days. Open a pack and tap “I ate this”.</p>}
      {feels.map(([n, [b, a]]) => <p className="note warn" key={n}><b>{n}:</b> “not great” {b} of {a} times. This does not show the cause. Talk to a doctor if it keeps happening.</p>)}
      <div className="two"><Btn kind="edge" onClick={() => setWk(wk + 1)}>Week before</Btn><Btn kind="edge" disabled={!wk} onClick={() => setWk(wk - 1)}>Week after</Btn></div><p className="fine">Home-cooked food is not counted here.</p></div>}
    {tab === 'all' && (packs.length ? <div className="grid">{packs.map((p) => <Card key={p.id} p={p} people={s.people} onClick={() => go('result', { id: p.id })} />)}{packs.length > 1 && <Line icon={<Scale />} title="Compare two packs" onClick={() => go('compare', {})} />}</div> : <Empty title="No packs yet" note="Every pack you scan is kept here." />)}</div>
}
function Empty({ title, note }: { title: string; note: string }) {
  const { go } = useNav()
  return <div className="empty"><Lens above="Your shelf is" word="empty" below="for now" printed={false} /><h2>{title}</h2><p>{note}</p><Btn onClick={() => go('scan')}><Camera /> Scan a pack</Btn><Btn kind="quiet" onClick={() => go('scan', { ask: 'sample' })}>No pack near you?</Btn></div>
}

export function Compare({ a, b }: { a?: string; b?: string }) {
  const { s } = useStore(), { go, back } = useNav(), pool = s.packs, first = pool.find((p) => p.id === a) ?? pool.find((p) => pool.some((q) => q !== p && kindOf(p) !== 'Other' && kindOf(q) === kindOf(p))) ?? pool[0]
  const [ids, set] = useState<string[]>(() => first ? [first.id, b ?? pool.find((p) => p !== first && kindOf(first) !== 'Other' && kindOf(p) === kindOf(first))?.id ?? ''].filter(Boolean) : [])
  const [x, y] = ids.map((i) => pool.find((p) => p.id === i)), [pick, setPick] = useState(ids.length < 2)
  if (pool.length < 2) return <div className="food"><header className="top"><div className="bar"><Round label="Back" onClick={back}><ArrowLeft /></Round><h1>Compare</h1></div></header><Empty title="You need two packs to compare" note="Scan another pack of the same kind." /></div>
  const f = (p: Pack, k: 'sugar' | 'satfat' | 'fibre' | 'kcal') => (p.nut[k] === undefined ? 'Not printed' : k === 'kcal' ? String(Math.round(p.nut[k]!)) : `${p.nut[k]} g`)
  const per = x?.unit === 'ml' && y?.unit === 'ml' ? '100 ml' : x?.unit === 'ml' || y?.unit === 'ml' ? '100 g or ml' : '100 g'
  const tog = (id: string) => set((v) => v.includes(id) ? v.filter((i) => i !== id) : [...v.slice(-1), id])
  return <div className="compare"><header className="top"><div className="bar"><Round label="Back" onClick={back}><ArrowLeft /></Round><h1>Compare</h1></div></header>
    {pick || !x || !y ? <div className="pad stack"><h2>Choose two packs</h2>{pool.map((p) => <motion.button type="button" key={p.id} className="pickrow" aria-pressed={ids.includes(p.id)} whileTap={{ scale: 0.98 }} onClick={() => tog(p.id)}><Img p={p} /><b>{p.name}</b><i /></motion.button>)}<Btn disabled={ids.length < 2} onClick={() => setPick(false)}>Compare 2 packs</Btn></div>
      : <><div className="pair">{[x, y].map((p, i) => <motion.button type="button" key={p.id} data-kind={kindOf(p)} onClick={() => go('result', { id: p.id })} initial={{ x: i ? 40 : -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring}><Img p={p} /><b>{p.name}</b><small>{when(p)}</small></motion.button>)}</div>
        <div className="pad stack">{([['Printed first', firstIngredient(x.text) ?? 'Not read', firstIngredient(y.text) ?? 'Not read'], [`Sugar per ${per}`, f(x, 'sugar'), f(y, 'sugar')], [`Salt per ${per}`, x.nut.sodium === undefined ? 'Not printed' : salt(x.nut.sodium).toFixed(1) + ' g', y.nut.sodium === undefined ? 'Not printed' : salt(y.nut.sodium).toFixed(1) + ' g'], [`Saturated fat per ${per}`, f(x, 'satfat'), f(y, 'satfat')], [`Fibre per ${per}`, f(x, 'fibre'), f(y, 'fibre')], [`Calories per ${per}`, f(x, 'kcal'), f(y, 'kcal')]] as const).map(([l, m, n]) => <div className="vs" key={l}><small>{l}</small><b data-t={m.length > 8 || undefined}>{m}</b><b data-t={n.length > 8 || undefined}>{n}</b></div>)}
          {s.people.map((h) => <div className="vs" key={h.id}><small>For {h.name}</small>{[x, y].map((p) => { const r = judge(p, [h]).rows[0]; return <b data-t key={p.id} className={r.tone}>{r.finds[0] ? (r.finds[0].kind === 'contains' ? `Contains ${r.finds[0].word}` : r.finds[0].kind === 'may' ? `May contain ${r.finds[0].word}` : `Look again at “${r.finds[0].word}”`) : r.diet && r.diet.kind !== 'ok' ? r.diet.text : r.tone === 'warn' ? 'Please check the pack' : h.avoids.length ? none(h) : 'Avoids nothing yet'}</b> })}</div>)}
          <div className="vs"><small>Mark on the front</small>{[x, y].map((p) => <b data-t key={p.id}><MarkIcon mark={p.mark} sign={p.noMark === 'notneeded' ? '–' : '?'} />{markSays(p).title}</b>)}</div>
          <p className="fine">Printed facts only. This does not say which is better for you.</p><Btn kind="edge" onClick={() => setPick(true)}>Choose other packs</Btn></div></>}</div>
}

export function PersonView({ id }: { id?: string }) {
  const { s, d } = useStore(), { back, say } = useNav(), old = s.people.find((p) => p.id === id), [name, setName] = useState(old?.name ?? ''), [av, set] = useState<string[]>(old?.avoids ?? []), [own, setOwn] = useState(''), [eats, setEats] = useState(old?.eats ?? 'all')
  // typed but not added yet still counts
  const all = own.trim() ? [...new Set([...av, own.trim()])] : av
  const tog = (a: string) => set((v) => v.includes(a) ? v.filter((x) => x !== a) : [...v, a]), mine = av.filter((a) => !ALLERGENS.includes(a) && !CHOICES.includes(a)), hits = s.packs.filter((p) => judge(p, [{ id: '', name: '', avoids: all, eats }]).rows[0].flag).length
  return <form className="personv" onSubmit={(e) => { e.preventDefault(); d({ t: 'person', person: { id: old?.id ?? uid(), name: name.trim() || 'Me', avoids: all, eats } }); say(hits === 0 ? 'Saved' : hits === 1 ? 'Saved. 1 pack needs a look' : `Saved. ${hits} packs need a look`); back() }}>
    <header className="bar"><Round label="Back" onClick={back}><ArrowLeft /></Round><h1 className="small">{old ? 'Edit person' : 'Add a person'}</h1></header><div className="who"><motion.em key={name[0] ?? '?'} initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={spring}>{(name[0] ?? '?').toUpperCase()}{all.length > 0 && <motion.b key={all.length} aria-hidden initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 16 }}>{all.length}</motion.b>}</motion.em><label><span className="sr">Name</span><input value={name} placeholder="Name" maxLength={20} onChange={(e) => setName(e.target.value)} /></label></div>
    <div className="panel"><h2>What do they avoid?</h2><p className="fine">Always shown first, including “may contain”.</p><div className="chips">{ALLERGENS.map((a) => <Chip key={a} on={av.includes(a)} set={() => tog(a)}>{a}</Chip>)}</div><h2>Other foods they avoid</h2><div className="chips">{[...CHOICES, ...mine].map((a) => <Chip key={a} on={av.includes(a)} set={() => tog(a)}>{a}</Chip>)}</div>
      <div className="own"><label className="field"><span>Something else</span><input value={own} placeholder="For example, jaggery" onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (own.trim()) { set([...new Set([...av, own.trim()])]); setOwn('') } } }} /></label><Btn kind="edge" disabled={!own.trim()} onClick={() => { set([...new Set([...av, own.trim()])]); setOwn('') }}>Add</Btn></div>
      <h2>What do they eat?</h2><p className="fine">We compare this with the veg or non-veg mark on the front of the pack.</p><div className="chips" role="group" aria-label="What do they eat?">{EATS.map(([k, l]) => <Chip key={k} on={eats === k} set={() => setEats(k)}>{l}</Chip>)}</div>
      <motion.p key={hits} className="note" initial={{ scale: 0.98 }} animate={{ scale: 1 }}>{s.packs.length ? <><b>{hits} of your {s.packs.length} {s.packs.length === 1 ? 'pack' : 'packs'}</b> {hits === 1 ? 'needs' : 'need'} a look.</> : 'We flag only what is printed. If it is not printed, the pack may still contain it.'}</motion.p>
      <Btn type="submit" className="pin">Save</Btn>{old && <Btn kind="quiet" onClick={() => { d({ t: 'unperson', id: old.id }); back() }}>Remove {old.name}</Btn>}</div></form>
}

/** One tab for each kind of food at home, the same on Home and in the search. */
export function KindTiles({ packs }: { packs: Pack[] }) {
  const { go } = useNav(), of = (k: string) => packs.filter((p) => kindOf(p) === k)
  return KINDS.filter((k) => of(k).length).map((k) => { const l = of(k); return <motion.button type="button" key={k} data-kind={k} whileTap={{ scale: 0.97 }} onClick={() => { buzz(); go('search', { kinds: '1', kind: k }) }}><b>{kindName(k)}</b><small>{l.length} {l.length === 1 ? 'pack' : 'packs'}</small><span data-n={Math.min(2, l.length)}>{l.slice(0, 2).map((p) => <Img key={p.id} p={p} />)}</span></motion.button> })
}
export function Search({ kinds, kind }: { kinds?: string; kind?: string }) {
  const { s } = useStore(), { go, back } = useNav(), [q, set] = useState(''), ref = useRef<HTMLInputElement>(null)
  // no keyboard over the tiles when someone came to browse
  useEffect(() => { if (!kinds) ref.current?.focus() }, [])
  // typing never waits for the list: with many packs the results catch up a moment later
  const w = useDeferredValue(q).trim(), packs = [...s.packs].sort(byDate), of = (k: string) => packs.filter((p) => kindOf(p) === k), mine = kind ? of(kind) : []
  const hits = useMemo(() => w ? s.packs.map((p) => ({ p, f: search(p.text, w), n: p.name.toLowerCase().includes(w.toLowerCase()) })).filter((x) => x.f || x.n) : [], [w, s.packs])
  return <div className="searchv"><header className="top"><h1 className={kinds && !w ? '' : 'sr'}>{kind ? kindName(kind) : 'Find a pack'}</h1><div className="bar"><Round label="Back" onClick={back}><ArrowLeft /></Round><label className="searchbar"><Mag /><span className="sr">Search</span><input ref={ref} type="search" value={q} placeholder="Type a pack or ingredient" onChange={(e) => set(e.target.value)} /></label></div></header>
    <div className="pad stack">{!kind && <div className="chips">{['Maida', 'Palm oil', 'Milk', 'Onion and garlic', 'Nuts'].map((x) => <Chip key={x} on={w.toLowerCase() === x.toLowerCase()} set={() => set(w.toLowerCase() === x.toLowerCase() ? '' : x)}>{x}</Chip>)}</div>}
      <h2 aria-live="polite">{w ? (hits.length ? `${hits.length} ${hits.length === 1 ? 'pack' : 'packs'} found` : `No match for “${w}”`) : kind ? (mine.length ? `${mine.length} on your shelf` : `No ${kindName(kind).toLowerCase()} on your shelf yet`) : packs.length ? 'Your packs, by kind' : 'Nothing on your shelf yet'}</h2>
      {!w && !kind && !packs.length && <><p>Scan one and you can find it here, by name or by ingredient.</p><Btn onClick={() => go('scan')}><Camera /> Scan a pack</Btn></>}
      {!w && !kind && <div className="kinds"><KindTiles packs={packs} /></div>}
      {!w && kind && (mine.length ? <div className="grid">{mine.map((p) => <Card key={p.id} p={p} people={s.people} onClick={() => go('result', { id: p.id })} />)}</div> : <><p>Scan one and it will be kept here.</p><Btn onClick={() => go('scan')}><Camera /> Scan a pack</Btn></>)}
      {hits.map(({ p, f }) => <motion.button type="button" layout key={p.id} className="hit" onClick={() => go('result', { id: p.id })} whileTap={{ scale: 0.98 }}><Img p={p} /><span><b>{p.name}</b><small>{f ? (f.kind === 'may' ? `May contain “${f.word}”` : f.kind === 'unsure' ? `“${f.word}” may mean this` : `Prints “${f.word}”`) : when(p)}</small></span><ChevronRight /></motion.button>)}
      {w && !hits.length && <><p>We only search packs you have scanned. Some packs print only “vegetable oil”, which can hide which oil it is.</p><Btn onClick={() => go('scan')}>Scan a pack</Btn></>}</div></div>
}

declare const VERSION: string
export function Settings() {
  const { s, d, full } = useStore(), { go, sheet, say, guide } = useNav(), broken = damaged(), btn = useRef<HTMLDivElement>(null)
  // circle reveal, after Magic UI's Animated Theme Toggler (MIT)
  const theme = (v: 'light' | 'dark') => {
    const run = () => { d({ t: 'set', patch: { theme: v } }); document.documentElement.dataset.theme = v }
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return run()
    const r = btn.current!.getBoundingClientRect(), x = r.left + (v === 'dark' ? r.width * 0.75 : r.width * 0.25), y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    document.startViewTransition(run).ready.then(() => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 450, easing: 'ease-out', pseudoElement: '::view-transition-new(root)' }))
  }
  const download = (text: string, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 40000) }
  const save = () => { download(JSON.stringify({ packs: s.packs, people: s.people, eaten: s.eaten, log: s.log, buy: s.buy }, null, 2), 'whats-inside-copy.json'); say('Copy saved') }
  const file = useRef<HTMLInputElement>(null)
  const restore = async (f?: File) => {
    if (!f) return
    try {
      const x = check(JSON.parse(await f.text())); if (!x) throw 0
      // what is on this phone is newer than the copy, so it wins
      const join = <T extends { id: string }>(a: T[], b: T[]) => [...a, ...b.filter((i) => !a.some((j) => j.id === i.id))]
      // for a person who is in both, everything they avoid in either one counts
      const people = join(s.people, x.people).map((p) => ({ ...p, avoids: [...new Set([...p.avoids, ...(x.people.find((q) => q.id === p.id)?.avoids ?? [])])] }))
      d({ t: 'set', patch: { undo: undefined, packs: join(s.packs, x.packs), people, eaten: join(s.eaten, x.eaten), log: trim(join(s.log, x.log)), buy: { ...x.buy, ...s.buy }, started: true } }); say('Copy brought back')
    } catch { say('That file is not a copy from this app') }
  }
  return <div className="settings"><header className="top account"><h1>Settings</h1><p>Your kitchen is saved on this phone.</p></header><div className="pad stack">
    <Line icon={<Users />} title="People at home" note={s.people.length ? s.people.map((p) => p.name).join(', ') : 'Add who eats here, and what they avoid'} onClick={() => go(s.people.length ? 'people' : 'person')} />
    <div className="box leaf"><h2>Text size</h2><Seg label="Text size" on={s.size} set={(size) => d({ t: 'set', patch: { size } })} of={[[1, 'Standard'], [1.15, 'Large'], [1.3, 'Largest']]} /></div>
    <div className="box"><Switch on={s.lookup !== false} set={(v) => d({ t: 'set', patch: { lookup: v ? undefined : false } })} label="Look up barcodes" note="Sends only the number, to a free public list" /></div>
    <div className="box"><Switch on={s.ai !== false} set={(v) => d({ t: 'set', patch: { ai: v ? undefined : false } })} label="AI checks" note="The front photo and the words of the back go only when you tap. Names and allergies never go" /></div>
    <div className="box" ref={btn}><h2>Theme</h2><Seg label="Theme" on={s.theme} set={theme} of={[['light', 'Light'], ['dark', 'Dark']]} /></div>
    <Update /><Install />
    <h2>Your data</h2>{broken && <><p className="note bad" role="alert">We could not open what was saved here before, so the app started empty. {full ? 'Nothing new is saved until you save the old data to a file.' : 'The old data is still on this phone.'}</p><Line icon={<Download />} title="Save the old data" note="A file you can keep" onClick={() => { download(broken, 'whats-inside-old-data.txt'); release(); say('Old data saved') }} /></>}{blocked() && <p className="note bad" role="alert">This browser is not letting the app save anything. A private window does this. Open the app in a normal window.</p>}{full && !broken && !blocked() && <p className="note bad" role="alert">This phone’s space for the app is full. Remove a few packs or clear your history, so new ones are kept.</p>}<div className="group"><Line icon={<ShieldCheck />} title="What we keep" note="And what leaves this phone" onClick={() => sheet('What we keep', <><p>Packs, people, what you ate and your history are saved in this browser, on this phone. There is no account.</p><p>Photos are read here. We keep one small picture of each pack. History remembers packs you removed, so you can put them back, until you clear it. </p><p><b>What leaves this phone:</b> two things. The first is a barcode number, when one is on your photo, or a name you search for. You can switch the barcode off in Settings. It goes to Open Food Facts, a free public list, which can also see your internet address. The small picture of such a pack comes from there each time it is shown. We keep its answer on this phone for 30 days, so the same pack is not asked about again.</p><p>The second is <b>the front photo and the words we read on the back, only when you tap “Check the front”</b>. A small copy of the photo and those words go through our helper to an AI, both on Cloudflare. The first time, we ask you and show you the words. No names and no allergies you saved here ever go. Our helper saves nothing. Cloudflare says it does not train AI with it, and keeps it only until the answer is made, unless the law or safety needs it. It can see your internet address. You can switch this off in Settings too.</p><p>The website that serves this app can see that it was opened, like any website.</p><p>Clearing your browser data also clears this. Save a copy now and then, and keep that file private. It has names and allergies in it.</p></>)} />
    <Line icon={<Download />} title="Save a copy" note="A file with everything in it" onClick={save} /><input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }} /><Line icon={<Upload />} title="Bring back a copy" note="Adds it to what is here" onClick={() => file.current!.click()} />
    {s.packs.some(isSample) || s.people.some(isSample) ? <Line icon={<Sparkles />} title="Clear the sample kitchen" note="Your own packs and people stay" onClick={() => d({ t: 'sample' })} /> : <Line icon={<Sparkles />} title="Add the sample kitchen" note="Ten made-up packs, to look around" onClick={() => void import('./sample.ts').then((m) => { d({ t: 'sample', add: m.sampleKitchen() }); say('Sample kitchen added'); go('home') })} />}<Line icon={<Trash2 />} title="Delete everything" onClick={() => sheet('Delete everything?', <><p>Your {s.packs.length} packs, {s.people.length} people and {s.eaten.length} notes and your history are removed from this phone. This cannot be undone.</p><Btn kind="bad" onClick={() => { forget(); unlearn(); d({ t: 'wipe' }); go('home') }}>Delete now</Btn></>)} /></div>
    <h2>Help</h2><Line icon={<Compass />} title="Show me how it works" note="What each button does, in one minute" onClick={guide} /><h2>About</h2><p className="note"><b>What this app cannot tell you</b> It only shows what the pack prints. It is not a doctor, a nutritionist or a food expert, and it gives no health advice. It does not test food, and it cannot say that a pack is safe. It can misread print, so always check the pack yourself.</p><p className="fine">An independent project. Not an FSSAI service. The practice and sample packs are not real brands, and Asha and Kabir are made up. Bread photo: Nick Saltmarsh, CC BY, changed.</p><p className="fine">Version: {VERSION}</p></div></div>
}
