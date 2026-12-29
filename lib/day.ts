import type { DayBundle, TripItem } from './types'
import { parseTime, type ParsedTime } from './time'

const TYPE_ORDER: Record<string, number> = {
  Hotel: 0,
  Restaurant: 1,
  Activity: 2,
  Flight: 3,
  Train: 4,
  Ferry: 5,
  'Car Rental': 6,
  Other: 7,
}

function displayDate(item: TripItem): string | null {
  return item.assignedToDate ?? item.date
}

function displayDateEnd(item: TripItem): string | null {
  return item.assignedToDateEnd ?? item.dateEnd
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

function parseDateOnly(dateStr: string): Date | null {
  const [year, month, day] = dateStr.split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(Date.UTC(year, month - 1, day))
}

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function expandedDates(item: TripItem): string[] {
  const start = displayDate(item)
  if (!start) return []

  const end = displayDateEnd(item)
  if (item.type === 'Hotel' && end) {
    const startDate = parseDateOnly(start)
    const endDate = parseDateOnly(end)
    if (startDate && endDate && endDate > startDate) {
      const dates: string[] = []
      for (let cursor = startDate; cursor < endDate; cursor = addDays(cursor, 1)) {
        dates.push(formatDateOnly(cursor))
      }
      return dates
    }
  }

  return [start]
}

function itemSort(a: TripItem, b: TripItem): number {
  const typeDiff = (TYPE_ORDER[a.type ?? ''] ?? 99) - (TYPE_ORDER[b.type ?? ''] ?? 99)
  if (typeDiff !== 0) return typeDiff
  return a.name.localeCompare(b.name)
}

export function groupDays(items: TripItem[]): DayBundle[] {
  const confirmedByDate = new Map<string, TripItem[]>()
  const possibilitiesByDate = new Map<string, TripItem[]>()
  const legCitiesByDate = new Map<string, Set<string>>()

  for (const item of items) {
    if (!item.status || item.status === 'Cancelled') continue
    const dates = expandedDates(item)
    if (dates.length === 0) continue

    for (const date of dates) {
      if (item.legCity) {
        const cities = legCitiesByDate.get(date) ?? new Set<string>()
        cities.add(item.legCity)
        legCitiesByDate.set(date, cities)
      }
    }

    const target = item.status === 'Confirmed' ? confirmedByDate : possibilitiesByDate
    for (const date of dates) {
      const list = target.get(date) ?? []
      list.push(item)
      target.set(date, list)
    }
  }

  const datelessPossibilities = items.filter(item =>
    item.status &&
    item.status !== 'Cancelled' &&
    item.status !== 'Confirmed' &&
    !displayDate(item) &&
    !!item.legCity
  )

  for (const [date, cities] of legCitiesByDate) {
    for (const item of datelessPossibilities) {
      if (!cities.has(item.legCity)) continue
      const list = possibilitiesByDate.get(date) ?? []
      if (!list.some(existing => existing.id === item.id)) list.push(item)
      possibilitiesByDate.set(date, list)
    }
  }

  const allDates = Array.from(new Set([...confirmedByDate.keys(), ...possibilitiesByDate.keys()])).sort()
  return allDates.map(dateString => ({
    id: dateString,
    dateString,
    confirmed: [...(confirmedByDate.get(dateString) ?? [])].sort(itemSort),
    possibilities: [...(possibilitiesByDate.get(dateString) ?? [])].sort(itemSort),
  })).filter(day => day.confirmed.length > 0 || day.possibilities.length > 0)
}

/** Statuses that put an item on the day's timeline rather than in "if you have time". */
export const SCHEDULED_STATUSES = new Set(['Confirmed', 'Assigned', 'Reservation Pending'])

export interface PlannedItem {
  item: TripItem
  time: ParsedTime
}

export interface DayPlan {
  dateString: string
  /** 1-based position in the trip, for "Day 3 of 4". Null when dates are missing. */
  dayNumber: number | null
  totalDays: number | null
  legCity: string
  /** Scheduled items in time order, all-day pinned first. */
  timeline: PlannedItem[]
  /** Scheduled items with no usable time. */
  anytime: PlannedItem[]
  /** Shortlisted / Researching: candidates, not commitments. */
  options: TripItem[]
  /** The hotel covering this night, if one is booked. */
  hotel: TripItem | null
  /** Needs action: reservation required and not made, or still pending. */
  needsBooking: TripItem[]
}

function itemTime(item: TripItem): ParsedTime {
  return parseTime(item.timeText, item.assignedToDate ?? item.date)
}

/**
 * Does this still need booking?
 *
 * ONLY `Reservation Pending`. That is the single status that means "she has
 * said she wants this and it is not booked yet".
 *
 * The old rule also counted `reservationRequired && !reservationMade`, which
 * was the bug Elisa hit on 2026-09-06: `Reservation Required` is INFERRED by
 * the add-to-trip skill from the item type ("restaurants and activities often
 * yes"), so every restaurant Claude had ever suggested showed up under "Still
 * needs booking". Her words: *"you tell me 'still needs booking' for many
 * things that i never say im going to book. you just recommend them but i
 * never actually say i will do it. it makes everything so messy."*
 *
 * A recommendation is not a commitment. Nothing Claude inferred may put an
 * item in this list.
 */
export function needsBooking(item: TripItem): boolean {
  return item.status === 'Reservation Pending'
}

export interface DayRow {
  planned: PlannedItem
  /** False where the row above already carries the same time word. */
  writesTime: boolean
  /** Under the time word of the first of several assigned places that share it. */
  note: string | null
}

/**
 * The day as the Sunzzari Travel widget lists it: one list in time order, a
 * time word written once for the assigned places that share it. Twin of
 * TravelWidgetSync.widgetOrder and TripTodayView.dayRows in sunzzari-app; the
 * two must stay identical.
 */
export function dayRows(stops: PlannedItem[]): DayRow[] {
  const beforeEvening = 17 * 60 - 1
  const key = (p: PlannedItem) => {
    const word = (p.time.label ?? '').toLowerCase()
    const daytime = p.time.anytime && (word.includes('daytime') || word.includes('day time') || word.includes('during the day'))
    return daytime ? beforeEvening : p.time.sortKey
  }
  const ordered = stops.map((p, i) => ({ p, i })).sort((a, b) => key(a.p) - key(b.p) || a.i - b.i).map(x => x.p)
  const slot = (p: PlannedItem) => (p.item.status === 'Confirmed' ? null : (p.time.label ?? '').toLowerCase())
  return ordered.map((planned, index) => {
    const k = slot(planned)
    if (k === null) return { planned, writesTime: true, note: null }
    const follows = index > 0 && slot(ordered[index - 1]) === k
    const leads = !follows && index + 1 < ordered.length && slot(ordered[index + 1]) === k
    return { planned, writesTime: !follows, note: leads ? 'possibilities' : null }
  })
}

export function planDay(day: DayBundle, allDates: string[]): DayPlan {
  const scheduled = [
    ...day.confirmed,
    ...day.possibilities.filter(i => SCHEDULED_STATUSES.has(i.status ?? '')),
  ].filter((item, index, list) => list.findIndex(c => c.id === item.id) === index)

  const planned = scheduled.map(item => ({ item, time: itemTime(item) }))
  const timeline = planned.filter(p => !p.time.anytime).sort((a, b) => a.time.sortKey - b.time.sortKey)
  const anytime = planned.filter(p => p.time.anytime).sort((a, b) => itemSort(a.item, b.item))

  const scheduledIds = new Set(scheduled.map(i => i.id))
  const options = day.possibilities
    .filter(i => !scheduledIds.has(i.id))
    .filter(i => i.status === 'Shortlisted' || i.status === 'Researching')
    .sort(itemSort)

  const hotel = day.confirmed.find(i => i.type === 'Hotel')
    ?? day.possibilities.find(i => i.type === 'Hotel' && SCHEDULED_STATUSES.has(i.status ?? ''))
    ?? null

  const index = allDates.indexOf(day.dateString)

  return {
    dateString: day.dateString,
    dayNumber: index >= 0 ? index + 1 : null,
    totalDays: allDates.length || null,
    legCity: scheduled[0]?.legCity || day.possibilities[0]?.legCity || '',
    timeline,
    anytime,
    options,
    hotel,
    needsBooking: scheduled.filter(needsBooking),
  }
}

/**
 * Buckets a trip by LEG when it has no dated items at all.
 *
 * This is now the normal state of a healthy trip, not an edge case: nothing
 * reaches a committed status or a date without Elisa's approval, so a trip she
 * has not scheduled yet has ZERO dated items. `groupDays` returns [] for it,
 * which collapsed the whole day view - no chips, no list, and a map falling
 * back to its default centre (China 2027 rendered over Tokyo). Grouping by leg
 * keeps the trip usable while it is still all candidates.
 *
 * Returns DayPlan-shaped buckets so the caller renders them with the same code.
 * `dateString` carries the leg name and `dayNumber` is 0, which is how a caller
 * tells the two modes apart.
 */
export function groupLegs(items: TripItem[]): DayPlan[] {
  const live = items.filter(i => i.status && i.status !== 'Cancelled')
  const byLeg = new Map<string, TripItem[]>()
  for (const item of live) {
    const leg = item.legCity || 'Everywhere else'
    byLeg.set(leg, [...(byLeg.get(leg) ?? []), item])
  }

  return [...byLeg.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([leg, list]) => {
      const scheduled = list.filter(i => SCHEDULED_STATUSES.has(i.status ?? ''))
      const planned = scheduled.map(item => ({ item, time: itemTime(item) }))
      const scheduledIds = new Set(scheduled.map(i => i.id))
      return {
        dateString: leg,
        dayNumber: 0,
        totalDays: 0,
        legCity: leg,
        timeline: planned.filter(p => !p.time.anytime).sort((a, b) => a.time.sortKey - b.time.sortKey),
        anytime: planned.filter(p => p.time.anytime).sort((a, b) => itemSort(a.item, b.item)),
        options: list.filter(i => !scheduledIds.has(i.id)).sort(itemSort),
        hotel: null,
        needsBooking: scheduled.filter(needsBooking),
      }
    })
}

/**
 * Today as yyyy-MM-dd in the TRIP's timezone.
 *
 * Elisa, 2026-09-06: "the dimming should always happen at the timezone of the
 * trip". The device is not a safe proxy - checking the plan from LA the night
 * before a flight, or from a phone that has not switched over yet, both give
 * the wrong day and would dim a day that has not happened.
 *
 * A blank zone falls back to the device, which is the old behaviour and is
 * right for a trip with no zone recorded.
 */
export function todayInZone(timeZone?: string | null): string {
  const now = new Date()
  if (timeZone) {
    try {
      // en-CA gives yyyy-mm-dd directly.
      return new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric', month: '2-digit', day: '2-digit',
      }).format(now)
    } catch {
      // An unrecognised zone must not crash the page; fall through to device.
    }
  }
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/**
 * Is this day finished, in the trip's timezone?
 *
 * Only a Confirmed item on such a day is treated as done - Elisa, 2026-09-06:
 * "only dim what we have certainly already done (confirmed)". Assigned and
 * Shortlisted are intentions, and a plan is not evidence it happened.
 * Multi-night hotels are expanded per night, so last night's stay dims while
 * tonight's does not, with no special case.
 */
