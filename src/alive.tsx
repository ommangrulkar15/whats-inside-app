// Small things that answer a touch. Every one of them stops moving when the phone asks for less motion.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from 'motion/react'
import { Check, RotateCw } from 'lucide-react'
import { Img, buzz } from './ui.tsx'
import type { Pack } from './data.ts'

/** A number that counts to its value once. A screen reader only hears the value. */
export function Num({ v, dp = 0 }: { v: number; dp?: number }) {
  const ref = useRef<HTMLSpanElement>(null), still = useReducedMotion(), from = useRef(0)
  useEffect(() => { if (still) { ref.current!.textContent = v.toFixed(dp); return } const a = animate(from.current, v, { duration: 0.6, ease: [0.23, 1, 0.32, 1], onUpdate: (x) => { if (ref.current) ref.current.textContent = x.toFixed(dp) } }); from.current = v; return () => a.stop() }, [v, still])
  return <><span ref={ref} aria-hidden>{v.toFixed(dp)}</span><span className="sr">{v.toFixed(dp)}</span></>
}
/** The pack in your hand: it leans as you swipe it, and turns over when we have both sides. */
export function Pack3D({ p, onTurn }: { p: Pack; onTurn?: (back: boolean) => void }) {
  const [back, set] = useState(false), x = useMotionValue(0), lean = useTransform(x, [-120, 120], [-9, 9]), still = useReducedMotion(), two = !!p.back && !!p.img, turn = () => { if (two) { buzz(); set(!back); onTurn?.(!back) } }
  const face = <motion.div className="faces" animate={{ rotateY: back ? 180 : 0 }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 20 }}><Img p={p} />{two && <img className="pk other" src={p.back} alt="" draggable={false} data-own={!p.back!.startsWith('img/') || undefined} />}</motion.div>
  return <motion.div className="pack3d" style={{ x, rotate: lean }} drag={still ? false : 'x'} dragSnapToOrigin dragElastic={0.35} dragConstraints={{ left: 0, right: 0 }} dragTransition={{ bounceStiffness: 380, bounceDamping: 18 }} onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 50) turn() }}>
    {two ? <button type="button" aria-label={back ? 'Turn it to the front' : 'Turn it to the back'} onClick={turn}>{face}<span className="turnme" aria-hidden><RotateCw />{back ? 'Back' : 'Front'}</span></button> : face}</motion.div>
}
/** Packs on a shelf lean into the swipe, then stand up again. */
export function useLean(ref: RefObject<HTMLElement | null>) {
  const { scrollX } = useScroll({ container: ref }), v = useSpring(useVelocity(scrollX), { stiffness: 260, damping: 26 }), still = useReducedMotion()
  return useTransform(v, (n) => (still ? 0 : Math.max(-8, Math.min(8, n / -160))))
}
/** Held down, not tapped: saying "I compared the words" should take a moment. A keyboard or a screen reader can simply press it. */
export function Hold({ onDone, children }: { onDone: () => void; children: ReactNode }) {
  const t = useRef<ReturnType<typeof setTimeout>>(undefined), [on, set] = useState(false), [ok, setOk] = useState(false), byHand = useRef(false), [taps, setTaps] = useState(0)
  const end = () => { clearTimeout(t.current); set(false) }, go = () => { setOk(true); buzz([18, 40, 30]); setTimeout(onDone, 260) }
  useEffect(() => () => clearTimeout(t.current), [])
  return <motion.button type="button" className="btn main holdbtn" data-on={on || undefined} data-ok={ok || undefined} whileTap={{ scale: 0.97 }} onContextMenu={(e) => e.preventDefault()}
    onPointerDown={() => { if (ok) return; byHand.current = true; buzz(); set(true); t.current = setTimeout(go, 900) }} onPointerUp={end} onPointerLeave={end} onPointerCancel={end}
    onClick={(e) => { if (!ok) { /* not everyone can hold: a third tap counts too */ if (!byHand.current || taps > 1) go(); else setTaps(taps + 1) } byHand.current = false }}><i aria-hidden /><span>{ok ? <><Check /> Saved</> : taps && !on ? 'Keep holding' : children}</span></motion.button>
}
