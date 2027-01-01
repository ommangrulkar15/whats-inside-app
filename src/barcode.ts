// What happened to the barcode, in plain words. Saved on the pack beside `code` and `web`.
/** `listed`: on the free public list. `unlisted`: not on it yet. `offline`: we could not ask. `off`: looking up is switched off in Settings. `none`: no barcode was there, or we could not read it. */
export type Barcode = 'listed' | 'unlisted' | 'offline' | 'off' | 'none'
/** While we look, `found` means there is a number and the list has not answered yet. */
export type BarcodeNow = Barcode | 'looking' | 'found'
export const BARCODE: Record<BarcodeNow, string> = {
  looking: 'Looking', found: 'Found. Asking the free public list', listed: 'On the free public list', unlisted: 'Not on the free public list yet',
  offline: 'We could not reach the free public list', off: 'Not looked up. That is switched off in Settings', none: 'We could not read a barcode in these photos',
}
