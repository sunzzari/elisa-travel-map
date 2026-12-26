export interface Camera { lat: number; lng: number; zoom: number }
export interface SavedView { query: string; camera?: Camera }

export const LAST_PAGE_KEY = 'tm-last-page'
export const OPENED_KEY = 'tm-opened'

const viewKey = (tripId: string) => `tm-trip-view:${tripId}`

export function readSavedView(tripId: string): SavedView | null {
  try {
    const v = JSON.parse(localStorage.getItem(viewKey(tripId)) ?? 'null')
    return v && typeof v.query === 'string' ? v : null
  } catch {
    return null
  }
}

export function writeSavedView(tripId: string, view: SavedView) {
  try { localStorage.setItem(viewKey(tripId), JSON.stringify(view)) } catch {}
}

export function rememberPage(path: string) {
  try {
    sessionStorage.setItem(OPENED_KEY, '1')
    localStorage.setItem(LAST_PAGE_KEY, path)
  } catch {}
}

// Runs in the home page's HTML before it paints: the first load of a visit
// goes to the page that was open last. A tap on "Trips" never runs it.
export const RESUME_SCRIPT =
  `try{if(!sessionStorage.getItem('${OPENED_KEY}')){sessionStorage.setItem('${OPENED_KEY}','1');` +
  `var p=localStorage.getItem('${LAST_PAGE_KEY}');` +
  `if(p&&/^\\/(around-town|[0-9a-f]{32}\\/itinerary)$/.test(p))location.replace(p)}}catch(e){}`
