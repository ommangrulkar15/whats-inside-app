import { useEffect, useRef, useState } from 'react'
import { Camera, Image as Pic, Lightbulb } from 'lucide-react'
import { middle, trouble, type Why } from './clear.ts'
import { Btn } from './ui.tsx'
import { Line } from './sheets.tsx'

/** Phones open their own camera app, which takes sharper photos than a web page can. */
export const phone = () => matchMedia('(pointer: coarse)').matches
/** Browsers give a page the camera only on https or on this computer. */
const canLive = () => !!navigator.mediaDevices?.getUserMedia
const WHY: Record<string, string> = {
  NotAllowedError: 'The camera is blocked for this page. Allow it with the camera sign in the address bar, then try again.',
  NotFoundError: 'We did not find a camera on this computer.',
  NotReadableError: 'Another program is using the camera. Close it, then try again.',
}
const TIP: Record<Why, string> = { dark: 'Too dark. Find more light', shine: 'Too much shine. Tilt the pack', blur: 'Hold still, until the words are sharp', far: 'Move closer' }
/** Both ways to add a photo, always side by side: take one now, or upload one taken before. */
export function Choose({ take, files, done }: { take: () => void; files: () => void; done: (f: File) => void }) {
  if (!phone() && canLive()) return <Live done={done} files={files} />
  return <>{phone() && <Line icon={<Camera />} title="Take a photo" note="Lay it flat, in good light" onClick={take} />}<Line icon={<Pic />} title="Upload a photo" note="One you took before" onClick={files} /></>
}
/** The camera of a laptop, live. Nothing is recorded: one still picture is taken when the button is pressed. */
function Live({ done, files }: { done: (f: File) => void; files: () => void }) {
  const video = useRef<HTMLVideoElement>(null), [st, set] = useState<'wait' | 'on' | string>('wait'), [go, again] = useState(0), [tip, setTip] = useState<Why | null | undefined>(), [torch, setTorch] = useState<boolean>()
  // one tip at a time, and only when two looks in a row agree, so it does not flicker
  useEffect(() => {
    if (st !== 'on') return
    let last: Why | null | undefined
    const t = setInterval(() => { const v = video.current; if (!v?.videoWidth) return; const now = trouble(middle(v, v.videoWidth, v.videoHeight)); if (now === last) setTip(now); last = now }, 450)
    return () => clearInterval(t)
  }, [st])
  const light = async () => { const t = (video.current!.srcObject as MediaStream).getVideoTracks()[0]; try { await t.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch) } catch { setTorch(undefined) } }
  useEffect(() => {
    let off = false, stream: MediaStream | undefined
    set('wait')
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } }).then((x) => {
      stream = x
      if (off) return x.getTracks().forEach((t) => t.stop())
      video.current!.srcObject = x
      // only some cameras have a light
      if ('torch' in (x.getVideoTracks()[0].getCapabilities?.() ?? {})) setTorch(false)
    }, (e: DOMException) => { if (!off) set(WHY[e.name] ?? 'The camera did not start.') })
    return () => { off = true; stream?.getTracks().forEach((t) => t.stop()) }
  }, [go])
  const take = () => {
    const v = video.current!, c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d')!.drawImage(v, 0, 0)
    // off at once, not when the sheet has finished closing
    ;(v.srcObject as MediaStream).getTracks().forEach((t) => t.stop())
    c.toBlob((b) => b && done(new File([b], 'pack.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.95)
  }
  const bad = st !== 'wait' && st !== 'on'
  return <>{bad ? <p className="note warn" role="alert">{st}</p> : <><p>Hold the pack flat in front of the camera, until the words look sharp.</p><div className="live-cam"><video ref={video} autoPlay muted playsInline aria-label="Live camera" onPlaying={() => set('on')} />{st === 'wait' && <p role="status">Starting the camera. Your browser may ask you first.</p>}{st === 'on' && tip !== undefined && <p className="tip" data-ok={tip === null || undefined} role="status">{tip ? TIP[tip] : 'Looks sharp. Take it now'}</p>}{torch !== undefined && <button type="button" className="light" aria-pressed={torch} onClick={() => void light()}><Lightbulb />Light</button>}</div></>}
    {bad ? <Btn onClick={() => again(go + 1)}>Try the camera again</Btn> : <Btn disabled={st !== 'on'} onClick={take}><Camera /> Take the photo</Btn>}
    <Btn kind="edge" onClick={files}><Pic /> Upload a photo</Btn></>
}
