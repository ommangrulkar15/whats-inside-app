import { useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Pencil, Share2, Volume2, Trash2, ChevronRight, CircleCheck, Eraser } from 'lucide-react'
import { addsUp, ALLERGENS, AVOID, INS, checkAll, daysLeft, firstIngredient, flatLabel, readAdditives, salt, saltShare, todayIso, unclear, type Nutrition } from './engine.ts'
import { KINDS, PRACTICE, kindName, kindOf, nameless, type Pack, type Practice } from './data.ts'
import { levelsOf } from './level.ts'
import { day, endDay, useStore, printedDay } from './store.tsx'
import { Btn, Chip, Img, MarkIcon, Seg, Sure, Switch, buzz, judge, uid, useNav } from './ui.tsx'
import { Hold } from './alive.tsx'

const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '')
export const Line = ({ icon, title, note, end, onClick }: { icon: React.ReactNode; title: string; note?: string; end?: React.ReactNode; onClick: () => void }) =>
  <motion.button type="button" whileTap={{ scale: 0.98 }} className="line" onClick={onClick}>{icon}<span><b>{title}</b>{note && <small>{note}</small>}</span>{end ?? <ChevronRight className="go" />}</motion.button>

/** Packs we drew ourselves. The back is still read by the camera code. */
export function PracticeSheet({ pick }: { pick: (p: Practice) => void }) {
  return <><p>We read a picture of its back on this phone, the same way we read your photo. The brands are made up.</p>
    <div className="samples">{PRACTICE.map((p) => <motion.button type="button" key={p.name} data-kind={p.food} whileTap={{ scale: 0.96 }} onClick={() => { buzz(); pick(p) }}><i><Img p={p} /></i><b>{p.name}</b><small>To practise</small></motion.button>)}</div></>
}

/** The person looks at the front and tells us. We never work the mark out ourselves. */
export function MarkSheet({ p }: { p: Pack }) {
  const { d } = useStore(), { close, say } = useNav()
  const set = (mark: Pack['mark'], noMark?: Pack['noMark']) => { d({ t: 'pack', pack: { ...p, mark, noMark, markPic: mark === p.mark ? p.markPic : undefined } }); buzz(); say('Saved'); close() }
  return <>{p.markPic && <img className="markbig" src={p.markPic} alt="The mark in your photo" />}<p>{p.markPic ? 'This is the mark we saw in your photo. Is it right?' : <>Look near the name on the <b>front</b>, then on the other sides. Which one is it?</>}</p>
    <Line icon={<MarkIcon mark="veg" />} title="Veg" note="Green circle in a green square" onClick={() => set('veg')} />
    <Line icon={<MarkIcon mark="nonveg" />} title="Non-veg" note="Brown triangle in a brown square" onClick={() => set('nonveg')} />
    <Line icon={<MarkIcon />} title="Can’t find it" note="We leave it as not known" onClick={() => set(undefined, 'notfound')} />
    <p className="fine">In India, egg counts as non-veg. Milk and honey count as veg. Plain milk, honey and packaged water need no mark. A veg mark says nothing about allergies.</p></>
}

/** The pack from each side we have a picture of, and the list made easy to read. */
export function LabelViews({ p }: { p: Pack }) {
  const [on, set] = useState<'list' | 'front' | 'back'>('list'), { items, warnings } = useMemo(() => flatLabel(p.text), [p.text]), real = p.source === 'photo' || p.source === 'sample'
  // a scanned pack keeps one small photo, and we do not know which side it shows
  const views = [...(p.img ? [['front', p.source === 'sample' || p.back ? 'Front' : p.source === 'web' ? 'Web picture' : 'Your photo', p.img] as const] : []), ...(p.back ? [['back', 'Back', p.back] as const] : [])], pic = views.find(([v]) => v === on)
  return <div className="views"><div aria-live="polite">{pic ? <><Peek key={pic[2]} src={pic[2]} alt={`${p.name}, ${pic[1].toLowerCase()}`} /><p className="fine">Tap the picture to make it bigger.{on === 'back' && p.source === 'sample' ? ' We drew this pack. It is not a real brand.' : ''}</p></>
    : <div className="flat"><h3>Ingredients</h3>{items.length ? <ol>{items.map((x, i) => <li key={i}><b>{x.name}</b>{(i === 0 || x.notes.length > 0) && <small>{[...x.notes, ...(i === 0 ? ['Printed first, so it is the largest by weight'] : [])].join('. ')}</small>}</li>)}</ol> : <p>{p.text.trim() ? 'We could not split this print into a list, and we will not guess. The words are below, as we read them.' : 'No ingredients yet. Add them with “Correct what we read”.'}</p>}
      {warnings.map((w) => <p key={w} className="says" data-real={real || undefined}><b>{w}</b><small>{real ? 'These words are printed on the pack' : p.source === 'web' ? 'From the web listing' : 'Typed by you'}</small></p>)}</div>}</div>
    {views.length > 0 && <div className="thumbs" role="group" aria-label="See the pack">{views.map(([v, l, src]) => <button type="button" key={v} aria-pressed={on === v} onClick={() => { buzz(); set(v) }}><img src={src} alt="" />{l}</button>)}<button type="button" aria-pressed={on === 'list'} onClick={() => { buzz(); set('list') }}><i aria-hidden><u /><u /><u /><u /></i>Clear label</button></div>}</div>
}

