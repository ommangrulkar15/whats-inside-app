import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { foundWords, todayIso } from './engine.ts'
import type { Pack } from './data.ts'
import { Btn, buzz, useNav } from './ui.tsx'

type Tip = { title: string; text: string; word?: string }
/** Only things that are true for every pack in India. One line each. */
const TIPS: Tip[] = [
  { title: 'The first ingredient is the biggest', text: 'Ingredients are printed from most to least. Read the first three.' },
  { title: '“May contain” is a warning too', text: 'It means a little can be in there. Do not skip that line.' },
  { title: 'Follow the little star', text: 'A * on the front leads to a small note, often on the back.' },
  { title: '“No added sugar” is not “no sugar”', text: 'Milk and fruit bring their own. Look at total sugars.' },
  { title: 'Compare in 100 g', text: 'A serving can be very small. The numbers for 100 g are fair for every pack.' },
  { title: 'The date likes to hide', text: 'Look at the seam, the lid and the bottom. It is often printed in faint dots.' },
]
/** One tip at a time. A word that is printed on their own packs comes first, then a different one each day. */
export function Tips({ packs, avoids }: { packs: Pack[]; avoids: string[] }) {
  const { go } = useNav(), w = foundWords(packs, avoids), day = Math.floor(Date.parse(todayIso()) / 864e5)
  const own = w.map((x): Tip => ({ title: `${x.word}? ${x.says}`, text: `Printed on ${x.on.length === 1 ? 'one' : x.on.length} of your packs.`, word: x.word })), turned = TIPS.map((_, i) => TIPS[(i + day) % TIPS.length])
  const all = turned.flatMap((t, i) => (own[i] ? [own[i], t] : [t])), [i, set] = useState(0), t = all[i % all.length]
  return <section className="tipbox" aria-label="Label tips"><div className="tiphead"><h2>Label tips</h2><small>{(i % all.length) + 1} of {all.length}</small></div>
    <AnimatePresence mode="popLayout" initial={false}><motion.div key={i} aria-live="polite" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0, transition: { duration: 0.13 } }} transition={{ type: 'spring', stiffness: 330, damping: 30 }}><b>{t.title}</b><p>{t.text}</p></motion.div></AnimatePresence>
    <div className="tipnav">{t.word && <Btn kind="quiet" onClick={() => go('word', { w: t.word! })}>See the packs</Btn>}<Btn kind="edge" onClick={() => { buzz(); set(i + 1) }}>Next tip <ArrowRight /></Btn></div></section>
}