export function isDone(dateString: string, status: string | null, today: string): boolean {
  return status === 'Confirmed' && dateString < today
}

/**
 * The day to open on: today if the trip covers it, otherwise the first day.
 * Deliberately date-based - Park City was live on 2026-09-06 with its Notion
 * Trip Status still reading "Planning", so status cannot be trusted here.
 * The day is resolved in the TRIP's timezone, not the device's.
 */
export function pickOpeningDate(days: DayBundle[], timeZone?: string | null): string | null {
  if (days.length === 0) return null
  const today = todayInZone(timeZone)
  if (days.some(d => d.dateString === today)) return today
  const upcoming = days.find(d => d.dateString > today)
  return upcoming?.dateString ?? days[days.length - 1].dateString
}

export function dayIntro(day: DayBundle): string {
  if (day.confirmed.length === 0 && day.possibilities.length === 0) return ''
  const weekday = formatLongDate(day.dateString, { weekday: 'long' }).split(',')[0]
  const transit = day.confirmed.find(item => ['Flight', 'Train', 'Ferry', 'Car Rental'].includes(item.type ?? ''))
  if (transit) return `${weekday} is a travel day.`
  const hotel = day.confirmed.find(item => item.type === 'Hotel' && displayDate(item) === day.dateString)
  if (hotel) return `${weekday} you check in at ${hotel.name}${hotel.legCity ? ` in ${hotel.legCity}` : ''}.`
  if (day.confirmed.length === 1) return `${weekday}'s anchor is ${day.confirmed[0].name}.`
  if (day.confirmed.length === 0) return `${weekday} is open. A few candidates if you want to fill it.`
  const leg = day.confirmed[0]?.legCity || day.possibilities[0]?.legCity
  return leg ? `${weekday} in ${leg}.` : `${weekday} on the trip.`
}

export function formatLongDate(dateStr: string, options?: Intl.DateTimeFormatOptions): string {
  const date = parseDateOnly(dateStr)
  if (!date) return dateStr
  return date.toLocaleDateString('en-US', { timeZone: 'UTC', ...(options ?? { weekday: 'long', month: 'long', day: 'numeric' }) })
}

export function formatShortDate(dateStr: string): string {
  const date = parseDateOnly(dateStr)
  if (!date) return dateStr
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}
