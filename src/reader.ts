// Reads print on this device. The models and their engine come from the app itself, and nothing here sends a photo anywhere.
import type { Begin, Job, News } from './reader.worker.ts'
import type { Look, Seen } from './reader-core.ts'
export type { Look, Seen, Word } from './reader-core.ts'
/** Give it the photo in colour: the models were made for colour. `onStep` goes from 0 to 1. */
export type Reader = { recognize(c: HTMLCanvasElement, onStep?: (part: number) => void, see?: (s: Seen) => void): Promise<Look>; close(): void }

/** `light` is for small phones: one worker, and a smaller look for the lines. It needs a third less memory and more time. */
export function openReader(onStep?: (part: number) => void, light = false): Promise<Reader> {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 6
  const make = () => new Worker(new URL('./reader.worker.ts', import.meta.url), { type: 'module' })
  // one worker finds the lines, the others read them side by side. Each costs memory, so a small phone gets fewer
  const w = make(), helpers = Array.from({ length: light || memory <= 4 ? 0 : memory >= 8 && navigator.hardwareConcurrency > 3 ? 2 : 1 }, make), waiting = new Set<(e: Error) => void>()
  const end = (e: Error) => { for (const x of [w, ...helpers]) x.terminate(); for (const no of waiting) no(e); waiting.clear() }
  for (const x of [w, ...helpers]) x.onerror = (e) => end(new Error(e.message || 'reader stopped'))
  const reader: Reader = {
    close: () => end(new Error('reader closed')),
    recognize: (c, step, see) => new Promise((ok, no) => {
      const { data, width, height } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height), { port1, port2 } = new MessageChannel()
      waiting.add(no)
      port1.onmessage = ({ data: n }: MessageEvent<News>) => {
        if ('part' in n) return step?.(n.part)
        if ('seen' in n) return see?.(n.seen)
        waiting.delete(no); port1.close()
        if ('look' in n) ok(n.look); else no(new Error('error' in n ? n.error : 'reader stopped'))
      }
      w.postMessage({ data, width, height } satisfies Job, [data.buffer, port2])
    }),
  }
  return new Promise((ok, no) => {
    waiting.add(no)
    w.onmessage = ({ data: n }: MessageEvent<News>) => {
      if ('part' in n) return onStep?.(n.part)
      if ('ready' in n) { waiting.delete(no); onStep?.(1); ok(reader) } else end(new Error('error' in n ? n.error : 'reader stopped'))
    }
    w.postMessage({ base: new URL(import.meta.env.BASE_URL + 'reader/', document.baseURI).href, side: helpers.length ? 1280 : 960 } satisfies Begin, helpers.map((h) => { const { port1, port2 } = new MessageChannel(); h.postMessage('', [port1]); return port2 }))
  })
}
