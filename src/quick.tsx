import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ChevronDown, Sparkles } from 'lucide-react'
import type { Claim } from './promises.ts'
import { ARRIVE, Btn, buzz } from './ui.tsx'
import './quick.css'

export type Picture = 'off' | 'ask' | 'busy' | 'done' | 'failed' | 'offline' | 'used up'
const BUTTON = { ask: 'Check the front with AI', busy: 'Please wait', failed: 'Try the front again', offline: 'Try the front again' }

const long = (s: string) => s.length > 60 || undefined, isPic = (c: Claim) => c.about === 'picture'

function Row({ c, i }: { c: Claim; i: number }) {
  const says = isPic(c) ? <><i className="qk-ai">AI</i> sees on the front</> : c.about === 'lines' ? <><i className="qk-ai">AI</i> found on the front</> : 'The front says'
  return <motion.li className={c.look ? 'qk-row' : 'qk-row qk-fit'} data-ai={isPic(c) || undefined} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...ARRIVE, delay: i * 0.07 }}>
    <div><small>{says}</small> <b data-long={long(c.front)}>{c.front}</b></div>
    {/* the small print is made big, with the spring of the lens */}
    {c.back && <div><small>The back says</small> <motion.q data-long={long(c.back)} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.18 + i * 0.07 }}>{c.back}</motion.q></div>}
    {c.note && (c.look || !c.back) && <p>{c.note}</p>}
  </motion.li>
}

/** What the front suggests beside what the back prints. It shows the words and leaves the choice to the person.
 *  Only what is worth a look is open. When both sides fit, one line says so, and a tap shows the words. */
export function Quick({ rows, picture, onPicture }: { rows: Claim[]; picture: Picture; onPicture: () => void }) {
  const [all, setAll] = useState(false), box = useRef<HTMLElement>(null), tapped = useRef(false)
  // the button leaves when the picture is checked, so the place of a keyboard or screen reader moves to the answer
  useEffect(() => { if (picture === 'done' && tapped.current) { tapped.current = false; if (document.activeElement === document.body) box.current?.focus({ preventScroll: true }) } }, [picture])
  if (!rows.length && picture === 'off') return null
  const rank = (c: Claim) => (c.look ? 0 : 2) + (isPic(c) ? 0 : 1), sorted = [...rows].sort((a, b) => rank(a) - rank(b)), look = rows.filter((c) => c.look).length, pics = rows.filter(isPic), fits = pics.length > 0 && pics.every((c) => !c.look)
  // someone who asked for the picture always sees at least its first row, because it comes first
  const few = Math.min(3, look), shown = all ? sorted : sorted.slice(0, few), more = rows.length - few, saw = pics.map((c) => c.front.replace(/^A picture of /, '')).join(', ')
  // the answer is on the screen already, unless the picture changed nothing there
  const news = picture !== 'done' ? '' : !pics.length && !rows.some((c) => c.about === 'lines') ? 'AI looked, and found nothing to compare.' : fits && look > 0 ? 'The picture fits the back.' : ''
  const says = { off: '', ask: 'Sends the front photo and the words of the back.', busy: 'The AI is looking at both sides.', failed: 'The AI is busy. Try again in a minute.', offline: 'No internet just now. Try again later.', 'used up': 'No more AI checks today. Try again tomorrow.', done: news || 'The front is checked.' }[picture]
  return <section className="qk" ref={box} tabIndex={-1} aria-label="Front and back" data-calm={!look || undefined}>
    {look > 0 && <h2>{look === 1 ? 'One thing to look at' : `${look} things to look at`}</h2>}
    {!look && rows.length > 0 && <button type="button" className="line" aria-expanded={all} onClick={() => { buzz(); setAll(!all) }}><Sparkles /><span><b>{fits ? 'The picture fits the back' : 'The front fits the back'}</b><small>{fits && `AI saw ${saw}. It can be wrong. `}This is not an allergy check.</small></span><ChevronDown className="go" /></button>}
    {shown.length > 0 && <ul>{shown.map((c, i) => <Row key={c.about + c.front + c.back} c={c} i={i < few ? i : i - few} />)}</ul>}
    {look > 0 && more > 0 && <button type="button" className="qk-all" aria-expanded={all} onClick={() => { buzz(); setAll(!all) }}>{all ? 'Show less' : `Show ${more} more`}<ChevronDown /></button>}
    {picture !== 'off' && <div className={picture === 'done' && !news ? 'sr' : 'qk-pic'}>
      {picture === 'busy' && <i className="qk-wait" aria-hidden><i /></i>}
      {/* one button for three states, so it keeps the focus while the words change */}
      {picture !== 'done' && picture !== 'used up' && <Btn kind="edge" aria-disabled={picture === 'busy'} onClick={() => { if (picture === 'busy') return; buzz(); tapped.current = true; onPicture() }}><Sparkles /> {BUTTON[picture]}</Btn>}
      <p role="status">{says}</p>
    </div>}
    {look > 0 && <p className="qk-end">{(pics.length > 0 || rows.some((c) => c.about === 'lines')) && 'AI can be wrong. '}This is not an allergy check.</p>}
  </section>
}
