import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Camera, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Frown, History, Smile, ThumbsDown, ThumbsUp, Trash2, Undo2 } from 'lucide-react'
import { dayName } from './engine.ts'
import { kindOf, type Log, type Pack } from './data.ts'
import { said, useStore } from './store.tsx'
import { Btn, Img, Round, buzz, mustCompare, useNav } from './ui.tsx'
import { Pills } from './home.tsx'
import { spring } from './screens.tsx'

const DID: Record<Log['did'], string> = { scanned: 'Scanned', web: 'Looked up', typed: 'Typed', sample: 'Practised', ate: 'Ate', finished: 'Finished', threw: 'Thrown away', deleted: 'Deleted', gone: 'Not here now', back: 'Put back' }
const clock = (at: string) => at.length > 10 ? new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }) : ''
const short = (at: string) => { const d = dayName(at.slice(0, 10)); return d === 'Today' || d === 'Yesterday' ? d : new Date(at.slice(0, 10) + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }
/** One pack and everything that happened to it, newest first. */
type Life = { key: string; name: string; here?: Pack; was?: Pack; rows: Log[] }
/** Two answers side by side. Tapping the chosen one again takes it back. */
function Ask<T extends string>({ title, of, on, set, off }: { title: string; of: [T, string, ReactNode][]; on?: T; set: (v?: T) => void; off?: string }) {
  return <div><small>{title}</small>{off ? <p>{off}</p> : <span role="group" aria-label={title}>{of.map(([v, l, i]) => <motion.button type="button" key={v} aria-pressed={on === v} aria-label={l} data-v={v} whileTap={{ scale: 0.8 }} animate={{ scale: 1, rotate: on === v ? [0, -14, 10, 0] : 0 }} transition={{ type: 'tween', duration: 0.36 }} onClick={() => { buzz(); set(on === v ? undefined : v) }}>{i}</motion.button>)}</span>}</div>
}
export function HistoryView() {
  const { s, d } = useStore(), { go, back, sheet, close, say } = useNav(), [tab, setTab] = useState<'home' | 'gone'>('home'), [many, setMany] = useState(6), [open, setOpen] = useState<string[]>([])
  const lives = new Map<string, Life>()
  for (const l of [...s.log].sort((a, b) => b.at.localeCompare(a.at))) { const key = l.pack ?? l.name, x = lives.get(key) ?? { key, name: l.name, here: s.packs.find((p) => p.id === l.pack), rows: [] }; x.was ??= l.was; x.rows.push(l); lives.set(key, x) }
  const all = [...lives.values()], list = all.filter((x) => !!x.here === (tab === 'home')), other = all.length - list.length
  const card = ({ key, name, here, was, rows }: Life, k: number) => {
    const p = here ?? was, title = p?.name ?? name, end = rows.find((r) => ['finished', 'threw', 'deleted', 'gone'].includes(r.did)), wait = !!here && mustCompare(here, s.people), ate = s.eaten.filter((e) => e.pack === key), last = ate[0], first = rows.at(-1)!, more = rows.length - 2, full = open.includes(key), kind = kindOf(p ?? { name: title })
    return <motion.li layout="position" key={key} data-out={!here || undefined} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: Math.min(k, 5) * 0.05 }}>
      <button type="button" className="lhead" disabled={!here} onClick={() => here && go('result', { id: here.id })}><i data-kind={kind}><Img p={{ name: title, img: p?.img ?? rows.find((r) => r.img)?.img }} /></i><span><b>{title}</b><small>{kind}{p?.grams ? `, ${p.grams} ${p.unit ?? 'g'}` : ''}</small></span><em data-v={wait ? 'wait' : here ? 'here' : 'gone'}>{wait ? 'Compare' : here ? 'At home' : DID[end?.did ?? 'gone']}{wait ? <Clock /> : here ? <Check /> : null}</em></button>
      <ul>{rows.slice(0, full ? 20 : 2).map((r) => <li key={r.id}><mark data-v={r.did}>{DID[r.did]}</mark><span>{r.did === 'ate' ? `${r.who ? `${r.who}, ` : ''}${r.amount}` : short(r.at)}</span><small>{r.did === 'ate' ? short(r.at) : clock(r.at)}</small></li>)}</ul>
      {more > 0 && <button type="button" className="lmore" aria-expanded={full} onClick={() => setOpen(full ? open.filter((x) => x !== key) : [...open, key])}>{full ? 'Show less' : `and ${more} more`}</button>}
      <div className="lask"><Ask title="After eating it" on={last?.feel} off={last ? undefined : 'Not eaten yet'} of={[['fine', 'Fine', <Smile />], ['bad', 'Not great', <Frown />]]} set={(feel) => d({ t: 'feel', id: last!.id, feel })} /><Ask title="Buy it again?" on={said(s, title)} of={[['yes', 'Yes', <ThumbsUp />], ['no', 'No', <ThumbsDown />]]} set={(v) => d({ t: 'buy', name: title, v })} /></div>
      {here ? <Btn className="tint" onClick={() => go('result', { id: here.id })}>{wait ? 'Compare the words' : 'See the answer'} <ChevronRight /></Btn> : was ? <Btn className="tint" onClick={() => sheet(title, <><div className="wasp"><Img p={was} /><p><b>{DID[end?.did ?? 'gone']}</b><br />{end && `${dayName(end.at.slice(0, 10))}${clock(end.at) && `, ${clock(end.at)}`}`}</p></div><p>It is not on your shelf now.</p><Btn onClick={() => { d({ t: 'back', id: was.id }); close(); say('Back on your shelf') }}><Undo2 /> Put it back</Btn></>)}>Put it back <Undo2 /></Btn> : <Btn className="tint" onClick={() => go('scan')}>Scan a new one <ChevronRight /></Btn>}
      <p className="lfoot">Since {short(first.at)}{ate.length > 0 && <> <b>Eaten {ate.length === 1 ? 'once' : `${ate.length} times`}</b></>}</p></motion.li>
  }
  return <div className="histv"><header className="top"><div className="bar"><Round label="Back" onClick={back}><ChevronLeft /></Round><h1>History</h1></div></header>
    {!s.log.length ? <div className="none"><History /><h2>Nothing has happened yet</h2><p>Every pack you scan gets a card here, with what happened to it.</p><Btn onClick={() => go('scan')}><Camera /> Scan a pack</Btn></div> : <>
      <div className="pad slim"><Pills on={tab} set={(v) => { setTab(v); setMany(6) }} of={[['home', 'At home'], ['gone', 'Gone']]} label="Show" /></div>
      <AnimatePresence mode="wait" initial={false}><motion.ul key={tab} className="lives" exit={{ opacity: 0, transition: { duration: 0.1 } }}>{list.slice(0, many).map(card)}</motion.ul></AnimatePresence>
      {!list.length && <p className="pad">{tab === 'gone' ? 'Packs you finish or remove come here. You can put them back.' : `Nothing on your shelf now. ${other} ${other === 1 ? 'pack is' : 'packs are'} under “Gone”.`}</p>}
      {list.length > many && <button type="button" className="lall" onClick={() => setMany(many + 10)}>See {list.length - many} more <ChevronDown /></button>}
      <Btn kind="quiet" onClick={() => sheet('Clear history?', <><p>This removes every card here. Packs on your shelf and what you ate stay. Packs you removed can no longer be put back.</p><Btn kind="bad" onClick={() => { d({ t: 'set', patch: { log: [] } }); close(); say('History cleared') }}>Clear history now</Btn><Btn kind="edge" onClick={close}>Keep it</Btn></>)}><Trash2 /> Clear history</Btn></>}</div>
}
