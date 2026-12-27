import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Camera, Check, ChevronDown, ChevronRight, CircleAlert, History, Pencil, Plus, ScanBarcode, Search as Mag, TriangleAlert, Users } from 'lucide-react'
import { foundWords, todayIso } from './engine.ts'
import { KINDS, isSample, kindOf, type Pack, type Person } from './data.ts'
import { byDate, damaged, left, useStore } from './store.tsx'
import { Btn, Img, Lens, MarkIcon, Round, buzz, lift, mustCompare, useNav } from './ui.tsx'
import { avoidsOf, fact, spring, when } from './screens.tsx'
import { Install, Update } from './install.tsx'
import { Pack3D, useLean } from './alive.tsx'
import { Line } from './sheets.tsx'
import { wasCut } from './read.ts'

const cut = wasCut()
type Way = 'scan' | 'barcode' | 'type' | 'guest'
/** Four ways to ask about a pack. Each has its own colour, and the chosen one fills the panel under it. */
const WAYS: Record<Way, { tab: string; title: string; note: string; act: string; icon: ReactNode; pic: ReactNode }> = {
  scan: { tab: 'Photo', title: 'What are you holding?', note: 'Turn it over. One photo of the back is enough.', act: 'Photograph the back', icon: <Camera />, pic: <img src="img/f-back.webp" alt="" /> },
  barcode: { tab: 'Barcode', title: 'Print too small?', note: 'We look its number up on a free public list.', act: 'Use the barcode', icon: <ScanBarcode />, pic: <span className="bars"><i /><b>8 901234</b></span> },
  type: { tab: 'Type it', title: 'Can’t take a photo?', note: 'Type or paste the words. We check them the same way.', act: 'Type the words', icon: <Pencil />, pic: <span className="slip"><i /><i /><i /></span> },
  guest: { tab: 'A guest', title: 'Someone visiting?', note: 'Check your shelf for them. Nothing is saved.', act: 'Check for a guest', icon: <Users />, pic: <span className="faces3"><em>M</em><em>R</em></span> },
}
const names = (l: Person[]) => (l.length < 3 ? l.map((p) => p.name).join(' and ') : `${l[0].name} and ${l.length - 1} more`)

