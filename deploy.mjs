// Builds the app for GitHub Pages and publishes only the built files to the gh-pages branch.
import { execSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const out = mkdtempSync(join(tmpdir(), 'pages-')), run = (c, cwd) => execSync(c, { cwd, stdio: 'inherit' })
const ask = (c) => execSync(c, { encoding: 'utf8' }).trim(), url = ask('git remote get-url origin'), name = ask('git config user.name'), mail = ask('git config user.email')
run(`npx tsc --noEmit && npx vite build --outDir "${out}" --emptyOutDir`)
if (existsSync(join(out, 'real-test')) || readdirSync(out, { recursive: true }).some((f) => /\.(jpe?g|heic)$/i.test(String(f)))) throw Error('A camera photo is in the build. Nothing was published.')
writeFileSync(join(out, '.nojekyll'), ''); copyFileSync(join(out, 'index.html'), join(out, '404.html'))
run(`git init -q -b gh-pages && git config user.name "${name}" && git config user.email "${mail}" && git add -A && git commit -q -m "Publish the app" && git push -q -f ${url} gh-pages`, out)
