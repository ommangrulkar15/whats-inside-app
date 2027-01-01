import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Camera, Check, ChevronDown, ChevronRight, CircleAlert, History, Pencil, Plus, ScanBarcode, Search as Mag, TriangleAlert, Users } from 'lucide-react'
import { todayIso } from './engine.ts'
import { isSample, kindOf, type Pack, type Person } from './data.ts'
import { byDate, damaged, left, useStore } from './store.tsx'
import { Btn, Img, Lens, MarkIcon, Round, buzz, lift, mustCompare, useNav } from './ui.tsx'
import { KindTiles, avoidsOf, fact, spring, when } from './screens.tsx'
import { Install, Update } from './install.tsx'
import { Pack3D, useLean } from './alive.tsx'
import { Line } from './sheets.tsx'
import { Tips } from './tips.tsx'
import { wasCut } from './read.ts'

const cut = wasCut()
type Way = 'scan' | 'barcode' | 'type' | 'guest'
/** Four ways to ask about a pack. Each has its own colour, and the chosen one fills the panel under it. */
const WAYS: Record<Way, { tab: string; title: string; note: string; act: string; icon: ReactNode; pic: ReactNode }> = {
  scan: { tab: 'Photo', title: 'What are you holding?', note: 'Start with the back. Add the front to compare both.', act: 'Photograph the back', icon: <Camera />, pic: <img src="img/f-back.webp" alt="" /> },
  barcode: { tab: 'Barcode', title: 'Print too small?', note: 'We look its number up on a free public list.', act: 'Use the barcode', icon: <ScanBarcode />, pic: <span className="bars"><i /><b>8 901234</b></span> },
  type: { tab: 'Type it', title: 'Can’t take a photo?', note: 'Type or paste the words. We check them the same way.', act: 'Type the words', icon: <Pencil />, pic: <span className="slip"><i /><i /><i /></span> },
  guest: { tab: 'A guest', title: 'Someone visiting?', note: 'Check your shelf for them. Nothing is saved.', act: 'Check for a guest', icon: <Users />, pic: <span className="faces3"><em>M</em><em>R</em></span> },
}
const names = (l: Person[]) => (l.length < 3 ? l.map((p) => p.name).join(' and ') : `${l[0].name} and ${l.length - 1} more`)

