import type { TripItem } from './types'
import { haversineKm } from './geo'

// Shortlisted places on a picked day, nearest first. Straight-line distance from
// the coordinates, so every time is "about": it is not a routed walk.

const WALK_KM_PER_HOUR = 5
const NOT_A_STOP = new Set(['Hotel', 'Flight', 'Train', 'Ferry', 'Car Rental'])

export interface WalkFrom {
  item: TripItem
  /** The stop it is measured from; null when it has no pin or nothing to measure from. */
  from: TripItem | null
  minutes: number | null
}

/**
 * What a day's distances are measured from: its Reserved stops with a pin, or,
 * with none, that night's hotel.
 */
export function walkAnchors(dayItems: TripItem[], hotel: TripItem | null): TripItem[] {
  const reserved = dayItems.filter(i => i.status === 'Confirmed' && !!i.coordinates && !NOT_A_STOP.has(i.type ?? ''))
  if (reserved.length) return reserved
  return hotel?.coordinates ? [hotel] : []
}

export function walkOrder(candidates: TripItem[], anchors: TripItem[]): WalkFrom[] {
  const measured = candidates.map((item): WalkFrom => {
    if (!item.coordinates || anchors.length === 0) return { item, from: null, minutes: null }
    let best: { from: TripItem; km: number } | null = null
    for (const a of anchors) {
      const km = haversineKm(a.coordinates!.lat, a.coordinates!.lng, item.coordinates.lat, item.coordinates.lng)
      if (!best || km < best.km) best = { from: a, km }
    }
    return { item, from: best!.from, minutes: (best!.km / WALK_KM_PER_HOUR) * 60 }
  })
  return measured.sort((a, b) => {
    const pinA = a.item.coordinates ? 0 : 1
    const pinB = b.item.coordinates ? 0 : 1
    if (pinA !== pinB) return pinA - pinB
    if (a.minutes !== null && b.minutes !== null && a.minutes !== b.minutes) return a.minutes - b.minutes
    return a.item.name.localeCompare(b.item.name)
  })
}

export function roughWalk(minutes: number): string {
  if (minutes < 1) return 'about 1 min'
  if (minutes < 10) return `about ${Math.round(minutes)} min`
  if (minutes < 60) return `about ${Math.round(minutes / 5) * 5} min`
  const hours = Math.round(minutes / 30) / 2
  return `about ${hours} h`
}

export function walkLabel(w: WalkFrom): string {
  if (!w.item.coordinates) return 'no pin'
  if (w.minutes === null || !w.from) return ''
  return `${roughWalk(w.minutes)} on foot from ${w.from.name}`
}
