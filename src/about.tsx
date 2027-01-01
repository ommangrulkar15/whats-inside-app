// Everything a pack says about itself, and help to find the parts that are hard to see.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Camera, Image as Pic, Lightbulb, Package, Pencil, ScanBarcode, TriangleAlert } from 'lucide-react'
import { ALLERGENS, check, daysLeft, todayIso } from './engine.ts'
import { WHERE, barcodeSays, details, goodCode, type Details } from './details.ts'
import { kindOf, type Pack } from './data.ts'
import { endDay, printedDay, useStore } from './store.tsx'
import { levelsOf } from './level.ts'
import { Btn, Sure, buzz, useNav } from './ui.tsx'
import { Crop } from './crop.tsx'
import { Line } from './sheets.tsx'
import { Choose, phone } from './camera.tsx'
import { readBarcode, readPhotos } from './read.ts'

/** What a photo said, as parts of a pack. Only what was really found. */
export function filled(d: Details): Partial<Pack> {
  const out: Partial<Pack> = {}
  if (d.useBy) Object.assign(out, { useBy: d.useBy.iso, useByMonth: d.useBy.month, dateBy: 'print', dateHow: d.how === 'label' ? undefined : d.how })
  if (d.packed) Object.assign(out, { madeOn: d.packed.iso, madeMonth: d.packed.month })
  for (const k of ['mrp', 'unitPrice', 'batch', 'licence', 'code', 'care'] as const) if (d[k] !== undefined) Object.assign(out, { [k]: d[k] })
  return out
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], two = (n: number) => String(n).padStart(2, '0')
/** Day, month and year apart, because many packs print only a month. */
function PartDate({ label, iso, month, last, set }: { label: string; iso?: string; month?: boolean; last?: boolean; set: (iso?: string, month?: boolean) => void }) {
  const [y0, m0, d0] = iso?.split('-').map(Number) ?? [], [v, setV] = useState({ d: month ? 0 : d0 ?? 0, m: m0 ?? 0, y: y0 ?? 0 }), now = +todayIso().slice(0, 4)
  const to = (n: Partial<typeof v>) => { const x = { ...v, ...n }; if (!x.m || !x.y) { setV(x); return set(undefined) } const max = new Date(Date.UTC(x.y, x.m, 0)).getUTCDate(); if (x.d > max) x.d = max; setV(x); set(`${x.y}-${two(x.m)}-${two(x.d || (last ? max : 1))}`, !x.d || undefined) }
  return <fieldset className="partdate"><legend>{label}</legend><label><span>Day</span><select value={v.d} onChange={(e) => to({ d: +e.target.value })}><option value={0}>Not printed</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
    <label><span>Month</span><select value={v.m} onChange={(e) => to({ m: +e.target.value })}><option value={0}>–</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
    <label><span>Year</span><select value={v.y} onChange={(e) => to({ y: +e.target.value })}><option value={0}>–</option>{Array.from({ length: 12 }, (_, i) => now - 4 + i).map((y) => <option key={y}>{y}</option>)}</select></label></fieldset>
}
/** The person has the last word on every detail. `found`: just read from a photo, so they are asked to look. */
export function InfoSheet({ p, save, found, photo }: { p: Pack; save: (q: Pack) => void; found?: boolean; photo?: string }) {
  const [x, set] = useState(p), num = (k: 'mrp' | 'paid') => (e: React.ChangeEvent<HTMLInputElement>) => set({ ...x, [k]: e.target.value === '' ? undefined : Math.max(0, +e.target.value) }), bad = !!x.useBy && !!x.madeOn && x.useBy < x.madeOn, wrong = !!x.code && !goodCode(x.code)
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); if (bad) return; const own = x.useBy !== p.useBy; save({ ...x, dateBy: x.useBy ? (own ? 'you' : x.dateBy ?? 'you') : undefined, dateHow: found || own ? undefined : x.dateHow }) }}>
    {photo && <img className="infopic" src={photo} alt="Your photo of the date" />}
    {found && <p className={`note ${x.dateHow || !x.useBy ? 'warn' : ''}`}>{!x.useBy ? 'We could not read a last day here. Type what you see, or take the photo again from another angle.' : x.dateHow === 'order' ? 'These dates have no label beside them. We took the later one as the last day. Is that right?' : x.dateHow === 'sum' ? 'The pack prints how long it lasts. We worked out the last day from the packing date.' : 'Is this what the pack prints?'}</p>}
    <PartDate label="Use by" iso={x.useBy} month={x.useByMonth} last set={(useBy, useByMonth) => set((q) => ({ ...q, useBy, useByMonth }))} /><PartDate label="Packed on" iso={x.madeOn} month={x.madeMonth} set={(madeOn, madeMonth) => set((q) => ({ ...q, madeOn, madeMonth }))} />
    {bad && <p className="note warn" role="alert">The last day is before the packing day. Please look at both again.</p>}
    <div className="two"><label className="field"><span>Price on the pack, ₹</span><input type="number" inputMode="decimal" step="any" min={0} value={x.mrp ?? ''} placeholder="MRP" onChange={num('mrp')} /></label><label className="field"><span>What you paid, ₹</span><input type="number" inputMode="decimal" step="any" min={0} value={x.paid ?? ''} placeholder={x.mrp ? String(x.mrp) : 'If you want'} onChange={num('paid')} /></label></div>
    <div className="two"><label className="field"><span>Batch</span><input value={x.batch ?? ''} placeholder="BN or Lot No." onChange={(e) => set({ ...x, batch: e.target.value || undefined })} /></label><label className="field"><span>Barcode number</span><input inputMode="numeric" value={x.code ?? ''} placeholder="Under the lines" onChange={(e) => set({ ...x, code: e.target.value.replace(/\D/g, '').slice(0, 13) || undefined })} /></label></div>
    {wrong && <p className="note warn">That barcode number has a wrong digit. Please look again.</p>}
    <Btn type="submit">{found ? 'Yes, save it' : 'Save'}</Btn></form>
}
/** Where to look, how to make faint print show, and a photo of only that part. */
export function DateHunt({ p, save }: { p: Pack; save: (q: Pack) => void }) {
  const [file, setFile] = useState<Blob>(), [busy, setBusy] = useState<number>(), [got, setGot] = useState<{ q: Pack; photo: string }>(), [err, setErr] = useState(''), [hand, setHand] = useState(false), input = useRef<HTMLInputElement>(null), stop = useRef<AbortController>(null), [a, b] = WHERE[kindOf(p)] ?? WHERE.Other, there = details(p.text).where
  useEffect(() => () => stop.current?.abort(), [])
  const open = (cam: boolean) => { const x = input.current!; x.value = ''; if (cam) x.setAttribute('capture', 'environment'); else x.removeAttribute('capture'); x.click() }
  const read = async (f: Blob) => {
    setFile(undefined); setBusy(0); setErr('')
    try {
      const r = await readPhotos([{ src: f, date: true }], setBusy, (stop.current = new AbortController()).signal), code = await readBarcode(f).catch(() => null), d = details(r.text)
      setGot({ q: { ...p, ...filled(d), ...(code && { code }) }, photo: r.page })
    } catch (e) { if ((e as Error).name !== 'AbortError') setErr('Reading did not start. You can type the date instead.') } finally { setBusy(undefined) }
  }
  if (got) return <InfoSheet p={got.q} photo={got.photo} found save={save} />
  if (hand) return <InfoSheet p={p} save={save} />
  if (file) return <Crop file={file} title="Only the date" note="Drag the corners until little more than the date and price is left." back={() => setFile(undefined)} done={(f) => void read(f)} />
  if (busy !== undefined) return <div className="stack"><h3 role="status">Reading the date, on this phone</h3><progress max={1} value={busy} aria-label="Reading" /><p>We look twice, the second time for faint print.</p><Btn kind="edge" onClick={() => stop.current?.abort()}>Cancel</Btn></div>
  return <div className="stack hunt"><div className="wherebox"><svg viewBox="0 0 120 150" aria-hidden><rect className="pk1" x="20" y="8" width="80" height="134" rx="8" /><rect className="z z1" x="20" y="8" width="80" height="16" rx="8" /><rect className="z z2" x="54" y="26" width="12" height="96" rx="3" /><rect className="z z3" x="62" y="88" width="32" height="26" rx="4" /><rect className="z z1" x="20" y="126" width="80" height="16" rx="8" /></svg><p>{there ? <><small>The pack says</small><b>“{there}”</b>Look there first.</> : <><small>It is usually here</small><b>{a}</b>Then look {b}.</>}</p></div>
    <ul className="tips"><li><Lightbulb /><span><b>Same colour as the pack?</b> Tilt it until the print catches the light.</span></li><li><Lightbulb /><span><b>Shiny?</b> Flash off. Stand beside a window.</span></li><li><Lightbulb /><span><b>Go close,</b> so the date fills most of the photo.</span></li></ul>
    {err && <p className="note warn" role="alert">{err}</p>}<input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(f) }} />
    {phone() ? <><Btn onClick={() => open(true)}><Camera /> Photograph the date</Btn><Btn kind="edge" onClick={() => open(false)}><Pic /> Upload a photo</Btn></> : <Choose take={() => open(true)} files={() => open(false)} done={setFile} />}
    <Btn kind="quiet" onClick={() => setHand(true)}><Pencil /> Type it myself</Btn></div>
}
/** Allergy words the free list has and our reading does not. */
export const extra = (p: Pack) => (p.web ? ALLERGENS.filter((a) => check(p.web!.text, a) && !check(p.text, a)).map((a) => a.toLowerCase()) : [])
/** The second opinion, kept apart from what the pack prints. */
function WebSheet({ p }: { p: Pack }) {
  const w = p.web!, more = extra(p)
  return <><h3>{w.name}</h3>{more.length > 0 && <p className="note warn"><b>This list also names {more.join(', ')}.</b> We did not read that on your pack. Please look at the pack itself.</p>}
    <div className="print" data-soft><small>Ingredients, as someone typed them there</small><p>{w.text || 'No ingredients on the list.'}</p></div>
    <p className="fine">Open Food Facts is a free list that anyone can add to{w.updated ? `. This entry was last changed on ${printedDay(w.updated)}` : ''}. It may be old or about another size. What your pack prints always counts more.</p></>
}
/** Two lines on the answer: what became of the barcode, and the whole story of the pack behind a tap. */
export function AboutLines({ p }: { p: Pack }) {
  const { d } = useStore(), { sheet, close, say } = useNav(), b = barcodeSays(p, extra(p)), about = () => sheet('About this pack', <About p={p} />)
  const type = () => sheet('About this pack', <InfoSheet p={p} save={(q) => { d({ t: 'pack', pack: q }); buzz(); say('Saved'); close() }} />)
  return <>{b && <Line icon={b.look ? <TriangleAlert className="warn" /> : <ScanBarcode />} title={b.title} note={b.note} onClick={b.list ? () => sheet('From the free public list', <WebSheet p={p} />) : p.code && !b.look ? about : type} />}
    <Line icon={<Package />} title="About this pack" note="Dates, price, weight and maker" onClick={about} /></>
}
/** The whole story of a pack. What is missing can be added right there. */
function About({ p }: { p: Pack }) {
  const { d } = useStore(), { sheet, close, say } = useNav(), save = (q: Pack) => { d({ t: 'pack', pack: q }); buzz(); say('Saved'); close() }, edit = () => sheet('About this pack', <InfoSheet p={p} save={save} />), hunt = () => sheet('Find the date', <DateHunt p={p} save={save} />)
  const end = endDay(p), t = todayIso(), n = end ? daysLeft(end) : undefined, all = end && p.madeOn ? daysLeft(end, p.madeOn) : 0, done = all > 0 ? Math.min(1, Math.max(0, daysLeft(t, p.madeOn!) / all)) : 0, money = (v: number) => `₹${v % 1 ? v.toFixed(2) : v}`
  const lv = levelsOf(p), rows: [string, ReactNode, (() => void)?][] = [
    ['Packed on', p.madeOn ? printedDay(p.madeOn, p.madeMonth) : undefined, hunt],
    ['Use by', p.useBy ? <>{printedDay(p.useBy, p.useByMonth)}{p.dateHow === 'sum' && <em>Worked out</em>}{p.dateBy !== 'you' && <Sure l={lv?.useBy ?? (p.dateHow === 'order' ? 'check' : undefined)} />}</> : undefined, hunt],
    ['Price on the pack', p.mrp !== undefined ? <>{money(p.mrp)}{p.unitPrice && <em>{p.unitPrice}</em>}<Sure l={lv?.mrp} /></> : undefined, edit],
    ['You paid', p.paid !== undefined ? <>{money(p.paid)}{p.mrp && p.paid < p.mrp ? <em>{money(+(p.mrp - p.paid).toFixed(2))} less</em> : null}</> : undefined, edit],
    ['Weight', p.grams ? `${p.grams} ${p.unit ?? 'g'}` : undefined], ['Batch', p.batch], ['Barcode', p.code], ['Free public list', p.web === null ? 'Not on the list yet' : p.web ? <button type="button" onClick={() => sheet('From the free public list', <WebSheet p={p} />)}>{extra(p).length ? `Also names ${extra(p).join(', ')}` : 'See what it says'}</button> : undefined], ['FSSAI licence', p.licence], ['Customer care', p.care],
  ]
  return <section className="aboutp">
    {all > 0 && n !== undefined && <div className="life"><i><u style={{ transform: `scaleX(${done})` }} /></i><span><b>Packed</b>{printedDay(p.madeOn!, p.madeMonth)}</span><span><b>{n < 0 ? `${-n} days past` : n === 0 ? 'Last day' : `${n} days left`}</b>{printedDay(end!, p.useByMonth && end === p.useBy)}</span></div>}
    <dl>{rows.filter(([, v, add]) => v !== undefined || add).map(([l, v, add]) => <div key={l}><dt>{l}</dt><dd>{v ?? <button type="button" onClick={add}>Add</button>}</dd></div>)}</dl>
    <Btn kind="edge" onClick={edit}><Pencil /> Edit</Btn></section>
}
