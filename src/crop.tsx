import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, RotateCw } from 'lucide-react'
import { Btn, Round, buzz } from './ui.tsx'

type Box = { x: number; y: number; w: number; h: number }
const ALL: Box = { x: 0, y: 0, w: 1, h: 1 }, SMALL = 0.12
const CORNERS = [['left top', 0, 0], ['right top', 1, 0], ['left bottom', 0, 1], ['right bottom', 1, 1]] as const
const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** One corner to a new place. The opposite corner stays, and the box never gets too small to see. */
export const pull = (b: Box, [cx, cy]: readonly [number, number], x: number, y: number): Box => {
  const r = b.x + b.w, d = b.y + b.h, l2 = cx ? b.x : cl(x, 0, r - SMALL), t2 = cy ? b.y : cl(y, 0, d - SMALL), r2 = cx ? cl(x, b.x + SMALL) : r, d2 = cy ? cl(y, b.y + SMALL) : d
  return { x: l2, y: t2, w: r2 - l2, h: d2 - t2 }
}
/** After each photo: keep only the pack. Nothing has to be cropped, the first button takes the photo as it is. */
export function Crop({ file, title, note, side, done, back }: { file: Blob; title: string; note: string; side?: ReactNode; done: (f: Blob) => void; back: () => void }) {
  const img = useRef<HTMLImageElement>(null), [src, setSrc] = useState(''), [turn, setTurn] = useState(0), [b, set] = useState(ALL), held = useRef<{ c?: readonly [number, number]; x: number; y: number; b: Box } | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => { const u = URL.createObjectURL(file); setSrc(u); return () => URL.revokeObjectURL(u) }, [file])
  const same = !turn && b.w > 0.995 && b.h > 0.995
  /** The photo turned and cut, as large as it was. */
  const cut = async (t: number, k: Box, max = 3200) => {
    const i = new Image(); i.src = src; await new Promise((ok, no) => { i.onload = ok; i.onerror = no })
    const side = t % 2 === 1, W = side ? i.naturalHeight : i.naturalWidth, H = side ? i.naturalWidth : i.naturalHeight, z = Math.min(1, max / Math.max(W * k.w, H * k.h)), c = document.createElement('canvas'), g = c.getContext('2d')!
    c.width = Math.round(W * k.w * z); c.height = Math.round(H * k.h * z); g.translate((W / 2 - k.x * W) * z, (H / 2 - k.y * H) * z); g.rotate((t * Math.PI) / 2); g.scale(z, z); g.drawImage(i, -i.naturalWidth / 2, -i.naturalHeight / 2)
    return new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('no picture'))), 'image/jpeg', 0.93))
  }
  const [shown, setShown] = useState('')
  useEffect(() => { if (!src || !turn) { setShown(src); return } let u = '', off = false; void cut(turn, ALL, 1400).then((x) => { if (off) return; u = URL.createObjectURL(x); setShown(u) }); return () => { off = true; if (u) URL.revokeObjectURL(u) } }, [src, turn])
  const at = (e: React.PointerEvent) => { const r = img.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r.width, r.height] as const }
  const down = (e: React.PointerEvent) => {
    const [x, y, w, h] = at(e), near = CORNERS.map(([, cx, cy]) => ({ c: [cx, cy] as const, d: Math.hypot((x - b.x - cx * b.w) * w, (y - b.y - cy * b.h) * h) })).sort((p, q) => p.d - q.d)[0]
    e.currentTarget.setPointerCapture(e.pointerId); held.current = { c: near.d < 56 ? near.c : undefined, x, y, b }; if (near.d < 56) buzz()
  }
  const move = (e: React.PointerEvent) => { const s = held.current; if (!s) return; const [x, y] = at(e); set(s.c ? pull(s.b, s.c, s.b.x + s.c[0] * s.b.w + x - s.x, s.b.y + s.c[1] * s.b.h + y - s.y) : { ...s.b, x: cl(s.b.x + x - s.x, 0, 1 - s.b.w), y: cl(s.b.y + y - s.y, 0, 1 - s.b.h) }) }
  const step = (c: readonly [number, number]) => (e: React.KeyboardEvent) => { const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key]; if (d) { e.preventDefault(); set(pull(b, c, b.x + c[0] * b.w + d[0], b.y + c[1] * b.h + d[1])) } }
  const use = async () => { if (same) return done(file); setBusy(true); try { done(await cut(turn, b)) } catch { done(file) } }
  return <section className="litv cropv"><header className="bar"><Round label="Back" onClick={back}><ChevronLeft /></Round><b>{title}</b><button type="button" className="turnit" onClick={() => { buzz(); set(ALL); setTurn((turn + 1) % 4) }}><RotateCw />Turn</button></header>
    {side}<p>{note}</p>
    <div className="litpage cropbox" onPointerDown={down} onPointerMove={move} onPointerUp={() => { held.current = null }} onPointerCancel={() => { held.current = null }}>{shown && <img ref={img} src={shown} alt="Your photo" draggable={false} />}
      <div className="keep" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}>{CORNERS.map(([n, cx, cy]) => <button type="button" key={n} aria-label={`Move the ${n} corner`} data-c={`${cx}${cy}`} onKeyDown={step([cx, cy])} />)}</div></div>
    <Btn disabled={busy} onClick={() => void use()}>{same ? 'Use this photo' : 'Keep only this part'}</Btn>{!same && <Btn kind="quiet" onClick={() => { set(ALL); setTurn(0) }}>Start again</Btn>}</section>
}
