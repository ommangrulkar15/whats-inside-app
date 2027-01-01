import { ChevronRight, ScanSearch } from 'lucide-react'
import { pairs } from './claims.ts'
import { foundWords } from './engine.ts'
import { useStore } from './store.tsx'
import { avoidsOf } from './screens.tsx'
import { Img, buzz, mustCompare, useNav } from './ui.tsx'
import { Line } from './sheets.tsx'

/** Everything found in the small print at home, in one place: what the front says beside the back, then the words. */
export function SmallPrint() {
  const { s } = useStore(), { go } = useNav(), words = foundWords(s.packs, avoidsOf(s.people))
  // words nobody checked may be misread, so they wait
  const wait = s.packs.filter((p) => p.front && mustCompare(p, s.people)).length
  const two = s.packs.flatMap((p) => { const x = p.front && !mustCompare(p, s.people) ? pairs(p.front, p.text).find((q) => q.back) : undefined; return x ? [{ p, x }] : [] })
  return <div className="printv"><header className="top account"><h1>Small print</h1><p>What we found on your packs.</p></header><div className="pad stack">
    <h2>Front and back</h2>
    {two.map(({ p, x }) => <button type="button" key={p.id} className="hit" onClick={() => { buzz(); go('result', { id: p.id }) }}><Img p={p} /><span><small>The front says</small><b>{x.front}</b><small>{x.kind === 'star' ? `The ${x.sign} leads to` : 'The back says'}</small><mark>{x.back}</mark></span><ChevronRight /></button>)}
    {!two.length && <Line icon={<ScanSearch />} title={s.packs.some((p) => p.front) ? 'Nothing to put side by side' : 'No fronts yet'} note={s.packs.some((p) => p.front) ? 'We found no small print that answers the fronts you added' : 'Add a photo of the front of a pack, and see both sides here'} onClick={() => go('scan')} />}
    {wait > 0 && <p className="fine">{wait === 1 ? '1 pack is' : `${wait} packs are`} not here yet. Check the words we read first.</p>}
    {words.length > 0 && <><h2>Words on your packs</h2>{words.map((w) => <button type="button" key={w.word} className="hit" onClick={() => { buzz(); go('word', { w: w.word }) }}><Img p={s.packs.find((p) => p.id === w.on[0].id)!} /><span><b>{w.word}</b><small>{w.says}</small><small>On {w.on.length === 1 ? '1 pack' : `${w.on.length} packs`}</small></span><ChevronRight /></button>)}</>}
    <p className="fine">We show what is printed. This is not an allergy check.</p></div></div>
}
