import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ChevronDown, ScanSearch } from 'lucide-react'
import type { Claim } from './promises.ts'
import { ARRIVE, Btn, buzz } from './ui.tsx'
import './quick.css'

export type Picture = 'off' | 'ask' | 'busy' | 'done' | 'failed' | 'offline' | 'used up'
const SEEN = 'Seen by AI, please check'
const BUTTON = { ask: 'Check the picture too', busy: 'Please wait', failed: 'Try the picture again', offline: 'Try the picture again' }

const long = (s: string) => s.length > 60 || undefined

function Row({ c, i }: { c: Claim; i: number }) {
  const ai = c.about === 'picture'
  return <motion.li className={c.look ? 'qk-row' : 'qk-row qk-fit'} data-ai={ai || undefined} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...ARRIVE, delay: i * 0.07 }}>
    {ai && <small className="qk-ai">{SEEN}</small>}
    {c.look ? <><div><small>The front suggests</small> <b data-long={long(c.front)}>{c.front}</b></div>
      {/* the small print is made big, with the spring of the lens */}
      {c.back && <div><small>The back says</small> <motion.q data-long={long(c.back)} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.18 + i * 0.07 }}>{c.back}</motion.q></div>}
      {c.note && <p>{c.note}</p>}</> : <p><b>{c.front}:</b> {c.back ? <>the back says “{c.back}”</> : c.note}</p>}
  </motion.li>
}

/** What the front suggests beside what the back prints. It shows the words and leaves the choice to the person. */
export function Quick({ rows, picture, onPicture }: { rows: Claim[]; picture: Picture; onPicture: () => void }) {
  const [all, setAll] = useState(false), head = useRef<HTMLHeadingElement>(null), tapped = useRef(false)
  // the button leaves when the picture is checked, so the place of a keyboard or screen reader moves to the answer
  useEffect(() => { if (picture === 'done' && tapped.current) { tapped.current = false; if (document.activeElement === document.body) head.current?.focus({ preventScroll: true }) } }, [picture])
  if (!rows.length && picture === 'off') return null
  const rank = (c: Claim) => (c.look ? 0 : 2) + (c.about === 'picture' ? 0 : 1), sorted = [...rows].sort((a, b) => rank(a) - rank(b)), seen = sorted.findIndex((c) => c.about === 'picture')
  // someone who asked for the picture always sees at least its first row
  const few = Math.max(3, seen + 1), shown = all ? sorted : sorted.slice(0, few)
  const says = { off: '', ask: 'Sends only this front photo to an AI. AI can be wrong.', busy: 'The AI is looking at the front photo.', failed: 'The AI is busy. Try again in a minute. Everything else works.', offline: 'No internet just now. Everything else works.', 'used up': 'No more AI checks today. Try again tomorrow. Everything else works.', done: seen < 0 ? 'The picture is checked. We found nothing to put beside the back.' : `The picture is checked. Look for “${SEEN}”.` }[picture]
  return <section className="qk">
    <h2 ref={head} tabIndex={-1}>{rows.length ? 'Front and back' : 'The picture on the front'}</h2>
    {rows.length > 0 && <ul>{shown.map((c, i) => <Row key={c.about + c.front + c.back} c={c} i={i < few ? i : i - few} />)}</ul>}
    {rows.length > few && <button type="button" className="qk-all" aria-expanded={all} onClick={() => { buzz(); setAll(!all) }}>{all ? 'Show fewer' : `Show all ${rows.length}`}<ChevronDown /></button>}
    {picture !== 'off' && <div className="qk-pic">
      {picture === 'busy' && <i className="qk-wait" aria-hidden><i /></i>}
      {/* one button for three states, so it keeps the focus while the words change */}
      {picture !== 'done' && picture !== 'used up' && <Btn kind="edge" aria-disabled={picture === 'busy'} onClick={() => { if (picture === 'busy') return; buzz(); tapped.current = true; onPicture() }}><ScanSearch /> {!rows.length && picture === 'ask' ? 'Check the picture' : BUTTON[picture]}</Btn>}
      <p role="status">{says}</p>
    </div>}
    <p className="qk-end">This is not an allergy check.</p>
  </section>
}
