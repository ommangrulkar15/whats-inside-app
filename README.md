# What’s Inside? The app

A web app for phones that reads the small print on Indian food packs, and checks it for everyone at home.
**Open it:** https://ommangrulkar15.github.io/whats-inside-app/ (made for phones; add it to your home screen to use it without internet)

![Home and History](docs/screens.png)

Photos are read on the phone and never uploaded. There is no account and no server.
If a barcode is on a photo, only its number is looked up on Open Food Facts, as a second check. This can be switched off.
This is an early version, not yet tested with real shoppers. It shows what a pack prints, can misread, and is not medical advice: always check the pack.

The website with the story and the demo: https://ommangrulkar15.github.io/whats-inside/

- `npm run dev` to work on it, `npm run build` for the files to host (`dist`, any https host, any folder).
- `npm run deploy` publishes the built app to the `gh-pages` branch.
- `npm test` for the rules, `npm run test:app` for the whole app in a real browser.

| File | Job |
|---|---|
| `src/engine.ts`, `claims.ts`, `details.ts`, `mark.ts`, `clear.ts` | The rules: allergy words, numbers, stars, dates and prices, bad photos |
| `src/read.ts`, `reader*.ts`, `public/reader` | Photo to words, on the phone. PaddleOCR models (Apache-2.0), onnxruntime-web (MIT) |
| `src/db.ts`, `saved.ts`, `store.tsx` | Saving on the phone, and refusing damaged data |
| `src/phone.ts`, `sw.js`, `vite.config.ts` | Home screen, offline, what the page may load |
| `src/screens.tsx`, `sheets.tsx`, `about.tsx`, `crop.tsx`, `front.tsx`, `camera.tsx`, `print.tsx`, `tips.tsx`, `quick.tsx`, `ui.tsx` | Screens |
| `src/promises.ts`, `picture.ts` | Puts claims on the front beside the back. The picture check is switched off |

Rules that must not change: never say a pack is safe, never score it, never guess, allergies first,
and nothing about a person leaves the phone.

Photo credits are in [CREDITS.md](CREDITS.md), licences of the reader in `public/reader/NOTICE.txt`. The packs are not real brands.
