// The wait, made worth watching: the lines found on the person's own photo, and the glass on the one being read. Nothing here is made up.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { Check, Clock, ScanBarcode, TriangleAlert } from 'lucide-react'
import { ALLERGENS, HEAD, checkAll, readNutrition } from './engine.ts'
import { details } from './details.ts'
import { printedDay } from './store.tsx'
import type { Seen as News } from './reader.ts'
import type { Person } from './data.ts'
import { Btn, buzz } from './ui.tsx'
import { BARCODE, type BarcodeNow } from './barcode.ts'
import './sides.css'

type Box = { x: number; y: number; w: number; h: number }
export type Seen = { page?: string; photo?: number; lines: Box[]; read: number[]; words: string[]; text: string }
export const NONE: Seen = { lines: [], read: [], words: [], text: '' }
export function add(s: Seen, e: News | { page: string; photo: number }): Seen {
  // a second, closer look starts again on a new picture. The words already caught stay
  if ('page' in e) return { ...NONE, page: e.page, photo: e.photo, words: s.words, text: s.text }
  if ('lines' in e) return { ...s, lines: e.lines, read: [] }
  const now = checkAll(e.text, ALLERGENS).filter((f) => f.kind !== 'unsure').map((f) => f.word.toLowerCase()).filter((w) => !s.words.includes(w))
  return { ...s, text: `${s.text}\n${e.text}`, read: [...s.read, e.line], words: now.length ? [...s.words, ...new Set(now)] : s.words }
}
const TIPS = ['Ingredients are printed largest first, by weight.', '“May contain” is often the very last line.', 'The date is often on a seam, or near the top.', 'A star (*) leads to a small note, often on the back.']
const GLASS = 104, ZOOM = 2.2
/** It glides to the line being read, and shows that part of the photo larger. */
function Glass({ src, at, w, h }: { src: string; at: Box; w: number; h: number }) {
  const still = useReducedMotion(), o = { stiffness: 90, damping: 20 }, tx = useMotionValue(w / 2), ty = useMotionValue(h / 2), x = useSpring(tx, o), y = useSpring(ty, o)
  useEffect(() => { const u = (at.x + Math.min(at.w, 0.5) / 2) * w, v = (at.y + at.h / 2) * h; if (still) { x.jump(u); y.jump(v) } else { tx.set(u); ty.set(v) } }, [at, w, h])
  const left = useTransform(x, (v) => v - GLASS / 2), top = useTransform(y, (v) => v - GLASS / 2), ix = useTransform(x, (v) => GLASS / 2 - v * ZOOM), iy = useTransform(y, (v) => GLASS / 2 - v * ZOOM)
  return <motion.div className="glass" style={{ x: left, y: top }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}><div><motion.img src={src} alt="" style={{ x: ix, y: iy, width: w * ZOOM, height: h * ZOOM }} /></div></motion.div>
}
export function Reading({ first, seen, busy, people, stop, names = [], bar }: { /** what each photo is called, in the order they are read */ names?: string[]; bar?: { st: BarcodeNow; code?: string }; first?: string; seen: Seen; busy: number; people: Person[]; stop: () => void }) {
  const img = useRef<HTMLImageElement>(null), [size, setSize] = useState<[number, number]>([0, 0]), [at, setAt] = useState<Box>(), [tip, setTip] = useState(0), { lines, read, words, page } = seen, done = new Set(read), src = page ?? first
  const measure = () => { const i = img.current; if (i) setSize([i.offsetWidth, i.offsetHeight]) }
  // the reader is quicker than the eye: the glass moves on two or three times a second, always to a line just read
  const last = useRef(seen); last.current = seen
  useEffect(() => { const t = setInterval(() => { const s = last.current; setAt(s.lines[s.read.at(-1) ?? 0]) }, 380); return () => clearInterval(t) }, [])
  useEffect(() => { const t = setInterval(() => setTip((n) => n + 1), 5000); return () => clearInterval(t) }, [])
  useEffect(() => { if (words.length) buzz() }, [words.length])
  const found = useMemo(() => { const n = Object.keys(readNutrition(seen.text)).length, t = details(seen.text).useBy; return { list: HEAD.test(seen.text), n, t } }, [seen.text])
  const rows: [string, string, 'warn' | 'ok'][] = [['Allergy words', words.join(', '), 'warn'], ['Ingredients', found.list ? 'Found' : '', 'ok'], ['Numbers', found.n ? String(found.n) : '', 'ok'], ['Date', found.t ? printedDay(found.t.iso, found.t.month) : '', 'ok']]
  const say = !lines.length ? (busy === 0 && !page ? 'Getting ready' : 'Looking for print') : `Reading line ${Math.min(read.length + 1, lines.length)} of ${lines.length}`
  return <section className="reading"><div className="hero"><i className="burst" /><div className="readpage">{src && <img ref={img} src={src} alt="" onLoad={measure} />}
      {lines.map((b, i) => <i key={i} data-read={done.has(i) || undefined} style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%`, '--n': Math.min(i, 24) } as React.CSSProperties} />)}
      {page && at && size[0] > 0 && <Glass src={page} at={at} w={size[0]} h={size[1]} />}{!lines.length && <u />}</div></div>
    <div className="answer"><header><div><h1>{say}</h1><p role="status"><b>{people.length ? `${people.map((x) => x.name).join(', ')}: not checked yet` : 'Not checked yet'}</b></p></div></header>
      <progress max={1} value={busy} aria-label="Reading" />{names.length > 1 && <p className="nth">Photo {(seen.photo ?? 0) + 1} of {names.length}: {names[seen.photo ?? 0]}</p>}{busy === 0 && <p>The first time takes a little longer.</p>}
      <h2>Found so far</h2><ul className="sofar" aria-live="polite">{rows.map(([a, b, tone], k) => <Fragment key={a}><li data-tone={b ? tone : undefined}><AnimatePresence mode="wait" initial={false}><motion.i key={b ? 1 : 0} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 18 }}>{!b ? <Clock /> : tone === 'warn' ? <TriangleAlert /> : <Check />}</motion.i></AnimatePresence><span>{a}</span><b>{b || 'Looking'}</b></li>
        {!k && bar && <li data-tone={bar.st === 'listed' ? 'ok' : undefined}><i>{bar.st === 'listed' ? <Check /> : bar.st === 'looking' || bar.st === 'found' ? <Clock /> : <ScanBarcode />}</i><span>Barcode{bar.code && <small>{bar.code}</small>}</span><b>{BARCODE[bar.st]}</b></li>}</Fragment>)}</ul>
      <div className="tip" aria-hidden><AnimatePresence mode="wait" initial={false}><motion.p key={tip % TIPS.length} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ duration: 0.22 }}>{TIPS[tip % TIPS.length]}</motion.p></AnimatePresence></div></div>
    <Btn kind="edge" onClick={stop}>Cancel</Btn></section>
}
