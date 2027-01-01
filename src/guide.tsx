import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Camera } from 'lucide-react'
import { Btn, Seg, buzz, useNav } from './ui.tsx'
import { useStore } from './store.tsx'

type Step = { at?: string; title: string; text: string }
/** Each step points at the real button. What is not on this screen is left out. */
const STEPS: Step[] = [
  { at: '.tabs .fab', title: 'Scan', text: 'Start here. Photograph the back of a pack. Add the front and the date too, if you like.' },
  { at: '.beginrest > .two', title: 'No good light?', text: 'Use the barcode, or type the words yourself.' },
  { at: '.ways', title: 'Ways to check', text: 'A photo, the barcode, typing, or a check for a guest. Tap one to choose it.' },
  { at: '.whofor, .beginrest .ask.first, .beginrest .for', title: 'People', text: 'Add who eats at home and what they avoid. Then every pack is checked for each of them.' },
  { at: '.tabs button:nth-child(2)', title: 'My food', text: 'All your packs, the nearest date first. What you eat adds up here too.' },
  { at: '.home [aria-label="History"]', title: 'History', text: 'What came home, what was eaten, and what was thrown away.' },
  { at: '.tabs button:nth-child(4)', title: 'Small print', text: 'What the front says beside what the back says, for all your packs.' },
  { at: '.tabs button:nth-child(5)', title: 'Settings', text: 'The people at home, larger text, a dark theme, a copy of your data, and this guide again.' },
]
type Box = { x: number; y: number; w: number; h: number; H: number }
export function Guide({ close }: { close: () => void }) {
  const { s, d } = useStore(), { go } = useNav(), root = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), still = useReducedMotion(), [list, setList] = useState<Step[]>([]), [n, setN] = useState(-1), [box, setBox] = useState<Box | null>(null), step = list[n], end = n >= 0 && n === list.length
  const find = (s: Step) => root.current!.parentElement!.querySelector<HTMLElement>(s.at!)
  useLayoutEffect(() => {
    if (!step) return setBox(null)
    const see = () => {
      const el = find(step), r = root.current!; if (!el) return
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      // on a computer the drawn phone is scaled, so sizes on the screen are not the phone's own
      const b = r.getBoundingClientRect(), k = b.width / r.offsetWidth || 1
      // the round Scan button stands out above its place in the menu, so its picture counts too
      const all = [el, ...el.querySelectorAll(':scope > i')].map((e) => e.getBoundingClientRect()), left = Math.min(...all.map((x) => x.left)), top = Math.min(...all.map((x) => x.top)), a = { left, top, width: Math.max(...all.map((x) => x.right)) - left, height: Math.max(...all.map((x) => x.bottom)) - top }
      setBox({ x: (a.left - b.left) / k - 6, y: (a.top - b.top) / k - 6, w: a.width / k + 12, h: a.height / k + 12, H: r.offsetHeight })
    }
    see(); addEventListener('resize', see); return () => removeEventListener('resize', see)
  }, [step])
  useEffect(() => { card.current?.focus({ preventScroll: true }) }, [n])
  const turn = (d: number) => { buzz(); if (n < 0) setList(STEPS.filter((s) => find(s))); setN(n + d) }
  const low = box && box.y + box.h / 2 > box.H / 2, place = !box ? undefined : low ? { bottom: box.H - box.y + 14 } : { top: box.y + box.h + 14 }
  return <div className="guide" ref={root} data-point={!!box || undefined} onKeyDown={(e) => { if (e.key === 'Escape') close() }}>
    {box && <motion.i className="ringed" aria-hidden initial={false} animate={{ x: box.x, y: box.y, width: box.w, height: box.h }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 32 }} />}
    <motion.div key={n} ref={card} className="gcard" role="dialog" aria-modal aria-labelledby="gt" aria-describedby="gd" tabIndex={-1} style={place} initial={{ opacity: 0, y: still ? 0 : low ? 14 : -14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
      {n < 0 ? <><img src="img/f-back.webp" alt="" /><h2 id="gt">Small print, made big</h2><p id="gd">Photograph a food pack. We read the tiny words, and show what is printed for each person at home.</p><div className="gsize"><small>Which size is easy to read?</small><Seg label="Text size" on={s.size} set={(size) => d({ t: 'set', patch: { size } })} of={[[1, 'Standard'], [1.15, 'Large'], [1.3, 'Largest']]} /></div><Btn onClick={() => turn(1)}>Show me the buttons</Btn><Btn kind="quiet" onClick={close}>Skip</Btn></>
        : end ? <><h2 id="gt">Keep the pack in your hand</h2><p id="gd">The app only tells you what is printed, and it can misread a word. So always check the pack. It is not a doctor.</p><Btn onClick={() => { close(); go('scan') }}><Camera /> Photograph a pack</Btn><Btn kind="quiet" onClick={close}>Look around first</Btn></>
          : step && <><small>{n + 1} of {list.length}</small><h2 id="gt">{step.title}</h2><p id="gd">{step.text}</p><div className="gnav"><Btn kind="quiet" onClick={close}>Skip</Btn><Btn onClick={() => turn(1)}>Next</Btn></div></>}
    </motion.div></div>
}