/** The printed text with the words that matter marked. */
export function IngredientsSheet({ p }: { p: Pack }) {
  const { s } = useStore(), own = [...new Set(s.people.flatMap((x) => x.avoids))], avoids = own.length ? own : ALLERGENS, odd = unclear(p.text), finds = checkAll(p.text, avoids), split = useMemo(() => flatLabel(p.text).items.length > 0, [p.text]), add = split ? [] : readAdditives(p.text), first = split ? null : firstIngredient(p.text)
  const [open, setOpen] = useState<string | null>(null)
  const parts = useMemo(() => {
    const words = [...finds.map((f) => f.word), ...odd].sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    return words.length ? p.text.split(new RegExp(`(?<![a-z])(${words.join('|')})(?![a-z])`, 'gi')) : [p.text]
  }, [p.text, finds.length])
  return <>{odd.length > 0 && <p className="note warn"><b>Look at your pack</b> We could not make out “{odd.join('”, “')}” in the warning.</p>}{finds.map((f) => <p key={f.avoid} className={`note ${f.kind === 'contains' ? 'bad' : 'warn'}`}><b>{f.kind === 'contains' ? 'Contains' : f.kind === 'may' ? 'May contain' : 'Not sure about'} {f.avoid.toLowerCase()}</b> We found “{f.word}”.</p>)}
    {first && <div className="big"><small>Printed first, so it is the largest by weight</small><strong>{first}</strong></div>}
    <LabelViews p={p} />
    <div className="print" data-soft={p.source === 'web' || p.source === 'typed' || undefined}><small>{p.source === 'web' ? 'From the web listing' : 'As we read it'}</small><p>{parts.map((x, i) => (i % 2 ? <mark key={i}>{x}</mark> : x))}</p></div>
    {add.length > 0 && <><h3>What are these numbers?</h3><div className="chips">{add.map((a) => <Chip key={a.code} on={open === a.code} set={() => setOpen(open === a.code ? null : a.code)}>INS {a.code}</Chip>)}</div>
      {open && <motion.p key={open} className="note" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>{(() => { const a = add.find((x) => x.code === open)!; return a.name ? <><b>{a.name}</b> {a.job}. Being listed does not make it unsafe.</> : <>We do not know this one yet. {Object.keys(INS).length} are explained so far.</> })()}</motion.p>}</>}
    <p className="fine">{split && readAdditives(p.text).length > 0 && 'An INS number being listed does not make it unsafe. '}We know {Object.values(AVOID).flat().length} words. A pack may use one we do not know.</p></>
}

