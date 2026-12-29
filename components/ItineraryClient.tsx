'use client'

import { useMemo, useState, useCallback, useRef, useEffect } from 'react'
import Link from 'next/link'
import TripMap, { markerStyle, TYPE_META, type MarkerStyle } from './TripMap'
import UnmappedList from './UnmappedList'
import PlanPanel, { StatusEditor, StatusControl, STATUS_DOT, type Section } from './PlanPanel'
import TripCalendar from './TripCalendar'
import PackingSection from './PackingSection'
import { usePasscode } from './PlaceEditing'
import { groupDays, groupLegs, planDay, dayRows, formatLongDate, todayInZone, isDone, type DayPlan, type DayRow } from '@/lib/day'
import { buildPlan, groupOf, stopNumbers, GROUPS, ALL_GROUPS, type Group } from '@/lib/plan'
import { haversineKm } from '@/lib/geo'
import { ADDABLE_TYPES, type AddableType, type Trip, type TripItem, type ItemType, type TripLeg, type TripTask, type PackingItem, type Loaded } from '@/lib/types'
import type { UserLocation } from '@/lib/geo'
import { reservationTag, listName, cleanNotes, firstLine, laterLines, clockLabel, type ListName } from '@/lib/row-text'
import { walkAnchors, walkOrder, walkLabel } from '@/lib/walk'
import ListMove from './ListMove'
import VisitedBox, { canBeVisited } from './VisitedBox'
import { dayFrame } from '@/lib/frame'
import RememberPage from './RememberPage'
import { readSavedView, writeSavedView, type Camera } from '@/lib/last-view'

// Map-first day view.
//
// This replaced a zero-JavaScript version whose whole point was that the
// Sunzzari webview could cache the HTML and read it offline. That constraint is
// gone: the iOS app now has its own native Today screen with its own map and
// its own disk cache, so it no longer leans on this page for offline. This page
// is the laptop surface, where there is wifi, and it can be a real map.

const TYPE_ORDER: ItemType[] = ['Hotel', 'Restaurant', 'Activity', 'Flight', 'Train', 'Ferry', 'Car Rental', 'Other']

// Pack is its own mode with no map. Elisa, 2026-11-08: "packing should be a
// separate mode. you dont need to see the map while youre packing".
type View = 'plan' | 'trip' | 'pack'

/** English search words and the local forms they appear as in place names. */
const LOCAL_FORMS: Record<string, string[]> = {
  market: ['markt', 'marché', 'mercato', 'mercado'],
  markets: ['markt', 'marché', 'mercato', 'mercado'],
  christmas: ['christkind', 'weihnacht', 'noël', 'natale'],
  palace: ['schloss', 'palais', 'palazzo', 'palacio'],
  castle: ['schloss', 'burg', 'château', 'castello'],
  church: ['kirche', 'dom', 'église', 'chiesa'],
  station: ['bahnhof', 'gare', 'stazione', 'estación'],
  garden: ['garten', 'jardin', 'giardino'],
  coffee: ['kaffee', 'café', 'caffè'],
  bakery: ['bäckerei', 'boulangerie', 'panificio'],
}
// Every group is on by default, Considering included. Elisa, 2026-10-18: "all
// of the 'considering' should display on the map with easy toggle on/off".
const SECTIONS: Section[] = ['summary', 'todo', 'coverage', 'days']

// Every setting the views are made of lives in the URL, so any view can be
// bookmarked and reopens the same. Elisa, 2026-10-18: "i want this map to be
// highly modular in terms of the views i can make".
function readList<T extends string>(params: URLSearchParams, key: string, allowed?: readonly T[]): T[] | null {
  const raw = params.get(key)
  if (raw === null) return null
  const list = raw.split(',').map(decodeURIComponent).filter(Boolean) as T[]
  return allowed ? list.filter(v => allowed.includes(v)) : list
}

function mapsHref(item: TripItem): string {
  if (item.address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.address)}`
  if (item.coordinates) return `https://www.google.com/maps/search/?api=1&query=${item.coordinates.lat},${item.coordinates.lng}`
  const q = [item.venue || item.name, item.legCity].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

interface Props {
  trip: Trip
  items: TripItem[]
  legs: Loaded<TripLeg[]>
  tasks: Loaded<TripTask[]>
  packing: Loaded<PackingItem[]>
  apiKey: string
}

// Pin colours for "Colour: Level", the view Muse's daily link opens (2026-12-28,
// her words: "confirmed in a different color than the rest").
const LEVEL_COLOUR = { sure: '#16a34a', rest: '#64748b', idea: '#94a3b8' }
const TRAVEL_TYPES = new Set(['Flight', 'Train', 'Ferry', 'Car Rental'])
const VISITED_GREY = '#6B7280'

const assignedOrBooked = (item: TripItem) => { const g = groupOf(item); return g === 'booked' || g === 'confirmed' || g === 'planned' }

// One colour per day on the whole-trip map. Elisa, 2026-12-23: "A trip
// overview, with places colored and grouped by day."
const DAY_COLOURS = ['#F59E0B', '#3B82F6', '#10B981', '#EF4444', '#8B5CF6', '#06B6D4', '#F97316', '#EC4899', '#84CC16', '#14B8A6']

// A place she looked up to see where it sits. It lives on this page only until
// she saves it. Elisa, 2026-12-23: "It must not be saved until I tell it to."
const PREVIEW_ID = 'lookup-preview'
interface LookedUp { name: string; address: string; lat: number; lng: number }
const SOLO_TYPES: { type: ItemType; label: string }[] = [
  { type: 'Restaurant', label: 'Only restaurants' },
  { type: 'Activity', label: 'Only activities' },
]
const popupLine = (item: TripItem) => firstLine(item.notes)
const previewCardLine = (item: TripItem) => (item.id === PREVIEW_ID ? 'Not saved' : undefined)

