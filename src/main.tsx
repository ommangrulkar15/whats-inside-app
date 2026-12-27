import { StrictMode, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { House, Search as Glass, Settings2, Soup, Users } from 'lucide-react'
import '@fontsource/archivo-narrow/700.css'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './app.css'
import { Store, blocked, damaged, load, useStore } from './store.tsx'
import { offline } from './phone.ts'
import { ARRIVE, LEAVE, NavCtx, Sheet, buzz, lifted, type Nav, type View } from './ui.tsx'
import { Compare, Food, Guest, People, PersonView, Result, Scan, Search, Settings, WordView } from './screens.tsx'
import { Home, Todo } from './home.tsx'
import { HistoryView } from './history.tsx'
import { Guide } from './guide.tsx'

type Spot = { v: View; p: Record<string, string>; k: number }
const TABS: [View, string, ReactNode][] = [['home', 'Home', <House />], ['food', 'My food', <Soup />], ['scan', 'Scan', <Glass />], ['people', 'People', <Users />], ['settings', 'Settings', <Settings2 />]]
let key = 0
/** Made for phones. On a computer it sits in a drawn phone: always 390 x 844, scaled evenly to fit. */
const fit = () => (innerWidth >= 640 && innerHeight >= 500 && !matchMedia('(pointer: coarse)').matches ? Math.min(1, (innerHeight - 40) / 872) : 0)
const Clock = () => { const f = () => new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: false }), [t, set] = useState(f); useEffect(() => { const i = setInterval(() => set(f()), 10000); return () => clearInterval(i) }, []); return <div className="clock" aria-hidden><b>{t}</b><i /></div> }
const spot = (v: View, p: Record<string, string> = {}): Spot => ({ v, p, k: ++key })