export const SUM = 'Fat, carbohydrate and protein should make the printed calories, and here they do not. One may be wrong, so compare them with the pack.'
const ROWS: [keyof Nutrition, string][] = [['sugar', 'Total sugars'], ['satfat', 'Saturated fat'], ['added', 'Added sugars'], ['fat', 'Total fat'], ['fibre', 'Fibre'], ['carbs', 'Carbohydrate'], ['protein', 'Protein']]
export function NutritionSheet({ p }: { p: Pack }) {
  const [by, set] = useState<'100' | 'pack'>('100'), u = p.unit ?? 'g', lv = levelsOf(p), ask = (k: keyof Nutrition) => lv?.nut[k] === 'check' && <Sure l="check" />, k = by === 'pack' && p.grams ? p.grams / 100 : 1, n = p.nut
  if (!Object.keys(n).length) return <><p>We could not read any numbers on this pack.</p><Correct p={p} /></>
  return <>{p.grams && <Seg label="Amount" on={by} set={set} of={[['100', `Per 100 ${u}`], ['pack', `Whole ${p.grams} ${u}`]]} />}
    {lv && addsUp(n) !== false && <p className="how"><Sure l={lv.table} />{lv.table === 'check' ? 'Compare the marked numbers with your pack' : 'No digit looked unclear to us'}</p>}
    {addsUp(n) === false && <><p className="note warn"><b>Please check these numbers.</b> {SUM}</p><Correct p={p} /></>}
    {n.kcal !== undefined && <div className="big"><strong>{Math.round(n.kcal * k)}</strong><small>kcal</small>{ask('kcal')}</div>}
    {n.sodium !== undefined && <div className="saltbar"><b>{one(salt(n.sodium * k))} g salt</b>{ask('sodium')}<small>{saltShare(n.sodium * k)}% of the 5 g a day the WHO suggests for an adult</small><i><motion.u initial={{ width: 0 }} animate={{ width: `${Math.min(100, saltShare(n.sodium * k))}%` }} transition={{ type: 'spring', stiffness: 120, damping: 22 }} /></i></div>}
    <dl className="nums">{ROWS.filter(([r]) => n[r] !== undefined).map(([r, l]) => <div key={r}><dt>{l}</dt><dd>{one(n[r]! * k)} g{ask(r)}</dd></div>)}</dl>
    <p className="fine">{by === 'pack' ? 'Worked out from the per 100 figures. ' : 'As printed. '}Salt is sodium × 2.5.</p></>
}

export function DateSheet({ p }: { p: Pack }) {
  const { d } = useStore(), { close, say } = useNav(), [v, set] = useState(p.useBy ?? ''), e = endDay(p), [days, setDays] = useState(p.openDays ?? 0)
  return <>{e && <div className="big"><strong>{day(e, true)}</strong><small>{daysLeft(e) < 0 ? `${-daysLeft(e)} days past` : daysLeft(e) === 0 ? 'Today' : `${daysLeft(e)} days left`}{p.dateBy === 'you' ? ', typed by you' : ''}</small></div>}
    {p.useBy && p.dateHow === 'order' && <><p className="note warn"><b>Is the last day {printedDay(p.useBy, p.useByMonth)}?</b> We saw this date, but not clearly which label it belongs to. Look at your pack.</p><Btn onClick={() => { d({ t: 'pack', pack: { ...p, dateHow: undefined } }); say('Date saved'); close() }}>Yes, that is right</Btn></>}
    <label className="field"><span>Date on the pack</span><input type="date" value={v} onChange={(x) => set(x.target.value)} /></label>
    <Btn disabled={!v || v === p.useBy} onClick={() => { d({ t: 'pack', pack: { ...p, useBy: v, dateBy: 'you' } }); say('Date saved'); close() }}>Save date</Btn>
    <h3>{p.openedOn ? `Opened on ${day(p.openedOn)}` : 'Have you opened it?'}</h3>
    <label className="field"><span>The pack says to use it within (days)</span><input type="number" inputMode="numeric" min={0} max={365} value={days || ''} placeholder="Not printed" onChange={(x) => setDays(Math.max(0, +x.target.value))} /></label>
    <Btn kind="edge" onClick={() => { d({ t: 'pack', pack: { ...p, openedOn: p.openedOn ? undefined : todayIso(), openDays: days || undefined } }); say(p.openedOn ? 'Marked as sealed' : 'Opened today'); close() }}>{p.openedOn ? 'It is still sealed' : 'I opened it today'}</Btn>
    <p className="fine">A use-by date is for a sealed pack. “Use by” is about safety. “Best before” is about taste.</p></>
}