export default function ItineraryClient({ trip, items: loadedItems, legs: legRows, tasks, packing, apiKey }: Props) {
  // A status saved from the Plan tab shows at once; the page itself catches up
  // on its next 60s refresh. The saved row keeps the pin the page already had.
  const [saved, setSaved] = useState<Record<string, TripItem>>({})
  const [added, setAdded] = useState<TripItem[]>([])
  const items = useMemo(
    () => [...loadedItems, ...added.filter(a => !loadedItems.some(i => i.id === a.id))]
      .map(i => (saved[i.id] ? { ...i, ...saved[i.id], coordinates: saved[i.id].coordinates ?? i.coordinates } : i)),
    [loadedItems, saved, added]
  )
  const days = useMemo(() => groupDays(items), [items])
  const allDates = useMemo(() => days.map(d => d.dateString), [days])
  const datedPlans = useMemo(() => days.map(d => planDay(d, allDates)), [days, allDates])

  // A trip with nothing scheduled yet has no dated items, which is the normal
  // state now that nothing gets a date without her approval. Fall back to
  // grouping by leg so the map and the list still have something to show.
  const byLeg = datedPlans.length === 0
  const plans = useMemo(() => (byLeg ? groupLegs(items) : datedPlans), [byLeg, items, datedPlans])

  // null means "all days".
  // Every "is this today / is this past" question resolves in the TRIP's
  // timezone, not the browser's.
  const today = useMemo(() => todayInZone(trip.timeZone), [trip.timeZone])
  // Opens on ALL, never pre-filtered to a day. Elisa, 2026-09-08: "open the app
  // to a very functional map 100% of the time... and then ALSO to toggle today
  // view which filters the map". Today is one tap away in the chip row.
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  // Plan tab: opens on Plan until the trip starts (in the trip's own zone),
  // on the day view once it has.
  const planningStage = !trip.departureDate || today < trip.departureDate
  const [view, setView] = useState<View>(planningStage ? 'plan' : 'trip')
  // Booked / Planned / To book / Considering: the one filter the chip row, the
  // summary tiles and the map switch all share (lib/plan.ts GROUPS).
  const [groups, setGroups] = useState<Set<Group>>(new Set(ALL_GROUPS))
  // The calendar is a switch on the Plan tab. While it is on, its day headers
  // pick the day, so the date bar steps aside for room. Elisa, 2026-10-18:
  // "when you display the calendar (toggleable on and off) you get rid of the
  // date bar up top to make more room".
  const [calendarOn, setCalendarOn] = useState(false)
  const showCalendar = view === 'plan' && calendarOn
  const [hidden, setHidden] = useState<Set<Section>>(new Set())
  const { passcode, lock } = usePasscode()
  const plan = useMemo(() => buildPlan(trip, legRows.ok ? legRows.value : [], items), [trip, legRows, items])
  const planDayNow = view !== 'trip' && selectedDate ? plan.days.find(d => d.date === selectedDate) ?? null : null

  // In leg mode there is no "today", so default to showing everything.
  const effectiveSelected = view !== 'trip' ? (planDayNow ? selectedDate : null) : byLeg ? null : selectedDate
  // Types and legs start ALL ON, like the group chips: a chip that looks off
  // is hidden, a chip that looks on is shown. Elisa, 2026-10-18: "the default
  // should be select all. and there should be select all buttons." Before, an
  // empty selection meant "all", so every chip looked off while all showed.
  const [hiddenTypes, setHiddenTypes] = useState<Set<ItemType>>(new Set())
  const [hideVisited, setHideVisited] = useState(false)
  const [selected, setSelected] = useState<TripItem | null>(null)

  // Ask-about-this-trip. Answers come from her own items only.
  const [askOpen, setAskOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [answer, setAnswer] = useState<string | null>(null)
  const [askError, setAskError] = useState<string | null>(null)
  const [matchedIds, setMatchedIds] = useState<string[]>([])

  // Ported from the trip map before it was retired: this is the one map now,
  // so everything that was only available there has to live here.
  const [query, setQuery] = useState('')
  const [hiddenLegs, setHiddenLegs] = useState<Set<string>>(new Set())
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null)
  const [nearMe, setNearMe] = useState<'off' | 'locating' | 'on' | 'denied'>('off')
  const recenterRef = useRef<(() => void) | null>(null)
  const onRecenterReady = useCallback((fn: () => void) => { recenterRef.current = fn }, [])

  const visiblePlans = effectiveSelected ? plans.filter(p => p.dateString === effectiveSelected) : plans

  const liveItems = useMemo(
    () => items.filter(i => i.status && i.status !== 'Cancelled'),
    [items]
  )

  // Everything on the visible day(s): what is scheduled, plus the candidates
  // for that leg. Status colour on the marker already distinguishes them.
  //
  // On ALL the pool is every item still in play rather than the union of the
  // day plans: an item with no date AND no leg belongs to no plan, so it would
  // never reach the map. Elisa, 2026-09-08: "the whole map should be visible no
  // matter if things are or not assigned."
  const pool = useMemo(() => {
    // A search looks across the whole trip, whatever day is picked.
    if (query.trim()) return liveItems
    // Plan and Calendar draw the map the same way; only their side differs.
    if (view !== 'trip') {
      // A day shows its own plans plus EVERY Considering item on the trip, not
      // only that leg's: her words, "all of the 'considering' should display on
      // the map". The map stays framed on the day's plans, so other-city ideas
      // sit off-frame. Which groups show is decided by `matches`.
      if (planDayNow) {
        const list = [...planDayNow.committed.map(c => c.item), ...liveItems.filter(i => groupOf(i) === 'considering')]
        return list.filter((item, i, arr) => arr.findIndex(c => c.id === item.id) === i)
      }
      return liveItems
    }
    if (!effectiveSelected) return liveItems
    const list = visiblePlans.flatMap(p => [...p.timeline.map(x => x.item), ...p.anytime.map(x => x.item), ...p.options])
    return list.filter((item, i, arr) => arr.findIndex(c => c.id === item.id) === i)
  }, [query, view, planDayNow, effectiveSelected, liveItems, visiblePlans])

  const presentTypes = useMemo(
    () => TYPE_ORDER.filter(t => pool.some(i => (i.type ?? 'Other') === t)),
    [pool]
  )

  // ONE predicate for the map and the day panel. They were separate, so
  // toggling Restaurant filtered the pins and left the list showing everything.
  const q = query.trim().toLowerCase()
  const NEAR_KM = 5
  // Search reads the notes the page shows, so a status stamp is never a match.
  const shownNotes = useMemo(() => new Map(items.map(i => [i.id, cleanNotes(i.notes).toLowerCase()])), [items])

  // The filters that judge an item by what it IS, so they apply whether or not
  // it has a pin.
  const passesTypeLegSearch = useCallback((i: TripItem) => (
    !hiddenTypes.has((i.type ?? 'Other') as ItemType) &&
    !hiddenLegs.has(i.legCity) &&
    !(hideVisited && !!i.visitedOn) &&
    // Name, venue, address, type, leg and notes.
    (!q || [i.name, i.venue, i.address, i.type ?? '', i.legCity, shownNotes.get(i.id) ?? ''].some(f => f.toLowerCase().includes(q)))
  ), [hiddenTypes, hiddenLegs, hideVisited, q, shownNotes])

  // Near me is kept apart from the rest because it judges an item by WHERE it
  // is: an item with no pin has no distance, so this is the one filter that can
  // hide one. The unmapped list below is built without it.
  const nearMeKeeps = useCallback((i: TripItem) => (
    nearMe !== 'on' || !userLocation || (
      !!i.coordinates && haversineKm(userLocation.lat, userLocation.lng, i.coordinates.lat, i.coordinates.lng) <= NEAR_KM
    )
  ), [nearMe, userLocation])

  // Every filter but the group, so each group chip can count what it would add.
  const matchesExceptGroup = useCallback(
    (i: TripItem) => passesTypeLegSearch(i) && nearMeKeeps(i),
    [passesTypeLegSearch, nearMeKeeps])

  // A search overrides every filter: all items, all days. Elisa, 2026-10-18:
  // "a search should always search ALL TRIP ITEMS ON ALL DAYS. i dont want the
  // filters to be applied. it should override the filters." Clearing the
  // search brings the filters back as they were.
  // Notes count: "Salzburg Christkindlmarkt" says "market" only in its notes.
  // Elisa, 2026-10-19: "the name is 'markt' but when i search 'market' it
  // should come up because that word is in the notes". Name matches list
  // first; notes-only matches follow, marked "in notes".
  // An English word also finds its local form in names, so the Salzburg
  // Christkindlmarkt ranks with the markets, not after passing mentions.
  const nameMatch = useCallback((i: TripItem) => {
    const words = [q, ...(LOCAL_FORMS[q] ?? [])]
    return [i.name, i.venue, i.address, i.type ?? '', i.legCity].some(f => words.some(w => f.toLowerCase().includes(w)))
  }, [q])
  const textMatch = useCallback((i: TripItem) =>
    nameMatch(i) || (shownNotes.get(i.id) ?? '').includes(q), [q, nameMatch, shownNotes])

  const matches = useCallback((i: TripItem) => {
    if (q) return textMatch(i)
    const g = groupOf(i)
    return g !== null && groups.has(g) && matchesExceptGroup(i)
  }, [q, textMatch, groups, matchesExceptGroup])

  // `matches` without Near me, for the unmapped list only. Elisa, 2026-10-19:
  // "make sure to always include an unmapped section so i dont lose out". With
  // Near me on, every item with no pin failed the distance test and the whole
  // "Not on the map" section emptied, which is the only place such an item can
  // be seen or acted on. Near me still narrows the map and the day lists.
  const matchesIgnoringNearMe = useCallback((i: TripItem) => {
    if (q) return textMatch(i)
    const g = groupOf(i)
    return g !== null && groups.has(g) && passesTypeLegSearch(i)
  }, [q, textMatch, groups, passesTypeLegSearch])

  // Search results: the list under the search bar, the dates to highlight and
  // the cards on the map. Elisa, 2026-10-18: "as im searching, matching items
  // should come up below the search bar. and if the thing is assigned to a
  // date that date should be highlighted. and the white cards on the map for
  // the results should come up."
  const searchResults = useMemo(() => {
    if (!q) return []
    const when = (i: TripItem) => i.assignedToDate ?? i.date ?? '9999'
    const rank = (i: TripItem) => (nameMatch(i) ? 0 : 1)
    return liveItems.filter(matches).sort((a, b) => rank(a) - rank(b) || when(a).localeCompare(when(b)) || a.name.localeCompare(b.name))
  }, [q, liveItems, matches, nameMatch])
  const matchDates = useMemo(() => {
    const out = new Set<string>()
    for (const i of searchResults) {
      const start = i.assignedToDate ?? i.date
      if (!start) continue
      const end = i.assignedToDateEnd ?? i.dateEnd
      if (i.type === 'Hotel' && end && end > start) {
        for (let d = start; d < end; d = new Date(Date.parse(`${d}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)) out.add(d)
      } else out.add(start)
    }
    return out
  }, [searchResults])
  const [searchOpen, setSearchOpen] = useState(false)
  const [phoneSearch, setPhoneSearch] = useState(false)

  const [colourBy, setColourBy] = useState<'day' | 'type' | 'level'>('day')
  const [resets, setResets] = useState(0)
  const [preview, setPreview] = useState<LookedUp | null>(null)
  const [previewDay, setPreviewDay] = useState<string | null>(null)
  const [lookup, setLookup] = useState<{ for: string; busy: boolean; matches: LookedUp[]; note: string | null } | null>(null)

  const legs = useMemo(
    () => Array.from(new Set(items.map(i => i.legCity).filter(Boolean))).sort(),
    [items]
  )

  // Restore a bookmarked view, then keep the URL in step with every toggle.
  const [hydrated, setHydrated] = useState(false)
  const [camera, setCamera] = useState<Camera | null>(null)
  // The day the /today link opened on: framed on that day's own stops and
  // hotel only, not the city's shortlist.
  const [dayOnly, setDayOnly] = useState<string | null>(null)
  const savedView = useRef<{ query: string; camera?: Camera }>({ query: '' })
  const cameraTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    // An address that carries a view wins; a bare one reopens the last view.
    const stored = readSavedView(trip.id)
    const source = window.location.search.slice(1) || stored?.query || ''
    const linkParams = new URLSearchParams(window.location.search)
    // The /today link frames its day itself; a saved camera never overrides it.
    const fitDay = linkParams.get('fit') === 'day' ? linkParams.get('day') : null
    if (fitDay) setDayOnly(fitDay)
    if (stored?.camera && stored.query === source && !fitDay) {
      savedView.current = stored
      setCamera(stored.camera)
    }
    const params = new URLSearchParams(source)
    const v = params.get('view')
    if (v === 'plan' || v === 'trip' || v === 'pack') setView(v)
    if (v === 'calendar') { setView('plan'); setCalendarOn(true) } // an earlier bookmark
    if (params.get('cal') === '1') setCalendarOn(true)
    const day = params.get('day')
    if (day) setSelectedDate(day)
    // `levels` since the four levels; an older `show` meant Reserved and
    // Confirmed together by "booked".
    const lv = readList(params, 'levels', ALL_GROUPS)
    const old = lv ? null : readList(params, 'show', ALL_GROUPS)
    if (lv) setGroups(new Set(lv))
    else if (old) setGroups(new Set(old.includes('booked') ? [...old, 'confirmed' as Group] : old))
    const h = readList(params, 'hide', SECTIONS)
    if (h) setHidden(new Set(h))
    const t = readList<ItemType>(params, 'hideTypes')
    if (t) setHiddenTypes(new Set(t))
    const lg = readList(params, 'hideLegs')
    if (lg) setHiddenLegs(new Set(lg))
    const sq = params.get('q')
    if (sq) setQuery(sq)
    const c = params.get('colour')
    if (c === 'type' || c === 'level') setColourBy(c)
    if (params.get('visited') === 'hide') setHideVisited(true)
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    const params = new URLSearchParams()
    const join = (set: Set<string>) => Array.from(set).map(encodeURIComponent).join(',')
    params.set('view', view)
    if (showCalendar) params.set('cal', '1')
    if (selectedDate) params.set('day', selectedDate)
    if (groups.size !== ALL_GROUPS.length) params.set('levels', join(groups))
    if (hidden.size) params.set('hide', join(hidden))
    if (hiddenTypes.size) params.set('hideTypes', join(hiddenTypes))
    if (hiddenLegs.size) params.set('hideLegs', join(hiddenLegs))
    if (query.trim()) params.set('q', query.trim())
    if (colourBy !== 'day') params.set('colour', colourBy)
    if (hideVisited) params.set('visited', 'hide')
    window.history.replaceState(null, '', `${window.location.pathname}?${params}`)
    savedView.current = { ...savedView.current, query: params.toString() }
    writeSavedView(trip.id, savedView.current)
  }, [hydrated, view, showCalendar, selectedDate, groups, hidden, hiddenTypes, hiddenLegs, query, colourBy, hideVisited, trip.id])

  const onMapIdle = useCallback((c: Camera) => {
    if (!hydrated) return
    if (cameraTimer.current) clearTimeout(cameraTimer.current)
    cameraTimer.current = setTimeout(() => {
      savedView.current = { ...savedView.current, camera: c }
      writeSavedView(trip.id, savedView.current)
    }, 300)
  }, [hydrated, trip.id])
  useEffect(() => () => { if (cameraTimer.current) clearTimeout(cameraTimer.current) }, [])

  const numbers = useMemo(() => (planDayNow ? stopNumbers(planDayNow) : new Map<string, number>()), [planDayNow])
  // On a planned day the map frames her plans; a candidate across the region
  // must not zoom it out to the whole country. A day with no plans frames all.
  //
  // With a filter on (Restaurant, a status, a leg, a search), or fewer than two
  // plans left to frame, the frame widens to this leg's matching ideas too.
  // Elisa, 2026-10-18: "when i toggle 'restaurant' it does not filter for the
  // 'considering'" - it did, but the map zoomed onto her two planned cafes and
  // every Considering restaurant sat off-screen.
  // All days: frame the trip, not the flights. With a pin at both ends, the
  // flight home would zoom the whole trip out to San Francisco. Flights stay
  // drawn; a selected day still frames its own flight.
  const allDaysFitIds = useMemo(() => {
    const ids = items.filter(i => i.coordinates && i.type !== 'Flight' && matches(i)).map(i => i.id)
    return ids.length ? new Set(ids) : undefined
  }, [items, matches])

  const planFitIds = useMemo(() => {
    if (!planDayNow) return allDaysFitIds
    const onMap = (i: TripItem) => !!i.coordinates && matches(i)
    const plans = planDayNow.committed.map(c => c.item).filter(onMap)
    // Elisa, 2026-10-18: "the zoom should keep the considering on screen".
    // So with Considering on, this leg's ideas are in the frame - those within
    // FRAME_KM of the day. One Wachau day-trip idea 70km out would otherwise
    // zoom a Vienna day out to the whole region.
    const FRAME_KM = 15
    const legIdeas = groups.has('considering') ? planDayNow.considering.filter(onMap) : []
    return dayFrame(plans, legIdeas, FRAME_KM)
  }, [planDayNow, matches, groups, allDaysFitIds])
  // Trip tab, one day picked: the same frame rule, with the city's ideas kept.
  const tripDayFitIds = useMemo(() => {
    if (view !== 'trip' || !effectiveSelected) return undefined
    const day = plans.find(p => p.dateString === effectiveSelected)
    if (!day) return undefined
    const onMap = (i: TripItem) => !!i.coordinates && matches(i)
    const stops = [...day.timeline, ...day.anytime].map(x => x.item)
    if (dayOnly === effectiveSelected) {
      const own = [...stops, ...(day.hotel ? [day.hotel] : [])].filter(onMap)
      // A train or flight pin sits where it leaves from (Salzburg on the day
      // she rides to Vienna): drawn, but it would widen the day to the
      // country, so the frame holds the day's places when there are any.
      const places = own.filter(i => !TRAVEL_TYPES.has(i.type ?? ''))
      if (own.length) return dayFrame(places.length ? places : own, [])
    }
    return dayFrame(stops.filter(onMap), day.options.filter(onMap))
  }, [view, effectiveSelected, plans, matches, dayOnly])

  // Day colours belong to the whole-trip view: with one day picked every pin
  // would be the same colour, so a picked day goes back to type colours.
  const colourDates = plan.days.length ? plan.days.map(d => d.date) : allDates
  const dayColour = useCallback((date: string | null | undefined) => {
    const n = date ? colourDates.indexOf(date) : -1
    return n < 0 ? undefined : DAY_COLOURS[n % DAY_COLOURS.length]
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colourDates.join(',')])
  const hasDayPins = useMemo(
    () => liveItems.some(i => i.coordinates && assignedOrBooked(i) && !!dayColour(i.assignedToDate ?? i.date)),
    [liveItems, dayColour]
  )
  const canColourByDay = colourDates.length > 1 && hasDayPins && !effectiveSelected && !selectedDate && !q
  const colourByDay = colourBy === 'day' && canColourByDay
  // Shown as pressed: Day falls back to Type where day colours cannot apply.
  const colourShown = colourBy === 'day' && !canColourByDay ? 'type' : colourBy

  // Plan tab pins: the day's stops numbered 1, 2, 3 in order; candidates small
  // and faded so they never read as plans.
  const planStyle = useCallback((item: TripItem): MarkerStyle => {
    const base = markerStyle(item)
    if (groupOf(item) === 'considering') return { ...base, size: 24 }
    const n = numbers.get(item.id)
    return n ? { ...base, glyph: String(n) } : base
  }, [numbers])

  const pinStyle = useCallback((item: TripItem): MarkerStyle => {
    if (item.id === PREVIEW_ID) return { bg: '#ffffff', border: '#f59e0b', glyph: '?', ring: '3px dashed', size: 34 }
    const base = view !== 'trip' ? planStyle(item) : markerStyle(item)
    if (item.visitedOn) return { ...base, bg: VISITED_GREY, border: '#d1d5db', glyph: '\u2713', opacity: 0.55 }
    if (colourBy === 'level') {
      const g = groupOf(item)
      if (g === 'booked' || g === 'confirmed') return { ...base, bg: LEVEL_COLOUR.sure, border: '#ffffff', opacity: 1 }
      if (g === 'planned') return { ...base, bg: LEVEL_COLOUR.rest, border: '#ffffff', opacity: 1 }
      return { ...base, bg: LEVEL_COLOUR.idea, border: '#e2e8f0', opacity: 0.5 }
    }
    const colour = colourByDay && assignedOrBooked(item) ? dayColour(item.assignedToDate ?? item.date) : undefined
    return colour ? { ...base, bg: colour } : base
  }, [view, planStyle, colourBy, colourByDay, dayColour])

  const previewItem = useMemo<TripItem | null>(() => preview && {
    id: PREVIEW_ID, url: '', name: preview.name || 'Looked-up place', type: null, priority: null, status: null,
    legCity: '', venue: '', notes: '', tripUrl: '', date: null, dateEnd: null, assignedToDate: null, assignedToDateEnd: null,
    timeText: '', address: preview.address, confirmationNumber: '', bookedVia: '', reservationRequired: false, reservationMade: false,
    coordinates: { lat: preview.lat, lng: preview.lng },
  }, [preview])
  const standsAlone = useCallback((item: TripItem) => item.id === PREVIEW_ID || assignedOrBooked(item), [])

  async function lookUp() {
    const text = query.trim()
    if (!text) return
    setLookup({ for: text, busy: true, matches: [], note: null })
    const params = new URLSearchParams({ q: text, area: trip.location })
    const pins = liveItems.filter(i => i.coordinates && i.type !== 'Flight').map(i => i.coordinates!)
    if (pins.length) {
      params.set('s', String(Math.min(...pins.map(c => c.lat)))); params.set('n', String(Math.max(...pins.map(c => c.lat))))
      params.set('w', String(Math.min(...pins.map(c => c.lng)))); params.set('e', String(Math.max(...pins.map(c => c.lng))))
    }
    try {
      const res = await fetch(`/api/trip-items/lookup?${params}`, { headers: passcode ? { 'x-edit-passcode': passcode } : {} })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setLookup({ for: text, busy: false, matches: [], note: json.error ?? `Look-up failed (${res.status})` }); return }
      const matches: LookedUp[] = json.matches ?? []
      // A pasted link names one spot: show it at once.
      if (matches.length === 1 && !json.note && /^https?:|maps\./i.test(text)) { showPreview(matches[0]); return }
      setLookup({ for: text, busy: false, matches, note: json.note ?? null })
    } catch {
      setLookup({ for: text, busy: false, matches: [], note: 'No connection. Look-up needs signal.' })
    }
  }

  function showPreview(place: LookedUp) {
    setPreviewDay(selectedDate && plan.days.some(d => d.date === selectedDate) ? selectedDate : null)
    setPreview(place); setLookup(null); setQuery(''); setSearchOpen(false); setPhoneSearch(false)
    setSelectedDate(null); setSelected(null)
  }

  function toggleGroup(group: Group) {
    setGroups(prev => {
      const next = new Set(prev)
      if (next.has(group)) next.delete(group); else next.add(group)
      return next
    })
    setSelected(null)
  }

  // A summary tile shows only its group; tapping the same tile again shows all.
  function soloGroup(group: Group) {
    setGroups(prev => (prev.size === 1 && prev.has(group) ? new Set(ALL_GROUPS) : new Set([group])))
    setSelected(null)
  }

  function toggleSection(section: Section) {
    setHidden(prev => {
      const next = new Set(prev)
      if (next.has(section)) next.delete(section); else next.add(section)
      return next
    })
  }

  function requestNearMe() {
    if (nearMe === 'on') { setNearMe('off'); setUserLocation(null); return }
    setNearMe('locating')
    navigator.geolocation.getCurrentPosition(
      pos => { setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setNearMe('on') },
      () => setNearMe('denied'),
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const todayIsInTrip = view !== 'trip' ? plan.days.some(d => d.date === today) : plans.some(p => p.dateString === today)
  const chipPlans = view !== 'trip' ? plan.days.map(d => ({ dateString: d.date })) : plans
  const chipByLeg = view !== 'trip' ? false : byLeg

  const shown = matchedIds.length > 0
    ? pool.filter(i => matchedIds.includes(i.id))
    : pool.filter(matches)
  const mapped = shown.filter(i => i.coordinates)
  // Taken without Near me, so turning it on cannot empty the list.
  const unmappedShown = (matchedIds.length > 0
    ? pool.filter(i => matchedIds.includes(i.id))
    : pool.filter(matchesIgnoringNearMe)
  ).filter(i => !i.coordinates)
  const unmapped = unmappedShown.length

  const mapItems = previewItem ? [...shown, previewItem] : shown
  const fitScopeIds = useMemo(() => {
    const scope = q ? undefined : view !== 'trip' ? planFitIds : effectiveSelected ? tripDayFitIds : allDaysFitIds
    return scope && previewItem ? new Set([...scope, PREVIEW_ID]) : scope
  }, [q, view, planFitIds, effectiveSelected, tripDayFitIds, allDaysFitIds, previewItem])
  const selectOnMap = useCallback(
    (item: TripItem | null) => setSelected(item?.id === PREVIEW_ID ? previewItem : item),
    [previewItem]
  )
  const lookupNow = lookup && lookup.for === query.trim() ? lookup : null

  const fitKey = [
    view,
    Array.from(groups).sort().join(','),
    selectedDate ?? 'all',
    // Every filter is in the key, so the map re-frames on what is left.
    // Search was missing: it filtered the pins but left the map zoomed out on
    // the whole country, so it looked like it did nothing.
    Array.from(hiddenTypes).sort().join(',') || 'alltypes',
    Array.from(hiddenLegs).sort().join(',') || 'alllegs',
    q || 'nosearch',
    matchedIds.join(',') || 'noask',
    preview ? `${preview.lat},${preview.lng}` : 'nolookup',
    hideVisited ? 'novisited' : 'visited',
    resets,
  ].join('|')

  const isDefaultView =
    !selectedDate && !calendarOn && !q && !preview && nearMe === 'off' && colourBy === 'day' && matchedIds.length === 0 &&
    groups.size === ALL_GROUPS.length && !hidden.size && !hiddenTypes.size && !hiddenLegs.size && !hideVisited

  const onMoved = useCallback((item: TripItem) => {
    setSaved(prev => ({ ...prev, [item.id]: item }))
    setSelected(null)
  }, [])
  const onVisited = useCallback((item: TripItem) => setSaved(prev => ({ ...prev, [item.id]: item })), [])
  const visitedCount = useMemo(() => liveItems.filter(i => i.visitedOn).length, [liveItems])
  // A tick is recorded against the picked day once it has come, otherwise today.
  const visitDay = effectiveSelected && !byLeg && effectiveSelected <= today ? effectiveSelected : today

  // Everything the page opens with, except the Plan / Trip tab she is on.
  function resetView() {
    setSelectedDate(null); setCalendarOn(false); setSelected(null)
    setGroups(new Set(ALL_GROUPS)); setHidden(new Set()); setHiddenTypes(new Set()); setHiddenLegs(new Set())
    setQuery(''); setSearchOpen(false); setPhoneSearch(false); setLookup(null); setPreview(null)
    setNearMe('off'); setUserLocation(null); setColourBy('day'); setHideVisited(false)
    setAskOpen(false); setMatchedIds([]); setAnswer(null); setAskError(null)
    setResets(n => n + 1)
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault()
    const q = question.trim()
    if (!q || asking) return
    setAsking(true); setAskError(null); setAnswer(null); setMatchedIds([])
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: q, tripId: trip.id }),
      })
      const data = await res.json()
      if (!res.ok) { setAskError(data.error ?? 'Something went wrong.'); return }
      setAnswer(data.answer ?? '')
      setMatchedIds(data.matchedItemIds ?? [])
    } catch {
      setAskError('No connection. This one needs signal.')
    } finally {
      setAsking(false)
    }
  }

  // One tap to "activities not assigned" or "restaurants not assigned", across
  // every day. Elisa, 2026-12-23: "filter for things like activities that
  // arent assigned or restaruants that arent assigned. not filtered by day."
  const unassignedByType = useMemo(
    () => TYPE_ORDER
      .map(type => ({ type, count: liveItems.filter(i => groupOf(i) === 'considering' && (i.type ?? 'Other') === type).length }))
      .filter(t => t.count > 0),
    [liveItems]
  )
  const unassignedOnly = (type: ItemType) =>
    !selectedDate && groups.size === 1 && groups.has('considering') &&
    TYPE_ORDER.every(t => hiddenTypes.has(t) === (t !== type))
  function showUnassigned(type: ItemType) {
    if (unassignedOnly(type)) {
      setGroups(new Set(ALL_GROUPS))
      setHiddenTypes(new Set())
    } else {
      setGroups(new Set<Group>(['considering']))
      setHiddenTypes(new Set(TYPE_ORDER.filter(t => t !== type)))
      setSelectedDate(null)
    }
    setSelected(null)
  }

  const soloType = (type: ItemType) => TYPE_ORDER.every(t => hiddenTypes.has(t) === (t !== type))
  function showOnly(type: ItemType) {
    setHiddenTypes(soloType(type) ? new Set() : new Set(TYPE_ORDER.filter(t => t !== type)))
    setSelected(null)
  }

  function toggleType(type: ItemType) {
    setHiddenTypes(prev => {
      const next = new Set(prev)
      if (next.has(type)) next.delete(type); else next.add(type)
      return next
    })
    setSelected(null)
  }

  const searchField = (size: string, autoFocus = false) => (
    <div className="relative">
      <input
        value={query}
        autoFocus={autoFocus}
        onChange={e => { setQuery(e.target.value); setSelected(null); setSearchOpen(true) }}
        onFocus={() => setSearchOpen(true)}
        onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
        onKeyDown={e => {
          if (e.key === 'Escape') { setQuery(''); setSearchOpen(false) }
          if (e.key === 'Enter' && q && searchResults.length === 0) lookUp()
        }}
        placeholder="Search"
        aria-label="Search"
        className={`${size} rounded-full border border-white/15 bg-white/10 pl-3 pr-7 text-xs text-white placeholder:text-white/35 focus:border-amber-400/40 focus:outline-none`}
      />
      {query && (
        <button
          onMouseDown={e => e.preventDefault()}
          onClick={() => { setQuery(''); setSearchOpen(false); setSelected(null) }}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-[11px] text-white/80 hover:bg-white/25"
        >
          ✕
        </button>
      )}
    </div>
  )

  const searchList = (
    <>
      <p className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-white/35">
        {searchResults.length} match{searchResults.length === 1 ? '' : 'es'}
      </p>
      {searchResults.length === 0 && <p className="px-3 pb-2 text-xs text-white/45">Nothing on this trip matches.</p>}
      {searchResults.map(item => {
        const day = item.assignedToDate ?? item.date
        return (
          <button
            key={item.id}
            onMouseDown={e => e.preventDefault()}
            onClick={() => { setSelected(item); setSearchOpen(false) }}
            className="flex w-full items-start gap-2 px-3 py-1.5 text-left hover:bg-white/5"
          >
            <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full" style={{ background: STATUS_DOT[item.status ?? ''] ?? '#8E8E93' }} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] text-white">{item.name}</span>
              <span className="block truncate text-[11px] text-white/45">
                {[listName(item), item.type, day ? formatLongDate(day, { weekday: 'short', month: 'short', day: 'numeric' }) : 'No day yet', item.legCity, nameMatch(item) ? null : 'in notes', item.coordinates ? null : 'not on the map'].filter(Boolean).join(' - ')}
              </span>
            </span>
          </button>
        )
      })}
      <div className="mt-1 border-t border-white/10 px-3 py-2">
        {!lookupNow && (
          <button
            onMouseDown={e => e.preventDefault()}
            onClick={lookUp}
            className="w-full rounded-lg border border-amber-400/40 px-3 py-1.5 text-left text-xs font-semibold text-amber-300 hover:bg-amber-400/10"
          >
            Look up off this trip
          </button>
        )}
        {lookupNow?.busy && <p className="text-xs text-white/45">Looking...</p>}
        {lookupNow && !lookupNow.busy && lookupNow.matches.length > 0 && (
          <p className="pb-1 text-[10px] uppercase tracking-wider text-white/35">Off this trip - {lookupNow.matches.length}</p>
        )}
        {lookupNow && !lookupNow.busy && lookupNow.matches.map((place, n) => (
          <button
            key={`${place.lat},${place.lng},${n}`}
            onMouseDown={e => e.preventDefault()}
            onClick={() => showPreview(place)}
            className="block w-full rounded-md px-1 py-1.5 text-left hover:bg-white/5"
          >
            <span className="block truncate text-[13px] text-white">{place.name}</span>
            {place.address && <span className="block truncate text-[11px] text-white/45">{place.address}</span>}
          </button>
        ))}
        {lookupNow?.note && <p className="text-xs text-white/60">{lookupNow.note}</p>}
      </div>
    </>
  )

  return (
    <main className="flex h-screen flex-col bg-gray-950 text-white">
      <RememberPage />
      <header className="flex flex-shrink-0 items-center gap-3 border-b border-white/10 bg-gray-900 px-4 py-2.5">
        <Link href="/" className="text-sm text-white/40 transition-colors hover:text-amber-400">← Trips</Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-lg leading-tight">{trip.name}</h1>
          <p className="truncate text-xs text-white/40">{trip.location}</p>
        </div>
        <div className="flex flex-shrink-0 rounded-full border border-white/15 p-0.5 text-xs font-semibold">
          {(['plan', 'trip', 'pack'] as View[]).map(v => (
            <button
              key={v}
              onClick={() => {
                setView(v); setSelected(null)
                // Its button is hidden on Plan, so a filter left on there could not be seen or undone.
                if (v !== 'trip') { setNearMe('off'); setUserLocation(null) }
              }}
              className={`rounded-full px-2.5 py-1 transition-colors sm:px-3 ${view === v ? 'bg-amber-400 text-gray-950' : 'text-white/60 hover:text-white'}`}
            >
              {v === 'plan' ? 'Plan' : v === 'trip' ? 'Trip' : 'Packing'}
            </button>
          ))}
        </div>
        {view === 'plan' && (
          <button
            onClick={() => setCalendarOn(on => !on)}
            aria-pressed={calendarOn}
            className={`flex-shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              calendarOn ? 'border-amber-400 bg-amber-400/15 text-amber-300' : 'border-white/15 text-white/60 hover:text-white'
            }`}
          >
            Calendar
          </button>
        )}
        <div className={`relative hidden flex-shrink-0 ${view === 'pack' ? '' : 'sm:block'}`}>
          {searchField('w-48 py-1')}
          {searchOpen && q && (
            <div className="absolute right-0 top-full z-30 mt-1.5 max-h-[60vh] w-80 overflow-y-auto rounded-xl border border-white/10 bg-gray-900 py-1 shadow-2xl">
              {searchList}
            </div>
          )}
        </div>
        {/* Near me is for standing in the city; the Plan tab gives its room to the trip name. */}
        {view === 'trip' && <button
          onClick={requestNearMe}
          className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
            nearMe === 'on' ? 'bg-blue-500 text-white'
              : nearMe === 'denied' ? 'border border-red-400/40 text-red-300'
              : 'border border-white/15 text-white/60 hover:text-white'
          }`}
        >
          {nearMe === 'locating' ? '...' : nearMe === 'denied' ? 'Location off' : 'Near me'}
        </button>}
        <button
          onClick={() => setAskOpen(v => !v)}
          className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
            askOpen ? 'bg-amber-400 text-gray-950' : 'bg-amber-400/15 text-amber-300 hover:bg-amber-400/25'
          }`}
        >
          Ask
        </button>
      </header>

      {phoneSearch && view !== 'pack' && (
        <div className="flex-shrink-0 border-b border-white/10 bg-gray-900 px-4 py-2 sm:hidden">
          {searchField('w-full py-2', true)}
          {searchOpen && q && <div className="mt-1.5 max-h-[40vh] overflow-y-auto rounded-xl border border-white/10 py-1">{searchList}</div>}
        </div>
      )}

      {view === 'pack' ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PackingSection packing={packing} passcode={passcode} tripId={trip.id} />
        </div>
      ) : <>
      {askOpen && (
        <div className="flex-shrink-0 border-b border-white/10 bg-gray-900 px-4 py-3">
          <form onSubmit={ask} className="flex gap-2">
            <input
              autoFocus
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="Where should I eat that's close to Main Street?"
              className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-white/35 focus:border-amber-400/40 focus:outline-none"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="flex-shrink-0 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-gray-950 disabled:opacity-40"
            >
              {asking ? '...' : 'Ask'}
            </button>
          </form>

          <p className="mt-2 text-[11px] text-white/30">
            Answers come from the places already on this trip, not from the internet.
          </p>

          {askError && (
            <p className="mt-2 rounded-lg border border-orange-400/30 bg-orange-400/10 px-3 py-2 text-xs text-orange-300">
              {askError}
            </p>
          )}

          {answer && (
            <div className="mt-2 rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/90">{answer}</p>
              {matchedIds.length > 0 && (
                <button
                  onClick={() => { setMatchedIds([]); setAnswer(null) }}
                  className="mt-2 text-xs text-amber-400 underline"
                >
                  Showing {matchedIds.length} on the map - clear
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Date chips. "All days" first so it is reachable without scrolling.
          Hidden while the calendar is on: its day headers do the same job. */}
      {!showCalendar && <div className="flex flex-shrink-0 gap-1.5 overflow-x-auto border-b border-white/10 bg-gray-900 px-4 py-2" style={{ scrollbarWidth: 'none' }}>
        <button
          onClick={() => { setSelectedDate(null); setSelected(null) }}
          className={`flex-shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
            selectedDate === null ? 'bg-amber-400 text-gray-950' : 'bg-white/10 text-white/70 hover:bg-white/15'
          }`}
        >
          {chipByLeg ? 'Everywhere' : 'All days'}
        </button>
        {todayIsInTrip && (
          <button
            onClick={() => { setSelectedDate(today); setSelected(null) }}
            className={`flex-shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              effectiveSelected === today ? 'bg-amber-400 text-gray-950' : 'bg-amber-400/20 text-amber-300 hover:bg-amber-400/30'
            }`}
          >
            Today
          </button>
        )}
        {chipPlans.map(plan => {
          const active = plan.dateString === (view !== 'trip' ? selectedDate : effectiveSelected)
          const isToday = !chipByLeg && plan.dateString === today
          const past = !chipByLeg && plan.dateString < today
          const dot = colourByDay ? dayColour(plan.dateString) : undefined
          return (
            <button
              key={plan.dateString}
              onClick={() => { setSelectedDate(plan.dateString); setSelected(null) }}
              className={`flex flex-shrink-0 items-center gap-1.5 rounded-xl px-3 py-1 text-center transition-colors ${
                active ? 'bg-amber-400 text-gray-950' : past ? 'bg-white/5 text-white/35 hover:bg-white/10' : 'bg-white/10 text-white/70 hover:bg-white/15'
              } ${matchDates.has(plan.dateString) && !active ? 'bg-amber-400/25 text-amber-100 ring-2 ring-amber-300' : isToday && !active ? 'ring-1 ring-amber-400/50' : ''}`}
            >
              {dot && <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: dot }} />}
              {chipByLeg ? (
                <span className="block px-1 text-sm font-semibold leading-tight">{plan.dateString}</span>
              ) : (
                <span>
                  <span className="block text-[10px] uppercase leading-none opacity-70">
                    {formatLongDate(plan.dateString, { weekday: 'short' })}
                  </span>
                  <span className="block text-sm font-semibold leading-tight">
                    {formatLongDate(plan.dateString, { month: 'short', day: 'numeric' })}
                  </span>
                </span>
              )}
            </button>
          )
        })}
      </div>}

      {/* One row for what is shown: Booked / Planned / To book / Considering.
          Each chip switches its group on or off; the summary tiles change the
          same four. The map's own Considering switch was removed as a second
          control for the same thing (Elisa, 2026-10-18: "that is redundant"). Replaced a layer row and a status row
          (audit H1, 2026-10-18). Same row on both tabs. */}
      {q && (
        <div className="flex-shrink-0 border-b border-amber-400/20 bg-amber-400/10 px-4 py-1.5 text-xs text-amber-200">
          Searching every item on every day; filters are paused.{' '}
          <button onClick={() => setQuery('')} className="underline">Clear search</button>
        </div>
      )}
      <div className={`flex flex-shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-gray-900 px-4 py-2 ${q ? 'pointer-events-none opacity-35' : ''}`} style={{ scrollbarWidth: 'none' }}>
        {GROUPS.map(({ id, label }) => {
          const on = groups.has(id)
          const count = pool.filter(i => groupOf(i) === id && matchesExceptGroup(i)).length
          // A check box per level (her words, 2026-12-27: "it should be easily
          // toggleable with check marks"). Off is unmistakable: empty box,
          // struck through and dimmed, with "hidden". Every level starts on.
          return <CheckChip key={id} on={on} label={label} count={count} onClick={() => toggleGroup(id)} />
        })}
        <SelectAll
          active={groups.size !== ALL_GROUPS.length}
          onClick={() => { setGroups(new Set(ALL_GROUPS)); setSelected(null) }}
        />
        {visitedCount > 0 && (
          <CheckChip on={!hideVisited} label="Visited" count={visitedCount} name="visited" onClick={() => { setHideVisited(v => !v); setSelected(null) }} />
        )}
        {unassignedByType.map(({ type, count }) => {
          const on = unassignedOnly(type)
          return (
            <button
              key={type}
              onClick={() => showUnassigned(type)}
              aria-pressed={on}
              className={`flex flex-shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${
                on ? 'border-white bg-white text-gray-950' : 'border-white/25 text-white/70 hover:bg-white/10'
              }`}
            >
              <span>{(TYPE_META[type] ?? TYPE_META.Other).glyph}</span>
              {type} not assigned <span className="opacity-60">{count}</span>
            </button>
          )
        })}
      </div>

      {/* Type chips. Only the types actually present, so a Ferry toggle never
          shows up on a Utah ski weekend. */}
      <div className={`flex flex-shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-gray-900 px-4 py-2 ${q ? '[&>button]:pointer-events-none [&>button]:opacity-35' : ''}`} style={{ scrollbarWidth: 'none' }}>
        {presentTypes.map(type => {
          const on = !hiddenTypes.has(type)
          const meta = TYPE_META[type] ?? TYPE_META.Other
          return (
            <button
              key={type}
              onClick={() => toggleType(type)}
              className="flex flex-shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all"
              style={{
                background: on ? meta.color : 'transparent',
                borderColor: on ? meta.color : 'rgba(255,255,255,0.15)',
                color: on ? '#0b0b0d' : 'rgba(255,255,255,0.45)',
                borderStyle: on ? 'solid' : 'dashed',
              }}
            >
              <span>{meta.glyph}</span>
              {type}
            </button>
          )
        })}
        <SelectAll active={hiddenTypes.size > 0} onClick={() => { setHiddenTypes(new Set()); setSelected(null) }} />
        {SOLO_TYPES.filter(({ type }) => presentTypes.includes(type)).map(({ type, label }) => {
          const on = soloType(type)
          return (
            <button
              key={type}
              onClick={() => showOnly(type)}
              aria-pressed={on}
              className={`flex-shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${
                on ? 'border-white bg-white text-gray-950' : 'border-white/25 text-white/70 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          )
        })}
        {legs.length > 1 && !byLeg && legs.map(leg => {
          const on = !hiddenLegs.has(leg)
          return (
            <button
              key={leg}
              onClick={() => {
                setHiddenLegs(prev => {
                  const next = new Set(prev)
                  if (next.has(leg)) next.delete(leg); else next.add(leg)
                  return next
                })
                setSelected(null)
              }}
              className={`flex-shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${
                on ? 'border-indigo-400 bg-indigo-500 text-white' : 'border-dashed border-white/20 text-white/45 hover:bg-white/5'
              }`}
            >
              {leg}
            </button>
          )
        })}
        {legs.length > 1 && !byLeg && (
          <SelectAll active={hiddenLegs.size > 0} onClick={() => { setHiddenLegs(new Set()); setSelected(null) }} />
        )}
        <span className="flex-shrink-0 pl-2 text-xs text-white/30">
          {mapped.length} on the map{unmapped > 0 ? ` - ${unmapped} without a location` : ''}
        </span>
      </div>

      {/* Map is the page. On a laptop it sits beside the plan; on a phone the
          plan scrolls underneath it. */}
      {/* Phone: the calendar sits above the map. Laptop: it takes the right
          column and the map keeps the full height, so a pin's popup is never
          cut off. Elisa, 2026-10-18: "its still very clunky when i have the
          calendar open and the map. i cant read the card on the map." */}
      {showCalendar && (
        <div className="max-h-[45vh] flex-shrink-0 overflow-auto border-b border-white/10 bg-gray-950 lg:hidden">
          <TripCalendar
            plan={plan}
            matches={matches}
            selectedDate={selectedDate}
            onSelectDate={date => { setSelectedDate(date); setSelected(null) }}
            selected={selected}
            onSelectItem={(item, date) => { setSelectedDate(date); setSelected(item) }}
            highlightDates={matchDates}
            today={today}
          />
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className={showCalendar ? 'relative min-h-[260px] flex-1' : 'relative h-[45vh] flex-shrink-0 lg:h-auto lg:flex-1'}>
          <TripMap
            items={mapItems}
            apiKey={apiKey}
            selected={selected}
            onSelect={selectOnMap}
            userLocation={null}
            onRecenterReady={onRecenterReady}
            fitKey={fitKey}
            camera={camera}
            onIdle={onMapIdle}
            styleFor={pinStyle}
            standsAlone={standsAlone}
            popupNotes={popupLine}
            cards={q ? searchResults : previewItem ? [previewItem] : undefined}
            cardSubtitle={previewCardLine}
            fitScopeIds={fitScopeIds}
            popupExtra={item => item.id === PREVIEW_ID ? (preview && (
              <PreviewPanel
                key={`${preview.lat},${preview.lng}`}
                place={preview}
                tripId={trip.id}
                cities={legs}
                days={plan.days.map(d => d.date)}
                defaultDay={previewDay}
                passcode={passcode}
                onSaved={item => {
                  setAdded(prev => [...prev.filter(a => a.id !== item.id), item])
                  setPreview(null)
                  if (item.assignedToDate) setSelectedDate(item.assignedToDate)
                  setSelected(item)
                }}
                onRemove={() => { setPreview(null); setSelected(null) }}
              />
            )) : view !== 'trip' ? (
              // Plan, book or drop right from the pin. Elisa, 2026-10-18:
              // "theres no way for me to toggle, confirm, or assign to date in
              // the map". It was only in the side panel.
              <StatusControl
                key={item.id}
                item={items.find(i => i.id === item.id) ?? item}
                dates={plan.days.map(d => d.date)}
                defaultDate={selectedDate}
                passcode={passcode}
                onSaved={saved => {
                  setSaved(prev => ({ ...prev, [saved.id]: saved }))
                  setSelected(null)
                }}
              />
            ) : undefined}
            popupFooter={item => {
              const live = items.find(i => i.id === item.id)
              return live && canBeVisited(live) ? <VisitedBox key={live.id} item={live} day={visitDay} passcode={passcode} onSaved={onVisited} light /> : null
            }}
          />
          <div className="absolute left-4 top-4 z-10 flex flex-col items-start gap-1" data-colour={colourShown}>
            <div className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-gray-900/80 p-1 text-xs backdrop-blur-md">
              <span className="px-1.5 text-white/50">Colour</span>
              {((canColourByDay ? ['day', 'type', 'level'] : ['type', 'level']) as ('day' | 'type' | 'level')[]).map(by => (
                <button
                  key={by}
                  onClick={() => setColourBy(by)}
                  aria-pressed={colourShown === by}
                  className={`rounded-md px-2 py-1 font-semibold transition-colors ${colourShown === by ? 'bg-white text-gray-950' : 'text-white/60 hover:text-white'}`}
                >
                  {by === 'day' ? 'Day' : by === 'type' ? 'Type' : 'Level'}
                </button>
              ))}
            </div>
            {colourBy === 'level' && (
              <div className="flex flex-col gap-0.5 rounded-lg border border-white/10 bg-gray-900/80 px-2 py-1.5 text-[11px] text-white/80 backdrop-blur-md" data-key="level">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: LEVEL_COLOUR.sure }} />Reserved or Confirmed</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: LEVEL_COLOUR.rest }} />Assigned</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-white/60" style={{ background: LEVEL_COLOUR.idea, opacity: 0.5 }} />Shortlisted, lighter</span>
              </div>
            )}
          </div>
          <button
            onClick={() => { setPhoneSearch(on => !on); setSearchOpen(true) }}
            aria-label="Search"
            aria-pressed={phoneSearch}
            className={`absolute right-4 top-[3.75rem] z-10 flex h-9 w-9 items-center justify-center rounded-lg border backdrop-blur-md transition-colors sm:hidden ${
              phoneSearch ? 'border-amber-400 bg-amber-400 text-gray-950' : 'border-white/10 bg-gray-900/80 text-white/60'
            }`}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" /><line x1="16.5" y1="16.5" x2="21" y2="21" />
            </svg>
          </button>
          <button
            onClick={resetView}
            className={`absolute right-[3.75rem] top-4 z-10 h-9 rounded-lg border px-2.5 text-xs font-semibold backdrop-blur-md transition-colors ${
              isDefaultView ? 'border-white/10 bg-gray-900/80 text-white/60 hover:text-amber-400' : 'border-amber-400 bg-amber-400 text-gray-950 hover:bg-amber-300'
            }`}
          >
            Reset view
          </button>
          <button
            onClick={() => { recenterRef.current?.(); setSelected(null) }}
            className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-gray-900/80 text-white/60 backdrop-blur-md transition-colors hover:text-amber-400"
            title="Show all pins"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" />
              <line x1="12" y1="2" x2="12" y2="5" /><line x1="12" y1="19" x2="12" y2="22" />
              <line x1="2" y1="12" x2="5" y2="12" /><line x1="19" y1="12" x2="22" y2="12" />
            </svg>
          </button>
        </div>

        {showCalendar && (
          <div className="hidden min-h-0 overflow-auto border-l border-white/10 bg-gray-950 lg:block lg:w-[58%] lg:flex-shrink-0">
              <TripCalendar
            plan={plan}
            matches={matches}
            selectedDate={selectedDate}
            onSelectDate={date => { setSelectedDate(date); setSelected(null) }}
            selected={selected}
            onSelectItem={(item, date) => { setSelectedDate(date); setSelected(item) }}
            highlightDates={matchDates}
            today={today}
          />
          </div>
        )}
        <div className={`min-h-0 flex-1 overflow-y-auto lg:max-w-[420px] lg:border-l lg:border-white/10 ${showCalendar ? 'lg:hidden' : ''}`}>
          {view === 'plan' ? (
            <>
              {/* The map popup carries the editor for anything with a pin; the
                  panel carries it only for items that are not on the map. */}
              {selected && !selected.coordinates && (
                <div className="px-4 pt-4">
                  <StatusEditor
                      key={selected.id}
                      item={items.find(i => i.id === selected.id) ?? selected}
                      dates={plan.days.map(d => d.date)}
                      defaultDate={selectedDate}
                      passcode={passcode}
                      onSaved={item => {
                        setSaved(prev => ({ ...prev, [item.id]: item }))
                        setSelected(null)
                      }}
                      onClose={() => setSelected(null)}
                    />
                </div>
              )}
              <PlanPanel
                plan={plan}
                tasks={tasks}
                legsError={legRows.ok ? null : legRows.error}
                day={planDayNow}
                dayColour={colourByDay ? dayColour : undefined}
                numbers={numbers}
                onSelectDate={date => { setSelectedDate(date); setSelected(null) }}
                selected={selected}
                onSelect={setSelected}
                hidden={hidden}
                onToggleSection={toggleSection}
                showConsidering={groups.has('considering')}
                matches={matches}
                groups={groups}
                onPickGroup={soloGroup}
                onClearFilters={() => {
                  setHiddenTypes(new Set()); setHiddenLegs(new Set()); setQuery('')
                  setGroups(new Set(ALL_GROUPS)); setSelected(null)
                }}
                passcode={passcode}
                onMoved={onMoved}
              />
              <p className="px-4 pb-2 text-[11px] text-white/30">
                <button onClick={lock} className="underline">Sign out</button> of the travel map on this browser
              </p>
            </>
          ) : visiblePlans.map(plan => (
            <DaySection key={plan.dateString} plan={plan} onSelect={setSelected} selected={selected} today={today} matches={matches} byLeg={byLeg} picked={effectiveSelected !== null} colour={colourByDay ? dayColour(plan.dateString) : undefined} passcode={passcode} onMoved={onMoved} visitDay={visitDay} onVisited={onVisited} />
          ))}

          <UnmappedList
            items={unmappedShown}
            onSelect={setSelected}
            dotColor={item => STATUS_DOT[item.status ?? ''] ?? '#8E8E93'}
            note={nearMe === 'on' ? 'Near me cannot place these, so they are all still here.' : undefined}
            // Say what is missing, so a gap can be closed rather than wondered at.
            subtitle={item => {
              const why = item.type === 'Flight' ? 'needs both airport codes from the booking in Notes'
                : item.type === 'Train' ? 'needs both stations from the booking in Notes'
                : item.address ? 'address could not be placed'
                : 'no address'
              return [listName(item), item.type, item.legCity, why].filter(Boolean).join(' - ')
            }}
          />
        </div>
      </div>
      </>}
    </main>
  )
}