export function Home() {
  const { s, d } = useStore(), { go, say, sheet, close } = useNav(), [who, setWho] = useState(''), [way, setWay] = useState<Way>('scan'), [dir, setDir] = useState(1), t = todayIso()
  if (!s.packs.length) return <FirstHome cut={cut} />
  const people = who ? s.people.filter((p) => p.id === who) : s.people, shown = [...s.packs].sort(byDate).sort((a, b) => +!!a.text.trim() - +!!b.text.trim()), sample = s.packs.some(isSample) || s.people.some(isSample)
  const old = shown.find((p) => (left(p) ?? 0) < 0 && s.kept?.[p.id] !== t), n = old && -left(old)!, todo = s.packs.filter((p) => mustCompare(p, s.people))
  const w = WAYS[way], keys = Object.keys(WAYS) as Way[], turn = (k: Way) => { if (k === way) return; buzz(); setDir(keys.indexOf(k) > keys.indexOf(way) ? 1 : -1); setWay(k) }, start = () => (way === 'guest' ? go('guest') : way === 'scan' ? go('scan') : go('scan', { ask: way }))
  const choose = (id: string) => { buzz(); setWho(id); close() }
  const pick = () => sheet('Who are you checking for?', <><Line icon={<em className="ini"><Users /></em>} title="Everyone" note="Every pack, for all of you" end={!who ? <Check /> : undefined} onClick={() => choose('')} />{s.people.map((p) => <Line key={p.id} icon={<em className="ini">{p.name[0]}</em>} title={p.name} note={p.avoids.length ? `Avoids ${p.avoids.join(', ').toLowerCase()}` : 'Avoids nothing yet'} end={who === p.id ? <Check /> : undefined} onClick={() => choose(p.id)} />)}
    <div className="two adds"><Btn kind="edge" onClick={() => go('person')}><Plus /> Add a person</Btn><Btn kind="edge" onClick={() => go('guest')}><Plus /> Add a guest</Btn></div></>)
  return <div className="home">{sample && <div className="trybar"><span><b>Sample kitchen</b> These packs and people are made up.</span><button type="button" onClick={() => { buzz(); d({ t: 'sample' }) }}>Clear it</button></div>}<header className="deck">
      <div className="htop"><button type="button" className="whofor" onClick={() => (s.people.length ? pick() : go('person'))}><small>Checking for</small><b>{s.people.length ? (who ? people[0]?.name : names(s.people)) : 'Add a person'}<ChevronDown /></b></button><span><button type="button" className="worded" aria-label="Find a pack" onClick={() => go('search')}><Mag />Find</button><button type="button" className="worded" aria-label="History" onClick={() => go('history')}><History />History</button></span></div>
      <nav className="ways" aria-label="Ways to check a pack"><div>{keys.map((k, i) => { const c = keys.indexOf(way); return <button type="button" key={k} aria-pressed={i === c} data-side={i < c ? 'left' : i > c ? 'right' : undefined} style={{ '--i': i, zIndex: 9 - Math.abs(i - c) } as CSSProperties} onClick={() => turn(k)}><i aria-hidden /><motion.span aria-hidden initial={false} animate={{ scale: i === c ? 1.12 : 1 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }}>{WAYS[k].pic}</motion.span><b>{WAYS[k].tab}</b></button> })}</div></nav>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}><motion.section key={way} className="askrow" custom={dir} variants={{ in: (x: number) => ({ x: x * 90, opacity: 0 }), on: { x: 0, opacity: 1 }, out: (x: number) => ({ x: x * -70, opacity: 0, transition: { duration: 0.14 } }) }} initial="in" animate="on" exit="out" transition={{ type: 'spring', stiffness: 330, damping: 30 }}><div><h1>{w.title}</h1><p>{w.note}</p></div><div className="bigpic" data-way={way} aria-hidden>{w.pic}</div></motion.section></AnimatePresence>
      <Btn kind="lime" onClick={start}>{w.icon} {w.act}</Btn></header>
    {damaged() && <p className="note bad" role="alert"><b>We could not open what was saved here before.</b> People and what they avoid may be missing. Settings has the old data.</p>}
    {cut && <p className="note warn" role="status">The app closed while it was reading a photo, and that pack was not saved. We now read in a lighter way. Please scan it again.</p>}
    <div className="pad slim first"><Update />{todo.length > 0 && <Line icon={<TriangleAlert />} title={todo.length === 1 ? '1 pack to check' : `${todo.length} packs to check`} note="Hold the pack beside the words we read" onClick={() => go('result', { id: todo[0].id })} />}</div>
    <div className="shead"><h2>Use these first</h2><button type="button" onClick={() => go('food', { tab: 'all' })}>See all {s.packs.length}</button></div>
    <Big packs={shown} people={people} />
    <div className="pad"><AnimatePresence mode="popLayout" initial={false}>{old && <motion.section key={old.id} className="ask" exit={{ x: 160, opacity: 0 }}><Img p={old} /><div><small className="warn">{n === 1 ? '1 day' : `${n} days`} past its date</small><h2>Is this {old.name.toLowerCase()} still here?</h2><div className="two"><Btn onClick={() => d({ t: 'gone', id: old.id, label: `${old.name} taken off your shelf`, why: 'gone' })}>It is gone</Btn><Btn kind="edge" onClick={() => { d({ t: 'set', patch: { kept: { ...s.kept, [old.id]: t } } }); say('We will ask again tomorrow') }}>Still here</Btn></div></div></motion.section>}</AnimatePresence></div>
    {new Set(s.packs.map(kindOf)).size > 1 && <><div className="shead"><h2>Your packs, by kind</h2><button type="button" onClick={() => go('search', { kinds: '1' })}>See all</button></div><div className="kinds across"><KindTiles packs={shown} /></div></>}
    <Tips packs={s.packs} avoids={avoidsOf(s.people)} />
    <Install home /></div>
}
/** Two choices in one track. */
export function Pills<T extends string>({ of, on, set, label }: { of: [T, string][]; on: T; set: (v: T) => void; label: string }) {
  return <div className="pills" role="group" aria-label={label}>{of.map(([v, l]) => <button type="button" key={v} aria-pressed={on === v} onClick={() => { buzz(); set(v) }}>{on === v && <motion.i layoutId={`pills-${label}`} transition={{ type: 'spring', stiffness: 480, damping: 36 }} />}<span>{l}</span></button>)}</div>
}
/** Large picture cards. The date and what matters to these people are under the picture. */
function Big({ packs, people }: { packs: Pack[]; people: Person[] }) {
  const { go } = useNav(), box = useRef<HTMLDivElement>(null), rotate = useLean(box)
  return <div className="shelf big" ref={box}>{packs.map((p, k) => { const [say, tone] = fact(p, people), n = left(p); return <motion.button type="button" key={p.id} whileTap={{ scale: 0.96 }} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: Math.min(k, 4) * 0.05 }} onClick={(e) => { lift.box = e.currentTarget.querySelector('i')!.getBoundingClientRect(); lift.at = performance.now(); buzz(); go('result', { id: p.id }) }}>
    <i data-kind={kindOf(p)}><motion.span style={{ rotate, transformOrigin: '50% 100%' }}><Img p={p} /></motion.span>{p.mark && <u className="mark"><MarkIcon mark={p.mark} /></u>}{tone !== 'plain' && <u className={`sign ${tone}`}>{tone === 'bad' ? <CircleAlert /> : <TriangleAlert />}</u>}</i>
    <b>{p.name}</b><strong data-late={(n !== undefined && n < 0) || undefined}>{!p.text.trim() ? 'not read yet' : n === undefined ? 'no date yet' : n === 0 ? 'use it today' : `${Math.abs(n)} ${Math.abs(n) === 1 ? 'day' : 'days'} ${n < 0 ? 'past' : 'left'}`}</strong><small className={tone === 'plain' ? '' : tone}>{say}</small><small className="sr">{when(p)}</small></motion.button> })}</div>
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
      <p className="fine">No account. The words on your photos are read on this phone. A front photo and the words of the back go to an AI on Cloudflare only when you tap for it. This app only shows what the pack prints. It is not a doctor or a nutritionist. It can make mistakes, so always check the pack.</p></div></div>
}