export function EatSheet({ p, leave }: { p: Pack; leave?: () => void }) {
  const { s, d } = useStore(), { close, say } = useNav(), [who, setWho] = useState<string>(), [asked, setAsked] = useState(false), [last, setLast] = useState(true), [pc, set] = useState(50), [feel, setFeel] = useState<'fine' | 'bad' | undefined>(), k = ((p.grams ?? 100) / 100) * (pc / 100), n = p.nut
  const fill = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); const to = Math.max(5, Math.min(100, Math.round((1 - (e.clientY - r.top) / r.height) * 20) * 5)); if (to !== pc) buzz(6); set(to) }
  const amount = pc === 100 ? 'the whole pack' : pc === 50 ? 'half the pack' : `${pc}% of the pack`
  return <><div className="fill" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fill(e) }} onPointerMove={(e) => e.buttons && fill(e)}>
      <Img p={p} className="ghost" /><div style={{ clipPath: `inset(${100 - pc}% 0 0 0)` }}><Img p={p} /></div><span style={{ top: `${100 - pc}%` }}><b>{pc}%</b></span></div>
    <input className="range" type="range" min={5} max={100} step={5} value={pc} aria-label="How much of the pack" onChange={(e) => set(+e.target.value)} />
    <dl className="nums four">{n.kcal !== undefined && <div><dt>kcal</dt><dd>{Math.round(n.kcal * k)}</dd></div>}{n.sodium !== undefined && <div><dt>g salt</dt><dd>{one(salt(n.sodium * k))}</dd></div>}{n.sugar !== undefined && <div><dt>g sugar</dt><dd>{one(n.sugar * k)}</dd></div>}{n.satfat !== undefined && <div><dt>g sat. fat</dt><dd>{one(n.satfat * k)}</dd></div>}</dl>
    {!p.grams && <p className="note warn">The pack size is missing, so these numbers are for 100 g.</p>}
    {s.people.length > 0 && <><h3>Who had it?</h3><div className="chips">{s.people.map((x) => <Chip key={x.id} on={who === x.name} set={() => setWho(who === x.name ? undefined : x.name)}>{x.name}</Chip>)}<Chip on={who === ''} set={() => setWho(who === '' ? undefined : '')}>Someone else</Chip></div>{asked && who === undefined && <p className="note warn" role="alert">Choose who had it, so we can check it for them.</p>}{(() => { const x = s.people.find((h) => h.name === who), r = x && judge(p, [x]).rows[0]; return r?.flag ? <p className={`note ${r.tone}`} role="alert"><b>{r.text}</b></p> : null })()}</>}
    {pc === 100 && <Switch on={last} set={setLast} label="That was all of it" note="Take it off my kitchen list" />}
    <h3>How did {who ? 'they' : 'you'} feel after? <small>You can skip this</small></h3><div className="chips"><Chip on={feel === 'fine'} set={() => setFeel(feel === 'fine' ? undefined : 'fine')}>Fine</Chip><Chip on={feel === 'bad'} set={() => setFeel(feel === 'bad' ? undefined : 'bad')}>Not great</Chip></div>
    <Btn className="pin" onClick={() => { if (s.people.length && who === undefined) return setAsked(true); const nut = Object.fromEntries(Object.entries(n).map(([a, b]) => [a, b * k])) as Nutrition; d({ t: 'eat', entry: { id: uid(), name: p.name, img: p.img, day: todayIso(), amount, nut, feel, who: who || undefined, pack: p.id } }); buzz(); if (pc === 100 && last) d({ t: 'gone', id: p.id, label: `${p.name} finished, and added to today`, why: 'finished' }); else say('Added to today'); close(); if (pc === 100 && last) leave?.() }}>I ate this much</Btn></>
}

/** `compare`: opened to hold the words against the pack. Only then, or for a new pack, does saving count as compared. */
export function Correct({ p, first, photos, compare }: { p: Pack; first?: (id: string) => void; photos?: string[]; compare?: boolean }) {
  const { d } = useStore(), { close, say } = useNav(), [x, set] = useState(p), [short, setShort] = useState(false), form = useRef<HTMLFormElement>(null), n = (k: keyof Nutrition) => x.nut[k] ?? ''
  const num = (k: keyof Nutrition) => (e: React.ChangeEvent<HTMLInputElement>) => { const nut = { ...x.nut }; if (e.target.value === '') delete nut[k]; else nut[k] = Math.max(0, +e.target.value); set({ ...x, nut }) }
  return <form ref={form} className="stack" data-first={first ? '' : undefined} onSubmit={(e) => { e.preventDefault(); /* a name and a date alone are worth keeping, an empty form is not */ if (first && !x.text.trim() && !(x.name.trim() && x.useBy)) return setShort(true); const pack = { ...x, name: x.name.trim() || nameless(x), checked: first || compare ? true : p.checked, dateBy: x.useBy !== p.useBy ? 'you' as const : x.dateBy }; d({ t: 'pack', pack }); if (first) first(pack.id); else { say('Saved'); close() } }}>
    {first && p.source !== 'typed' && <p className="note warn">{p.source === 'web' ? 'This came from the web and may be old. Compare it with your pack.' : 'We can misread a letter. Compare this with the pack, especially the warnings.'}</p>}
    {compare && <p className="note warn">Hold your pack. Read its warning line word by word, and correct what is different here.</p>}
    {photos?.map((u) => <Peek key={u} src={u} />)}
    <label className="field"><span>Name</span><input value={x.name} placeholder="For example, masala chips" onChange={(e) => set({ ...x, name: e.target.value })} /></label>
    <label className="field"><span>Ingredients and warnings</span><textarea rows={7} value={x.text} placeholder="Type or paste what is printed. Include “may contain”." onChange={(e) => set({ ...x, text: e.target.value })} /></label>
    <div className="two"><label className="field"><span>Use by</span><input type="date" value={x.useBy ?? ''} onChange={(e) => set({ ...x, useBy: e.target.value || undefined })} /></label>
      <label className="field"><span>Size in g or ml</span><input type="number" inputMode="decimal" min={0} value={x.grams ?? ''} onChange={(e) => set({ ...x, grams: +e.target.value || undefined })} /></label></div>
    <label className="field"><span>Kind of food</span><select value={kindOf(x)} onChange={(e) => set({ ...x, food: e.target.value })}>{KINDS.map((k) => <option key={k} value={k}>{kindName(k)}</option>)}</select></label>
    <details open={Object.keys(x.nut).length > 0}><summary>Numbers per 100 g</summary><div className="two">{([['kcal', 'Energy, kcal'], ['sugar', 'Total sugars, g'], ['satfat', 'Saturated fat, g'], ['sodium', 'Sodium, mg']] as [keyof Nutrition, string][]).map(([k, l]) => <label className="field" key={k}><span>{l}</span><input type="number" inputMode="decimal" step="any" min={0} placeholder="Not read" value={n(k)} onChange={num(k)} /></label>)}</div></details>
    {first && p.source === 'photo' && <p className="fine">Boxes with a dashed edge were not read. Fill them in, or leave them empty.</p>}
    {short && !x.text.trim() && <p className="note warn" role="alert">Add the ingredients first. Without them we cannot check this pack for anyone.</p>}
    {compare ? <Hold onDone={() => form.current?.requestSubmit()}>Hold: the words match my pack</Hold> : <Btn type="submit">{first ? 'Check this pack' : 'Save changes'}</Btn>}</form>
}

