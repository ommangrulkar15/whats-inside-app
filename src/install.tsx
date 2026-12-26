import { useEffect, useReducer } from 'react'
import { RefreshCw, Smartphone } from 'lucide-react'
import { Line } from './sheets.tsx'
import { useNav } from './ui.tsx'
import { canInstall, hasUpdate, install, listen, update } from './phone.ts'

const useHeard = () => { const [, f] = useReducer((n: number) => n + 1, 0); useEffect(() => listen(f), []) }
/** Phones may clear a website's data after some days. An app on the home screen keeps it. */
export function Install({ home, first }: { home?: boolean; first?: boolean }) {
  const { sheet } = useNav(); useHeard()
  const how = canInstall(); if (!how) return null
  const go = () => how === 'ask' ? void install() : sheet('Add it to your home screen', <><ol className="steps"><li>Tap the <b>share</b> sign in Safari. It is a square with an arrow.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Open the app from there.</li></ol><p className="fine">Do this before you add people. The app on your home screen starts empty, and Safari can clear a website you have not opened for a week.</p></>)
  // an iPhone keeps the home-screen app apart from Safari, so it has to come before the people do
  if (first) return how === 'apple' ? <Line icon={<Smartphone />} title="First, put it on your home screen" note="iPhones clear websites that wait a week" onClick={go} /> : null
  const line = <Line icon={<Smartphone />} title="Put it on your home screen" note="Opens like an app, without internet too" onClick={go} />
  return home ? <div className="pad">{line}</div> : <><h2>On this phone</h2>{line}</>
}
export function Update() {
  useHeard()
  return hasUpdate() ? <Line icon={<RefreshCw />} title="A new version is ready" note="Tap to start it. Your data stays" onClick={update} /> : null
}
