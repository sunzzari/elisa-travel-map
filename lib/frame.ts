import { haversineKm } from './geo'
import { branchId } from './saved-pins'
import type { TripItem } from './types'

/** A flight's end this far from the day's other stops is drawn, not framed. */
const FAR_END_KM = 150

interface Pin { id: string; lat: number; lng: number; flight: boolean }

function pinsOf(item: TripItem): Pin[] {
  if (!item.coordinates) return []
  const flight = item.type === 'Flight'
  return [
    { id: item.id, ...item.coordinates, flight },
    ...(item.branches ?? []).map((b, n) => ({ id: branchId(item.id, n), lat: b.lat, lng: b.lng, flight })),
  ]
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

/**
 * The pins a picked day frames. Elisa, 2026-12-23: "When I select a day, the
 * map zooms to the things for that day." The far end of a flight (Los Angeles
 * on the day she lands in Lisbon) would shrink the day's stops to a dot, so it
 * is left out of the frame. A day that is only a flight frames the flight.
 * Ideas are kept within `ideaRadiusKm` of the day when one is given.
 */
export function dayFrame(plans: TripItem[], ideas: TripItem[], ideaRadiusKm?: number): Set<string> | undefined {
  const pins = plans.flatMap(pinsOf)
  const ideaPins = ideas.flatMap(pinsOf)
  const ground = pins.filter(p => !p.flight)
  const anchor = ground.length ? ground : ideaPins
  if (anchor.length === 0) return pins.length ? new Set(pins.map(p => p.id)) : undefined
  const centre = { lat: median(anchor.map(p => p.lat)), lng: median(anchor.map(p => p.lng)) }
  const within = (p: Pin, km: number) => haversineKm(centre.lat, centre.lng, p.lat, p.lng) <= km
  return new Set([
    ...pins.filter(p => !p.flight || within(p, FAR_END_KM)),
    ...ideaPins.filter(p => ideaRadiusKm === undefined || within(p, ideaRadiusKm)),
  ].map(p => p.id))
}