/** The photo beside the words, so checking is possible. Tap to zoom, then drag to move. */
function Peek({ src, alt = 'Your photo of the pack' }: { src: string; alt?: string }) {
  const [big, set] = useState(false)
  return <button type="button" className="peek" data-big={big || undefined} onClick={() => set(!big)} aria-label={big ? 'Make the photo smaller' : 'Make the photo bigger'}><img src={src} alt={alt} /></button>
}

export function MoreSheet({ p, leave }: { p: Pack; leave?: () => void }) {
  const { s, d } = useStore(), { sheet, close, say } = useNav(), v = judge(p, s.people)
  const words = `${p.name}. ${p.text.match(/(may (?:also )?contain[^.]*\.?)/i)?.[1] ?? ''} ${p.useBy ? `Use by ${day(p.useBy)}.` : ''}`.replace(/\s+/g, ' ')
  const share = async () => { const text = `${words} Read from the pack with What’s Inside? Please check the pack yourself.`; try { if (navigator.share) await navigator.share({ title: p.name, text }); else { await navigator.clipboard.writeText(text); say('Copied') } close() } catch { /* closed by the person */ } }
  // only a voice that lives on the phone: the others send the words, and people's names, to a server
  const aloud = () => { const own = speechSynthesis.getVoices().filter((x) => x.localService && x.lang.startsWith('en')), voice = own.find((x) => /en.IN/.test(x.lang)) ?? own[0]; if (!voice) return say('This phone has no voice of its own'); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(`${v.title}. ${words}`); u.voice = voice; u.lang = voice.lang; u.rate = 0.95; speechSynthesis.speak(u) }
  const gone = (label: string, why: 'finished' | 'threw' | 'deleted') => { d({ t: 'gone', id: p.id, label, why }); close(); leave?.() }
  return <><Line icon={<Pencil />} title="Correct what we read" note="Name, words, size or date" onClick={() => sheet('Correct it', <Correct p={p} />)} />
    {'speechSynthesis' in window && <Line icon={<Volume2 />} title="Read it aloud" note="The warning and the date" onClick={aloud} />}
    <Line icon={<Share2 />} title="Share" note="Names of people are left out" onClick={share} />
    <Line icon={<CircleCheck />} title="Finished it" note="It leaves your kitchen" onClick={() => gone(`${p.name} finished`, 'finished')} />
    <Line icon={<Trash2 />} title="Threw it away" note="Past its date, or gone bad" onClick={() => gone(`${p.name} thrown away`, 'threw')} />
    <Line icon={<Eraser />} title="Delete this scan" note="You can undo it" onClick={() => gone(`${p.name} deleted`, 'deleted')} /></>
}
