import type { Client } from '@notionhq/client'
import { parseTripItem, TRIP_ITEMS_DATABASE_ID } from './notion'
import { pinProperties } from './saved-pins'
import { ADDABLE_TYPES, type AddableType, type TripItem, type TripLeg } from './types'

/**
 * Status changes from the Plan tab. Server only.
 *
 * Her own click is her word, so this is the one place a Trip Item may be moved
 * UP to Assigned / Reservation Pending / Confirmed without a chat turn. It
 * enforces the same status tree the trip skills follow (/notion-new-trip Step
 * 4), so the map cannot write a row the itinerary would then lose:
 *   - Assigned, Reservation Pending and Confirmed all need `Assigned to Date`;
 *   - Confirmed sets `Reservation Made`, and a hotel needs its checkout date;
 *   - back to Shortlisted / Researching clears BOTH date fields (one stray
 *     legacy `Date` kept Vienna out of leg mode on 2026-09-07);
 *   - Drop is `Cancelled`. Nothing is ever deleted.
 *   - Notes are never touched: they hold what is needed on the day, not a log.
 */

export const EDITABLE_STATUSES = ['Researching', 'Shortlisted', 'Assigned', 'Reservation Pending', 'Confirmed', 'Cancelled'] as const
export type EditableStatus = typeof EDITABLE_STATUSES[number]
const DATED = new Set<string>(['Assigned', 'Reservation Pending', 'Confirmed'])
const UNDATED = new Set<string>(['Researching', 'Shortlisted'])
const MAX_TEXT = 2000

export class StatusInputError extends Error {}