export function Home() {
  const { s, d } = useStore(), { go, say, sheet, close } = useNav(), [who, setWho] = useState(''), [way, setWay] = useState<Way>('scan'), [sort, setSort] = useState<'first' | 'new'>('first'), [dir, setDir] = useState(1), t = todayIso()
  if (!s.packs.length) return <FirstHome cut={cut} />
  const people = who ? s.people.filter((p) => p.id === who) : s.people, all = [...s.packs].sort(byDate).sort((a, b) => +!!a.text.trim() - +!!b.text.trim()), sample = s.packs.some(isSample) || s.people.some(isSample)
  const shown = (sort === 'new' ? [...s.packs].sort((a, b) => b.added.localeCompare(a.added)) : all), old = all.find((p) => (left(p) ?? 0) < 0 && s.kept?.[p.id] !== t), n = old && -left(old)!
  const words = foundWords(s.packs, avoidsOf(s.people)), w = WAYS[way], keys = Object.keys(WAYS) as Way[], turn = (k: Way) => { if (k === way) return; buzz(); setDir(keys.indexOf(k) > keys.indexOf(way) ? 1 : -1); setWay(k) }, start = () => (way === 'guest' ? go('guest') : way === 'scan' ? go('scan') : go('scan', { ask: way }))
  const pick = () => sheet('Who are you checking for?', <>{[{ id: '', name: 'Everyone', avoids: avoidsOf(s.people) } as Person, ...s.people].map((p) => <Line key={p.id} icon={<em className="ini">{p.id ? p.name[0] : <Users />}</em>} title={p.name} note={p.id ? (p.avoids.length ? `Avoids ${p.avoids.join(', ').toLowerCase()}` : 'Avoids nothing yet') : 'Every pack, for all of you'} end={who === p.id ? <Check /> : undefined} onClick={() => { buzz(); setWho(p.id); close() }} />)}<Btn kind="edge" onClick={() => go('person')}><Plus /> Add a person</Btn></>)
  return <div className="home">{sample && <div className="trybar"><span><b>Sample kitchen</b> These packs and people are made up.</span><button type="button" onClick={() => { buzz(); d({ t: 'sample' }) }}>Clear it</button></div>}<header className="deck"><div className="htop"><button type="button" className="whofor" onClick={() => (s.people.length ? pick() : go('person'))}><small>Checking for</small><b>{s.people.length ? (who ? people[0]?.name : names(s.people)) : 'Add a person'}<ChevronDown /></b></button><Round label="History" onClick={() => go('history')}><History /></Round></div>
      <nav className="ways" aria-label="Ways to check a pack">{keys.map((k) => <button type="button" key={k} aria-pressed={way === k} onClick={() => turn(k)}>{way === k && <motion.u layoutId="way" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}<motion.i aria-hidden animate={way === k ? { y: -6, scale: 1.16, rotate: -5 } : { y: 0, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 13 }}>{WAYS[k].pic}</motion.i><span>{WAYS[k].tab}</span></button>)}</nav>
      <div className="panel2"><u className="flash" key={`f-${way}`} aria-hidden /><AnimatePresence mode="popLayout" initial={false} custom={dir}><motion.section key={way} className="ask2" custom={dir} variants={{ in: (x: number) => ({ x: x * 90, opacity: 0 }), on: { x: 0, opacity: 1 }, out: (x: number) => ({ x: x * -70, opacity: 0, transition: { duration: 0.14 } }) }} initial="in" animate="on" exit="out" transition={{ type: 'spring', stiffness: 330, damping: 30 }} drag="x" dragSnapToOrigin dragElastic={0.25} dragConstraints={{ left: 0, right: 0 }} onDragEnd={(_, i) => { const to = keys[keys.indexOf(way) + (i.offset.x < 0 ? 1 : -1)]; if (Math.abs(i.offset.x) > 60 && to) turn(to) }}><div className="askrow"><div><h1>{w.title}</h1><p>{w.note}</p></div><div className="bigpic" data-way={way} aria-hidden>{w.pic}</div></div><Btn kind="lime" onClick={start}>{w.icon} {w.act}</Btn></motion.section></AnimatePresence>
        <div className="findrow"><Hints words={words.map((x) => x.word).slice(0, 6)} /></div>
        {words.length > 0 && <section className="hiding"><h2><small>Hiding in your</small>small print</h2><div className="tiles">{words.slice(0, 8).map((x, k) => <motion.button type="button" key={x.word} whileTap={{ scale: 0.95 }} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring, delay: 0.08 + Math.min(k, 4) * 0.05 }} onClick={() => { buzz(); go('word', { w: x.word }) }}><b data-long={x.word.length > 10 || undefined}>{x.word}</b><small>on {x.on.length} {x.on.length === 1 ? 'pack' : 'packs'}</small><span>{x.on.slice(0, 2).map((o) => <Img key={o.id} p={s.packs.find((p) => p.id === o.id)!} />)}</span></motion.button>)}</div></section>}</div></header>
    {damaged() && <p className="note bad" role="alert"><b>We could not open what was saved here before.</b> People and what they avoid may be missing. Settings has the old data.</p>}
    {cut && <p className="note warn" role="status">The app closed while it was reading a photo, and that pack was not saved. We now read in a lighter way. Please scan it again.</p>}
    <div className="pad slim"><Update /></div>
    <div className="pad"><AnimatePresence mode="popLayout" initial={false}>{old && <motion.section key={old.id} className="ask" exit={{ x: 160, opacity: 0 }}><Img p={old} /><div><small className="warn">{n === 1 ? '1 day' : `${n} days`} past its date</small><h2>Is this {old.name.toLowerCase()} still here?</h2><div className="two"><Btn onClick={() => d({ t: 'gone', id: old.id, label: `${old.name} taken off your shelf`, why: 'gone' })}>It is gone</Btn><Btn kind="edge" onClick={() => { d({ t: 'set', patch: { kept: { ...s.kept, [old.id]: t } } }); say('We will ask again tomorrow') }}>Still here</Btn></div></div></motion.section>}</AnimatePresence></div>
    <div className="shead"><h2>On your shelf</h2><button type="button" onClick={() => go('food', { tab: 'all' })}>See all {s.packs.length}</button></div>
    <div className="pad slim"><Pills on={sort} set={setSort} of={[['first', 'Use first'], ['new', 'Just added']]} label="Order" /></div>
    <Big key={sort} packs={shown} people={people} />
    <Kinds packs={s.packs} />
    <Install home /></div>
}
/** Two choices in one track. */
export function Pills<T extends string>({ of, on, set, label }: { of: [T, string][]; on: T; set: (v: T) => void; label: string }) {
  return <div className="pills" role="group" aria-label={label}>{of.map(([v, l]) => <button type="button" key={v} aria-pressed={on === v} onClick={() => { buzz(); set(v) }}>{on === v && <motion.i layoutId={`pills-${label}`} transition={{ type: 'spring', stiffness: 480, damping: 36 }} />}<span>{l}</span></button>)}</div>
}
/** Large picture cards. The date is on the picture, and what matters to these people is under it. */
function Big({ packs, people }: { packs: Pack[]; people: Person[] }) {
  const { go } = useNav(), box = useRef<HTMLDivElement>(null), rotate = useLean(box)
  return <div className="shelf big" ref={box}>{packs.map((p, k) => { const [say, tone] = fact(p, people), n = left(p); return <motion.button type="button" key={p.id} whileTap={{ scale: 0.96 }} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: Math.min(k, 4) * 0.05 }} onClick={(e) => { lift.box = e.currentTarget.querySelector('i')!.getBoundingClientRect(); lift.at = performance.now(); buzz(); go('result', { id: p.id }) }}>
    <i data-kind={kindOf(p)}><motion.span style={{ rotate, transformOrigin: '50% 100%' }}><Img p={p} /></motion.span>{p.mark && <u className="mark"><MarkIcon mark={p.mark} /></u>}{tone !== 'plain' && <u className={`sign ${tone}`}>{tone === 'bad' ? <CircleAlert /> : <TriangleAlert />}</u>}<strong>{!p.text.trim() ? <><small>not</small>read yet</> : n === undefined ? <><small>no date</small>yet</> : n === 0 ? <><small>use it</small>today</> : <><small>{Math.abs(n)} {Math.abs(n) === 1 ? 'day' : 'days'}</small>{n < 0 ? 'past' : 'left'}</>}</strong></i>
    <b>{p.name}</b><small className={tone === 'plain' ? '' : tone}>{say}</small><small className="sr">{when(p)}</small></motion.button> })}</div>
}
/** Everything at home by kind of food, once there is something to sort. */
function Kinds({ packs }: { packs: Pack[] }) {
  const { go } = useNav(), kinds = KINDS.map((k) => [k, packs.filter((p) => kindOf(p) === k)] as const).filter(([, l]) => l.length); if (kinds.length < 3) return null
  return <><div className="shead"><h2>What’s in the kitchen?</h2></div><div className="kindrow">{kinds.map(([k, l]) => <motion.button type="button" key={k} whileTap={{ scale: 0.92 }} onClick={() => { buzz(); go('search', { kinds: '1', kind: k }) }}><i data-kind={k}><Img p={l.find((p) => p.img) ?? l[0]} /><em>{l.length}</em></i><b>{k}</b></motion.button>)}</div></>
}
/** The search box suggests words that really are printed on the packs here. */
function Hints({ words }: { words: string[] }) {
  const { go } = useNav(), [i, set] = useState(0), of = words.length ? words : ['milk']
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setInterval(() => set((n) => n + 1), 2800); return () => clearInterval(t) }, [])
  return <button type="button" className="searchbar hints" aria-label="Find a pack on your shelf" onClick={() => go('search')}><Mag /><span>Find</span><span className="roll"><AnimatePresence mode="popLayout" initial={false}><motion.b key={i % of.length} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -18, opacity: 0 }} transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>“{of[i % of.length].toLowerCase()}”</motion.b></AnimatePresence></span></button>
}