function PreviewPanel({ place, tripId, cities, days, defaultDay, passcode, onSaved, onRemove }: {
  place: LookedUp
  tripId: string
  cities: string[]
  days: string[]
  defaultDay: string | null
  passcode: string
  onSaved: (item: TripItem) => void
  onRemove: () => void
}) {
  const [name, setName] = useState(place.name)
  const [type, setType] = useState<AddableType | ''>('')
  const [city, setCity] = useState(cities.length === 1 ? cities[0] : '')
  const [day, setDay] = useState(defaultDay && days.includes(defaultDay) ? defaultDay : '')
  const [time, setTime] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = !!name.trim() && !!type && (cities.length <= 1 || !!city)

  async function save() {
    setBusy(true); setError(null)
    try {
      const res = await fetch('/api/trip-items', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(passcode ? { 'x-edit-passcode': passcode } : {}) },
        body: JSON.stringify({ tripId, name: name.trim(), type, address: place.address, lat: place.lat, lng: place.lng, legCity: city, ...(day ? { date: day, time: time.trim() } : {}) }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? `Save failed (${res.status})`); return }
      onSaved(json.item)
    } catch {
      setError('No connection. Nothing was saved.')
    } finally {
      setBusy(false)
    }
  }

  const input: React.CSSProperties = { fontSize: 12, padding: '2px 6px', border: '1px solid #e5e7eb', borderRadius: 6, background: '#fff', color: '#111', minWidth: 0 }
  return (
    <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 4 }}>
      <input value={name} onChange={e => setName(e.target.value)} placeholder="Name" aria-label="Name" style={input} />
      <div style={{ display: 'flex', gap: 6 }}>
        <select value={type} onChange={e => setType(e.target.value as AddableType)} aria-label="Type" style={{ ...input, flex: 1 }}>
          <option value="" disabled>Type</option>
          {ADDABLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        {cities.length > 1 && (
          <select value={city} onChange={e => setCity(e.target.value)} aria-label="City" style={{ ...input, flex: 1 }}>
            <option value="" disabled>City</option>
            {cities.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </div>
      {days.length > 0 && (
        <div style={{ display: 'flex', gap: 6 }}>
          <select value={day} onChange={e => setDay(e.target.value)} aria-label="Day" style={{ ...input, flex: 1 }}>
            <option value="">No day (Shortlisted)</option>
            {days.map(d => <option key={d} value={d}>{formatLongDate(d, { weekday: 'short', month: 'short', day: 'numeric' })}</option>)}
          </select>
          {day && <input value={time} onChange={e => setTime(e.target.value)} placeholder="Time" aria-label="Time" style={{ ...input, flex: 1 }} />}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button onClick={save} disabled={busy || !ready}
          style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', padding: '5px 8px', borderRadius: 6, border: 'none', background: '#111827', color: '#fff', cursor: ready ? 'pointer' : 'default', opacity: busy || !ready ? 0.5 : 1 }}>
          {busy ? 'Saving...' : day ? `Save to ${formatLongDate(day, { month: 'short', day: 'numeric' })}` : 'Save to trip'}
        </button>
        <button onClick={onRemove} disabled={busy}
          style={{ fontSize: 11, color: '#6b7280', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', padding: '2px' }}>
          Remove
        </button>
        <span style={{ marginLeft: 'auto', whiteSpace: 'nowrap', fontSize: 11, fontWeight: 600, padding: '2px 6px', borderRadius: 12, background: '#fef3c7', color: '#92400e' }}>
          Not saved
        </span>
      </div>
      {error && <div style={{ fontSize: 11, color: '#dc2626' }}>{error}</div>}
    </div>
  )
}

const TAG_STYLE: Record<ListName, string> = {
  Reserved: 'border-green-400/40 bg-green-400/10 text-green-300',
  Confirmed: 'border-teal-300/40 text-teal-200',
  Assigned: 'border-white/20 text-white/60',
  Shortlisted: 'border-dashed border-white/25 text-white/45',
}

function Tag({ item }: { item: TripItem }) {
  const { list, note } = reservationTag(item)
  return (
    <span className="mt-0.5 flex flex-shrink-0 flex-col items-end gap-0.5">
      <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TAG_STYLE[list]}`}>{list}</span>
      {note && <span className="whitespace-nowrap text-[10px] text-orange-300">{note}</span>}
    </span>
  )
}

function Details({ item }: { item: TripItem }) {
  const where = [item.venue && item.venue !== item.name ? item.venue : null, item.address].filter(Boolean).join(' - ')
  const dayOf = reservationTag(item).list === 'Reserved' ? laterLines(item.notes) : []
  return (
    <div className="pb-2 pt-1 text-xs leading-relaxed">
      {dayOf.map((line, n) => <p key={n} className="text-white/50">{line}</p>)}
      {where && <p className="mt-1.5 text-white/40">{where}</p>}
      {item.confirmationNumber && <p className="mt-1.5 tabular-nums text-green-400">Confirmation {item.confirmationNumber}</p>}
      {item.bookedVia && <p className="text-white/40">Booked via {item.bookedVia}</p>}
      <a href={mapsHref(item)} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-amber-400 hover:underline">
        Directions
      </a>
    </div>
  )
}

const LEVEL_DOT: Record<ListName, string> = { Reserved: '#22c55e', Confirmed: '#2dd4bf', Assigned: '#3b82f6', Shortlisted: '#eab308' }

function LevelKey() {
  return (
    <div className="flex gap-3.5 pb-1" aria-hidden="true" data-key="day-levels">
      {(['Reserved', 'Confirmed', 'Assigned'] as ListName[]).map(list => (
        <span key={list} className={`flex items-center gap-1.5 text-[10px] uppercase tracking-wider ${list === 'Reserved' ? 'font-bold text-white' : list === 'Assigned' ? 'text-white/60' : 'text-white'}`}>
          <span className="h-[7px] w-[7px] rounded-full" style={{ background: LEVEL_DOT[list] }} />{list}
        </span>
      ))}
    </div>
  )
}

const shortDay = (date: string) => formatLongDate(date, { month: 'short', day: 'numeric' })

function DaySection({ plan, selected, onSelect, today, matches, byLeg, picked, colour, passcode, onMoved, visitDay, onVisited }: {
  plan: DayPlan
  selected: TripItem | null
  onSelect: (i: TripItem | null) => void
  today: string
  matches: (i: TripItem) => boolean
  byLeg: boolean
  picked: boolean
  colour?: string
  passcode: string
  onMoved: (item: TripItem) => void
  visitDay: string
  onVisited: (item: TripItem) => void
}) {
  // A booked hotel has its own card; as a row it would repeat every night.
  const rows = dayRows([...plan.timeline, ...plan.anytime].filter(p => matches(p.item) && (byLeg || p.item.type !== 'Hotel')))
  const options = plan.options.filter(matches)
  const needsBooking = plan.needsBooking.filter(matches)
  const hotels = byLeg ? [] : [...plan.timeline, ...plan.anytime].filter(p => p.item.type === 'Hotel' && matches(p.item))
  const filtered = rows.length === 0 && options.length === 0 && hotels.length === 0
  const optionTypes = TYPE_ORDER.filter(t => options.some(i => (i.type ?? 'Other') === t))
  // A picked day lists its shortlisted places nearest first from its Reserved
  // stops (else that night's hotel).
  const nearest = byLeg || !picked
    ? []
    : walkOrder(options, walkAnchors([...plan.timeline, ...plan.anytime].map(p => p.item), plan.hotel))

  return (
    <section className="border-b border-white/10 px-4 py-4 last:border-b-0">
      <div className="mb-3 flex items-baseline gap-2">
        {colour && <span className="h-2.5 w-2.5 flex-shrink-0 self-center rounded-full" style={{ background: colour }} />}
        <h2 className="font-display text-lg text-amber-300">
          {byLeg ? plan.dateString : formatLongDate(plan.dateString)}
        </h2>
        <span className="text-xs text-white/35">
          {byLeg
            ? `${plan.options.length + plan.timeline.length + plan.anytime.length} saved, nothing scheduled yet`
            : `Day ${plan.dayNumber} of ${plan.totalDays}${plan.legCity ? ` - ${plan.legCity}` : ''}`}
        </span>
      </div>

      {needsBooking.length > 0 && (
        <div className="mb-3 rounded-lg border border-orange-400/30 bg-orange-400/10 px-3 py-2">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-orange-400">Still needs booking</p>
          {needsBooking.map(item => (
            <p key={item.id} className="text-[13px] leading-relaxed text-white/90">{item.name}</p>
          ))}
        </div>
      )}

      {hotels.map(({ item, time }) => {
        const open = selected?.id === item.id
        const checkIn = (item.assignedToDate ?? item.date) === plan.dateString
        const past = plan.dateString < today
        return (
          <div key={item.id} className={`mb-3 rounded-lg border border-blue-400/30 bg-blue-400/10 px-3 ${past ? 'opacity-50' : ''}`}>
            <button onClick={() => onSelect(open ? null : item)} aria-expanded={open} className="flex w-full items-start gap-2.5 py-2 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-blue-400">
                  {past ? 'Stayed here' : checkIn ? ['Check in', clockLabel(time)].filter(Boolean).join(' ') : 'Sleeping tonight'}
                </span>
                <span className="block text-sm font-semibold text-white">{item.name}</span>
                {firstLine(item.notes) && <span className={`text-xs text-white/50 ${open ? 'block' : 'line-clamp-2'}`}>{firstLine(item.notes)}</span>}
              </span>
              <Tag item={item} />
            </button>
            {open && <Details item={item} />}
          </div>
        )
      })}

      {rows.length === 0 && !byLeg && (
        <p className="text-sm text-white/40">
          {filtered ? 'Nothing on this day matches the filters.' : 'Nothing scheduled.'}
        </p>
      )}

      {rows.length > 0 && <LevelKey />}
      <Rows rows={rows} selected={selected} onSelect={onSelect} today={today} dayDate={plan.dateString} passcode={passcode} onMoved={onMoved} visitDay={visitDay} onVisited={onVisited} />

      {options.length > 0 && (
        byLeg ? (
          <div className="mt-1">
            {optionTypes.map(type => (
              <div key={type}>
                {optionTypes.length > 1 && <p className="pb-0.5 pt-2 text-[11px] font-semibold text-white/50">{type}</p>}
                {options.filter(i => (i.type ?? 'Other') === type).map(item => {
                  const open = selected?.id === item.id
                  return (
                    <div key={item.id} className={`rounded-md px-1.5 ${open ? 'bg-amber-400/10' : 'hover:bg-white/5'}`}>
                      <div className="flex items-center gap-1">
                        <button onClick={() => onSelect(open ? null : item)} aria-expanded={open} className={`flex min-w-0 flex-1 items-start gap-2.5 py-1.5 text-left ${item.visitedOn ? 'opacity-40' : ''}`}>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-white">{item.name}</span>
                            {item.visitedOn && <span className="block text-[11px] font-semibold text-white/50">visited {shortDay(item.visitedOn)}</span>}
                            {firstLine(item.notes) && <span className={`text-xs text-white/50 ${open ? 'block' : 'line-clamp-2'}`}>{firstLine(item.notes)}</span>}
                          </span>
                          <Tag item={item} />
                        </button>
                        <VisitedBox item={item} day={visitDay} passcode={passcode} onSaved={onVisited} />
                      </div>
                      {open && <Details item={item} />}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        ) : picked ? (
          <div className="mt-3 border-t border-white/10 pt-3" data-list="shortlisted-nearest">
            <p className="pb-1 text-[10px] font-semibold uppercase tracking-wider text-white/35">
              Shortlisted{plan.legCity ? ` in ${plan.legCity}` : ''} - {options.length}, nearest first
            </p>
            {nearest.map(w => {
              const item = w.item
              const open = selected?.id === item.id
              const walk = walkLabel(w)
              return (
                <div key={item.id} className={`rounded-md px-1.5 ${open ? 'bg-amber-400/10' : 'hover:bg-white/5'}`}>
                  <div className="flex items-center gap-1">
                    <button onClick={() => onSelect(open ? null : item)} aria-expanded={open} className={`block min-w-0 flex-1 py-1.5 text-left ${item.visitedOn ? 'opacity-40' : ''}`}>
                      <span className="block text-sm font-medium text-white">{item.name}</span>
                      {item.visitedOn && <span className="block text-[11px] font-semibold text-white/50">visited {shortDay(item.visitedOn)}</span>}
                      <span className="block text-[11px] text-white/45">{[item.type, walk].filter(Boolean).join(' - ')}</span>
                      {firstLine(item.notes) && <span className={`text-xs text-white/50 ${open ? 'block' : 'line-clamp-2'}`}>{firstLine(item.notes)}</span>}
                    </button>
                    <VisitedBox item={item} day={visitDay} passcode={passcode} onSaved={onVisited} />
                  </div>
                  <ListMove item={item} day={plan.dateString} passcode={passcode} onSaved={onMoved} />
                  {open && <Details item={item} />}
                </div>
              )
            })}
          </div>
        ) : (
          <p className="mt-3 border-t border-white/10 pt-2 text-xs text-white/35">
            {options.length} shortlisted{plan.legCity ? ` in ${plan.legCity}` : ''}, listed on the day
          </p>
        )
      )}
    </section>
  )
}

function Rows({ rows, selected, onSelect, today, dayDate, passcode, onMoved, visitDay, onVisited }: {
  rows: DayRow[]
  selected: TripItem | null
  onSelect: (i: TripItem | null) => void
  today: string
  dayDate: string
  passcode: string
  onMoved: (item: TripItem) => void
  visitDay: string
  onVisited: (item: TripItem) => void
}) {
  const showTime = rows.some(r => !!r.planned.time.label)
  return (
    <>
      {rows.map(({ planned: { item, time }, writesTime, note }) => {
        const list = listName(item) ?? 'Shortlisted'
        // Reserved and Confirmed stand out by size and weight; an assigned place
        // reads lighter, and shares its time word with the row above.
        const settled = item.status === 'Confirmed'
        // Dimmed ONLY when it is Confirmed and its day is finished in the
        // trip's timezone. A plan is not evidence that it happened.
        const done = isDone(dayDate, item.status, today)
        const visited = !!item.visitedOn
        const open = selected?.id === item.id
        return (
          <div key={item.id} data-row={list} className={`rounded-md px-1.5 ${open ? 'bg-amber-400/10' : 'hover:bg-white/5'}`}>
            <div className="flex items-center gap-1">
              <button onClick={() => onSelect(open ? null : item)} aria-expanded={open} className={`flex min-w-0 flex-1 items-start gap-2 text-left ${settled ? 'py-2' : 'py-1'} ${done || visited ? 'opacity-40' : ''}`}>
                {showTime && (
                  // A rough word renders as the word, never as the clock time
                  // it was anchored to for sorting.
                  <span className="w-[62px] flex-shrink-0">
                    <span className={`block tabular-nums ${settled ? 'text-[13px] text-white/85' : 'pt-0.5 text-[11px] text-white/45'}`}>
                      {writesTime ? clockLabel(time) || (settled ? '' : 'Any time') : ''}
                    </span>
                    {note && <span className="block text-[9px] text-white/40">{note}</span>}
                  </span>
                )}
                <span className={`h-2 w-2 flex-shrink-0 rounded-full ${settled ? 'mt-[9px]' : 'mt-[7px]'}`} style={{ background: visited ? '#9ca3af' : LEVEL_DOT[list] }} />
                <span className="min-w-0 flex-1">
                  <span className={`block ${settled ? 'text-[17px] leading-snug text-white' : 'text-sm text-white/75'} ${list === 'Reserved' ? 'font-bold' : 'font-normal'} ${done ? 'line-through decoration-white/30' : ''}`}>{item.name}</span>
                  {item.visitedOn && <span className="block text-[11px] font-semibold text-white/50">visited {shortDay(item.visitedOn)}</span>}
                  {item.status === 'Reservation Pending' && <span className="block text-[11px] font-semibold text-orange-300">requested</span>}
                  {firstLine(item.notes) && <span className={`text-xs text-white/50 ${open ? 'block' : 'line-clamp-1'}`}>{firstLine(item.notes)}</span>}
                </span>
              </button>
              <VisitedBox item={item} day={visitDay} passcode={passcode} onSaved={onVisited} />
            </div>
            <div className={showTime ? 'pl-[4.875rem]' : 'pl-4'}><ListMove item={item} day={dayDate} passcode={passcode} onSaved={onMoved} /></div>
            {open && <div className={showTime ? 'pl-[4.875rem]' : 'pl-4'}><Details item={item} /></div>}
          </div>
        )
      })}
    </>
  )
}

function CheckChip({ on, label, count, onClick, name }: { on: boolean; label: string; count: number; onClick: () => void; name?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      data-chip={name}
      className={`flex flex-shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${
        on ? 'border-white bg-white text-gray-950' : 'border-dashed border-white/25 text-white/40'
      }`}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" data-check={on ? 'on' : 'off'}>
        <rect x="1" y="1" width="12" height="12" rx="3" fill={on ? '#111827' : 'none'} stroke={on ? '#111827' : 'currentColor'} strokeWidth="1.5" />
        {on && <path d="M4 7.2l2 2L10 5" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <span className={on ? '' : 'line-through'}>{label}</span> <span className="opacity-60">{on ? `${count} shown` : 'hidden'}</span>
    </button>
  )
}

/** "Select all" for a chip row. Always there; dim when everything is already on. */
function SelectAll({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={!active}
      className="flex-shrink-0 rounded-full border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:bg-white/10 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
    >
      Select all
    </button>
  )
}
