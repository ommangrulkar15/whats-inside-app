import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const sha = (x: string | Uint8Array) => createHash('sha256').update(x), id = (x: string | Uint8Array) => sha(x).digest('hex').slice(0, 10)
const list = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => f.isDirectory() ? list(`${dir}/${f.name}`) : `${dir}/${f.name}`)
// the last saved change, so a phone can say which version it has
const version = (() => { try { return execSync('git log -1 --format="%cd, %h" --date=format:"%d %b %Y, %H:%M"').toString().trim() } catch { return 'own copy' } })()
const reader = id(list('public/reader').map((f) => id(readFileSync(f))).join())
/** Writes the offline helper with this build's files in it, and the rule that says what the page may load. */
const phone: Plugin = {
  name: 'phone', apply: 'build', enforce: 'post',
  transformIndexHtml: { order: 'post', handler: (html) => {
    const own = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${sha(m[1]).digest('base64')}'`).join(' ')
    const rule = `default-src 'none'; script-src 'self' 'wasm-unsafe-eval' ${own}; style-src 'self' 'unsafe-inline'; font-src 'self'; manifest-src 'self'; worker-src 'self' blob:; media-src blob:; connect-src 'self' https://world.openfoodfacts.org https://search.openfoodfacts.org https://whats-inside-ai.whats-inside-ai.workers.dev; img-src 'self' data: blob: https://images.openfoodfacts.org; base-uri 'none'; form-action 'none'`
    return html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n  <meta http-equiv="Content-Security-Policy" content="${rule}" />`)
  } },
  generateBundle(_, bundle) {
    const open = list('public').map((f) => f.slice(7)), big = open.filter((f) => f.startsWith('reader/')), small = open.filter((f) => !big.includes(f))
    const built = Object.keys(bundle).filter((f) => !/\.(woff|map)$/.test(f) && f !== 'index.html')
    const all = Object.values(bundle).map((x) => id(x.type === 'chunk' ? x.code : x.source)).join() + small.map((f) => id(readFileSync('public/' + f))).join()
    const sw = readFileSync('src/sw.js', 'utf8').replace('__ID__', id(all)).replace('__READER__', reader).replace('__FILES__', JSON.stringify(['./', ...built, ...small]))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw })
  },
}
// "./" so the same build works at the top of a site or in a folder of one
export default defineConfig({ base: './', define: { READER_ID: JSON.stringify(reader), VERSION: JSON.stringify(version) }, plugins: [react(), phone], worker: { format: 'es' }, build: { target: 'es2022' } })
