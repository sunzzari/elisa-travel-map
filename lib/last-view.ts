export interface Camera { lat: number; lng: number; zoom: number }
export interface SavedView { query: string; camera?: Camera }

const LAST_PAGE_KEY = 'tm-last-page'
const LAST_SEEN_KEY = 'tm-last-seen'
const RESUME_TRY_KEY = 'tm-resume-try'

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
    const w = window as { __tmResume?: number }
    if (w.__tmResume) { w.__tmResume = 0; return }
    localStorage.setItem(LAST_PAGE_KEY, path)
    localStorage.setItem(LAST_SEEN_KEY, String(Date.now()))
  } catch {}
}

// Runs in the home page's HTML as it loads: the bare front address goes to the
// page that was open last, whatever tab it loads in (Safari reuses the tab a
// widget opened). "Trips" is an in-app move and never runs it. A resume that
// never arrived (deleted trip, no signal) shows the list on the next load, and
// that load is not saved as the last page. `/?trips` always shows the list.
// Safari preloads pages out of sight; those loads are not counted as a try.
export const RESUME_SCRIPT =
  `try{if(document.readyState==='loading'&&!location.search&&!location.hash){` +
  `var L=localStorage,p=L.getItem('${LAST_PAGE_KEY}'),t=+L.getItem('${RESUME_TRY_KEY}')||0,s=+L.getItem('${LAST_SEEN_KEY}')||0;` +
  `if(p&&/^\\/(around-town|[0-9a-f]{32}\\/itinerary)$/.test(p)){window.__tmResume=1;` +
  `if(t>s)L.removeItem('${RESUME_TRY_KEY}');` +
  `else{if(document.visibilityState==='visible')L.setItem('${RESUME_TRY_KEY}',Date.now());location.replace(p)}}}}catch(e){}`
