# What’s Inside? The app

A web app for phones that reads the small print on Indian food packs, and checks it for everyone at home.
**Open it:** https://ommangrulkar15.github.io/whats-inside-app/ (made for phones; add it to your home screen to use it without internet)

![Home and History](docs/screens.png)

Photos are read on the phone. There is no account.
Only when you tap “Check the front”, a small copy of the front photo and the words read on the back go to an AI on Cloudflare. It says which foods the picture shows, and points at lines on both sides that belong together. A line counts only when it is really printed on both sides, and our own rules decide what is shown. The first time the app asks and shows the words that go, and it can be switched off. No names and no allergies saved in the app ever go.
If a barcode is on a photo, only its number is looked up on Open Food Facts, as a second check. This can be switched off.
This is an early version, not yet tested with real shoppers. It shows what a pack prints, can misread, and is not medical advice: always check the pack.

The website with the story and the demo: https://ommangrulkar15.github.io/whats-inside/

- `npm run dev` to work on it, `npm run build` for the files to host (`dist`, any https host, any folder).
- `npm run deploy` publishes the built app to the `gh-pages` branch.
- `npm test` for the rules, `npm run test:app` for the whole app in a real browser.

| File | Job |
|---|---|
| `src/engine.ts`, `claims.ts`, `details.ts`, `mark.ts`, `clear.ts` | The rules: allergy words, numbers, stars, dates and prices, bad photos |
| `src/read.ts`, `barcode.ts`, `reader*.ts`, `public/reader` | Photo to words, on the phone, and what happened to the barcode. Front, back and date are only hints: a photo with the ingredients is always read in full. PaddleOCR models (Apache-2.0), onnxruntime-web (MIT) |
| `src/label.ts` | Which part of the label each line belongs to. A food word outside the list and the warnings is asked about, never dropped |
| `src/level.ts` | How sure we are of each result: read clearly, please check, or not found. A result is "read clearly" only when it stays the same without the words that have a letter under 80% |
| `src/codes.ts` | Barcode numbers, also the short UPC-E kind, and the answers of the free list, kept on the phone for 30 days |
| `src/db.ts`, `saved.ts`, `store.tsx` | Saving on the phone, and refusing damaged data |
| `src/phone.ts`, `sw.js`, `vite.config.ts` | Home screen, offline, what the page may load |
| `src/screens.tsx`, `sheets.tsx`, `about.tsx`, `crop.tsx`, `front.tsx`, `camera.tsx`, `print.tsx`, `tips.tsx`, `quick.tsx`, `ai.tsx`, `ui.tsx` | Screens |
| `src/promises.ts`, `picture.ts` | Puts claims on the front beside the back. The picture check goes through a small helper on Cloudflare Workers AI |

Rules that must not change: never say a pack is safe, never score it, never guess, allergies first,
nothing about a person leaves the phone, and a photo leaves it only after a tap.

Photo credits are in [CREDITS.md](CREDITS.md), licences of the reader in `public/reader/NOTICE.txt`. The packs are not real brands.