/** Work that is not finished waits in a bar above the menu, the way a cart does. Only for packs that matter to someone's allergy. */
export function Todo() {
  const { s } = useStore(), { go } = useNav(), l = s.packs.filter((p) => mustCompare(p, s.people)); if (!l.length) return null
  return <motion.button type="button" className="todo" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0, transition: { duration: 0.13, ease: [0.4, 0, 1, 1] } }} transition={{ type: 'spring', stiffness: 420, damping: 32, delay: 0.25 }} whileTap={{ scale: 0.98 }} onClick={() => { buzz(); go('result', { id: l[0].id }) }}><i>{l.slice(0, 3).map((p) => <Img key={p.id} p={p} />)}</i><span><b>{l.length === 1 ? '1 pack to compare' : `${l.length} packs to compare`}</b><small>With the words we read</small></span><em>Compare<ChevronRight /></em></motion.button>
}


/** Before there is a pack: the one thing to do, shown on a pack you can turn over yourself. */
function FirstHome({ cut }: { cut: boolean }) {
  const { s, d } = useStore(), { go, say } = useNav(), [back, set] = useState(false)
  const demo: Pack = { id: 'x', name: 'Salted chips', img: 'img/f-chips.webp', back: 'img/f-back.webp', text: '', nut: {}, source: 'sample', added: '' }
  return <div className="home"><header className="begin"><i className="burst" /><div className="htop brandrow"><img src="logo-small.svg" alt="" /><b>What’s Inside?</b>{s.log.length > 0 && <Round label="History" onClick={() => go('history')}><History /></Round>}</div><h1>What are you holding?</h1>
      <div className="beginpack"><Pack3D p={demo} onTurn={set} /><Lens key={String(back)} {...(back ? { above: 'May contain', word: 'nuts', below: 'printed on this one' } : { above: 'Turn it over', word: 'the back', below: 'it hides here', printed: false })} /></div>
      <Btn onClick={() => go('scan')}><Camera /> Photograph the back</Btn></header>
    <div className="pad stack beginrest">{cut && <p className="note warn" role="status">The app closed while it was reading a photo, and that pack was not saved. We now read in a lighter way. Please scan it again.</p>}{damaged() && <p className="note bad" role="alert"><b>We could not open what was saved here before.</b> People and what they avoid may be missing. Settings has the old data.</p>}
      <div className="two"><Btn kind="edge" onClick={() => go('scan', { ask: 'barcode' })}><ScanBarcode /> Barcode</Btn><Btn kind="edge" onClick={() => go('scan', { ask: 'type' })}><Pencil /> Type it</Btn></div>
      <Update /><Install first />
      {s.people.length ? <nav className="for light" aria-label="Who is it for?">{s.people.map((p) => <button type="button" key={p.id} onClick={() => go('person', { id: p.id })}><em>{p.name[0]}</em>For {p.name}</button>)}<button type="button" onClick={() => go('person')}><Plus />Add a person</button></nav>
        : <section className="ask first"><i aria-hidden>{['A', 'M', 'R'].map((x, k) => <motion.em key={x} initial={{ y: 16, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ ...spring, delay: 0.3 + k * 0.12 }}>{x}</motion.em>)}</i><div><h2>Who eats at your home?</h2><p>Add each person and what they avoid. Then every pack is checked for them.</p><Btn onClick={() => go('person')}><Plus /> Add a person</Btn></div></section>}
      <motion.button type="button" className="line practise" whileTap={{ scale: 0.98 }} onClick={() => go('scan', { ask: 'sample' })}><img src="img/f-noodles.webp" alt="" /><span><b>No pack near you?</b><small>Practise with one of ours</small></span><ChevronRight className="go" /></motion.button>
      <motion.button type="button" className="line practise" whileTap={{ scale: 0.98 }} onClick={() => void import('./sample.ts').then((m) => { d({ t: 'sample', add: m.sampleKitchen() }); document.querySelector('main')?.scrollTo(0, 0); say('Sample kitchen added') })}><span className="trio"><img src="img/f-milk.webp" alt="" /><img src="img/f-choco.webp" alt="" /><img src="img/f-peanut.webp" alt="" /></span><span><b>See a full kitchen</b><small>Ten sample packs, two made-up people</small></span><ChevronRight className="go" /></motion.button>
      <h2>Where small print hides</h2><ul className="hides">{[['Back panel', 'Ingredients'], ['Last line', '“May contain”'], ['Seam or top', 'The date']].map(([a, b]) => <li key={a}><b>{a}</b><small>{b}</small></li>)}</ul>
      <p className="fine">No account. Your photos are read on this phone. This app only shows what the pack prints. It is not a doctor or a nutritionist. It can make mistakes, so always check the pack.</p></div></div>
}

