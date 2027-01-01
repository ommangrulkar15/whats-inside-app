// What a person sees before a photo and the words of the back go to the AI.
import { Btn } from './ui.tsx'
import './ai.css'

/** What Cloudflare's own page says: https://developers.cloudflare.com/workers-ai/platform/data-usage/ (read on 28 December 2026) */
const KEPT = 'Cloudflare says only until the answer is made, unless the law or safety needs it'
const FACTS = [['What goes', 'This photo of the front, and the words we read on the back'], ['Where', 'To an AI on Cloudflare, on the internet'], ['What never goes', 'The names and allergies you saved'], ['How long it stays', KEPT]]
/** Asked before the first photo. Saying no takes one tap, like saying yes. */
export function AiAsk({ photo, words, yes, no }: { photo: string; words: string; yes: () => void; no: () => void }) {
  return <><img className="ai-photo" src={photo} alt="Your photo of the front of the pack" />
    <dl className="ai-facts">{FACTS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    <details className="ai-words"><summary>See the words that go</summary><p>{words}</p></details>
    <p>AI can be wrong. You always check the pack yourself.</p>
    <div className="two ai-yesno"><Btn kind="edge" onClick={no}>Not now</Btn><Btn onClick={yes}>Send both</Btn></div></>
}
