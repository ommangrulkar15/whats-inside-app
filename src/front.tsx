import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Camera, ChevronRight, FlaskConical, Pencil } from 'lucide-react'
import { DAY, canDay, pairs, reason, samePack, serving, spoons, stars, sugarNames, type Pair, type Star } from './claims.ts'
import { salt, tidy } from './engine.ts'
import { claims, type Claim } from './promises.ts'
import { askPicture, pictured, toSend, withSeen, type PicPack } from './picture.ts'
import { AiAsk } from './ai.tsx'
import { Quick, type Picture } from './quick.tsx'
import type { Pack } from './data.ts'
import { useStore } from './store.tsx'
import { Choose } from './camera.tsx'
import { readPhotos, thumb } from './read.ts'
import { Btn, Seg, buzz, useNav } from './ui.tsx'
import { Line, NutritionSheet } from './sheets.tsx'

const one = (n: number) => String(+(n < 1 ? n.toFixed(2) : n.toFixed(1)))

function FixFront({ p }: { p: Pack }) {
  const { d } = useStore(), { close, say } = useNav(), [v, set] = useState(p.front ?? '')
  return <><label className="field"><span>The words on the front</span><textarea rows={5} value={v} placeholder="For example, Badam Milk*" onChange={(e) => set(e.target.value)} /></label><p className="fine">Type a star too, if you see one.</p><Btn onClick={() => { d({ t: 'pack', pack: { ...p, front: v.trim() || undefined } }); say('Saved'); close() }}>Save</Btn></>
}
/** The pack itself, with a lens on the star. Following the star turns the pack and moves the lens to the small note. */
function Stage({ p, turned }: { p: Pack; turned: boolean }) {
  const z = (turned ? p.zoom?.note : p.zoom?.star)!, src = turned ? p.back : p.img, keep = (v: number) => `${Math.min(80, Math.max(20, v * 100))}%`
  return <div className="stage" aria-hidden><div><motion.img key={src} src={src} alt="" initial={{ rotateY: turned ? -80 : 0, opacity: turned ? 0 : 1 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.4 }} />
    <motion.i initial={false} animate={{ left: keep(z.x), top: keep(z.y) }} transition={{ type: 'spring', stiffness: 70, damping: 15 }}><motion.img key={z.src} src={z.src} alt="" initial={{ opacity: 0.2 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} /></motion.i></div></div>
}
/** One claim on the front, and every line on the back that belongs beside it. */
function Two({ all, quiet, p }: { all: Pair[]; quiet: (x: Pair) => boolean; p: Pack }) {
  const [on, set] = useState(false), sign = all.find((x) => x.kind === 'star' || x.kind === 'lost')?.sign, leads = all.some((x) => x.kind === 'star')
  // without a close-up of both, the words alone tell it
  const show = !!sign && !!p.zoom?.star && !!p.img, turn = on && !!p.zoom?.note && !!p.back
  return <div className="two-sides">{show && <Stage p={p} turned={turn} />}<div><small>Front says</small><q>{all[0].front}</q></div>
    {leads && !on && <Btn onClick={() => { buzz(); set(true) }}>Follow the {sign}</Btn>}
    {all.map((x, i) => { const star = x.kind === 'star'; return star && !on ? null : x.back ? <div key={i}><small>{star ? `The ${sign} leads here` : 'Back prints'}</small><motion.q initial={star ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>{x.back}</motion.q>{!star && !quiet(x) && <p>{x.note}.</p>}</div> : <p key={i}>{x.note}</p> })}</div>
}
/** Says that there is a small sign, and helps to find what it leads to. It never says what the note will mean. */
function Sign({ p, x, find }: { p: Pack; x: Star; find: () => void }) {
  const { d } = useStore(), { say } = useNav(), [off, setOff] = useState(false), found = x.claim + x.sign
  if (off) return null
  return <section className="sides"><h2>{x.note ? `The ${x.sign} leads to a note` : `There is a ${x.sign} on this pack`}</h2><q>{found}</q>
    {x.note ? <><small>The note says</small><q>{x.note}</q></> : <><p>A {x.sign === '*' ? 'star' : 'sign like this'} leads to a small note, often on the back. The note can change what these words mean.</p><p><b>Turn the pack and look for the same {x.sign}</b></p><Btn onClick={find}><Camera /> Photograph the note</Btn><Btn kind="edge" onClick={() => setOff(true)}>I can’t find it</Btn></>}</section>
}
const cannot = (c: Claim) => /cannot check this|prints a condition/.test(c.note)
/** Puts the front and the back together, and asks for the front when it is missing. */
export function FrontBack({ p }: { p: PicPack }) {
  const { s, d } = useStore(), { sheet, close, say } = useNav(), [later, setLater] = useState(false), [busy, setBusy] = useState<number | null>(null), [ask, setAsk] = useState<Partial<PicPack> | null>(null), [look, setLook] = useState<Picture>('ask'), eye = useRef<AbortController>(null), file = useRef<HTMLInputElement>(null), side = useRef<'front' | 'other'>('front'), stop = useRef<AbortController>(null), now = useRef(p); now.current = p
  // someone may correct the words, or delete the pack, while a photo is being read
  useEffect(() => () => { stop.current?.abort(); eye.current?.abort() }, [])
  if (p.source !== 'photo' && p.source !== 'sample') return null
  const sign = stars(p.text)[0], signed = sign && <Sign key={sign.claim + sign.sign} p={p} x={sign} find={() => take('other')} />, why = reason(p.text), both = p.front ? pairs(p.front, p.text) : [], open = (cam: boolean) => { const x = file.current!; x.value = ''; if (cam) x.setAttribute('capture', 'environment'); else x.removeAttribute('capture'); close(); x.click() }, take = (x: 'front' | 'other') => { side.current = x; sheet(x === 'front' ? 'Front of the pack' : 'Another side', <Choose take={() => open(true)} files={() => open(false)} done={(f) => { close(); void add(f) }} />) }
  const keep = (more: Partial<PicPack>) => { const q = { ...now.current, ...more }; d({ t: 'pack', pack: { ...q, same: true } }); setAsk(null); if (!pairs(q.front!, q.text).length && !claims(q.front!, q.text, q.nut, q.unit).length) say('We found nothing to put side by side in the parts we read') }
  const add = async (f?: File) => {
    if (!f) return
    setBusy(0)
    try {
      const r = await readPhotos([f], setBusy, (stop.current = new AbortController()).signal), text = tidy(r.text)
      if (text.replace(/[^a-z]/gi, '').length < 3) return say('We could not read this photo. Use more light, or type the words')
      if (side.current === 'other') return d({ t: 'pack', pack: await (async (more) => ({ ...now.current, text: `${now.current.text}\n${text}`, checked: false, ...more }))(r.zoom.note ? { zoom: { ...p.zoom, note: r.zoom.note }, back: await thumb(r.page) } : {}) })
      const q: Partial<PicPack> = { front: text, zoom: { note: p.zoom?.note, star: r.zoom.star }, ...(p.back ? {} : { img: await thumb(r.page, 768), back: p.img, frontPic: true as const, foods: undefined }) }
      if (samePack(text, `${p.text} ${p.name}`)) keep(q); else setAsk(q)
    } catch (e) { if ((e as Error).name !== 'AbortError') say('Reading did not start. You can type the words instead') } finally { setBusy(null) }
  }
  const input = <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void add(e.target.files?.[0])} />, type = () => sheet('What the front says', <FixFront p={p} />)
  if (busy !== null) return <section className="sides"><h2 role="status">Reading, on this phone</h2><progress max={1} value={busy} aria-label="Reading" /><div className="two-sides" aria-hidden><div><small>Front says</small><i className="sk" /></div><div><small>Back prints</small>{why ? <q>{why}</q> : <i className="sk" />}</div></div><Btn kind="quiet" onClick={() => stop.current?.abort()}>Cancel</Btn></section>
  // a front and a back photographed in one go may still be two packs
  const odd = !ask && !!p.front && p.source === 'photo' && !p.says && !p.same && !samePack(p.front, `${p.text} ${p.name}`)
  if (odd) return <section className="sides"><h2>Are these the same pack?</h2><p>We did not find a word that is on both sides.</p><div className="two"><Btn onClick={() => d({ t: 'pack', pack: { ...p, same: true } })}>Yes</Btn><Btn kind="edge" onClick={() => { const q: PicPack = { ...p, front: undefined, zoom: undefined, img: p.back ?? p.img, back: undefined, frontPic: undefined, foods: undefined }; d({ t: 'pack', pack: q }); say('We left the front out') }}>No</Btn></div></section>
  if (ask) return <section className="sides"><h2>Are these the same pack?</h2><p>We did not find a word that is on both sides.</p><div className="two"><Btn onClick={() => keep(ask)}>Yes</Btn><Btn kind="edge" onClick={() => setAsk(null)}>No</Btn></div></section>
  // a star keeps its own place, with the lens that follows it. Everything else goes into the 10-second answer
  const starry = new Set(both.filter((x) => x.kind === 'star' || x.kind === 'lost').map((x) => x.front)), quiet = (x: Pair) => x.kind === 'flavour' && !!x.avoid && s.people.some((h) => h.avoids.includes(x.avoid!))
  const plain = both.filter((x) => !starry.has(x.front)).map((x): Claim => ({ about: x.kind, front: x.front, back: x.back, note: quiet(x) ? '' : x.note, look: x.kind !== 'amount' }))
  // the AI looks at the front only after a tap, and the first time only after a yes
  const shot = toSend(p, s.ai), seePicture = async () => {
    const { signal } = (eye.current = new AbortController()); setLook('busy')
    try { const seen = await askPicture(shot!, signal); if (!signal.aborted) d({ t: 'pack', pack: withSeen(now.current, seen) }); setLook('ask') } catch (e) { const why = (e as Error).message; setLook(why === 'offline' || why === 'used up' ? why : 'failed') }
  }
  const onPicture = () => s.ai ? void seePicture() : sheet('Send this photo to an AI?', <AiAsk photo={shot!} yes={() => { d({ t: 'set', patch: { ai: true } }); close(); void seePicture() }} no={() => { close(); say('Nothing was sent') }} />)
  // a promise about the body cannot be checked, so what can be checked comes first
  const all = p.front ? claims(p.front, p.text, p.nut, p.unit) : [], rows = [...all.filter((c) => !cannot(c)), ...plain, ...all.filter(cannot)]
  const quick = <Quick key={p.id} rows={[...(shot && p.foods ? pictured(p.foods, p.text) : []), ...rows]} picture={!shot ? 'off' : p.foods ? 'done' : look} onPicture={onPicture} />
  // the front already shows its own star, so the pack is not told about it twice
  const star = both.some((x) => x.kind === 'star' || x.kind === 'lost') ? null : signed
  if (both.length || rows.length) {
    const foods = both.some((x) => x.kind === 'flavour' || x.kind === 'amount')
    return <>{star}{input}{quick}<section className="sides">{starry.size > 0 && <h2>Follow the small sign</h2>}{[...starry].map((w) => <Two key={w} p={p} all={both.filter((x) => x.front === w)} quiet={quiet} />)}
      {both.some((x) => x.kind === 'lost') && <Btn kind="edge" onClick={() => take('other')}><Camera /> Photograph another side</Btn>}
      {foods && !rows.length && <p className="fine"><b>This is not an allergy check.</b></p>}<button type="button" className="fix" onClick={type}><Pencil />Not right? Fix the words</button></section></>
  }
  if (later || p.front) return <>{star}{input}{quick}</>
  if (!why) return <>{star}<section className="sides ask-front">{input}<h2>What does the front promise?</h2><p>Photograph it, and see both sides together.</p><div className="two"><Btn onClick={() => (p.says ? keep({ front: p.says }) : take('front'))}>{p.says ? 'Turn it to the front' : <><Camera /> Photograph it</>}</Btn><Btn kind="edge" onClick={() => setLater(true)}>Not now</Btn></div></section>{quick}</>
  return <>{star}<section className="sides ask-front">{input}<small>The back prints</small><q>{why}</q><h2>See what the front says?</h2><div className="two"><Btn onClick={() => (p.says ? keep({ front: p.says }) : take('front'))}>{p.says ? 'Turn it to the front' : <><Camera /> Photograph it</>}</Btn><Btn kind="edge" onClick={() => setLater(true)}>Not now</Btn></div>{!p.says && <button type="button" className="fix" onClick={type}><Pencil />Type the words instead</button>}</section>{quick}</>
}

type Much = 'one' | 'half' | 'all'
/** The amounts someone might eat, each as a share of 100 g. */
const sizes = (p: Pack) => { const sv = serving(p.text, p.grams, p.unit), g = p.grams, u = p.unit ?? 'g'; return g ? [...(sv ? [['one', 'One serving', sv.size, `One serving, ${sv.size} ${u}`] as const] : []), ['half', 'Half', g / 2, `Half the pack, ${one(g / 2)} ${u}`] as const, ['all', 'Whole pack', g, `Whole pack, ${g} ${u}`] as const] : [] }
/** One spoon for every 5 g, against the 5 spoons of the guide. More than 10 would only be a pattern. */
function Spoons({ grams }: { grams: number }) {
  const n = Math.round((grams / DAY.spoon) * 2) / 2, all = Math.min(10, Math.max(DAY.sugar / DAY.spoon, Math.ceil(n)))
  return <span className="spoons" aria-hidden>{Array.from({ length: all }, (_, i) => <i key={i} data-full={n - i >= 1 ? 1 : n - i > 0 ? 0.5 : 0} />)}</span>
}
/** The share of a day that the pack itself prints for one serving. Only when we can read that number on the pack. */
const printedShare = (p: Pack, size?: number) => { const pc = p.nut.added === undefined || !size ? 0 : Math.round((p.nut.added * size) / 100 / 50 * 100); return pc && new RegExp(`(?<![\\d.])${pc} ?%`).test(p.text) ? pc : 0 }
function DaySheet({ p }: { p: Pack }) {
  const { sheet } = useNav(), of = sizes(p), [on, set] = useState<Much>('all'), at = of.find(([k]) => k === on), k = (at?.[2] ?? 100) / 100, n = p.nut, sv = serving(p.text, p.grams, p.unit), share = printedShare(p, sv?.size)
  const rows = ([['Added sugar', n.added, DAY.sugar], ['Salt', n.sodium === undefined ? undefined : salt(n.sodium), DAY.salt]] as const).flatMap(([l, v, max]) => (v === undefined ? [] : [{ l, v: v * k, max }]))
  return <>{of.length > 0 && <Seg label="How much" on={on} set={set} of={of.map(([a, b]) => [a, b])} />}<p><b>{at?.[3] ?? `In 100 ${p.unit ?? 'g'}`}</b></p>
    {rows.map(({ l, v, max }) => <div className="saltbar" key={l}><b>{one(v)} g {l.toLowerCase()}</b>{l === 'Added sugar' && v > 0 && <Spoons grams={v} />}<small>{l === 'Added sugar' && v > 0 ? `That is ${spoons(v)}. ` : ''}{Math.round((v / max) * 100)}% of the {max} g</small><i><motion.u animate={{ width: `${Math.min(100, (v / max) * 100)}%` }} initial={{ width: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 22 }} /></i></div>)}
    <p>ICMR-NIN’s guide for an adult: up to {DAY.sugar} g of added sugar and {DAY.salt} g of salt a day.</p>{sv && <p className="note">The pack counts {sv.size} {p.unit ?? 'g'} as one serving. This pack holds {sv.holds % 1 ? 'about ' : ''}{sv.holds}.</p>}
    {share > 0 && <details className="whyten"><summary>Why does the pack say {share}%?</summary><p>The pack counts one serving of {sv!.size} {p.unit ?? 'g'}, against 50 g of added sugar a day. That is how Indian labels are made. ICMR-NIN advises 25 g or less.</p></details>}
    <p className="fine">Worked out from the numbers on the pack. This guide is for adults, not for children. Everything else you eat counts too.</p><Line icon={<FlaskConical />} title="All the numbers" onClick={() => sheet('Nutrition', <NutritionSheet p={p} />)} /></>
}
export function InYourDay({ p }: { p: Pack }) {
  // sums from a photo we could not fully read would look surer than they are
  if (p.partly && p.checked === false) return null
  return <Sums p={p} />
}
function Sums({ p }: { p: Pack }) {
  const { sheet } = useNav(), n = p.nut, k = (p.grams ?? 100) / 100, sv = serving(p.text, p.grams, p.unit), u = p.unit ?? 'g', names = sugarNames(p.text), sugar = n.added !== undefined, day = canDay(n), v = sugar ? n.added! * k : salt(n.sodium ?? 0) * k
  return <>{(day || n.kcal !== undefined) && <motion.button type="button" whileTap={{ scale: 0.98 }} className="energy inday" onClick={() => (day ? sheet('In your day', <DaySheet p={p} />) : sheet('Nutrition', <NutritionSheet p={p} />))}><span>{day ? <><small>{sugar ? 'Added sugar' : 'Salt'}, {p.grams ? 'whole pack' : `in 100 ${u}`}</small><b>{one(v)} g</b>{sugar && v > 0 && <><Spoons grams={v} /><strong>{spoons(v)}</strong></>}<small>ICMR-NIN’s guide for an adult: up to {sugar ? DAY.sugar : DAY.salt} g a day</small></> : <><b>{Math.round(n.kcal! * k)} kcal</b><small>in {p.grams ? `the whole ${p.grams} ${u}` : `100 ${u}`}</small></>}{sv && <em>The pack counts {sv.size} {u} as one serving. This pack holds {sv.holds % 1 ? 'about ' : ''}{sv.holds}.</em>}</span><ChevronRight /></motion.button>}
    {names.length > 1 && <motion.button type="button" whileTap={{ scale: 0.98 }} className="names" onClick={() => sheet('Names for sugar', <><p>These words in the ingredients are all kinds of sugar. The one printed first is the largest by weight.</p><ol className="sugars">{names.map((x) => <li key={x}><mark>{x}</mark></li>)}</ol><p className="fine">We look for names we know. A pack may use one we do not know.</p></>)}><b>Sugar is here under {names.length} names</b><span>{names.map((x) => <mark key={x}>{x}</mark>)}</span></motion.button>}</>
}