function App() {
  const { s, d, full } = useStore()
  const [stack, set] = useState<Spot[]>(() => [spot('home')]), [dir, setDir] = useState(1), [sh, setSh] = useState<{ t: string; b: ReactNode; k: number } | null>(null), [msg, setMsg] = useState<{ t: string; k: number } | null>(null), here = stack.at(-1)!, main = useRef<HTMLElement>(null), [z, setZ] = useState(fit), framed = z > 0, [guide, setGuide] = useState(() => !s.toured && !s.started && !s.packs.length && !s.people.length && !blocked() && !damaged())
  useEffect(() => { const f = () => setZ(fit()); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const dark = !['result', 'person'].includes(stack.at(-1)!.v)
  const pop = useCallback(() => { setDir(-1); setSh(null); set((x) => (x.length > 1 ? x.slice(0, -1) : [spot('home')])) }, [])
  // the phone's own back button closes a sheet, then goes back a screen
  const sheetOpen = useRef(false); sheetOpen.current = !!sh || guide
  // with nothing left to close here, back keeps going until it reaches the website
  const root = useRef(false); root.current = stack.length === 1 && here.v === 'home'
  useEffect(() => { const f = () => (sheetOpen.current ? (setSh(null), setGuide(false)) : root.current ? history.back() : pop()); addEventListener('popstate', f); return () => removeEventListener('popstate', f) }, [pop])
  const nav0 = useRef<Nav>(null)
  const nav = useMemo<Nav>(() => ({
    go: (v, p) => { setSh(null); setDir(v === 'result' && lifted() ? 2 : 1); history.pushState(null, ''); set((x) => (TABS.some(([t]) => t === v && t !== 'scan') && !p ? [spot(v)] : [...x.filter((y) => !(v === 'result' && y.v === 'scan')), spot(v, p)])) },
    back: pop, sheet: (t, b) => { history.pushState(null, ''); setSh({ t, b, k: ++key }) }, close: () => setSh(null), say: (t) => setMsg({ t, k: ++key }), guide: () => { nav0.current?.go('home'); setGuide(true) },
  }), [pop]); nav0.current = nav
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2200); return () => clearTimeout(t) }, [msg])
  useEffect(() => { if (!s.undo) return; const u = s.undo, t = setTimeout(() => d({ t: 'set', patch: { undo: undefined } }), 6000); return () => { void u; clearTimeout(t) } }, [s.undo])
  useEffect(() => { main.current?.scrollTo(0, 0); if (here.k > 1 && (here.v !== 'search' || here.p.kinds)) main.current?.focus({ preventScroll: true }) }, [here.k])
  const p = here.p, tabs = !['scan', 'person', 'search', 'guest', 'word', 'history'].includes(here.v)
  return <NavCtx.Provider value={nav}><div className="phone" data-framed={framed || undefined} data-sized={z > 0 || undefined} style={z ? { zoom: z } : undefined}>{z > 0 && <><s /><s /><u /></>}<div className="glassy">{(full || blocked()) && <button type="button" className="unsaved" role="alert" onClick={() => here.v !== 'settings' && nav.go('settings')}><b>{blocked() ? 'We could not open what is saved on this phone.' : 'New changes are not being saved.'}</b> {blocked() ? 'People may be missing, so nothing is checked for them. Close the app and open it again.' : 'See Settings.'}</button>}<main ref={main} inert={guide} tabIndex={-1} data-view={here.v} data-tabs={tabs || undefined}>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}><motion.div key={here.k} className="view" custom={dir} variants={{ in: (x: number) => (x === 2 ? { x: 0, opacity: 1 } : { x: x * 40, opacity: 0 }), on: { x: 0, opacity: 1, transition: ARRIVE }, out: (x: number) => (x === 2 ? { opacity: 0.99, transition: { duration: 0.42 } } : { x: x * -24, opacity: 0, transition: LEAVE }) }} initial="in" animate="on" exit="out" data-top={dark ? 'dark' : 'light'}>{framed && <Clock />}
        {here.v === 'home' ? <Home /> : here.v === 'people' ? <People /> : here.v === 'guest' ? <Guest /> : here.v === 'word' ? <WordView at={p.w} /> : here.v === 'scan' ? <Scan ask={p.ask} over={p.over} /> : here.v === 'result' ? <Result id={p.id} /> : here.v === 'food' ? <Food tab={p.tab} /> : here.v === 'compare' ? <Compare a={p.a} b={p.b} /> : here.v === 'person' ? <PersonView id={p.id} /> : here.v === 'search' ? <Search kinds={p.kinds} kind={p.kind} /> : here.v === 'history' ? <HistoryView /> : <Settings />}</motion.div></AnimatePresence></main>
    <AnimatePresence>{tabs && here.v !== 'result' && here.v !== 'settings' && <Todo key="todo" />}</AnimatePresence>
    {tabs && here.v !== 'result' && <nav className="tabs" aria-label="Main" inert={guide}>{TABS.map(([v, l, i]) => <motion.button type="button" key={v} whileTap={{ scale: 0.92 }} className={v === 'scan' ? 'fab' : ''} data-call={v === 'scan' && !s.packs.length || undefined} aria-current={here.v === v ? 'page' : undefined} onClick={() => { if (here.v !== v) { buzz(); nav.go(v) } }}>{here.v === v && v !== 'scan' && <motion.u layoutId="tab" transition={{ type: 'spring', stiffness: 480, damping: 34 }} />}<i>{i}</i>{l}</motion.button>)}</nav>}
    <AnimatePresence>{s.undo && <motion.div className="toast" role="status" key="undo" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}><span>{s.undo.label}</span><button type="button" onClick={() => { buzz(); d({ t: 'undo' }) }}><svg className="left" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="9" pathLength={1} /></svg>Undo</button></motion.div>}{!s.undo && msg && <motion.div className="toast" role="status" key={msg.k} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}><span>{msg.t}</span></motion.div>}</AnimatePresence>
    <AnimatePresence>{sh && <Sheet key={sh.k} title={sh.t} onClose={() => setSh(null)}>{sh.b}</Sheet>}</AnimatePresence>{guide && <Guide close={() => { setGuide(false); if (!s.toured) d({ t: 'set', patch: { toured: true } }) }} />}</div></div></NavCtx.Provider>
}
const first = await load()
createRoot(document.getElementById('root')!).render(<StrictMode><MotionConfig reducedMotion="user"><Store first={first}><App /></Store></MotionConfig></StrictMode>)
offline()