export interface StatusChange {
  status: EditableStatus
  date?: string
  /** Hotels: the checkout day, exclusive, like every hotel row in Trip Items. */
  endDate?: string
  time?: string
  confirmationNumber?: string
  bookedVia?: string
  /** A one-tap move names the statuses the row must still hold, so a row
   *  Reserved in Notion since the page loaded is never moved. */
  from?: string[]
  /** Confirmed only. False is her Confirmed level (going, nothing booked);
   *  left out it stays true, the Reserved level, as before. */
  reservationMade?: boolean
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

function optionalText(body: any, key: string): string | undefined {
  const v = body?.[key]
  if (v === undefined || v === null) return undefined
  if (typeof v !== 'string') throw new StatusInputError(`${key} must be text`)
  if (v.length > MAX_TEXT) throw new StatusInputError(`${key} is too long`)
  return v.trim()
}

export function parseStatusChange(body: any): StatusChange {
  const status = body?.status
  if (!EDITABLE_STATUSES.includes(status)) throw new StatusInputError('Unknown status')
  const change: StatusChange = { status }
  if (DATED.has(status)) {
    if (!isDay(body.date)) throw new StatusInputError(`${status} needs a day`)
    change.date = body.date
    if (body.endDate !== undefined && body.endDate !== null && body.endDate !== '') {
      if (!isDay(body.endDate) || body.endDate <= body.date) throw new StatusInputError('Checkout must be after check-in')
      change.endDate = body.endDate
    }
  }
  change.time = optionalText(body, 'time')
  change.confirmationNumber = optionalText(body, 'confirmationNumber')
  change.bookedVia = optionalText(body, 'bookedVia')
  if (status === 'Confirmed' && body?.reservationMade !== undefined) {
    if (typeof body.reservationMade !== 'boolean') throw new StatusInputError('reservationMade must be true or false')
    change.reservationMade = body.reservationMade
  }
  if (body?.from !== undefined) {
    if (!Array.isArray(body.from) || !body.from.length || !body.from.every((s: unknown) => EDITABLE_STATUSES.includes(s as EditableStatus))) {
      throw new StatusInputError('from must list statuses')
    }
    change.from = body.from
  }
  return change
}

const bare = (id: string) => id.replace(/-/g, '')

export interface TripItemPage {
  page: any
  tripId: string | null
}

/** The page, only if it is a row of Trip Items. Anything else is refused. */
export async function tripItemPage(notion: Client, pageId: string): Promise<TripItemPage | null> {
  if (!/^[0-9a-f]{32}$/.test(bare(pageId))) return null
  let page: any
  try {
    page = await notion.pages.retrieve({ page_id: pageId })
  } catch {
    return null
  }
  if (bare(page?.parent?.database_id ?? '') !== bare(TRIP_ITEMS_DATABASE_ID)) return null
  return { page, tripId: page.properties?.['Trip']?.relation?.[0]?.id ?? null }
}

function richText(text: string) {
  return text ? [{ type: 'text', text: { content: text.slice(0, MAX_TEXT) } }] : []
}

export async function applyStatusChange(
  notion: Client,
  target: TripItemPage,
  change: StatusChange,
  trip: { departureDate: string | null; returnDate: string | null } | null,
): Promise<TripItem> {
  const { page } = target
  const isHotel = page.properties?.['Type']?.select?.name === 'Hotel'
  const current = page.properties?.['Status']?.select?.name ?? null
  if (change.from && !change.from.includes(current)) {
    throw new StatusInputError(`Now ${current ?? 'blank'} in Notion. Reload to see it.`)
  }

  if (change.date && trip?.departureDate) {
    const last = trip.returnDate ?? trip.departureDate
    if (change.date < trip.departureDate || change.date > last) {
      throw new StatusInputError(`Pick a day inside the trip (${trip.departureDate} to ${last})`)
    }
  }
  if (change.status === 'Confirmed' && isHotel && !change.endDate) {
    throw new StatusInputError('A booked hotel needs its checkout day')
  }

  const properties: Record<string, any> = {
    Status: { select: { name: change.status } },
  }
  if (DATED.has(change.status)) {
    properties['Assigned to Date'] = { date: { start: change.date, ...(change.endDate ? { end: change.endDate } : {}) } }
  } else if (UNDATED.has(change.status)) {
    // A time belongs to a day; with the day gone it would float. Confirmation #
    // and Booked Via stay: they are facts about a booking, not about the plan.
    properties['Assigned to Date'] = { date: null }
    properties['Date'] = { date: null }
    properties['Time'] = { rich_text: [] }
  }
  if (change.status === 'Confirmed') properties['Reservation Made'] = { checkbox: change.reservationMade ?? true }
  else if (change.status !== 'Cancelled') properties['Reservation Made'] = { checkbox: false }
  if (change.time !== undefined && DATED.has(change.status)) properties['Time'] = { rich_text: richText(change.time) }
  if (change.confirmationNumber !== undefined) properties['Confirmation #'] = { rich_text: richText(change.confirmationNumber) }
  if (change.bookedVia !== undefined) properties['Booked Via'] = { rich_text: richText(change.bookedVia) }

  await notion.pages.update({ page_id: page.id, properties })

  // A 200 says Notion took the request, not that the row now agrees with
  // itself. Re-read through the same parser the page uses and check.
  const after: any = await notion.pages.retrieve({ page_id: page.id })
  const item = parseTripItem(after, page.url)
  const datesOk = DATED.has(change.status)
    ? item.assignedToDate === change.date && (item.assignedToDateEnd ?? undefined) === change.endDate
    : UNDATED.has(change.status)
      ? item.assignedToDate === null && item.date === null
      : true
  const madeOk = change.status !== 'Confirmed' || item.reservationMade === (change.reservationMade ?? true)
  if (item.status !== change.status || !datesOk || !madeOk) {
    throw new Error(`Read-back mismatch: status ${item.status}, date ${item.assignedToDate}`)
  }
  return item
}

// MARK: - Visited

const TRANSPORT = new Set(['Flight', 'Train', 'Ferry', 'Car Rental'])

/** `{ visitedOn: 'yyyy-MM-dd' }` ticks, `{ visitedOn: null }` clears. Undefined: not a visited change. */
export function parseVisited(body: any): string | null | undefined {
  if (!body || !('visitedOn' in body)) return undefined
  if (body.visitedOn === null) return null
  if (!isDay(body.visitedOn)) throw new StatusInputError('Visited needs a day')
  return body.visitedOn
}

/** Writes only `Visited On`, so a tick never moves a place between levels. */
export async function applyVisited(notion: Client, target: TripItemPage, day: string | null): Promise<TripItem> {
  const { page } = target
  const status = page.properties?.['Status']?.select?.name ?? null
  const type = page.properties?.['Type']?.select?.name ?? ''
  if (!status || status === 'Cancelled' || TRANSPORT.has(type)) throw new StatusInputError('This row cannot be ticked Visited')
  await notion.pages.update({ page_id: page.id, properties: { 'Visited On': { date: day ? { start: day } : null } } })
  const after: any = await notion.pages.retrieve({ page_id: page.id })
  const item = parseTripItem(after, page.url)
  if ((item.visitedOn ?? null) !== day) throw new Error(`Read-back mismatch: Visited On is ${item.visitedOn ?? 'blank'}`)
  return item
}

// MARK: - A looked-up place, saved to the trip


export interface NewTripItem {
  tripId: string
  name: string
  type: AddableType
  address: string
  lat: number
  lng: number
  legCity: string
  /** Set: saved onto that day as Assigned. Left out: Shortlisted. */
  date?: string
  time?: string
}

export function parseNewTripItem(body: any): NewTripItem {
  const tripId = typeof body?.tripId === 'string' ? bare(body.tripId) : ''
  if (!/^[0-9a-f]{32}$/.test(tripId)) throw new StatusInputError('Unknown trip')
  const name = optionalText(body, 'name') ?? ''
  if (!name || name.length > 200) throw new StatusInputError('Give the place a name')
  if (!ADDABLE_TYPES.includes(body?.type)) throw new StatusInputError('Pick a type')
  const lat = Number(body?.lat)
  const lng = Number(body?.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new StatusInputError('This place has no pin')
  }
  let date: string | undefined
  if (body?.date !== undefined && body.date !== null && body.date !== '') {
    if (!isDay(body.date)) throw new StatusInputError('Pick a day')
    date = body.date
  }
  const time = date ? (optionalText(body, 'time') ?? '').slice(0, 100) : ''
  return {
    tripId, name, type: body.type, lat, lng,
    address: (optionalText(body, 'address') ?? '').slice(0, 500),
    legCity: (optionalText(body, 'legCity') ?? '').slice(0, 100),
    ...(date ? { date, ...(time ? { time } : {}) } : {}),
  }
}

/**
 * Elisa, 2026-12-23: "It must not be saved until I tell it to." Only her tap on
 * Save reaches this. The row is Shortlisted, an idea and never a plan, unless
 * she picked a day: then it is Assigned to that day, never Confirmed. The city
 * must be one the trip already uses (legs are a fixed universe), and a name
 * already on the trip is refused, not doubled.
 */
export async function createTripItem(
  notion: Client,
  place: NewTripItem,
  trip: { id: string; departureDate?: string | null; returnDate?: string | null },
  existing: TripItem[],
  legs: TripLeg[],
): Promise<TripItem> {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const cities = Array.from(new Set(existing.map(i => i.legCity).filter(Boolean)))
  if (place.legCity && !cities.includes(place.legCity)) throw new StatusInputError('Pick a city this trip already uses')
  if (!place.legCity && cities.length > 1) throw new StatusInputError('Pick a city')
  const legCity = place.legCity || cities[0] || ''
  if (existing.some(i => i.status !== 'Cancelled' && same(i.name, place.name))) {
    throw new StatusInputError('Already on this trip')
  }
  const leg = legs.find(l => same(l.name, legCity))
  if (place.date && trip.departureDate) {
    const last = trip.returnDate ?? trip.departureDate
    if (place.date < trip.departureDate || place.date > last) {
      throw new StatusInputError(`Pick a day inside the trip (${trip.departureDate} to ${last})`)
    }
  }
  const status = place.date ? 'Assigned' : 'Shortlisted'

  const properties: Record<string, any> = {
    Name: { title: [{ type: 'text', text: { content: place.name } }] },
    Type: { select: { name: place.type } },
    Status: { select: { name: status } },
    ...(place.date ? { 'Assigned to Date': { date: { start: place.date } } } : {}),
    ...(place.date && place.time ? { Time: { rich_text: richText(place.time) } } : {}),
    Trip: { relation: [{ id: trip.id }] },
    'Leg / City': { rich_text: richText(legCity) },
    Address: { rich_text: richText(place.address) },
    ...pinProperties({ lat: place.lat, lng: place.lng }),
    ...(leg ? { Leg: { relation: [{ id: leg.id }] } } : {}),
  }
  const page: any = await notion.pages.create({ parent: { database_id: TRIP_ITEMS_DATABASE_ID }, properties })
  const after: any = await notion.pages.retrieve({ page_id: page.id })
  const item = parseTripItem(after, after.url ?? '')
  if (item.name !== place.name || item.status !== status || (item.assignedToDate ?? null) !== (place.date ?? null) || !item.coordinates) {
    throw new Error(`Read-back mismatch: ${item.name}, ${item.status}, pin ${item.coordinates ? 'kept' : 'missing'}`)
  }
  return item
}
