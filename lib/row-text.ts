import type { TripItem } from './types'
import type { ParsedTime } from './time'

export type ReservationTag = 'Reserved' | 'No reservation' | 'Possible'

/**
 * Reserved needs a booking to exist, not only a Confirmed status: a Christmas
 * market she confirmed for a day has nothing booked.
 */
export function reservationTag(item: TripItem): ReservationTag {
  if (item.status === 'Shortlisted' || item.status === 'Researching') return 'Possible'
  const booking = item.reservationRequired || !!item.confirmationNumber || !!item.bookedVia
  return item.status === 'Confirmed' && booking ? 'Reserved' : 'No reservation'
}

export function firstLine(notes: string): string {
  return notes.split('\n').map(l => l.trim()).find(Boolean) ?? ''
}

export function laterLines(notes: string): string {
  const lines = notes.split('\n').map(l => l.trim()).filter(Boolean)
  return lines.slice(1).join('\n')
}

/** A range or a rough word is left as typed. */
export function clockLabel(time: ParsedTime): string {
  if (!time.label) return ''
  if (!time.exact || !/^\d{1,2}(:\d{2})?\s*(am|pm|a|p)?$/i.test(time.label.trim())) return time.label
  const hour24 = Math.floor(time.sortKey / 60) % 24
  const minute = time.sortKey % 60
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  return `${hour12}:${String(minute).padStart(2, '0')} ${hour24 < 12 ? 'AM' : 'PM'}`
}
