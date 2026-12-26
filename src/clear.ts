// Says why a photo is hard to read. It looks at light, shine and blur, never at what is printed.

export type Look = { light: number; shine: number; blur: number; detail: number }
/** `light` 0 to 255. `shine` is the part that is burnt out while the rest is not, so a white label does not count. `blur` 0 is crisp, 1 is soft. `detail` is how much there is to see. */
export function look(g: ArrayLike<number>, w: number, h: number): Look {
  let sum = 0, white = 0
  for (let i = 0; i < g.length; i++) { sum += g[i]; if (g[i] > 240) white++ }
  // blur it once more: a crisp picture changes a lot, a soft one hardly
  let all = 0, kept = 0
  for (const step of [1, w]) {
    const at = (i: number) => { let t = 0; for (let k = -4; k <= 4; k++) t += g[Math.min(g.length - 1, Math.max(0, i + k * step))]; return t / 9 }
    for (let y = 5; y < h - 5; y += 2) for (let x = 5; x < w - 5; x += 2) { const i = y * w + x, d = Math.abs(g[i] - g[i - step]), b = Math.abs(at(i) - at(i - step)); all += d; kept += Math.min(d, b) }
  }
  const n = ((w - 10) * (h - 10)) / 2
  const light = sum / g.length
  return { light, shine: light < 170 ? white / g.length : 0, blur: all ? kept / all : 1, detail: all / n }
}
/** The grey pixels of a part of a picture, at the size they really have. */
export function greyOf(from: CanvasImageSource, x: number, y: number, w: number, h: number, W = w, H = h): Float32Array {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const k = c.getContext('2d', { willReadFrequently: true })!; k.drawImage(from, x, y, w, h, 0, 0, W, H)
  const p = k.getImageData(0, 0, W, H).data
  return Float32Array.from({ length: W * H }, (_, i) => 0.3 * p[i * 4] + 0.59 * p[i * 4 + 1] + 0.11 * p[i * 4 + 2])
}
export type Why = 'dark' | 'shine' | 'far' | 'blur'
/** The one thing that helps most right now, or null when the picture is good enough to try.
 *  shortcut: limits set from 26 photos of 6 real packs, which lay between 40 and 150 light and 0.21 and 0.58 blur. */
export const trouble = (l: Look): Why | null => (l.light < 30 ? 'dark' : l.detail < 0.15 ? 'far' : l.shine > 0.012 ? 'shine' : l.blur > 0.62 ? 'blur' : l.detail < 0.8 ? 'far' : null)
/** The middle of a picture, where the pack is. */
export function middle(from: CanvasImageSource, w: number, h: number): Look {
  const s = Math.round(Math.min(640, w * 0.7, h * 0.7))
  return look(greyOf(from, (w - s) / 2, (h - s) / 2, s, s), s, s)
}
